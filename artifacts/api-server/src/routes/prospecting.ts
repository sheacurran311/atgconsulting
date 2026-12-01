import { prospectFunnel } from "../lib/prospectFunnel";
import { assessmentMonth } from "../lib/engagementMeasurement";
import { contactIdentity, isSuppressed, suppressProspect, suppressionKeys } from "../lib/prospectSuppression";
/** Admin-only ATG prospect review. No automated outreach or external account connections. */
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../lib/db";
import { withUser, requireAdmin, type AuthedRequest } from "../lib/auth";
import { assessProspect, mayAdvanceProspect, normalizeProspectDomain, type ProspectStatus } from "../lib/prospecting";
import { audit } from "../lib/audit";
import { generateProspectDraft } from "../lib/prospectDraft";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { executeProspectSync, previewProspectSync } from "../lib/prospectSyncService";
import { MAX_PROSPECT_ROWS, readProspectPipeline } from "../lib/prospectSheet";
import { reconcileGmail, verifyProspectMail } from "../lib/prospectGmail";
import { approveSheetUpdate, ProspectWriteConflict } from "../lib/prospectWriteback";
import { readUpcomingProspectMeetings } from "../lib/prospectCalendar";

export function createProspectingRouter(resolve: RequestHandler = withUser) {
const router = Router();
router.use("/admin/prospecting", resolve, requireAdmin, (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if ((req as AuthedRequest).atgUser?.isImpersonating) {res.sendStatus(403); return;}
  next();
});

const Evidence = z.object({
  claim: z.string().trim().min(1).max(500),
  sourceUrl: z.string().url().refine((x) => /^https?:\/\//i.test(x)),
  observedAt: z.string().datetime(),
  verified: z.boolean(),
}).strict();
const Contact = z.object({
  email: z.string().trim().email().max(254).transform(contactIdentity),
  sourceUrl: z.string().trim().url().refine(url => url.startsWith("https://")),
  checkedAt: z.string().datetime(),
}).strict();
const Review = z.object({
  industryFit: z.number().int().min(0).max(5),
  sizeFit: z.number().int().min(0).max(5),
  observableNeed: z.number().int().min(0).max(5),
  contactConfidence: z.number().int().min(0).max(5),
  urgency: z.number().int().min(0).max(5),
  evidence: z.array(Evidence).max(30),
  suppressed: z.boolean(),
  contact: Contact.optional(),
  qualification: z.object({economicPotential: z.number().int().min(0).max(5), serviceFit: z.number().int().min(0).max(5),
    feasibility: z.number().int().min(0).max(5), expansion: z.number().int().min(0).max(5)}).strict().optional(),
}).strict();
const Create = z.object({
  businessName: z.string().trim().min(1).max(160),
  website: z.string().trim().min(3).max(500),
  industry: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(5000).optional(),
}).strict();
const Patch = z.object({
  businessName: z.string().trim().min(1).max(160).optional(),
  industry: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(5000).optional(),
  review: Review.optional(),
  outreachDraft: z.string().trim().max(8000).optional(),
  mailMessageId: z.string().regex(/^[a-zA-Z0-9_-]{1,160}$/).optional(),
  replyDisposition: z.enum(["positive", "neutral", "negative", "opt-out"]).optional(),
  nextStatus: z.enum(["NEW", "RESEARCHED", "QUALIFIED", "DISQUALIFIED", "DRAFT_READY", "APPROVED", "CONTACTED", "REPLIED", "BOOKED", "WON", "LOST", "SUPPRESSED"]).optional(),
  expectedUpdatedAt: z.string().datetime().optional(),
}).strict();

// Internal Sheets-ledger view, isolated from the existing manually reviewed DB prospects.
// Authenticated admin only. Never mutates the Sheet or creates duplicate Prisma records.
// Explicitly requested, read-only Gmail metadata reconciliation. Never writes stages.
router.get("/admin/prospecting/gmail-reconciliation", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const parsed = z.coerce.number().int().min(0).max(MAX_PROSPECT_ROWS).safeParse(req.query.offset ?? 0);
  if (!parsed.success) { res.status(422).json({ error: "Invalid Gmail review page." }); return; }
  try {
    res.json(await reconcileGmail({ offset: parsed.data }));
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Unable to reconcile the ATG Gmail account.";
    res.status(502).json({ error: detail });
  }
});

// Calendar data is strictly read-only and only exposes attendee-matched prospect events.
router.get("/admin/prospecting/calendar-meetings", async (_req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  try { res.json(await readUpcomingProspectMeetings()); }
  catch { res.status(502).json({ error: "Unable to retrieve upcoming prospect consultations." }); }
});

const SheetStageApproval = z.object({
  rowNumber:z.number().int().min(2).max(MAX_PROSPECT_ROWS + 1),
  expectedBusiness:z.string().min(1).max(500),
  expectedDomain:z.string().min(1).max(500),
  expectedEmail:z.string().max(500),
  expectedStage:z.string().max(150),
  expectedLastContacted:z.string().max(50),
  expectedFollowUp:z.string().max(50),
  nextStage:z.enum(["Contacted","Replied"]),
  lastContacted:z.string().max(10),
  nextFollowUp:z.string().max(10),
  mailMessageId:z.string().regex(/^[a-zA-Z0-9_-]{1,160}$/),
  confirmed:z.literal(true),
}).strict();
// Human-initiated, reviewed and intentionally narrow Google Sheet write-back.
router.post("/admin/prospecting/google-sheet/approve", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const parsed=SheetStageApproval.safeParse(req.body);
  if(!parsed.success){res.status(422).json({error:"Invalid Sheet update request."});return;}
  if (process.env.ATG_ENABLE_SHEET_WRITEBACK !== "true") {res.status(409).json({error: "Sheet write-back is disabled."}); return;}
  try {
    const keys = suppressionKeys(parsed.data.expectedDomain, parsed.data.expectedEmail);
    if (await isSuppressed(prisma, keys)) throw new ProspectWriteConflict("This contact is suppressed in the shared outreach ledger.");
    const evidence = await verifyProspectMail(parsed.data.expectedEmail, parsed.data.expectedBusiness, new Date(parsed.data.lastContacted + "T00:00:00Z"), undefined, parsed.data.mailMessageId);
    if (!evidence || !evidence.lastOutboundAt || new Intl.DateTimeFormat("sv-SE", {timeZone: "America/Denver"})
      .format(new Date(evidence.lastOutboundAt)) !== parsed.data.lastContacted ||
      (parsed.data.nextStage === "Replied" && evidence.status !== "reply_detected") ||
      (evidence.status === "reply_detected" && (parsed.data.nextStage !== "Replied" || parsed.data.nextFollowUp))) {
      throw new ProspectWriteConflict("Confirm the actual Gmail send and clear any follow-up when a reply is detected.");
    }
    const result=await approveSheetUpdate(parsed.data);
    const actor=(req as AuthedRequest).atgUser!;
    await audit({actorUserId:actor.id,action:"ATG_SHEET_PROSPECT_STAGE_APPROVED",
      entity:"GoogleSheetProspect",entityId:String(result.rowNumber),
      meta:{business:parsed.data.expectedBusiness,from:parsed.data.expectedStage,to:result.stage},ip:req.ip});
    res.json(result);
  } catch(err) {
    if(err instanceof ProspectWriteConflict){res.status(409).json({error:err.message});return;}
    res.status(502).json({error:"Google Sheets update failed. Inspect the Sheet before retrying."});
  }
});

