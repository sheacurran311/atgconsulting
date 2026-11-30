import { linkSubmittedAssessments } from "../lib/assessmentPresence";
/**
 * Admin routes — Shea's console. Requires ADMIN role.
 * Includes consultation prep view: intake answers, AI-drafted plan, talking points.
 */

import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../lib/db";
import { gateAdminRouter, type AuthedRequest } from "../lib/auth";
import { generateDailyReport } from "../lib/reports";
import { audit } from "../lib/audit";
import { parseIntakeAnswers } from "../lib/intakeAnswers";
import { applyGuidedCount } from "../lib/guidedCount";
import { customerDirectoryWhere } from "../lib/customerDirectory";
import { buildSessionBrief } from "../lib/sessionBrief";

export function createAdminRouter(gate: RequestHandler = gateAdminRouter) {
const router = Router();
router.use(gate);

// ── Clients ───────────────────────────────────────────────────────────────────

router.get("/admin/clients", async (req, res) => {
  const { tier, status, q, area } = req.query as Record<string, string | undefined>;
  const clients = await prisma.client.findMany({
    where: {
      ...customerDirectoryWhere,
      ...(tier ? { tier } : {}),
      ...(status ? { status } : {}),
      ...(area ? { areas: { contains: area } } : {}),
      ...(q
        ? {
            OR: [
              { user: { name: { contains: q } } },
              { user: { email: { contains: q } } },
              { company: { contains: q } },
              { industry: { contains: q } },
            ],
          }
        : {}),
    },
    include: { user: true, _count: { select: { consultations: true, documents: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(clients);
});

router.get("/admin/clients/:id", async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: req.params.id },
    include: {
      user: true,
      plans: { orderBy: { createdAt: "desc" }, take: 3 },
      workflowItems: { orderBy: [{ done: "asc" }, { order: "asc" }] },
      consultations: {
        include: { actionItems: true },
        orderBy: { scheduledAt: "desc" },
      },
      documents: { orderBy: { createdAt: "desc" } },
      reports: { orderBy: { date: "desc" }, take: 10 },
      workflows: { orderBy: { createdAt: "desc" }, select: { id: true, name: true, area: true, description: true } },
    },
  });
  if (!client) { res.status(404).json({ error: "Not found." }); return; }
  const intakes = await prisma.discoveryIntake.findMany({ where: { clientId: client.id, consentGiven: true }, select: { id: true, contactEmail: true, contactName: true, status: true, createdAt: true }, orderBy: { createdAt: "desc" } });
  const unlinkedAssessmentCount = client.user.email ? await prisma.discoveryIntake.count({ where: { clientId: null, consentGiven: true, contactEmail: { equals: client.user.email.trim().toLowerCase(), mode: "insensitive" } } }) : 0;
  res.json({ ...client, intakes, unlinkedAssessmentCount, hasLegacyAssessment: client.plans.some((plan) => !!plan.intakeId) });
});

router.post("/admin/clients/:id/link-assessments", async (req, res) => {
  const client = await prisma.client.findUnique({ where: { id: req.params.id }, include: { user: { select: { email: true } } } });
  if (!client) { res.status(404).json({ error: "Client not found." }); return; }
  const linked = await linkSubmittedAssessments(client.id, client.user.email);
  await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: "ASSESSMENTS_LINKED", entity: "Client", entityId: client.id, meta: { linked } });
  res.json({ linked });
});

