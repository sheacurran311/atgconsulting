import { lockClientGovernance } from "../lib/clientGovernanceLock";
import { priceEngagement, SavedEstimate, SlaInput } from "../lib/engagementWorkspace";
import { Prisma } from "@prisma/client";
import { ContractSelection, commercialReviewSources, digestOf, newContractBinding } from "../lib/engagementContract";
import { MeasurementPlan, OpportunityReview } from "../lib/engagementMeasurement";
import { emptyBusinessContext, governanceReview } from "../lib/businessContext";
import { acquisitionAttribution } from "../lib/acquisitionAttribution";
import { testPaymentsEnabled } from "../lib/quotePayments";
import { parseInvestment } from "../lib/clientProposal";
import { quoteSchema, reviewedInvestment, savedQuote } from "../lib/customQuote";
/**
 * Discovery intake routes — adaptive, pre-auth intake form.
 *
 * Public:
 *   POST /api/discovery/start        — create a session, return first questions
 *   POST /api/discovery/next         — get next adaptive questions (server calls Grok)
 *   POST /api/discovery/submit       — finalize the intake
 *   POST /api/discovery/extract      — extract answers from pasted text or PDF
 *   GET  /api/discovery/questions    — list question bank (for client fallback rendering)
 *
 * Admin:
 *   GET  /api/admin/discovery        — list all intakes (inbox)
 *   GET  /api/admin/discovery/:id    — single intake detail
 *   PATCH /api/admin/discovery/:id   — update status or notes
 *   POST /api/admin/discovery/:id/report — generate report draft
 *   POST /api/admin/discovery/:id/approve — approve report (client can now see it)
 *
 * Cost controls:
 *   - INTAKE_ENABLED env (default true) kill switch
 *   - AI_CAP_INTAKE per-session token budget
 *   - Separate per-IP limits for starts, answers, submissions, and imports
 *   - Honeypot field on submit
 */

import { Router, type RequestHandler } from "express";
import { notifyShea, sendAssessmentReport } from "../lib/email";
import { reportEmailText } from "../lib/reportDelivery";
import { ReportDraftSchema } from "../lib/reportDraft";
import { ensureApproverInvite } from "../lib/approverInvite";
import { maybeDraftMergedReview } from "../lib/engagementMerge";
import { z } from "zod";
import multer from "multer";
import { createHash } from "crypto";
import { prisma } from "../lib/db";
import { withUser, requireAdmin, type AuthedRequest } from "../lib/auth";
import { audit } from "../lib/audit";
import { escapeHtml } from "../lib/html";
import {
  extractFromDocument, generateReportDraft, buildTranscript,
  type AnsweredQuestion,
} from "../lib/discoveryAI";
import { sanitiseText, sanitiseShortText } from "../lib/sanitize";
import { QUESTION_BANK, QUESTION_MAP, FALLBACK_ORDER } from "../lib/questionBank";
import { getPainChips } from "../lib/catalogAI";
import { isAiEnabled } from "../lib/grokClient";
import { discoveryTracks, readSecondaryDiscovery, FitCallSave, parseFitCallAnswers, fitCallMissing, fitCallAgenda, fitCallPromptContext, proposalDeliveryPlan, type FitCallAnswersType } from "../lib/fitCall";
import { createATGProposalDoc } from "../lib/proposalDocs";
import { preCallQuestions, assessmentStep, applicableAnswers, ALL_ASSESSMENT_QUESTIONS, ALL_ASSESSMENT_MAP } from "../lib/assessmentProfile";

const router = Router();

// ── Config ────────────────────────────────────────────────────────────────────

function intakeEnabled(): boolean {
  return process.env.INTAKE_ENABLED !== "false";
}

function hashIpDiscovery(ip: string | undefined): string | null {
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT ?? "atg-default-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 16);
}

// ── In-process rate limiting (per IP) ─────────────────────────────────────────

const ipRateMap = new Map<string, number[]>();

function checkIpRate(ip: string | undefined, action: string, max: number): boolean {
  if (!ip) return true;
  const key = `${action}:${hashIpDiscovery(ip) ?? ip}`;
  const now = Date.now();
  const window = 60_000;
  for (const [bucket, entries] of ipRateMap) {
    if (entries.every((t) => now - t >= window)) ipRateMap.delete(bucket);
  }
  const timestamps = (ipRateMap.get(key) ?? []).filter((t) => now - t < window);
  if (timestamps.length >= max) return false;
  timestamps.push(now);
  ipRateMap.set(key, timestamps);
  return true;
}

// ── Multer for PDF uploads (in-memory, 5 MB max) ──────────────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ["application/pdf", "text/plain"].includes(file.mimetype);
    cb(null, ok);
  },
});

// ── Helpers ───────────────────────────────────────────────────────────────────

const AnswerSchema = z.object({
  id:       z.string().min(1).max(80),
  category: z.string().min(1).max(60),
  question: z.string().min(1).max(500),
  answer:   z.string().min(1).max(4000),
});

async function getOrVerifySession(id: string): Promise<{ id: string; answers: AnsweredQuestion[]; tokensUsed: number; consentGiven: boolean; discoveryInviteId: string | null } | null> {
  const rec = await prisma.discoveryIntake.findUnique({ where: { id }, select: { id: true, answers: true, tokensUsed: true, expiresAt: true, consentGiven: true, discoveryInviteId: true } });
  if (!rec || (rec.expiresAt && rec.expiresAt <= new Date())) return null;
  const answers: AnsweredQuestion[] = (() => { try { return JSON.parse(rec.answers) as AnsweredQuestion[]; } catch { return []; } })();
  return { id: rec.id, answers, tokensUsed: rec.tokensUsed, consentGiven: rec.consentGiven, discoveryInviteId: rec.discoveryInviteId };
}

// ── GET /api/discovery/questions — static question bank ───────────────────────

router.get("/discovery/questions", (_req, res) => {
  res.json({ questions: ALL_ASSESSMENT_QUESTIONS, fallbackOrder: preCallQuestions([]).map(q=>q.id) });
});

async function linkSubmittedInvite(inviteId: string, intakeId: string) {
  return prisma.$transaction(async db => {
    const invite = await db.discoveryInvite.findFirst({
      where: {id: inviteId, revokedAt: null, expiresAt: {gt: new Date()}},
      select: {prospectId: true},
    });
    if (!invite) return false;
    const updated = await db.discoveryInvite.updateMany({
      where: {id: inviteId, revokedAt: null, OR: [{discoveryIntakeId: null}, {discoveryIntakeId: intakeId}]},
      data: {status: "submitted", discoveryIntakeId: intakeId},
    });
    if (!updated.count) return false;
    const prospect = invite.prospectId && await db.atgProspect.findFirst({
      where: {id: invite.prospectId, status: {not: "SUPPRESSED"}}, select: {id: true},
    });
    if (prospect) await db.discoveryIntake.updateMany({
      where: {id: intakeId, discoveryInviteId: inviteId, consentGiven: true, prospectId: null}, data: {prospectId: prospect.id},
    });
    return true;
  });
}

// ── POST /api/discovery/start ─────────────────────────────────────────────────

router.post("/discovery/start", async (req, res) => {
  if (!intakeEnabled()) {
    res.status(503).json({ error: "Discovery intake is temporarily unavailable." });
    return;
  }
  const ip = req.ip;
  if (!checkIpRate(ip, "start", 10)) {
    res.status(429).json({ error: "Too many requests. Please wait a moment." });
    return;
  }

  const expires = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000); // 90 days
  const startBody = z.object({
    contactEmail: z.string().trim().email().toLowerCase().optional(),
    answers: z.array(AnswerSchema).max(30).optional(),
    inviteToken: z.string().regex(/^[A-Za-z0-9_-]{16}$/).nullish(),
    requestedTier: z.enum(["self_serve", "guided", "done_for_you"]).optional(),
    requestedSessions: z.union([z.literal(3), z.literal(5), z.literal("3"), z.literal("5")]).optional(),
  }).safeParse(req.body ?? {});
  if (!startBody.success) { res.status(422).json({ error: "Please enter a valid email address and assessment options." }); return; }
  const invite = startBody.data.inviteToken ? await prisma.discoveryInvite.findFirst({
    where: {token: startBody.data.inviteToken, revokedAt: null, expiresAt: {gt: new Date()}, status: {notIn: ["submitted", "revoked"]}},
    select: {id: true},
  }) : null;
  if (startBody.data.inviteToken && !invite) {res.status(410).json({error: "This invitation is no longer active."}); return;}
  const initialAnswers: AnsweredQuestion[] = [...new Map([
    ...(startBody.data.answers ?? []).map((a) => ({ ...a, question: sanitiseShortText(a.question), answer: sanitiseText(a.answer, 4000) })),
    ...(startBody.data.contactEmail
      ? [{ id: "contact_email", category: "contact", question: "What's your email?", answer: startBody.data.contactEmail }]
      : []),
  ].map((a) => [a.id, a])).values()];
  const tierMap = { self_serve: null, guided: "GUIDED", done_for_you: "WHITE_GLOVE" } as const;
  const requestedTier = startBody.success && startBody.data.requestedTier
    ? tierMap[startBody.data.requestedTier]
    : null;
  const rawSessions = startBody.success ? startBody.data.requestedSessions : undefined;
  const requestedSessions = requestedTier === "GUIDED"
    ? (Number(rawSessions) === 5 ? 5 : 3)
    : null;
  const intake = await prisma.discoveryIntake.create({
    data: {
      ipHash: hashIpDiscovery(ip),
      expiresAt: expires,
      discoveryInviteId: invite?.id,
      contactEmail: startBody.data.contactEmail ?? null,
      answers: JSON.stringify(initialAnswers),
      transcript: buildTranscript(initialAnswers),
      ...(requestedTier ? { requestedTier, requestedSessions } : {}),
    },
  });

  // Skip contact details already entered or imported; continue through /next.
  const firstQuestions = assessmentStep(initialAnswers, undefined, preCallQuestions(initialAnswers)).questions;

  // Attach helper text to the email question for the client
  const questionsWithMeta = firstQuestions.map((q) =>
    q.id === "contact_email"
      ? { ...q, helperText: "Company email preferred if you have one. A personal address is fine." }
      : q
  );

  // Get suggested chips for the top_problems question (based on business type from invite/request)
  const businessType = typeof req.body?.businessType === "string" ? req.body.businessType : null;
  const painChips = getPainChips(businessType);

  res.json({
    sessionId: intake.id,
    questions: questionsWithMeta,
    questionPlan: preCallQuestions(initialAnswers),
    answers: initialAnswers,
    totalAsked: initialAnswers.length,
    done: firstQuestions.length === 0,
    emailFirst: true,
    painChips, // suggested chips for the top_problems free-text field
  });
});

// ── POST /api/discovery/next ──────────────────────────────────────────────────

const NextBody = z.object({
  sessionId: z.string().min(1),
  answers:   z.array(AnswerSchema).max(30),
  afterQuestionId: z.string().max(100).optional(),
});