router.post("/admin/prospecting/suppression/reconcile", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  try {
    const sheet = await readProspectPipeline();
    const suppressed = sheet.rows.filter(row => row.doNotContact);
    const keys = suppressed.flatMap(row => suppressionKeys(row.domain, row.contactEmail));
    await suppressProspect(prisma, keys, actor.id, "atg-prospect-sheet");
    await audit({actorUserId: actor.id, action: "ATG_PROSPECT_SUPPRESSION_RECONCILED", entity: "GoogleSheetProspect",
      meta: {rows: suppressed.length, coverageTruncated: sheet.dataTruncated}});
    res.json({suppressedRows: suppressed.length, coverageTruncated: sheet.dataTruncated});
  } catch {
    res.status(502).json({error: "The ATG Sheet could not be reconciled. Review suppression records before outreach."});
  }
});

router.get("/admin/prospecting/google-sheet", async (_req, res) => {
  try {
    const pipeline = await readProspectPipeline();
    res.setHeader("Cache-Control", "private, no-store");
    res.json(pipeline);
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Unable to read Google Sheet.";
    res.status(502).json({ error: detail });
  }
});

const SyncRequest = z.object({domain: z.string().min(1).max(253), resolution: z.enum(["sheet", "canonical"]).optional()}).strict();
router.get("/admin/prospecting/sync", async (req, res) => {
  const parsed = SyncRequest.safeParse(req.query);
  const domain = parsed.success && normalizeProspectDomain(parsed.data.domain);
  if (!parsed.success || !domain) {res.status(422).json({error: "Enter a valid official domain."}); return;}
  try {
    const preview = await previewProspectSync(prisma, domain, new ReplitConnectors(), parsed.data.resolution);
    res.json({domain, canonicalId: preview.canonical?.id ?? null, sheet: {businessName: preview.sheet.businessName, industry: preview.sheet.category},
      digest: preview.digest, current: preview.canonical, resolution: parsed.data.resolution, plan: preview.plan,
      blocked: preview.blocked, lastAttempt: preview.lastAttempt});
  } catch (error) {res.status(409).json({error: error instanceof Error ? error.message : "Unable to preview prospect reconciliation."});}
});
router.post("/admin/prospecting/sync", async (req, res) => {
  const parsed = SyncRequest.extend({expectedDigest: z.string().regex(/^[a-f0-9]{64}$/), confirmed: z.literal(true)}).safeParse(req.body);
  const domain = parsed.success && normalizeProspectDomain(parsed.data.domain);
  if (!parsed.success || !domain) {res.status(422).json({error: "Review and confirm the current sync preview."}); return;}
  try {
    const outcome = await executeProspectSync(domain, (req as AuthedRequest).atgUser!.id, parsed.data.expectedDigest, parsed.data.resolution);
    if (outcome.status === "complete") {res.json(outcome); return;}
    res.status(409).json({error: "Sync stopped because coverage, identity, suppression, permissions or the source values changed.", ...outcome});
  } catch (error) {res.status(409).json({error: error instanceof Error ? error.message : "Review the source rows and retry."});}
});