// Consultation prep view: intake answers + AI plan + suggested talking points
router.get("/admin/clients/:id/prep", async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: req.params.id },
    include: {
      user: true,
      plans: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!client) { res.status(404).json({ error: "Not found." }); return; }

  // Look up latest DiscoveryIntake for this client
  const discoveryIntake = await prisma.discoveryIntake.findFirst({
    where: { clientId: client.id },
    orderBy: { createdAt: "desc" },
    select: { answers: true, decisionAuthority: true },
  });
  const intake = discoveryIntake;
  const plan = client.plans[0];
  const parsed = intake ? parseIntakeAnswers(intake.answers) : null;
  const answers = parsed;

  const talkingPoints: string[] = [];
  if (parsed) {
    talkingPoints.push(`Ask about their role and what a typical week looks like for them.`);
    if (parsed.topProblems) talkingPoints.push(`They described: "${parsed.topProblems}" — explore why.`);
    if (parsed.decisionAuthority) talkingPoints.push(`Decision authority on the intake: ${parsed.decisionAuthority}.`);
    talkingPoints.push(parsed.hoursLost == null
      ? "Hours were not stated. Do not suggest a number."
      : `They typed ${parsed.hoursLost} hours a week. Confirm it. Do not turn it into a cost.`);
  }
  if (plan) {
    const focusAreas: { area: string; name: string }[] = (() => { try { return JSON.parse(plan.focusAreas) as { area: string; name: string }[]; } catch { return []; } })();
    talkingPoints.push(`AI plan recommends ${plan.recommendedTier} tier — be ready to explain why.`);
    focusAreas.forEach((w) => talkingPoints.push(`Explore "${w.name}" as a priority area.`));
  }
  talkingPoints.push("Ask what their biggest blocker is right now.");
  talkingPoints.push("Confirm next steps and who owns each action item.");

  res.json({
    client,
    intake,
    answers: parsed
      ? {
          role: parsed.role,
          industry: parsed.industry,
          bizSize: parsed.bizSize,
          hoursLost: parsed.hoursLost,
          automateFirst: parsed.topProblems,
          toolBudget: parsed.toolBudget,
          currentSoftware: parsed.tools,
          decisionAuthority: parsed.decisionAuthority ?? intake?.decisionAuthority ?? null,
        }
      : null,
    plan,
    talkingPoints,
  });
});

router.get("/admin/clients/:id/session-brief", async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: req.params.id as string },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!client) { res.status(404).json({ error: "Not found." }); return; }
  const intake = await prisma.discoveryIntake.findFirst({
    where: { clientId: client.id },
    orderBy: { createdAt: "desc" },
  });
  const parsed = parseIntakeAnswers(intake?.answers);
  const upcoming = await prisma.consultation.findFirst({
    where: { clientId: client.id, status: "SCHEDULED" },
    orderBy: { scheduledAt: "asc" },
  });
  const brief = buildSessionBrief({
    clientName: client.user.name ?? intake?.contactName ?? "Client",
    tier: client.tier,
    guidedTotal: client.guidedSessionsTotal,
    guidedUsed: client.guidedSessionsUsed,
    sessionNumber: null,
    intake: parsed,
    decisionAuthority: intake?.decisionAuthority ?? null,
    approverName: intake?.approverName ?? null,
  });
  res.json({ brief, consultationId: upcoming?.id ?? null, scheduledAt: upcoming?.scheduledAt ?? null });
});

const UpdateClientSchema = z.object({
  tier: z.enum(["NONE", "SELF_SERVE", "GUIDED", "WHITE_GLOVE"]).optional(),
  status: z.enum(["PROSPECT", "ACTIVE", "PAUSED", "CHURNED"]).optional(),
  notes: z.string().max(5000).optional(),
  company: z.string().max(200).optional(),
});

router.patch("/admin/clients/:id", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const parsed = UpdateClientSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed." }); return; }

  const before = await prisma.client.findUnique({ where: { id: req.params.id } });
  if (!before) { res.status(404).json({ error: "Not found." }); return; }

  const data = { ...parsed.data, ...(parsed.data.tier && parsed.data.tier !== "NONE" && before.status === "PROSPECT" && parsed.data.status === undefined ? { status: "ACTIVE" } : {}) };
  const updated = await prisma.client.update({ where: { id: req.params.id }, data });

  if (parsed.data.tier && parsed.data.tier !== before.tier) {
    await audit({ actorUserId: actor.id, action: "TIER_CHANGE", entity: "Client", entityId: req.params.id, meta: { from: before.tier, to: parsed.data.tier }, ip: req.ip });
  }
  res.json(updated);
});

// ── Consultations (admin creates/edits) ───────────────────────────────────────