router.post("/discovery/next", async (req, res) => {
  if (!intakeEnabled()) { res.status(503).json({ error: "Intake unavailable." }); return; }
  if (!checkIpRate(req.ip, "next", 60)) { res.status(429).json({ error: "Please wait a minute before continuing. Your saved answers are safe." }); return; }

  const parsed = NextBody.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "A sessionId and a valid answers list are required." }); return; }

  const session = await getOrVerifySession(parsed.data.sessionId);
  if (!session) { res.status(404).json({ error: "Session not found. Start a new intake." }); return; }

  if (session.consentGiven) { res.status(409).json({ error: "This assessment was already submitted. Start a new assessment to make changes." }); return; }

  // Sanitise and merge new answers
  const newAnswers: AnsweredQuestion[] = parsed.data.answers.map((a) => ({
    id:       a.id,
    category: a.category,
    question: sanitiseShortText(a.question),
    answer:   sanitiseText(a.answer, 4000),
  }));

  const merged = applicableAnswers([...new Map([...session.answers, ...newAnswers].map((a) => [a.id, a])).values()]);

  // Save merged answers
  await prisma.discoveryIntake.update({
    where: { id: session.id },
    data:  { answers: JSON.stringify(merged), transcript: buildTranscript(merged) },
  });

  const step = assessmentStep(merged, parsed.data.afterQuestionId, preCallQuestions(merged));
  const allNext = step.questions;

  res.json({
    questions: allNext,
    questionPlan: step.questionPlan,
    answers: merged,
    totalAsked: merged.length,
    done: step.done,
    fromFallback: false,
    aiUsed: false,
    // Include chips alongside the top_problems question
    painChips: allNext.some((q) => q.id === "top_problems")
      ? getPainChips(merged.find((a) => a.id === "business_type")?.answer ?? null)
      : undefined,
  });
});

// ── POST /api/discovery/submit ────────────────────────────────────────────────

const SubmitBody = z.object({
  sessionId:      z.string().min(1),
  finalAnswers:   z.array(AnswerSchema),
  contactEmail:   z.string().trim().email().toLowerCase().optional(),
  contactName:    z.string().max(100).optional(),
  consentGiven:   z.boolean(),
  acquisition: z.unknown().optional(),
  honeypot:       z.string().max(0).optional(), // must be empty
  engMemberToken: z.string().min(1).max(100).nullish(), // absent for ordinary visitors
});

router.post("/discovery/submit", async (req, res) => {
  if (!intakeEnabled()) { res.status(503).json({ error: "Intake unavailable." }); return; }
  if (!checkIpRate(req.ip, "submit", 3)) { res.status(429).json({ error: "Too many submissions. Please wait a minute and try again." }); return; }

  const parsed = SubmitBody.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const message = issue?.path[0] === "contactEmail"
      ? "Please check your email address before submitting."
      : "We could not validate the assessment. Your answers are saved. Please refresh and resume to try again.";
    res.status(422).json({ error: message, issues: parsed.error.flatten() }); return;
  }
  if (parsed.data.honeypot) { res.json({ ok: true }); return; } // silent reject

  const session = await getOrVerifySession(parsed.data.sessionId);
  if (!session) { res.status(404).json({ error: "Session not found." }); return; }

  if (session.consentGiven) {
    if (session.discoveryInviteId) await linkSubmittedInvite(session.discoveryInviteId, session.id);
    res.json({ok: true, alreadySubmitted: true});
    return;
  }
  if (!parsed.data.consentGiven) {
    res.status(422).json({ error: "You must agree to our privacy policy to submit." });
    return;
  }

  // Email is required for account linking
  const contactEmailFromBody = parsed.data.contactEmail;
  const emailFromAnswers2 = parsed.data.finalAnswers?.find((a) => a.id === "contact_email")?.answer
    ?? session.answers.find((a) => a.id === "contact_email")?.answer;
  if (!contactEmailFromBody && !emailFromAnswers2) {
    res.status(422).json({ error: "An email address is required to submit the intake." });
    return;
  }

  const allAnswers: AnsweredQuestion[] = applicableAnswers([...new Map([
    ...session.answers,
    ...parsed.data.finalAnswers.map((a) => ({
      id: a.id, category: a.category,
      question: sanitiseShortText(a.question),
      answer: sanitiseText(a.answer, 4000),
    })),
  ].map((a) => [a.id, a])).values()]);

  const email = parsed.data.contactEmail;
  const name = parsed.data.contactName
    ? sanitiseShortText(parsed.data.contactName)
    : allAnswers.find((a) => a.id === "contact_name")?.answer ?? null;

  const emailFromAnswers = allAnswers.find((a) => a.id === "contact_email")?.answer ?? null;
  const rawEmail = email ?? (typeof emailFromAnswers === "string" ? emailFromAnswers : null);
  // Always store email lowercased for reliable matching in account linking
  const finalEmail = rawEmail ? rawEmail.toLowerCase().trim() : null;
  if (!z.string().email().safeParse(finalEmail).success) {
    res.status(422).json({ error: "Please enter a valid email address." }); return;
  }

  // Extract decision authority data from answers
  const decisionAuthorityAnswer = allAnswers.find((a) => a.id === "decision_authority")?.answer ?? null;
  const isFullAuthority = decisionAuthorityAnswer?.startsWith("Yes");
  const authorityLevel = isFullAuthority ? "full"
    : decisionAuthorityAnswer?.startsWith("Partial") ? "partial"
    : decisionAuthorityAnswer?.startsWith("No") ? "none"
    : null;

  const approverName  = allAnswers.find((a) => a.id === "approver_name")?.answer ?? null;
  const approverEmail = allAnswers.find((a) => a.id === "approver_email")?.answer?.toLowerCase().trim() ?? null;
  const approverRole  = allAnswers.find((a) => a.id === "approver_role")?.answer ?? null;

  const attribution = acquisitionAttribution(parsed.data.acquisition);
  const claim = await prisma.discoveryIntake.updateMany({
    where: { id: session.id, consentGiven: false },
    data:  {
      answers:           JSON.stringify(allAnswers),
      transcript:        buildTranscript(allAnswers),
      contactEmail:      finalEmail,
      contactName:       name,
      consentGiven:      true,
      acquisitionJson:   attribution ? JSON.stringify(attribution) : null,
      status:            "new",
      decisionAuthority: authorityLevel,
      approverName:      approverName,
      approverEmail:     approverEmail,
      approverRole:      approverRole,
    },
  });

  if (!claim.count) { res.json({ ok: true, alreadySubmitted: true }); return; }
  if (session.discoveryInviteId) await linkSubmittedInvite(session.discoveryInviteId, session.id);

  // If this person already has a verified account, attach the intake in the
  // same request. A later login also links it, but that misses a submit that
  // lands after the login's link pass.
  if (finalEmail) {
    const owner = await prisma.user.findUnique({
      where: { email: finalEmail },
      select: { client: { select: { id: true } } },
    });
    if (owner?.client) {
      await prisma.discoveryIntake.updateMany({
        where: { id: session.id, clientId: null },
        data: { clientId: owner.client.id },
      });
    }
  }

  // If this is an engagement member submission, link intake + update member status
  const engMemberToken = parsed.data.engMemberToken;
  if (engMemberToken) {
    const member = await prisma.engagementMember.findUnique({
      where: { inviteToken: engMemberToken },
    }).catch(() => null);
    if (member && !member.revokedAt) {
      await prisma.engagementMember.update({
        where: { id: member.id },
        data: { status: "submitted", discoveryIntakeId: session.id },
      }).catch(() => null);
      await prisma.discoveryIntake.update({
        where: { id: session.id },
        data: { engagementId: member.engagementId, respondentRole: member.role },
      }).catch(() => null);
    }
  }

  let approverInviteUrl: string | null = null;
  let engagementId: string | null = null;
  try {
    const invite = await ensureApproverInvite(session.id);
    approverInviteUrl = invite.inviteUrl;
    engagementId = invite.engagementId;
  } catch (err) {
    console.error("[intake] approver invite failed", err);
  }

  if (engagementId) {
    maybeDraftMergedReview(engagementId).catch((err) => console.error("[engagement] merge draft failed", err));
  }

  const reviewUrl = `${process.env.APP_URL ?? "https://atgconsulting.io"}/admin/discovery`;
  notifyShea(
    `New intake${name ? ` from ${name}` : ""}`,
    [
      "A new intake is waiting for review.",
      name ? `Name: ${name}` : null,
      finalEmail ? `Email: ${finalEmail}` : null,
      authorityLevel ? `Decision authority: ${authorityLevel}` : null,
      approverInviteUrl ? `Approver link (not emailed to them): ${approverInviteUrl}` : null,
      `Review: ${reviewUrl}`,
      `Intake ID: ${session.id}`,
    ].filter(Boolean).join("\n"),
  ).catch((err) => console.error("[email] intake notice failed", err));

  // The intake and its links are saved. Review preparation can take several seconds.
  res.json({ ok: true, sessionId: session.id, approverInviteUrl });
  void prepareSubmittedIntake(session.id, allAnswers).catch(() => {
    console.error("[intake] review preparation pending operator retry");
  });
});

async function prepareSubmittedIntake(intakeId: string, answers: AnsweredQuestion[]) {
  try {
    const analysisAnswers = answers.filter((a) => !["contact_name", "contact_email", "approver_name", "approver_email"].includes(a.id));
    const templates = await prisma.workflowTemplate.findMany({ where: { enabled: true }, select: { slug: true } });
    const { tokensUsed, ...draft } = await generateReportDraft(analysisAnswers, "This prospect", "their work or household", templates.map((t) => t.slug));
    await prisma.discoveryIntake.updateMany({ where: { id: intakeId, reportDraft: null, reportApprovedAt: null }, data: { reportDraft: JSON.stringify(draft), tokensUsed: { increment: tokensUsed } } });
  } catch (err) {
    console.error("[intake] final analysis unavailable", err instanceof Error ? err.name : "error");
  }
  const linked = await prisma.discoveryIntake.findUnique({ where: { id: intakeId }, select: { clientId: true } });
  if (linked?.clientId) {
    const { draftPlaybookIfMissing } = await import("./playbook");
    await draftPlaybookIfMissing(linked.clientId, intakeId);
  }
}

// ── POST /api/discovery/extract — parse pasted text or PDF ───────────────────