router.get("/admin/prospecting/funnel", async (req, res) => {
  const input = z.object({period: assessmentMonth, cohort: assessmentMonth.optional()}).strict().safeParse(req.query);
  if (!input.success) {res.status(422).json({error: "Use a valid activity and optional cohort month."}); return;}
  res.json(await prospectFunnel(input.data.period, input.data.cohort));
});

router.get("/admin/prospecting", async (_req, res) => {
  const rows = await prisma.atgProspect.findMany({ orderBy: { updatedAt: "desc" }, take: 200 });
  res.json(rows.map((p) => ({ ...p, review: p.reviewJson ? JSON.parse(p.reviewJson) : null })));
});

router.post("/admin/prospecting", async (req, res) => {
  const parsed = Create.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Invalid prospect information." }); return; }
  const domain = normalizeProspectDomain(parsed.data.website);
  if (!domain) { res.status(422).json({ error: "Valid public website required." }); return; }
  const existing = await prisma.atgProspect.findUnique({ where: { domain }, select: { id: true } });
  if (existing) { res.status(409).json({ error: "Prospect domain already tracked.", id: existing.id }); return; }
  if (await isSuppressed(prisma, suppressionKeys(domain))) {res.status(409).json({error: "This business is permanently suppressed."}); return;}
  const created = await prisma.atgProspect.create({ data: {
    domain, businessName: parsed.data.businessName, website: parsed.data.website,
    industry: parsed.data.industry || "", notes: parsed.data.notes || "",
  } });
  res.status(201).json(created);
});