const ConsultationSchema = z.object({
  title: z.string().min(1).max(200),
  scheduledAt: z.string().optional(),
  durationMin: z.number().int().min(15).max(480).default(60),
  notes: z.string().max(50000).optional(),
  recordingUrl: z.string().url().optional(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).optional(),
  actionItems: z.array(z.object({ owner: z.enum(["CLIENT", "ADMIN"]), text: z.string().max(500), dueAt: z.string().optional() })).optional(),
});

router.post("/admin/clients/:id/consultations", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const client = await prisma.client.findUnique({ where: { id: req.params.id } });
  if (!client) { res.status(404).json({ error: "Client not found." }); return; }

  const parsed = ConsultationSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed.", issues: parsed.error.flatten() }); return; }
  const { actionItems, ...data } = parsed.data;

  const c = await prisma.consultation.create({
    data: {
      clientId: client.id,
      ...data,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
    },
  });

  if (actionItems?.length) {
    await prisma.actionItem.createMany({
      data: actionItems.map((ai) => ({ consultationId: c.id, owner: ai.owner, text: ai.text, dueAt: ai.dueAt ? new Date(ai.dueAt) : null })),
    });
  }

  await audit({ actorUserId: actor.id, action: "CONSULTATION_CREATE", entity: "Consultation", entityId: c.id, meta: { clientId: client.id }, ip: req.ip });
  res.status(201).json(c);
});

router.patch("/admin/consultations/:id", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const existing = await prisma.consultation.findUnique({ where: { id: req.params.id } });
  if (!existing) { res.status(404).json({ error: "Not found." }); return; }

  const parsed = ConsultationSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed." }); return; }
  const { actionItems, ...data } = parsed.data;

  const updated = await prisma.consultation.update({
    where: { id: req.params.id },
    data: { ...data, scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined },
  });

  if (data.status === "COMPLETED" && existing.status !== "COMPLETED") {
    await applyGuidedCount({
      clientId: existing.clientId,
      kind: "consultation",
      recordId: existing.id,
      when: existing.scheduledAt ?? new Date(),
      counts: true,
      alreadyCounted: existing.packageCounted,
    });
  }

  if (actionItems) {
    await prisma.actionItem.deleteMany({ where: { consultationId: req.params.id, owner: "ADMIN", sourceMilestoneKey: null } });
    await prisma.actionItem.createMany({
      data: actionItems.map((ai) => ({ consultationId: req.params.id, owner: ai.owner, text: ai.text, dueAt: ai.dueAt ? new Date(ai.dueAt) : null })),
    });
  }

  await audit({ actorUserId: actor.id, action: "CONSULTATION_UPDATE", entity: "Consultation", entityId: req.params.id, ip: req.ip });
  res.json(updated);
});

// ── Intakes inbox ─────────────────────────────────────────────────────────────



router.get("/admin/reports", async (req, res) => {
  const { status } = req.query as { status?: string };
  const reports = await prisma.report.findMany({
    where: status ? { status } : {},
    include: { client: { include: { user: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json(reports);
});

router.post("/admin/reports/:id/publish", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const report = await prisma.report.findUnique({ where: { id: req.params.id } });
  if (!report) { res.status(404).json({ error: "Not found." }); return; }
  const updated = await prisma.report.update({
    where: { id: req.params.id },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  });
  await audit({ actorUserId: actor.id, action: "REPORT_PUBLISH", entity: "Report", entityId: req.params.id, ip: req.ip });
  res.json(updated);
});

const ReportPatchSchema = z.object({
  contentMarkdown: z.string().min(1).max(100_000),
});

router.patch("/admin/reports/:id", async (req, res) => {
  const parsed = ReportPatchSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "contentMarkdown is required." }); return; }
  const updated = await prisma.report.update({
    where: { id: req.params.id as string },
    data: { contentMarkdown: parsed.data.contentMarkdown },
  });
  res.json(updated);
});

// ── Content manager: modules ───────────────────────────────────────────────────

router.get("/admin/content/modules", async (_req, res) => {
  const modules = await prisma.module.findMany({ orderBy: { order: "asc" } });
  res.json(modules);
});

const ModuleSchema = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  title: z.string().min(1).max(200),
  description: z.string().max(500),
  minTier: z.enum(["NONE", "SELF_SERVE", "GUIDED", "WHITE_GLOVE"]).default("NONE"),
  order: z.number().int().default(0),
  videoUrl: z.string().url().optional().nullable(),
  body: z.string(),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
});