router.post("/discovery/extract", upload.single("file"), async (req, res) => {
  if (!intakeEnabled()) { res.status(503).json({ error: "Intake unavailable." }); return; }
  if (!checkIpRate(req.ip, "extract", 5)) { res.status(429).json({ error: "Too many requests." }); return; }
  if (!isAiEnabled() || !process.env.XAI_API_KEY?.trim()) {
    res.status(503).json({ error: "Document import is not available yet. Please use the question-by-question assessment; it works without AI." }); return;
  }

  let text = "";

  if (req.file) {
    if (req.file.mimetype === "application/pdf") {
      try {
        const { PDFParse } = await import("pdf-parse");
        const parser = new PDFParse({ data: req.file.buffer });
        try {
          text = (await parser.getText()).text;
        } finally {
          await parser.destroy();
        }
      } catch {
        res.status(422).json({ error: "Could not extract text from PDF. Try pasting the content instead." });
        return;
      }
    } else {
      text = req.file.buffer.toString("utf8");
    }
  } else {
    const bodyText = z.object({ text: z.string().min(10).max(30_000) }).safeParse(req.body);
    if (!bodyText.success) { res.status(422).json({ error: "Paste text or upload a PDF." }); return; }
    text = bodyText.data.text;
  }

  const result = await extractFromDocument(sanitiseText(text, 8000));

  res.json({
    answers:    result.answers,
    gapIds:     result.gapIds,
    tokensUsed: result.tokensUsed,
  });
});

// ── Admin: list intakes ───────────────────────────────────────────────────────

router.get("/admin/discovery", withUser, requireAdmin, async (req, res) => {
  const { status, limit = "50", offset = "0" } = req.query as Record<string, string>;
  const where = status ? { status } : {};
  const intakes = await prisma.discoveryIntake.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: Math.min(parseInt(limit), 200),
    skip: parseInt(offset),
    select: {
      id: true, contactEmail: true, contactName: true, status: true,
      reportApprovedAt: true, tokensUsed: true, consentGiven: true,
      decisionAuthority: true, approverName: true, approverEmail: true, approverRole: true,
      createdAt: true, updatedAt: true, expiresAt: true, clientId: true,
    },
  });
  const total = await prisma.discoveryIntake.count({ where });
  res.json({ intakes, total });
});

router.get("/admin/discovery/:id", withUser, requireAdmin, async (req, res) => {
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Not found." }); return; }
  res.json(intake);
});

const AdminPatch = z.object({
  status:      z.enum(["new", "reviewed", "report_sent", "converted"]).optional(),
  contactName: z.string().max(100).optional(),
  contactEmail:z.string().email().optional(),
});

router.patch("/admin/discovery/:id", withUser, requireAdmin, async (req, res) => {
  const parsed = AdminPatch.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed." }); return; }
  const updated = await prisma.discoveryIntake.update({
    where: { id: req.params.id as string },
    data: parsed.data,
  });
  res.json(updated);
});

// ── Admin: generate report draft ──────────────────────────────────────────────

router.post("/admin/discovery/:id/report", withUser, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Not found." }); return; }

  const answers: AnsweredQuestion[] = (() => {
    try { return JSON.parse(intake.answers) as AnsweredQuestion[]; } catch { return []; }
  })();

  // Load available workflow slugs from DB
  const templates = await prisma.workflowTemplate.findMany({
    where: { enabled: true },
    select: { slug: true, name: true },
    orderBy: { slug: "asc" },
  });

  const draft = await generateReportDraft(
    answers,
    intake.contactName ?? "Prospect",
    answers.find((a) => a.id === "company_name")?.answer ?? "their company",
    templates.map((t) => t.slug),
  );

  const { tokensUsed, ...reportData } = draft;

  const savedReport = await prisma.discoveryIntake.updateMany({
    where: { id: intake.id, reportDraft: intake.reportDraft, reportEmailSendingAt: null },
    data:  {
      reportDraft: JSON.stringify(reportData),
      reportApprovedAt: null,
      reportEmailedAt: null,
      reportEmailError: null,
      status: "reviewed",
      tokensUsed: { increment: tokensUsed },
    },
  });
  if (!savedReport.count) { res.status(409).json({ error: "Report changed or delivery is in progress. Reload and review it first." }); return; }

  await audit({
    actorUserId: actor.id,
    action: "DISCOVERY_REPORT_GENERATED",
    entity: "DiscoveryIntake",
    entityId: intake.id,
    meta: { tokensUsed },
  });

  res.json({ ok: true, report: reportData, tokensUsed });
});

// ── Admin: edit a report draft before approval or delivery ───────────────────

const ReportEditBody = z.object({
  expectedReportDraft: z.string().min(1).max(200_000),
  report: ReportDraftSchema,
});

router.patch("/admin/discovery/:id/report", withUser, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const parsed = ReportEditBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Check the report fields and try again.", issues: parsed.error.flatten() });
    return;
  }

  const intake = await prisma.discoveryIntake.findUnique({
    where: { id: req.params.id as string },
    select: { reportDraft: true, reportEmailedAt: true, reportEmailSendingAt: true },
  });
  if (!intake) { res.status(404).json({ error: "Assessment not found." }); return; }
  if (intake.reportEmailSendingAt) { res.status(409).json({ error: "Report delivery is in progress. Wait for it to finish before editing." }); return; }
  if (intake.reportEmailedAt) { res.status(409).json({ error: "This report was already emailed. Generate a new report draft to create a new version." }); return; }
  if (!intake.reportDraft) { res.status(422).json({ error: "Generate a report draft first." }); return; }

  const saved = await prisma.discoveryIntake.updateMany({
    where: {
      id: req.params.id as string,
      reportDraft: parsed.data.expectedReportDraft,
      reportEmailedAt: null,
      reportEmailSendingAt: null,
    },
    data: {
      reportDraft: JSON.stringify(parsed.data.report),
      // Any edit invalidates the previous approval; Shea reviews it again.
      reportApprovedAt: null,
      reportEmailError: null,
      status: "reviewed",
    },
  });
  if (!saved.count) {
    res.status(409).json({ error: "The report changed while you were editing. Reload it and try again." });
    return;
  }

  await audit({
    actorUserId: actor.id,
    action: "DISCOVERY_REPORT_EDITED",
    entity: "DiscoveryIntake",
    entityId: req.params.id as string,
  });

  res.json({ ok: true, report: parsed.data.report });
});

// ── Admin: approve report (client can now see it after sign-in) ───────────────

router.post("/admin/discovery/:id/approve", withUser, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Not found." }); return; }
  if (!intake.reportDraft) { res.status(400).json({ error: "Generate a report draft first." }); return; }

  await prisma.discoveryIntake.update({
    where: { id: intake.id },
    data:  { reportApprovedAt: new Date(), status: intake.reportEmailedAt ? "report_sent" : "reviewed" },
  });

  if (intake.clientId) {
    const { draftPlaybookIfMissing } = await import("./playbook");
    draftPlaybookIfMissing(intake.clientId, intake.id).catch((err) => console.error("[playbook] draft failed", err));
  }

  await audit({
    actorUserId: actor.id,
    action: "DISCOVERY_REPORT_APPROVED",
    entity: "DiscoveryIntake",
    entityId: intake.id,
    meta: { contactEmail: intake.contactEmail },
  });

  res.json({ ok: true });
});

// ── Admin: manual link intake to an existing client ──────────────────────────

router.post("/admin/discovery/:id/email-report", withUser, requireAdmin, async (req, res) => {
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Assessment not found." }); return; }
  if (!intake.consentGiven || !intake.reportApprovedAt || !intake.reportDraft || !z.string().email().safeParse(intake.contactEmail).success) {
    res.status(422).json({ error: "A submitted assessment, valid email, and reviewed report are required." }); return;
  }
  if (intake.reportEmailedAt) { res.json({ ok: true, alreadySent: true }); return; }
  let message: string;
  try { message = reportEmailText(intake.reportDraft); } catch { res.status(422).json({ error: "Regenerate and review a valid report before sending." }); return; }
  const claim = await prisma.discoveryIntake.updateMany({ where: { id: intake.id, reportDraft: intake.reportDraft, reportApprovedAt: intake.reportApprovedAt, reportEmailedAt: null, reportEmailSendingAt: null }, data: { reportEmailSendingAt: new Date(), reportEmailError: null } });
  if (!claim.count) { res.status(409).json({ error: "Delivery is already in progress or needs reconciliation. Check the email provider before retrying." }); return; }
  const result = await sendAssessmentReport(intake.contactEmail!, message);
  // A provider failure can be ambiguous: retain the sending marker to avoid
  // duplicate reports until the operator checks the provider and releases it.
  await prisma.discoveryIntake.update({ where: { id: intake.id }, data: result.sent
    ? { reportEmailedAt: new Date(), reportEmailSendingAt: null, reportEmailError: null, status: "report_sent" }
    : { reportEmailError: result.error ?? "Delivery could not be confirmed." } });
  await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: result.sent ? "ASSESSMENT_EMAILED" : "ASSESSMENT_EMAIL_FAILED", entity: "DiscoveryIntake", entityId: intake.id });
  if (!result.sent) { res.status(502).json({ error: result.error }); return; }
  res.json({ ok: true });
});

router.post("/admin/discovery/:id/email-report/reconcile", withUser, requireAdmin, async (req, res) => {
  const body = z.object({ providerChecked: z.literal(true), delivered: z.boolean() }).safeParse(req.body);
  if (!body.success) { res.status(422).json({ error: "Check the provider and record whether delivery occurred." }); return; }
  const result = await prisma.discoveryIntake.updateMany({ where: { id: req.params.id as string, reportEmailSendingAt: { not: null }, reportEmailedAt: null }, data: {
    reportEmailSendingAt: null, reportEmailError: null, ...(body.data.delivered ? { reportEmailedAt: new Date(), status: "report_sent" } : {}),
  } });
  if (!result.count) { res.status(409).json({ error: "No uncertain delivery to reconcile. Reload the assessment." }); return; }
  await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: "ASSESSMENT_EMAIL_RECONCILED", entity: "DiscoveryIntake", entityId: req.params.id as string, meta: { delivered: body.data.delivered } });
  res.json({ ok: true });
});

router.post("/admin/discovery/:id/link-client", withUser, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const { clientId: targetClientId } = req.body as { clientId?: string };
  if (!targetClientId) { res.status(422).json({ error: "clientId is required." }); return; }

  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Intake not found." }); return; }
  if (intake.clientId && intake.clientId !== targetClientId) {
    res.status(409).json({error: "This intake is bound to its current client. Resolve the ownership conflict before issuing a new engagement."}); return;
  }

  const client = await prisma.client.findUnique({
    where: { id: targetClientId },
    include: { user: { select: { email: true, name: true } } },
  });
  if (!client) { res.status(404).json({ error: "Client not found." }); return; }

  const previousClientId = intake.clientId;
  const result = await prisma.discoveryIntake.updateMany({
    where: { id: intake.id, clientId: previousClientId },
    data: { clientId: targetClientId, status: "converted" },
  });

  if (!result.count) {res.status(409).json({error: "Intake ownership changed. Reload before linking."}); return;}

  await audit({
    actorUserId: actor.id,
    action: "DISCOVERY_MANUAL_LINK",
    entity: "DiscoveryIntake",
    entityId: intake.id,
    meta: {
      adminEmail: actor.email,
      targetClientId,
      targetClientEmail: client.user?.email ?? "—",
      previousClientId: previousClientId ?? null,
      reason: "manual admin override — email mismatch",
    },
  });

  res.json({
    ok: true,
    intakeId: intake.id,
    clientId: targetClientId,
    clientEmail: client.user?.email,
    clientName: client.user?.name,
  });
});