router.patch("/admin/prospecting/:id", async (req, res) => {
  const parsed = Patch.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Invalid prospect update." }); return; }
  const actor = (req as AuthedRequest).atgUser!;
  const old = await prisma.atgProspect.findUnique({ where: { id: req.params.id } });
  if (!old) { res.status(404).json({ error: "Prospect not found." }); return; }
  const next = parsed.data.nextStatus;
  if (old.status === "SUPPRESSED") { res.status(409).json({ error: "Suppressed prospect is locked." }); return; }
  if (!parsed.data.expectedUpdatedAt || parsed.data.expectedUpdatedAt !== old.updatedAt.toISOString()) {
    res.status(409).json({ error: "Prospect changed since you opened it. Reload before editing." }); return;
  }
  if (old.status === "APPROVED" && parsed.data.review !== undefined && JSON.stringify(parsed.data.review) !== (old.reviewJson ?? "null")) {
    res.status(409).json({ error: "Return an approved draft to review before changing qualification evidence." }); return;
  }
  if (parsed.data.outreachDraft !== undefined && (old.status === "APPROVED" || next === "APPROVED")) {
    res.status(409).json({ error: "Approved drafts cannot be replaced without returning to review." }); return;
  }
  if (next && !mayAdvanceProspect(old.status as ProspectStatus, next)) {
    res.status(409).json({ error: "Invalid status transition; review and approval cannot be bypassed." }); return;
  }
  const previousReview = old.reviewJson ? Review.parse(JSON.parse(old.reviewJson)) : null;
  const review = parsed.data.review ?? previousReview;
  const keys = suppressionKeys(old.domain, review?.contact?.email);
  if (next === "SUPPRESSED") {
    const result = await prisma.$transaction(async db => {
      const updated = await db.atgProspect.updateMany({where: {id: old.id, updatedAt: old.updatedAt},
        data: {status: "SUPPRESSED", approvedAt: null, approvedById: null, reviewJson: review ? JSON.stringify({...review, suppressed: true}) : old.reviewJson}});
      if (updated.count) await suppressProspect(db, [...keys, ...suppressionKeys(old.domain, previousReview?.contact?.email)], actor.id, "operator");
      return updated.count;
    });
    if (!result) {res.status(409).json({error: "Prospect changed during suppression. Reload and retry."}); return;}
    await audit({actorUserId: actor.id, action: "ATG_PROSPECT_SUPPRESSED", entity: "AtgProspect", entityId: old.id});
    const row = await prisma.atgProspect.findUniqueOrThrow({where: {id: old.id}});
    res.json({...row, review: row.reviewJson ? JSON.parse(row.reviewJson) : null});
    return;
  }
  const sourceDomain = review?.contact && normalizeProspectDomain(review.contact.sourceUrl);
  const contactVerified = !!review?.contact && sourceDomain === old.domain && new Date(review.contact.checkedAt) <= new Date();
  if (["QUALIFIED","APPROVED"].includes(next ?? "") && (!contactVerified || !review?.qualification ||
    !review.evidence.some(item => item.verified && item.sourceUrl.startsWith("https://") && normalizeProspectDomain(item.sourceUrl) === old.domain))) {
    res.status(422).json({error: "Record the qualification rubric, a verified official-site observation, and a publicly published business email with its official source."}); return;
  }
  if (next && next !== "RESEARCHED" && next !== "DISQUALIFIED" && await isSuppressed(prisma, keys)) {
    res.status(409).json({error: "This business or contact is permanently suppressed."}); return;
  }
  let verifiedMail: Awaited<ReturnType<typeof verifyProspectMail>> = null;
  if (next === "CONTACTED" || next === "REPLIED") {
    if (!parsed.data.mailMessageId || (next === "REPLIED" && !parsed.data.replyDisposition) || !contactVerified || !review?.contact || !old.approvedAt || process.env.ATG_ENABLE_PROSPECT_MAIL_VERIFICATION !== "true") {
      res.status(409).json({error: "Verified contact, approved draft, and ATG Gmail verification are required."}); return;
    }
    try {
      const pipeline = await readProspectPipeline();
      if (pipeline.dataTruncated || pipeline.rows.some(row => row.doNotContact && (normalizeProspectDomain(row.domain) === old.domain ||
        contactIdentity(row.contactEmail) === review.contact!.email))) {
        res.status(409).json({error: "The ATG Sheet is incomplete or marks the business Do Not Contact."}); return;
      }
      const evidence = await verifyProspectMail(review.contact.email, old.businessName, old.approvedAt, undefined, parsed.data.mailMessageId);
      if (!evidence || (next === "REPLIED" && evidence.status !== "reply_detected")) {
        res.status(409).json({error: "Gmail did not confirm the actual activity for this approved contact."}); return;
      }
      verifiedMail = evidence;
    } catch {
      res.status(502).json({error: "Unable to confirm actual activity using ATG Gmail and the suppression Sheet."}); return;
    }
  }
  const optedOut = next === "REPLIED" && parsed.data.replyDisposition === "opt-out";
  const score = review ? assessProspect(review) : null;
  if (next === "QUALIFIED" && score?.label !== "QUALIFIED") {
    res.status(422).json({ error: "Qualification requires verified evidence and sufficient contact confidence." }); return;
  }
  const draft = parsed.data.outreachDraft ?? old.outreachDraft;
  if ((next === "DRAFT_READY" || next === "APPROVED") && !draft.trim()) {
    res.status(422).json({ error: "Prepare an outreach draft before approval." }); return;
  }
  if (review?.suppressed) {
    res.status(422).json({ error: "Suppressed prospects may not advance." }); return;
  }
  if (next === "APPROVED" && old.status !== "DRAFT_READY") {
    res.status(409).json({ error: "Review draft before approval." }); return;
  }
  const data = {
    businessName: parsed.data.businessName ?? old.businessName,
    industry: parsed.data.industry ?? old.industry,
    notes: parsed.data.notes ?? old.notes,
    reviewJson: review ? JSON.stringify(optedOut ? {...review, suppressed: true} : review) : old.reviewJson,
    score: score?.total ?? old.score,
    outreachDraft: draft,
    status: optedOut ? "SUPPRESSED" : next ?? old.status,
    approvedById: next === "APPROVED" ? actor.id : next === "DRAFT_READY" ? null : old.approvedById,
    approvedAt: next === "APPROVED" ? new Date() : next === "DRAFT_READY" ? null : old.approvedAt,
  };
  const where = {id: old.id, status: old.status, updatedAt: old.updatedAt};
  const result = optedOut ? await prisma.$transaction(async db => {
    const updated = await db.atgProspect.updateMany({where, data});
    if (updated.count) await suppressProspect(db, keys, actor.id, "reviewed-gmail-opt-out");
    return updated;
  }) : await prisma.atgProspect.updateMany({where, data});
  if (result.count !== 1) { res.status(409).json({ error: "Prospect was modified concurrently. Reload and retry." }); return; }
  const changed = await prisma.atgProspect.findUniqueOrThrow({ where: { id: old.id } });
  await audit({ actorUserId: actor.id, action: "ATG_PROSPECT_UPDATE", entity: "AtgProspect", entityId: old.id, meta: { from: old.status, to: changed.status, ...(verifiedMail ? {outboundMessageId: verifiedMail.outboundMessageId,
    lastOutboundAt: verifiedMail.lastOutboundAt, lastInboundAt: verifiedMail.lastInboundAt, replyDisposition: parsed.data.replyDisposition} : {}) }, ip: req.ip });
  res.json({ ...changed, review: changed.reviewJson ? JSON.parse(changed.reviewJson) : null, scoreReview: score });
});