router.post("/admin/content/modules", async (req, res) => {
  const parsed = ModuleSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed.", issues: parsed.error.flatten() }); return; }
  const m = await prisma.module.create({ data: parsed.data });
  res.status(201).json(m);
});

router.put("/admin/content/modules/:id", async (req, res) => {
  const parsed = ModuleSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed." }); return; }
  const m = await prisma.module.update({ where: { id: req.params.id }, data: parsed.data });
  res.json(m);
});

router.delete("/admin/content/modules/:id", async (req, res) => {
  await prisma.module.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

// ── Content manager: prompt templates ─────────────────────────────────────────

router.get("/admin/content/prompts", async (_req, res) => {
  const templates = await prisma.promptTemplate.findMany({ orderBy: [{ key: "asc" }, { version: "desc" }] });
  res.json(templates);
});

const PromptCreateSchema = z.object({
  // plan = client snapshot, admin_report = pre-call report, digest = daily digest
  key:  z.enum(["plan", "admin_report", "digest"]),
  body: z.string().min(1).max(20_000),
});

router.post("/admin/content/prompts", async (req, res) => {
  const parsed = PromptCreateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "key ('plan' or 'digest') and body are required.", issues: parsed.error.flatten() }); return; }
  const { key, body } = parsed.data;
  const latest = await prisma.promptTemplate.findFirst({ where: { key }, orderBy: { version: "desc" } });
  const version = (latest?.version ?? 0) + 1;
  await prisma.promptTemplate.updateMany({ where: { key, active: true }, data: { active: false } });
  const template = await prisma.promptTemplate.create({ data: { key, version, body, active: true } });
  res.status(201).json(template);
});

// ── Audit log ─────────────────────────────────────────────────────────────────

router.get("/admin/audit", async (req, res) => {
  const { entity, actorUserId, skip = "0", take = "50" } = req.query as Record<string, string | undefined>;
  const logs = await prisma.auditLog.findMany({
    where: {
      ...(entity ? { entity } : {}),
      ...(actorUserId ? { actorUserId } : {}),
    },
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    skip: parseInt(skip, 10) || 0,
    take: Math.min(parseInt(take, 10) || 50, 200),
  });
  res.json(logs);
});


// ── Workbench admin: workflows + outputs + messages + requests ─────────────────

const WorkflowCreateSchema = z.object({
  name:        z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  area:        z.enum(["ea", "marketing", "sales", "cs"]),
  status:      z.enum(["designing", "building", "live", "paused"]).default("designing"),
  schedule:    z.string().max(200).nullable().optional(),
  setupNote:   z.string().max(200).optional(),
});

router.post("/admin/clients/:id/workflows", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const client = await prisma.client.findUnique({ where: { id: req.params.id as string } });
  if (!client) { res.status(404).json({ error: "Client not found." }); return; }
  const parsed = WorkflowCreateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "name, description, and area are required.", issues: parsed.error.flatten() }); return; }
  if (parsed.data.status === "live") {
    res.status(409).json({error: "Use the reviewed operating guide to record live managed implementation."}); return;
  }
  const wf = await prisma.workflow.create({
    data: {
      clientId:  client.id,
      name:      parsed.data.name,
      description: parsed.data.description,
      area:      parsed.data.area,
      schedule:  parsed.data.schedule ?? null,
      status:    parsed.data.status,
      setupNote: parsed.data.setupNote ?? `Set up by ${actor.name ?? "Shea"}`,
    },
  });
  res.status(201).json(wf);
});

const WorkflowPatchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().min(1).max(2000).optional(),
  area: z.enum(["ea", "marketing", "sales", "cs"]).optional(),
  status: z.enum(["designing", "building", "live", "paused"]).optional(),
  schedule: z.string().max(200).nullable().optional(),
  setupNote: z.string().max(500).nullable().optional(),
});