// ── Admin: convert intake to client ──────────────────────────────────────────

router.post("/admin/discovery/:id/convert", withUser, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Not found." }); return; }
  if (intake.clientId) {res.json({ok: true, clientId: intake.clientId}); return;}

  const answers: AnsweredQuestion[] = (() => {
    try { return JSON.parse(intake.answers) as AnsweredQuestion[]; } catch { return []; }
  })();

  const bizType = answers.find((a) => a.id === "business_type")?.answer ?? null;
  const teamSize = answers.find((a) => a.id === "team_size")?.answer ?? null;
  const suggestedTier = (() => {
    try {
      const rd = JSON.parse(intake.reportDraft ?? "{}") as { suggestedTier?: string };
      return rd.suggestedTier ?? "NONE";
    } catch { return "NONE"; }
  })();

  // Create user + client if email is known
  if (!intake.contactEmail) {
    res.status(400).json({ error: "No contact email on this intake. Update it first." });
    return;
  }

  // Find or create a User by email
  let user = await prisma.user.findUnique({ where: { email: intake.contactEmail } });
  if (!user) {
    user = await prisma.user.create({
      data: { email: intake.contactEmail, name: intake.contactName, role: "CLIENT" },
    });
  }

  let client = await prisma.client.findUnique({ where: { userId: user.id } });
  if (!client) {
    client = await prisma.client.create({
      data: {
        userId: user.id,
        industry: bizType,
        size: teamSize,
        tier: suggestedTier,
        status: "PROSPECT",
        areas: JSON.stringify(answers.filter((a) => a.category === "sales" || a.category === "operations").map((a) => a.category).slice(0, 3)),
        aiLevel: 1,
        helpStyle: answers.find((a) => a.id === "ai_comfort")?.answer?.toLowerCase().includes("comfortable") ? "guided" : "not_sure",
      },
    });
  }

  const result = await prisma.discoveryIntake.updateMany({
    where: { id: intake.id, clientId: null },
    data:  { clientId: client.id, status: "converted", expiresAt: new Date("2099-01-01") },
  });

  if (!result.count) {res.status(409).json({error: "Intake ownership changed. Reload before converting."}); return;}

  await audit({
    actorUserId: actor.id,
    action: "DISCOVERY_CONVERTED",
    entity: "DiscoveryIntake",
    entityId: intake.id,
    meta: { clientId: client.id, email: intake.contactEmail },
  });

  res.json({ ok: true, clientId: client.id, userId: user.id });
});

// ── Personal invite links ─────────────────────────────────────────────────────

import { randomBytes } from "crypto";

function makeInviteToken(): string {
  return randomBytes(12).toString("base64url");
}

const InviteBody = z.object({
  prefilledName:     z.string().max(100).optional(),
  prefilledEmail:    z.string().email().toLowerCase().optional(),
  prefilledCompany:  z.string().max(200).optional(),
  prefilledIndustry: z.string().max(100).optional(),
  contextNote:       z.string().max(1000).optional(),
  prospectId:        z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).optional(),
});

// Public: validate + return prefill data for an invite link
router.get("/discovery/invite/:token", async (req, res) => {
  const inv = await prisma.discoveryInvite.findUnique({
    where: { token: req.params.token as string },
    select: {
      id: true, prefilledName: true, prefilledEmail: true, prefilledCompany: true, prefilledIndustry: true,
      status: true, expiresAt: true, revokedAt: true,
    },
  });
  if (!inv) { res.status(404).json({ error: "Invite link not found." }); return; }
  if (inv.revokedAt || inv.status === "revoked") { res.status(410).json({ error: "This invite link has been revoked." }); return; }
  if (inv.expiresAt < new Date()) { res.status(410).json({ error: "This invite link has expired." }); return; }
  res.json({
    prefilledName: inv.prefilledName,
    prefilledEmail: inv.prefilledEmail,
    prefilledCompany: inv.prefilledCompany,
    prefilledIndustry: inv.prefilledIndustry,
    status: inv.status,
  });
});

// Public: update invite status as prospect progresses
router.patch("/discovery/invite/:token/status", async (req, res) => {
  const parsed = z.object({status: z.enum(["opened", "in_progress", "submitted"]),
    intakeId: z.string().max(100).optional()}).strict().safeParse(req.body);
  if (!parsed.success) {res.status(422).json({error: "Invalid status."}); return;}
  const inv = await prisma.discoveryInvite.findUnique({where: {token: String(req.params.token)}});
  if (!inv || inv.revokedAt || inv.expiresAt < new Date()) {res.status(404).json({error: "Invite not found."}); return;}
  if (parsed.data.status === "submitted") {
    const intake = parsed.data.intakeId && await prisma.discoveryIntake.findFirst({
      where: {id: parsed.data.intakeId, discoveryInviteId: inv.id, consentGiven: true}, select: {id: true},
    });
    if (!intake) {res.status(404).json({error: "The submitted assessment does not belong to this invitation."}); return;}
    const changed = await linkSubmittedInvite(inv.id, intake.id);
    if (!changed) {res.status(409).json({error: "The invitation has already been used."}); return;}
  } else {
    const prior = parsed.data.status === "opened" ? ["created", "opened"] : ["created", "opened", "in_progress"];
    await prisma.discoveryInvite.updateMany({where: {id: inv.id, revokedAt: null, status: {in: prior}}, data: {status: parsed.data.status}});
  }
  res.json({ ok: true });
});

// Admin: create invite
router.post("/admin/discovery/invite", withUser, requireAdmin, async (req, res) => {
  const parsed = InviteBody.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed.", issues: parsed.error.flatten() }); return; }
  if (parsed.data.prospectId && !await prisma.atgProspect.findFirst({
    where: {id: parsed.data.prospectId, status: {in: ["QUALIFIED", "DRAFT_READY", "APPROVED", "CONTACTED", "REPLIED", "BOOKED"]}},
    select: {id: true},
  })) {res.status(422).json({error: "Select a qualified, non-suppressed prospect."}); return;}
  const token = makeInviteToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  const inv = await prisma.discoveryInvite.create({
    data: { token, expiresAt, ...parsed.data },
  });
  res.status(201).json({ ...inv, link: `/intake/i/${token}` });
});

// Admin: list invites
router.get("/admin/discovery/invites", withUser, requireAdmin, async (_req, res) => {
  const invites = await prisma.discoveryInvite.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json(invites.map((inv) => ({ ...inv, link: `/intake/i/${inv.token}` })));
});

// Admin: revoke invite
router.delete("/admin/discovery/invites/:id", withUser, requireAdmin, async (req, res) => {
  await prisma.discoveryInvite.update({
    where: { id: req.params.id as string },
    data: { revokedAt: new Date(), status: "revoked" },
  });
  res.json({ ok: true });
});

// Admin-only fit-call record, linked to the already submitted intake.
// Saving drafts never publishes content or changes a prospect's tier.
router.get("/admin/discovery/:id/fit-call", withUser, requireAdmin, async (req, res) => {
  res.setHeader("Cache-Control","private, no-store");
  const intake=await prisma.discoveryIntake.findUnique({
    where:{id:req.params.id as string},select:{id:true,answers:true,consentGiven:true},
  });
  if(!intake){res.status(404).json({error:"Intake not found."});return;}
  const record=await prisma.fitCallOutcome.findUnique({where:{discoveryIntakeId:intake.id}});
  res.json({
    intakeId:intake.id,
    status:record?.status??"draft",
    revision:record?.revision??0,
    answers:parseFitCallAnswers(record?.answersJson),
    discoveryTracks, secondaryDiscovery:readSecondaryDiscovery(record?.answersJson),
    completedAt:record?.completedAt?.toISOString()??null,
    agenda:fitCallAgenda(intake.answers,parseFitCallAnswers(record?.answersJson)),
  });
});

router.get("/admin/discovery/:id/fit-call/revisions/:revision",withUser,requireAdmin,async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  const revision=z.coerce.number().int().positive().safeParse(req.params.revision);
  if(!revision.success){res.status(422).json({error:"Invalid revision."});return;}
  const row=await prisma.fitCallRevision.findFirst({where:{fitCall:{discoveryIntakeId:String(req.params.id)},revision:revision.data}});
  if(!row){res.status(404).json({error:"This fit-call revision is unavailable."});return;}
  res.json({revision:row.revision,status:row.status,recordedAt:row.recordedAt,answers:parseFitCallAnswers(row.answersJson),
    secondaryDiscovery:readSecondaryDiscovery(row.answersJson)});
});
router.put("/admin/discovery/:id/fit-call", withUser, requireAdmin, async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  const parsed=FitCallSave.safeParse(req.body);
  if(!parsed.success){res.status(422).json({error:"Invalid fit-call answers."});return;}
  const intake=await prisma.discoveryIntake.findUnique({
    where:{id:req.params.id as string},select:{id:true,consentGiven:true,answers:true},
  });
  if(!intake){res.status(404).json({error:"Intake not found."});return;}
  if(!intake.consentGiven){res.status(409).json({error:"Fit-call notes require a consented assessment."});return;}
  const missing=fitCallMissing(parsed.data.answers);
  if(parsed.data.status==="completed"&&missing.length){
    res.status(422).json({error:"Complete the required fit-call fields.",missing});return;
  }
  const existing=await prisma.fitCallOutcome.findUnique({where:{discoveryIntakeId:intake.id}});
  if((existing?.revision??0)!==parsed.data.expectedRevision){
    res.status(409).json({error:"Fit call was changed. Reload before saving."});return;
  }
  if(existing?.status==="completed"&&parsed.data.status!=="draft"){
    res.status(409).json({error:"Reopen the completed fit call as a new draft revision before changing answers."});return;
  }
  const approved=await prisma.discoveryProposal.findUnique({where:{discoveryIntakeId:intake.id},select:{status:true}});
  if(approved&&approved.status!=="draft"){
    res.status(409).json({error:"Proposal is already approved. Do not change its source record."});return;
  }
  const secondaryDiscovery = parsed.data.secondaryDiscovery ?? readSecondaryDiscovery(existing?.answersJson);
  const data={answersJson:JSON.stringify({...parsed.data.answers,secondaryDiscovery}),status:parsed.data.status,
    completedAt:parsed.data.status==="completed"?new Date():null};
  const actor=(req as AuthedRequest).atgUser!;
  const updated=await prisma.$transaction(async db=>{
    const approvedNow=await db.discoveryProposal.findUnique({where:{discoveryIntakeId:intake.id},select:{status:true}});
    if(approvedNow && approvedNow.status!=="draft") return null;
    if(existing){
      const changed=await db.fitCallOutcome.updateMany({where:{id:existing.id,revision:existing.revision},
        data:{...data,revision:{increment:1}}});
      if(changed.count!==1) return null;
      await db.fitCallRevision.createMany({data:[{fitCallId:existing.id,revision:existing.revision,
        status:existing.status,answersJson:existing.answersJson,recordedAt:existing.updatedAt}],skipDuplicates:true});
    }
    const next=existing ? await db.fitCallOutcome.findUniqueOrThrow({where:{id:existing.id}}) :
      await db.fitCallOutcome.create({data:{discoveryIntakeId:intake.id,...data,revision:1}});
    await db.fitCallRevision.create({data:{fitCallId:next.id,revision:next.revision,answersJson:next.answersJson,
      status:next.status,recordedAt:next.updatedAt,actorUserId:actor.id}});
    return next;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}).catch(error=>{
    if(error instanceof Prisma.PrismaClientKnownRequestError && ["P2002","P2034"].includes(error.code)) return null;
    throw error;
  });
  if(!updated){res.status(409).json({error:"Fit call or proposal changed. Reload before saving."});return;}
  await audit({actorUserId:actor.id,action:updated.status==="completed"?"FIT_CALL_COMPLETED":"FIT_CALL_DRAFT_SAVED",
    entity:"DiscoveryIntake",entityId:intake.id,meta:{revision:updated.revision},ip:req.ip});
  res.json({agenda:fitCallAgenda(intake.answers,parseFitCallAnswers(updated.answersJson)),status:updated.status,revision:updated.revision,
    answers:parseFitCallAnswers(updated.answersJson), secondaryDiscovery:readSecondaryDiscovery(updated.answersJson),
    completedAt:updated.completedAt?.toISOString()??null});
});