// Generate an unsent outreach draft from already verified evidence.
// Generation cannot bypass qualification or the later human APPROVED state.
router.post("/admin/prospecting/:id/draft", async (req, res) => {
  const parsed = z.object({ expectedUpdatedAt: z.string().datetime() }).strict().safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Prospect revision is required." }); return; }
  const actor = (req as AuthedRequest).atgUser!;
  const prospect = await prisma.atgProspect.findUnique({ where: { id: req.params.id } });
  if (!prospect) { res.status(404).json({ error: "Prospect not found." }); return; }
  if (prospect.status !== "QUALIFIED") { res.status(409).json({ error: "Only qualified prospects can receive an outreach draft." }); return; }
  if (prospect.updatedAt.toISOString() !== parsed.data.expectedUpdatedAt) {
    res.status(409).json({ error: "Prospect changed. Reload before drafting." }); return;
  }
  const review = prospect.reviewJson ? Review.safeParse(JSON.parse(prospect.reviewJson)) : null;
  if (!review?.success || assessProspect(review.data).label !== "QUALIFIED") {
    res.status(422).json({ error: "Verified evidence and adequate qualification are required." }); return;
  }
  if (prospect.domain && await isSuppressed(prisma, suppressionKeys(prospect.domain, review.data.contact?.email))) {
    res.status(409).json({error: "This contact is permanently suppressed."}); return;
  }
  const generated = await generateProspectDraft({
    businessName: prospect.businessName,
    verifiedEvidence: review.data.evidence.filter(e => e.verified),
  });
  const saved = await prisma.atgProspect.updateMany({
    where: { id: prospect.id, status: "QUALIFIED", updatedAt: prospect.updatedAt },
    data: { outreachDraft: generated.draft, status: "DRAFT_READY", approvedAt: null, approvedById: null },
  });
  if (saved.count !== 1) {
    res.status(409).json({ error: "Prospect changed during drafting. Reload and retry." }); return;
  }
  const updated = await prisma.atgProspect.findUniqueOrThrow({ where: { id: prospect.id } });
  await audit({ actorUserId: actor.id, action: "ATG_PROSPECT_DRAFT_CREATED",
    entity: "AtgProspect", entityId: prospect.id,
    meta: { source: generated.source, status: "DRAFT_READY" }, ip: req.ip });
  res.json({ ...updated, review: updated.reviewJson ? JSON.parse(updated.reviewJson) : null,
    draftSource: generated.source });
});

return router;
}
export default createProspectingRouter();