router.patch("/admin/workflows/:id", async (req, res) => {
  const parsed = WorkflowPatchSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Validation failed." }); return; }
  const data = Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined));
  if (Object.keys(data).length === 0) { res.status(422).json({ error: "No editable fields." }); return; }
  const existing = await prisma.workflow.findUnique({ where: { id: req.params.id as string } });
  if (!existing) { res.status(404).json({ error: "Workflow not found." }); return; }
  if (parsed.data.status === "live" || (existing.status === "live" && parsed.data.schedule)) {
    res.status(409).json({error: "Review the operating guide before recording a live workflow or changing its schedule."}); return;
  }
  const wf = await prisma.workflow.update({ where: { id: existing.id }, data });
  res.json(wf);
});

const OutputCreateSchema = z.object({
  workflowId: z.string().min(1),
  type: z.enum(["briefing", "email_draft", "lead_list", "social_post", "quote_followup", "review_request"]),
  subject: z.string().min(1).max(200),
  content: z.string().min(1).max(20000),
});

router.post("/admin/clients/:id/outputs", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const client = await prisma.client.findUnique({ where: { id: req.params.id as string } });
  if (!client) { res.status(404).json({ error: "Client not found." }); return; }
  const parsed = OutputCreateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "workflowId, type, subject, and content are required." }); return; }
  const workflow = await prisma.workflow.findFirst({ where: { id: parsed.data.workflowId, clientId: client.id } });
  if (!workflow) { res.status(404).json({ error: "Workflow not found for this client." }); return; }
  const item = await prisma.outputItem.create({
    data: {
      workflowId: workflow.id,
      clientId: client.id,
      type: parsed.data.type,
      subject: parsed.data.subject,
      content: parsed.data.content,
      sheaBadge: `Reviewed by ${actor.name ?? "Shea"}`,
    },
  });
  res.status(201).json(item);
});

router.get("/admin/messages", async (_req, res) => {
  const threads = await prisma.clientMessage.groupBy({
    by: ["clientId"],
    _count: { id: true },
    _max: { createdAt: true },
  });
  const withClient = await Promise.all(threads.map(async (t) => {
    const latest = await prisma.clientMessage.findFirst({ where: { clientId: t.clientId }, orderBy: { createdAt: "desc" } });
    const client = await prisma.client.findUnique({ where: { id: t.clientId }, include: { user: { select: { name: true, email: true } } } });
    return { clientId: t.clientId, client, messageCount: t._count.id, latestAt: t._max.createdAt, latest };
  }));
  res.json(withClient);
});

router.get("/admin/messages/:clientId", async (req, res) => {
  const msgs = await prisma.clientMessage.findMany({ where: { clientId: req.params.clientId as string }, orderBy: { createdAt: "asc" } });
  await prisma.clientMessage.updateMany({ where: { clientId: req.params.clientId as string, fromAdmin: false, readAt: null }, data: { readAt: new Date() } });
  res.json(msgs);
});

router.post("/admin/messages/:clientId/reply", async (req, res) => {
  const actor = (req as AuthedRequest).atgUser!;
  const parsed = z.object({ body: z.string().trim().min(1).max(2000) }).safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "body is required (max 2000 chars)." }); return; }
  const msg = await prisma.clientMessage.create({ data: { clientId: req.params.clientId as string, body: parsed.data.body, fromAdmin: true } });
  res.status(201).json(msg);
});

router.get("/admin/workflow-requests", async (_req, res) => {
  const requests = await prisma.workflowRequest.findMany({ include: { client: { include: { user: { select: { name: true, email: true } } } } }, orderBy: { createdAt: "desc" } });
  res.json(requests);
});

const WorkflowRequestPatchSchema = z.object({
  status:    z.enum(["open", "acknowledged", "designing", "done"]).optional(),
  adminNote: z.string().max(2000).optional(),
});

router.patch("/admin/workflow-requests/:id", async (req, res) => {
  const parsed = WorkflowRequestPatchSchema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ error: "Invalid status or adminNote.", issues: parsed.error.flatten() }); return; }
  const { status, adminNote } = parsed.data;
  const updated = await prisma.workflowRequest.update({ where: { id: req.params.id as string }, data: { ...(status ? { status } : {}), ...(adminNote !== undefined ? { adminNote } : {}) } });
  res.json(updated);
});

return router;
}
export default createAdminRouter();