// ── Proposal ──────────────────────────────────────────────────────────────────

const ProposalPatch = z.object({
  reviewSummary:   z.string().max(10000).optional(),
  execSummary:     z.string().max(10000).optional(),
  understanding:   z.string().max(10000).optional(),
  scope:           z.string().max(10000).optional(),
  howWeConnect:    z.string().max(10000).optional(),
  milestones:      z.string().max(10000).optional(),
  quote:           quoteSchema.optional(),
  acceptanceClause:z.string().max(5000).optional(),
  expectedUpdatedAt:z.string().datetime(),
}).strict();

// Admin: generate proposal draft using Grok
router.post("/admin/discovery/:id/proposal", withUser, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  if (!intake) { res.status(404).json({ error: "Intake not found." }); return; }
  if(!intake.consentGiven){res.status(409).json({error:"Proposal requires a consented intake."});return;}
  const oldProposal=await prisma.discoveryProposal.findUnique({where:{discoveryIntakeId:intake.id}});
  if(oldProposal&&oldProposal.status!=="draft"){
    res.status(409).json({error:"Approved proposals are immutable. Create a new intake/proposal revision instead."});return;
  }
  const fitCall=await prisma.fitCallOutcome.findUnique({where:{discoveryIntakeId:intake.id}});
  if(!fitCall||fitCall.status!=="completed"){
    res.status(409).json({error:"Complete the structured 20-minute fit call before generating a proposal."});return;
  }

  // Also load the existing report draft if available
  const answers: AnsweredQuestion[] = (() => {
    try { return JSON.parse(intake.answers) as AnsweredQuestion[]; } catch { return []; }
  })();
  const reportDraft: Record<string, unknown> = (() => {
    try { return intake.reportDraft ? JSON.parse(intake.reportDraft) as Record<string, unknown> : {}; } catch { return {}; }
  })();

  // Derive proposal content from report draft + LLM call
  const proposalContent = await generateProposalDraft(answers, reportDraft, intake.contactName ?? "Prospect", {
    decisionAuthority: intake.decisionAuthority ?? null,
    approverName:      intake.approverName ?? null,
    approverEmail:     intake.approverEmail ?? null,
    approverRole:      intake.approverRole ?? null,
  }, fitCall?parseFitCallAnswers(fitCall.answersJson):undefined);
  const { tokensUsed, ...content } = proposalContent;

  const proposalData = {...content, fitCallRevision: fitCall.revision};
  if (oldProposal && savedQuote(oldProposal.investment)) proposalData.investment = oldProposal.investment;
  let proposal;
  if(oldProposal){
    const updated=await prisma.discoveryProposal.updateMany({
      where:{id:oldProposal.id,status:"draft",updatedAt:oldProposal.updatedAt},
      data:proposalData,
    });
    if(updated.count!==1){res.status(409).json({error:"Proposal changed while generating. Reload before retrying."});return;}
    proposal=await prisma.discoveryProposal.findUniqueOrThrow({where:{id:oldProposal.id}});
  }else{
    try{proposal=await prisma.discoveryProposal.create({data:{discoveryIntakeId:intake.id,...proposalData}});}
    catch{res.status(409).json({error:"Another proposal was created. Reload before editing."});return;}
  }

  await prisma.discoveryIntake.update({
    where: { id: intake.id },
    data: { tokensUsed: { increment: tokensUsed } },
  });

  await audit({
    actorUserId: actor.id,
    action: "PROPOSAL_GENERATED",
    entity: "DiscoveryIntake",
    entityId: intake.id,
    meta: { tokensUsed },
  });

  res.json({ ok: true, proposal });
});

// Admin: edit proposal
router.patch("/admin/discovery/:id/proposal", withUser, requireAdmin, async (req, res) => {
  const parsed = ProposalPatch.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed.", issues: parsed.error.flatten() }); return; }
  const proposal = await prisma.discoveryProposal.findUnique({ where: { discoveryIntakeId: req.params.id as string } });
  if (!proposal) { res.status(404).json({ error: "No proposal draft. Generate one first." }); return; }
  if(proposal.status!=="draft"){res.status(409).json({error:"Approved proposals cannot be edited."});return;}
  if(proposal.updatedAt.toISOString()!==parsed.data.expectedUpdatedAt){
    res.status(409).json({error:"Proposal changed since you opened it. Reload before editing."});return;
  }
  const {expectedUpdatedAt,quote,...draftFields}=parsed.data;
  const changes = quote ? {...draftFields, investment: JSON.stringify(reviewedInvestment(quote))} : draftFields;
  const update=await prisma.discoveryProposal.updateMany({
    where:{id:proposal.id,status:"draft",updatedAt:proposal.updatedAt},
    data:changes,
  });
  if(update.count!==1){res.status(409).json({error:"Proposal was changed concurrently. Reload."});return;}
  res.json(await prisma.discoveryProposal.findUniqueOrThrow({where:{id:proposal.id}}));
});

// Admin: get proposal
router.get("/admin/discovery/:id/proposal", withUser, requireAdmin, async (req, res) => {
  const proposal = await prisma.discoveryProposal.findUnique({ where: { discoveryIntakeId: req.params.id as string } });
  if (!proposal) { res.status(404).json({ error: "No proposal yet." }); return; }
  res.json(proposal);
});

router.get("/admin/discovery/:id/proposal/binding-options", withUser, requireAdmin, async (req, res) => {
  if ((req as AuthedRequest).atgUser?.isImpersonating) { res.sendStatus(403); return; }
  res.set("Cache-Control", "private, no-store");
  const intake = await prisma.discoveryIntake.findUnique({where: {id: String(req.params.id)}, select: {clientId: true}});
  if (!intake) { res.sendStatus(404); return; }
  if (!intake.clientId) { res.json({measurement: null, sla: null, opportunities: []}); return; }
  const result = await commercialReviewSources(prisma, {clientId: intake.clientId, workspace: String(req.params.id)});
  const proposal=await prisma.discoveryProposal.findUnique({where:{discoveryIntakeId:String(req.params.id)}});
  const transfer=result.transfer && JSON.parse(result.transfer.content);
  const version=proposal && transfer?.proposalId===proposal.id && transfer.investmentDigest===digestOf(proposal.investment) ? result.transfer?.version : undefined;
  const estimate=version && await prisma.engagementRevision.findFirst({where:{workspace:String(req.params.id),clientId:intake.clientId,kind:"estimate",period:"",version}});
  const milestones=proposal ? proposalDeliveryPlan(proposal.milestones,proposal.scope,parseFitCallAnswers(null)).milestones : [];
  res.json({
    milestones:milestones.map(({sequence,title})=>({sequence,title})),
    workstreams:estimate ? SavedEstimate.parse(JSON.parse(estimate.content)).input.workstreams.filter(row=>row.workstreamId)
      .map(row=>({id:row.workstreamId,label:row.label,version})) : [],
    measurement: result.measurement && {version: result.measurement.version, title: MeasurementPlan.parse(JSON.parse(result.measurement.content)).title},
    sla: result.sla && {version: result.sla.version, status: result.sla.status},
    opportunities: result.opportunities.map(row => ({reference: row.period, version: row.version,
      title: OpportunityReview.parse(JSON.parse(row.content)).title})),
  });
});

// Admin: approve proposal
export function createProposalApprovalRouter(resolve: RequestHandler = withUser) {
const approval = Router();
approval.post("/admin/discovery/:id/proposal/approve", resolve, requireAdmin, async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  if (actor.isImpersonating) { res.sendStatus(403); return; }
  const selection = ContractSelection.safeParse(req.body);
  if (!selection.success) { res.status(422).json({error: "Select an approved measurement plan and review the SLA selection before approving."}); return; }
  const input = selection.data;
  const workspace = String(req.params.id);
  const outcome = await prisma.$transaction(async db => {
    const proposal = await db.discoveryProposal.findUnique({where: {discoveryIntakeId: workspace}});
    if (!proposal) return "missing";
    if (proposal.status !== "draft" || proposal.updatedAt.toISOString() !== input.expectedUpdatedAt) return "stale";
    const intake = await db.discoveryIntake.findUnique({where: {id: workspace}, select: {clientId: true}});
    if (!intake?.clientId) return "unlinked";
    const scope = {clientId: intake.clientId, workspace};
    await lockClientGovernance(db, scope.clientId);
    const fitCall = await db.fitCallOutcome.findUnique({where: {discoveryIntakeId: workspace}});
    if (!fitCall || fitCall.status !== "completed" || fitCall.revision !== proposal.fitCallRevision) return "fitcall";
    const deliveryPlan = proposalDeliveryPlan(proposal.milestones, proposal.scope, parseFitCallAnswers(fitCall.answersJson));
    if (!proposal.scope.trim() || !deliveryPlan.milestones.length || !savedQuote(proposal.investment)
      || !proposal.acceptanceClause.trim() || !/authoriz/i.test(proposal.acceptanceClause)) return "scope";

    const sources = await commercialReviewSources(db, scope);
    if (sources.measurement?.version !== input.measurementVersion ||
      (input.slaVersion !== null && sources.sla?.version !== input.slaVersion)) return "revision";
    if (sources.sla && input.slaVersion === null) return "sla";
    const slaTerms=sources.sla && SlaInput.parse(JSON.parse(sources.sla.content));
    if(slaTerms && slaTerms.additionalHourlyCents!==input.additionalHourlyCents)return "rate";
    if (new Set(input.opportunityRefs.map(ref => ref.reference)).size !== input.opportunityRefs.length) return "revision";
    if (input.opportunityRefs.length) {
      const context = await db.businessContextVersion.findFirst({where: {clientId: scope.clientId}, orderBy: {version: "desc"}});
      const profile = context ? JSON.parse(context.content) : emptyBusinessContext(scope.clientId);
      for (const ref of input.opportunityRefs) {
        const row = sources.opportunities.find(item => item.period === ref.reference && item.version === ref.version);
        if (!row) return "revision";
        const serviceId = OpportunityReview.parse(JSON.parse(row.content)).scores.serviceId;
        if (governanceReview(profile, scope.clientId, serviceId).status !== "cleared") return "governance";
      }
    }

    const approvedAt = new Date();
    const transfer = sources.transfer ? JSON.parse(sources.transfer.content) : null;
    const estimateVersion = sources.transfer && transfer?.proposalId === proposal.id &&
      transfer.investmentDigest === digestOf(proposal.investment) ? sources.transfer.version : null;
    const linkedMilestones=new Map<number,{workstreamId:string;estimateVersion:number;label:string;specification?:{id:string;version:1}}>();
    if(input.milestoneLinks.length && (!estimateVersion || new Set(input.milestoneLinks.map(link=>link.sequence)).size!==input.milestoneLinks.length)) return "revision";
    if (estimateVersion) {
      const estimate = await db.engagementRevision.findFirst({where: {...scope, kind: "estimate", period: "", version: estimateVersion}});
      if (!estimate || SavedEstimate.parse(JSON.parse(estimate.content)).input.additionalHourlyCents !== input.additionalHourlyCents) return "rate";
      const pricedInput=SavedEstimate.parse(JSON.parse(estimate.content)).input;
      if(slaTerms && ((pricedInput.slaCoverage.trim() && pricedInput.slaCoverage.trim()!==slaTerms.coverage.trim()) ||
        (pricedInput.engagement!=="project" && slaTerms.includedHours>priceEngagement(pricedInput).monthly.includedHours))) return "coverage";
      const rows=pricedInput.workstreams;
      for(const link of input.milestoneLinks){
        const row=rows.find(item=>item.workstreamId===link.workstreamId);
        if(link.estimateVersion!==estimateVersion || !row || !deliveryPlan.milestones.some(item=>item.sequence===link.sequence)) return "revision";
        linkedMilestones.set(link.sequence,{workstreamId:link.workstreamId,estimateVersion,label:row.label,specification:row.specification});
        if(row.opportunity && !input.opportunityRefs.some(ref=>ref.reference===row.opportunity?.reference && ref.version===row.opportunity.version)) return "revision";
      }
    }
    const acceptedPlan={...deliveryPlan,milestones:deliveryPlan.milestones.map(item=>({...item,estimateWorkstream:linkedMilestones.get(item.sequence)}))};
    const binding = newContractBinding({proposalId: proposal.id, approvedAt: approvedAt.toISOString(),
      statementOfWorkDigest: digestOf({scope: proposal.scope, milestones: acceptedPlan.milestones,
        investment: proposal.investment, acceptanceClause: proposal.acceptanceClause}),
      measurementVersion: input.measurementVersion, slaVersion: input.slaVersion,
      additionalHourlyCents: input.additionalHourlyCents, estimateVersion,
      milestoneLinks:input.milestoneLinks, opportunities: input.opportunityRefs,
    });
    const result = await db.discoveryProposal.updateMany({
      where: {id: proposal.id, status: "draft", updatedAt: proposal.updatedAt},
      data: {status: "approved", approvedAt, deliveryPlanJson: JSON.stringify(acceptedPlan)},
    });
    if (!result.count) return "stale";
    await db.engagementRevision.create({data: {...scope, kind: "contract-binding", period: "", version: 1, status: "internal",
      content: JSON.stringify(binding), actorUserId: actor.id}});
    return db.discoveryProposal.findUniqueOrThrow({where: {id: proposal.id}});
  }).catch(error => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return "stale" as const;
    throw error;
  });
  if (typeof outcome === "string") {
    const messages = {
      missing: "No proposal to approve.",
      unlinked: "Link this intake to a client before preparing the engagement measurement plan.",
      stale: "The proposal changed. Reload and review before approval.",
      fitcall: "Complete the fit call and regenerate the proposal before approval.",
      rate: "The additional-work rate must match the bound estimate and SLA.",
      coverage: "Reconcile the SLA coverage and included hours with the transferred estimate.",
      scope: "Review scope, milestones, balanced USD quote and authorized acceptance language before approving.",
      revision: "The selected engagement revisions changed. Load and review the current versions.",
      sla: "An SLA review copy is available. Select its current revision before approving.",
      governance: "A selected opportunity requires governance clearance before inclusion in the proposal.",
    };
    res.status(outcome === "missing" ? 404 : outcome === "scope" ? 422 : 409).json({error: messages[outcome]});
    return;
  }
  await audit({
    actorUserId: actor.id, action: "PROPOSAL_APPROVED", entity: "DiscoveryIntake",
    entityId: req.params.id as string, meta: { clientVisible: true },
  });
  res.json({ ok: true, proposal: outcome });
});

return approval;
}
router.use(createProposalApprovalRouter());

// Internal delivery contract is created only from an approved proposal snapshot.
router.get("/admin/discovery/:id/delivery-contract", withUser, requireAdmin, async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  const proposal=await prisma.discoveryProposal.findUnique({
    where:{discoveryIntakeId:req.params.id as string},
    select:{id:true,investment:true,status:true,approvedAt:true,deliveryPlanJson:true,acceptedAt:true,fitCallRevision:true,updatedAt:true},
  });
  if(!proposal||!proposal.approvedAt||proposal.status==="draft"){
    res.status(404).json({error:"An approved proposal is required before delivery planning."});return;
  }
  try {
    const contract:unknown=JSON.parse(proposal.deliveryPlanJson);
    if(!contract||typeof contract!=="object"||Array.isArray(contract)||
      !("milestones" in contract)||!Array.isArray((contract as {milestones:unknown}).milestones)){
      res.status(404).json({error:"This legacy approved proposal has no delivery snapshot. Its approval was preserved."});return;
    }
    const quote = proposal.acceptedAt ? savedQuote(proposal.investment) : null;
    const showTestPayments = !!quote && testPaymentsEnabled();
    const payments = showTestPayments ? await prisma.quoteInstallment.findMany({
      where:{proposalId:proposal.id}, select:{stage:true,paidAt:true,refundedCents:true},
    }) : [];
    const kickoff = quote ? {
      workstreams:quote.workstreams,
      installments:quote.installments.map((item,stage)=>{
        const payment=payments.find(row=>row.stage===stage);
        const testStatus = !showTestPayments ? null : payment?.refundedCents ? "Refund recorded" : payment?.paidAt ? "Paid" : "Unpaid";
        return {...item,testStatus};
      }),
    } : null;
    res.json({contract,kickoff,acceptedAt:proposal.acceptedAt?.toISOString()??null,
      fitCallRevision:proposal.fitCallRevision,approvedProposalUpdatedAt:proposal.updatedAt.toISOString()});
  } catch {res.status(500).json({error:"Approved delivery snapshot is unavailable."});}
});

// Google Docs export is never automatic, never customer-shared and disabled by default.
router.get("/admin/discovery/:id/proposal/google-doc",withUser,requireAdmin,async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  const proposal=await prisma.discoveryProposal.findUnique({
    where:{discoveryIntakeId:req.params.id as string},
    select:{approvedAt:true,status:true,googleDocId:true,googleDocExportState:true,googleDocExportedAt:true},
  });
  if(!proposal){res.status(404).json({error:"Proposal not found."});return;}
  const docId=proposal.googleDocId;
  res.json({enabled:process.env.ATG_ENABLE_PROPOSAL_DOCS_EXPORT==="true",
    eligible:!!proposal.approvedAt&&proposal.status!=="draft",
    state:proposal.googleDocExportState,
    docUrl:docId&&proposal.googleDocExportState==="ready"?
      `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit`:null,
    exportedAt:proposal.googleDocExportedAt?.toISOString()??null});
});

router.post("/admin/discovery/:id/proposal/google-doc",withUser,requireAdmin,async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  if(process.env.ATG_ENABLE_PROPOSAL_DOCS_EXPORT!=="true"){
    res.status(409).json({error:"ATG Google Docs exports are disabled until approved connector write testing."});return;
  }
  const proposal=await prisma.discoveryProposal.findUnique({
    where:{discoveryIntakeId:req.params.id as string},
  });
  if(!proposal||!proposal.approvedAt||proposal.status==="draft"){
    res.status(409).json({error:"An approved proposal is required for Google Docs export."});return;
  }
  if(proposal.googleDocExportState!=="none"){
    res.status(409).json({error:"Proposal document export already exists or needs operator reconciliation."});return;
  }
  const intake=await prisma.discoveryIntake.findUnique({
    where:{id:proposal.discoveryIntakeId},select:{answers:true,contactName:true},
  });
  if(!intake){res.status(404).json({error:"Assessment not found."});return;}
  const answers:AnsweredQuestion[]=(()=>{
    try{const parsed:unknown=JSON.parse(intake.answers);return Array.isArray(parsed)?parsed as AnsweredQuestion[]:[];}
    catch{return [];}
  })();
  const company=answers.find(a=>a.id==="company_name")?.answer||intake.contactName||"Client";
  const claimed=await prisma.discoveryProposal.updateMany({
    where:{id:proposal.id,googleDocExportState:"none",updatedAt:proposal.updatedAt},
    data:{googleDocExportState:"creating"},
  });
  if(claimed.count!==1){res.status(409).json({error:"Document export is already running. Refresh status."});return;}
  try{
    const doc=await createATGProposalDoc({
      proposal,company,
      folderId:process.env.ATG_PROPOSALS_DRIVE_FOLDER_ID,
      onCreated:async id=>{
        await prisma.discoveryProposal.update({
          where:{id:proposal.id},data:{googleDocId:id},
        });
      },
    });
    const updated=await prisma.discoveryProposal.update({
      where:{id:proposal.id},
      data:{googleDocExportState:"ready",googleDocExportedAt:new Date()},
    });
    await audit({actorUserId:(req as AuthedRequest).atgUser!.id,
      action:"PROPOSAL_DOC_EXPORTED",entity:"DiscoveryProposal",entityId:proposal.id,
      meta:{status:updated.googleDocExportState},ip:req.ip});
    res.json({ok:true,state:"ready",url:doc.url});
  }catch{
    await prisma.discoveryProposal.update({
      where:{id:proposal.id},data:{googleDocExportState:"error"},
    }).catch(()=>null);
    res.status(502).json({error:"Google Docs export could not be completed. Inspect the export state before retrying; an unshared document may already exist."});
  }
});

// Admin: export proposal as branded print-ready HTML
router.get("/admin/discovery/:id/proposal.html", withUser, requireAdmin, async (req, res) => {
  const intake = await prisma.discoveryIntake.findUnique({ where: { id: req.params.id as string } });
  const proposal = await prisma.discoveryProposal.findUnique({ where: { discoveryIntakeId: req.params.id as string } });
  if (!intake || !proposal) { res.status(404).send("Proposal not found."); return; }

  const answers: AnsweredQuestion[] = (() => {
    try { return JSON.parse(intake.answers) as AnsweredQuestion[]; } catch { return []; }
  })();
  const milestones: { label: string; description: string }[] = (() => {
    try { return JSON.parse(proposal.milestones) as { label: string; description: string }[]; } catch { return []; }
  })();
  const investment = parseInvestment(proposal.investment);

  const companyName = answers.find((a) => a.id === "company_name")?.answer ?? intake.contactName ?? "Your Company";
  const html = renderProposalHTML({
    intake,
    proposal,
    milestones,
    investment,
    companyName,
    authority: {
      decisionAuthority: intake.decisionAuthority,
      approverName: intake.approverName,
      approverEmail: intake.approverEmail,
      approverRole: intake.approverRole,
    },
  });
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.send(html);
});

// ── Proposal generation (Grok) ────────────────────────────────────────────────

interface ProposalContent {
  reviewSummary: string;
  execSummary: string;
  understanding: string;
  scope: string;
  howWeConnect: string;
  milestones: string;
  investment: string;
  acceptanceClause: string;
  tokensUsed: number;
}

interface AuthorityContext {
  decisionAuthority: string | null;
  approverName: string | null;
  approverEmail: string | null;
  approverRole: string | null;
}

export async function generateProposalDraft(
  answers: AnsweredQuestion[],
  reportDraft: Record<string, unknown>,
  contactName: string,
  authority?: AuthorityContext,
  fitCallAnswers?: FitCallAnswersType,
): Promise<ProposalContent> {
  const fallback = buildFallbackProposal(answers, reportDraft, contactName, authority);
  const fitCallContext=fitCallAnswers?fitCallPromptContext(fitCallAnswers):"";
  const confirmedScope=fitCallAnswers?[
    "Confirmed fit-call scope checkpoints:",
    "- First pilot: "+fitCallAnswers.pilot,
    "- Acceptance criterion: "+fitCallAnswers.successMetric,
    fitCallAnswers.clientDependencies?"- Client responsibilities: "+fitCallAnswers.clientDependencies:"",
    fitCallAnswers.exclusions?"- Explicit exclusions: "+fitCallAnswers.exclusions:"",
  ].filter(Boolean).join("\n"):"";
  if(confirmedScope){
    fallback.reviewSummary+="\nFit-call scope checkpoints included. Review dependencies and commercial terms.";
    fallback.scope+="\n\n"+confirmedScope;
  }
  if(!isAiEnabled())return {...fallback,tokensUsed:0};
  const { getGrokClient: grokClient, GROK_MODEL: grokModel, logFallback: logFall } = await import("../lib/grokClient");
  const llm = grokClient();
  if (!llm) { logFall("proposal", "no_api_key"); return { ...fallback, tokensUsed: 0 }; }
  const qaSummary = answers.slice(0, 20).map((a) => `[${a.category}] ${a.question}\n→ ${a.answer}`).join("\n\n");
  const reportSummary = reportDraft.summary ? `\n\nReport summary: ${reportDraft.summary}` : "";

  // Authority context for the prompt
  const authorityNote = authority ? (() => {
    if (authority.decisionAuthority === "full") {
      return `\nDecision authority: ${contactName} has full authority to approve and grant account access.`;
    } else if (authority.decisionAuthority === "partial") {
      return `\nDecision authority: PARTIAL — ${contactName} can approve some systems but not all. Approver: ${authority.approverName ?? "TBC"} (${authority.approverRole ?? "—"}). The scope and signature block must note that company-system access requires the approver's sign-off.`;
    } else if (authority.decisionAuthority === "none") {
      return `\nDecision authority: NONE — final approval is with ${authority.approverName ?? "someone else"} (${authority.approverRole ?? "—"}). The signature block should be for the approver, not ${contactName}. All scope items requiring system access need the approver's sign-off.`;
    }
    return "";
  })() : "";

  // Self-attestation clause (always required)
  const selfAttestationNote = `The acceptanceClause MUST end with: 'By signing, you confirm you are authorized to approve this engagement and to grant ATG access to the accounts listed.'`;

  const prompt = `Write an ATG Consulting proposal for ${contactName}. Base it on the following intake answers.${reportSummary}${authorityNote}

Intake answers:
${qaSummary}

${fitCallContext.trim()? "Structured fit-call facts for scope drafting (do not disclose internal process notes in the final document):\\n"+fitCallContext : "No completed fit-call outcome is recorded. Flag unresolved scope."}

Pricing and payment schedules are entered by the consultant. Omit all prices, session packages and recurring offers.

${selfAttestationNote}

Return ONLY valid JSON:
{
  "reviewSummary": "2-3 sentence internal review note for Shea (not in the client PDF). Include a note about the decision authority level and any approver details.",
  "execSummary": "2-3 paragraph executive summary for the client",
  "understanding": "Paragraph describing ATG's understanding of the client's situation and challenges",
  "scope": "Bullet-list description of what ATG will build and deliver. If authority is partial or none, include a note: 'Items marked ⚠ require sign-off from [approver name/role] before access can be granted.'",
  "howWeConnect": "Brief description of how the workflows connect to the client's existing tools",
  "milestones": "[{\\"label\\": \\"Week 1\\", \\"description\\": \\"...\\"}]",

  "acceptanceClause": "Acceptance clause ending with the required self-attestation."
}
Keep it professional, plain English, no invented stats or outcomes.`;

  try {
    const completion = await llm.chat.completions.create({
      model: grokModel,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 2500,
      temperature: 0.5,
      response_format: { type: "json_object" },
    });
    const raw = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as Partial<ProposalContent>;
    return {
      reviewSummary:   raw.reviewSummary   ?? fallback.reviewSummary,
      execSummary:     raw.execSummary     ?? fallback.execSummary,
      understanding:   raw.understanding   ?? fallback.understanding,
      scope:           typeof raw.scope==="string"&&raw.scope.trim() ? raw.scope+(confirmedScope?"\n\n"+confirmedScope:"") : fallback.scope,
      howWeConnect:    raw.howWeConnect    ?? fallback.howWeConnect,
      milestones:      typeof raw.milestones === "string" ? raw.milestones : JSON.stringify(raw.milestones ?? []),
      investment:      fallback.investment,
      acceptanceClause:raw.acceptanceClause ?? fallback.acceptanceClause,
      tokensUsed:      completion.usage?.total_tokens ?? 0,
    };
  } catch {
    return { ...fallback, tokensUsed: 0 };
  }
}

function buildFallbackProposal(answers: AnsweredQuestion[], reportDraft: Record<string, unknown>, contactName: string, authority?: AuthorityContext): Omit<ProposalContent, "tokensUsed"> {
  const company = answers.find((a) => a.id === "company_name")?.answer ?? "your company";
  const problems = answers.find((a) => a.id === "top_problems")?.answer ?? "the challenges discussed";

  // Authority-aware scope and acceptance
  const authorityNote = (() => {
    if (!authority) return "";
    if (authority.decisionAuthority === "partial") {
      return `\n- ⚠ Items requiring company-system access need sign-off from ${authority.approverName ?? "the approver"} (${authority.approverRole ?? "—"}) before work begins`;
    }
    if (authority.decisionAuthority === "none") {
      return `\n- ⚠ All scope items require final approval from ${authority.approverName ?? "the designated approver"} (${authority.approverRole ?? "—"})`;
    }
    return "";
  })();

  const reviewNote = (() => {
    if (!authority?.decisionAuthority || authority.decisionAuthority === "full") {
      return `Draft proposal for ${contactName} at ${company}. Review and edit before approving.`;
    }
    return `Draft proposal for ${contactName} at ${company}. ⚠ Decision authority is ${authority.decisionAuthority?.toUpperCase()}. Approver: ${authority.approverName ?? "TBC"} (${authority.approverRole ?? "—"}, ${authority.approverEmail ?? "no email"}). The signature block and scope must reflect this.`;
  })();

  // Self-attestation always included (required for all proposals)
  const selfAttestation = "By signing, you confirm you are authorized to approve this engagement and to grant ATG access to the accounts listed.";

  return {
    reviewSummary: reviewNote,
    execSummary: `ATG Consulting is pleased to present this proposal for ${company}. Based on our discovery conversation, we understand that ${problems}. This proposal outlines how we'll address these challenges with a structured, approval-first AI workflow approach.`,
    understanding: `${company} is looking to reduce the time and effort spent on ${problems}. Your team currently handles these manually, and there is a clear opportunity to bring structure, consistency, and efficiency through well-designed AI workflows installed in your own AI platform.`,
    scope: `- ${typeof reportDraft.proposalScope === "string" && reportDraft.proposalScope.trim() ? reportDraft.proposalScope : "Confirm the deliverables and exclusions from the fit call."}${authorityNote}`,
    howWeConnect: `All workflows run inside your own AI platform and connect to the tools you already use — email, calendar, CRM. ATG never accesses your accounts directly; you grant access through your own admin console when needed, and you can revoke it at any time.`,
    milestones: JSON.stringify([
      { label: "Scope confirmation", description: "Confirm agreed deliverables, dependencies, ownership and timing" },
      { label: "Delivery review", description: "Review agreed deliverables against the written acceptance criteria" },
      { label: "Handoff", description: "Document the approved handoff and any separately scoped follow-up" },
    ]),
    investment: JSON.stringify({ tier: "Custom engagement", price: "", care: "", notes: "" }),
    acceptanceClause: `By engaging ATG Consulting, you agree to the Terms of Service and Refund Policy at atgconsulting.io/terms and /refunds. ${selfAttestation}`,
  };
}

// ── Proposal HTML renderer ────────────────────────────────────────────────────

export function renderProposalHTML(params: {
  intake: { contactEmail: string | null; contactName: string | null };
  proposal: { execSummary: string; understanding: string; scope: string; howWeConnect: string; acceptanceClause: string; approvedAt: Date | null };
  milestones: { label: string; description: string }[];
  investment: Record<string, string>;
  companyName: string;
  authority?: { decisionAuthority: string | null; approverName: string | null; approverEmail: string | null; approverRole: string | null };
}): string {
  const intake = { contactName: escapeHtml(params.intake.contactName), contactEmail: escapeHtml(params.intake.contactEmail) };
  const proposal = {
    execSummary: escapeHtml(params.proposal.execSummary), understanding: escapeHtml(params.proposal.understanding),
    scope: escapeHtml(params.proposal.scope), howWeConnect: escapeHtml(params.proposal.howWeConnect),
    acceptanceClause: escapeHtml(params.proposal.acceptanceClause),
  };
  const companyName = escapeHtml(params.companyName);
  const milestones = params.milestones.map((m) => ({ label: escapeHtml(m.label), description: escapeHtml(m.description) }));
  const investment = Object.fromEntries(Object.entries(params.investment).map(([key, value]) => [key, escapeHtml(value)]));
  const authority = params.authority ? {
    decisionAuthority: params.authority.decisionAuthority, approverName: escapeHtml(params.authority.approverName),
    approverRole: escapeHtml(params.authority.approverRole),
  } : undefined;
  const date = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const scope = proposal.scope.split("\n").filter(Boolean);

  // Determine who signs: approver when authority is none; respondent otherwise
  const needsApprover = authority?.decisionAuthority === "none" || authority?.decisionAuthority === "partial";
  const signerName  = needsApprover && authority?.approverName  ? authority.approverName  : (intake.contactName ?? "");
  const signerTitle = needsApprover && authority?.approverRole  ? authority.approverRole  : "";
  const signerNote  = needsApprover
    ? `<p style="font-size:12px;color:#6B6B6E;margin-top:10px">⚠ This proposal requires sign-off from ${authority?.approverName ?? "the designated approver"} (${authority?.approverRole ?? "—"}) for items involving system access.</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ATG Consulting — Proposal for ${companyName}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --ink: #0A0A0B; --canvas: #FAFAF9; --blue: #3B6BFF;
    --ink2: #1A1A1B; --gray: #6B6B6E; --border: #E5E5E4;
    --font: 'Geist', -apple-system, sans-serif;
    --mono: 'Geist Mono', monospace;
  }
  html { font-family: var(--font); font-size: 14px; line-height: 1.6; color: var(--ink); background: var(--canvas); }
  body { max-width: 780px; margin: 0 auto; padding: 40px 48px; }

  /* Cover page */
  .cover { min-height: 100vh; display: flex; flex-direction: column; justify-content: space-between; padding-bottom: 48px; break-after: page; }
  .logo-mark { font-family: var(--mono); font-size: 24px; font-weight: 700; color: var(--ink); display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border: 2px solid var(--ink); border-radius: 10px; letter-spacing: -0.02em; }
  .logo-text { font-family: var(--mono); font-size: 13px; font-weight: 600; color: var(--ink); margin-top: 10px; letter-spacing: 0.04em; }
  .cover-title { font-size: 36px; font-weight: 800; color: var(--ink); letter-spacing: -0.04em; line-height: 1.1; margin-top: auto; }
  .cover-company { font-size: 22px; font-weight: 600; color: var(--blue); margin-top: 10px; }
  .cover-date { font-family: var(--mono); font-size: 12px; color: var(--gray); margin-top: 16px; }
  .cover-tagline { font-size: 14px; color: var(--gray); margin-top: 24px; max-width: 400px; line-height: 1.5; }

  /* Sections */
  .section { margin-top: 56px; }
  .section-label { font-family: var(--mono); font-size: 10px; letter-spacing: 0.12em; color: var(--blue); text-transform: uppercase; margin-bottom: 8px; }
  .section-title { font-size: 22px; font-weight: 700; letter-spacing: -0.025em; color: var(--ink); margin-bottom: 16px; }
  p { color: var(--ink); margin-bottom: 12px; font-size: 14px; line-height: 1.7; }
  p:last-child { margin-bottom: 0; }
  ul { list-style: none; padding: 0; }
  ul li { padding: 6px 0 6px 18px; position: relative; color: var(--ink); font-size: 14px; line-height: 1.6; }
  ul li::before { content: '›'; position: absolute; left: 0; color: var(--blue); font-weight: 700; }

  /* Milestones */
  .milestone-grid { display: grid; gap: 12px; margin-top: 8px; }
  .milestone { border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
  .milestone-label { font-family: var(--mono); font-size: 11px; color: var(--blue); letter-spacing: 0.08em; font-weight: 600; margin-bottom: 4px; }
  .milestone-desc { font-size: 13px; color: var(--ink); line-height: 1.5; }

  /* Investment */
  .investment-box { border: 2px solid var(--blue); border-radius: 12px; padding: 24px 28px; margin-top: 16px; }
  .investment-tier { font-family: var(--mono); font-size: 11px; color: var(--blue); letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 4px; }
  .investment-price { font-size: 36px; font-weight: 800; letter-spacing: -0.04em; color: var(--ink); }
  .investment-care { font-size: 13px; color: var(--gray); margin-top: 6px; }
  .investment-notes { white-space: pre-line; font-size: 12px; color: var(--gray); margin-top: 12px; font-family: var(--mono); }

  /* Acceptance */
  .acceptance { margin-top: 64px; border-top: 1px solid var(--border); padding-top: 32px; }
  .sig-line { display: flex; gap: 40px; margin-top: 32px; }
  .sig-field { flex: 1; }
  .sig-label { font-family: var(--mono); font-size: 10px; letter-spacing: 0.08em; color: var(--gray); display: block; margin-bottom: 4px; }
  .sig-rule { border-bottom: 1px solid var(--ink); height: 28px; }

  /* Footer */
  .footer { margin-top: 64px; padding-top: 24px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
  .footer-logo { font-family: var(--mono); font-size: 12px; color: var(--gray); }
  .footer-links { font-size: 11px; color: var(--gray); }
  .footer-links a { color: var(--blue); text-decoration: none; margin-left: 12px; }

  /* Print */
  @media print {
    html { font-size: 12px; }
    body { padding: 0; max-width: none; }
    .cover { page-break-after: always; min-height: 100vh; }
    .section { page-break-inside: avoid; }
    .milestone { page-break-inside: avoid; }
    .acceptance { page-break-inside: avoid; }
    @page { margin: 40px 48px; size: A4 portrait; }
  }
</style>
</head>
<body>

<!-- Cover -->
<div class="cover">
  <div>
    <div class="logo-mark">&gt;_</div>
    <div class="logo-text">atg // consulting</div>
  </div>
  <div>
    <div class="cover-title">Proposal</div>
    <div class="cover-company">${companyName}</div>
    <div class="cover-date">Prepared by ATG Consulting · ${date}</div>
    ${intake.contactName ? `<div class="cover-date">For: ${intake.contactName}${intake.contactEmail ? ` · ${intake.contactEmail}` : ""}</div>` : ""}
    <div class="cover-tagline">Software that runs your workflows, plus a person who designs them with you.</div>
  </div>
</div>

<!-- Executive summary -->
<div class="section">
  <div class="section-label">01 — Executive summary</div>
  <div class="section-title">The short version</div>
  ${proposal.execSummary.split("\n\n").filter(Boolean).map((p) => `<p>${p.trim()}</p>`).join("")}
</div>

<!-- Understanding -->
<div class="section">
  <div class="section-label">02 — Our understanding</div>
  <div class="section-title">Where you are today</div>
  ${proposal.understanding.split("\n\n").filter(Boolean).map((p) => `<p>${p.trim()}</p>`).join("")}
</div>

<!-- Scope -->
<div class="section">
  <div class="section-label">03 — What we'll build</div>
  <div class="section-title">Scope of work</div>
  <ul>
    ${scope.map((s) => `<li>${s.replace(/^[-•*]\s*/, "")}</li>`).join("")}
  </ul>
</div>

<!-- How we connect -->
<div class="section">
  <div class="section-label">04 — How it connects</div>
  <div class="section-title">Working inside your existing tools</div>
  ${proposal.howWeConnect.split("\n\n").filter(Boolean).map((p) => `<p>${p.trim()}</p>`).join("")}
</div>

<!-- Milestones -->
${milestones.length > 0 ? `
<div class="section">
  <div class="section-label">05 — Timeline</div>
  <div class="section-title">Key milestones</div>
  <div class="milestone-grid">
    ${milestones.map((m) => `
    <div class="milestone">
      <div class="milestone-label">${m.label}</div>
      <div class="milestone-desc">${m.description}</div>
    </div>`).join("")}
  </div>
</div>` : ""}

<!-- Investment -->
<div class="section">
  <div class="section-label">06 — Investment</div>
  <div class="section-title">What it costs</div>
  <div class="investment-box">
    <div class="investment-tier">${investment.tier || "Custom engagement"}</div>
    <div class="investment-price">${investment.price || "Awaiting reviewed quote"}</div>
    ${investment.care ? `<div class="investment-care">${investment.care}</div>` : ""}
    ${investment.notes ? `<div class="investment-notes">${investment.notes}</div>` : ""}
  </div>
  <p style="margin-top:16px;font-size:12px;color:var(--gray)">
    30-day refund policy applies. See atgconsulting.io/refunds for details.
  </p>
</div>

<!-- Acceptance -->
<div class="acceptance">
  <div class="section-label">07 — Acceptance</div>
  <div class="section-title">Ready to move forward</div>
  <p>${proposal.acceptanceClause}</p>
  ${signerNote}
  <div class="sig-line">
    <div class="sig-field">
      <span class="sig-label">${needsApprover ? "AUTHORISED SIGNATORY SIGNATURE" : "CLIENT SIGNATURE"}</span>
      <div class="sig-rule"></div>
    </div>
    <div class="sig-field">
      <span class="sig-label">DATE</span>
      <div class="sig-rule"></div>
    </div>
  </div>
  <div class="sig-line" style="margin-top:24px">
    <div class="sig-field">
      <span class="sig-label">PRINT NAME</span>
      <div class="sig-rule" style="position:relative">
        ${signerName ? `<span style="position:absolute;bottom:4px;left:0;font-size:13px;color:#6B6B6E">${signerName}</span>` : ""}
      </div>
    </div>
    <div class="sig-field">
      <span class="sig-label">TITLE</span>
      <div class="sig-rule" style="position:relative">
        ${signerTitle ? `<span style="position:absolute;bottom:4px;left:0;font-size:13px;color:#6B6B6E">${signerTitle}</span>` : ""}
      </div>
    </div>
  </div>
  ${needsApprover && intake.contactName ? `
  <div class="sig-line" style="margin-top:24px">
    <div class="sig-field">
      <span class="sig-label">PREPARED BY (NON-SIGNATORY)</span>
      <div class="sig-rule" style="position:relative">
        <span style="position:absolute;bottom:4px;left:0;font-size:13px;color:#6B6B6E">${intake.contactName}</span>
      </div>
    </div>
    <div class="sig-field"></div>
  </div>` : ""}
</div>

<!-- Footer -->
<div class="footer">
  <div class="footer-logo">ATG Consulting LTD · Colorado, USA · shea@atgconsulting.io</div>
  <div class="footer-links">
    <a href="https://atgconsulting.io/terms">Terms</a>
    <a href="https://atgconsulting.io/privacy">Privacy</a>
    <a href="https://atgconsulting.io/refunds">Refunds</a>
  </div>
</div>

</body>
</html>`;
}

export default router;
