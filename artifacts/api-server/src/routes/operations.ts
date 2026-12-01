import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../lib/db";
import { withUser, requireAuth, requireAdmin, type AuthedRequest } from "../lib/auth";
import { Prisma } from "@prisma/client";
import { lockClientGovernance } from "../lib/clientGovernanceLock";
import { clientManagedEvidence, ManagedWorkflowReview, managedReviewLink, managedSource, type ManagedReviewRow } from "../lib/managedWorkflowReview";
import { managedPlaybook, managedPlaybookOptions } from "../lib/managedPlaybook";
import { audit } from "../lib/audit";
import { activeOperatingWorkflow, buildOperatingPlan, OperatingPlanSchema, operatingGovernanceReasons, operatingPlanMarkdown, publishedOperatingPlan, type OperatingPlanContent } from "../lib/operatingPlan";

type GuideDatabase = Pick<Prisma.TransactionClient, "operatingPlan" | "engagementRevision" | "businessContextVersion" | "discoveryIntake">;
const publicationKey = (clientId: string, version: number) => ({
  clientId, workspace: "unlinked", kind: "operating-guide-publication", period: "", version,
});

async function operatingContext(db: GuideDatabase, clientId: string) {
  const [context, intake] = await Promise.all([
    db.businessContextVersion.findFirst({where: {clientId}, orderBy: {version: "desc"}}),
    db.discoveryIntake.findFirst({where: {clientId, consentGiven: true}, orderBy: {createdAt: "desc"}, select: {answers: true}}),
  ]);
  return {
    clientId, today: new Date().toISOString().slice(0, 10), trustedIntake: buildOperatingPlan(intake?.answers),
    context: context ? {version: context.version, profile: JSON.parse(context.content)} : null,
  };
}

async function governanceHolds(db: GuideDatabase, clientId: string,
  plan: {publishedContent: string | null; publishedVersion?: number | null}) {
  const published = plan.publishedContent ? OperatingPlanSchema.parse(JSON.parse(plan.publishedContent)) : null;
  const active = published?.workflows.filter(activeOperatingWorkflow) ?? [];
  if (!active.length) return [];
  const review = plan.publishedVersion && await db.engagementRevision.findUnique({where: {
    clientId_workspace_kind_period_version: publicationKey(clientId, plan.publishedVersion),
  }});
  if (!review) return active.map(workflow => ({workflowId: workflow.id, reasons: ["Review the original authorization for this published workflow."]}));
  const recorded = OperatingPlanSchema.parse(JSON.parse(review.content));
  const governance = await operatingContext(db, clientId);
  return active.flatMap(workflow => {
    const original = recorded.workflows.find(item => item.id === workflow.id);
    const scoped = original && {...recorded, workflows: [original]};
    const reasons = scoped ? operatingGovernanceReasons({...governance, current: scoped, prior: scoped})
      : ["Review the exact workflow revision."];
    return reasons.length ? [{workflowId: workflow.id, reasons}] : [];
  });
}

const managedKind = "managed-workflow-review";
const managedScope = (clientId: string) => ({clientId, workspace: "unlinked", kind: managedKind});
const managedRow = (row: {period: string; version: number; content: string; createdAt: Date}): ManagedReviewRow => ({
  workflowId: row.period, version: row.version, reviewedOn: row.createdAt.toISOString(),
  content: ManagedWorkflowReview.parse(JSON.parse(row.content)),
});

async function managedReviews(db: GuideDatabase, clientId: string, workflowIds: string[]) {
  const rows = await Promise.all(workflowIds.map(period => db.engagementRevision.findMany({
    where: {...managedScope(clientId), period}, orderBy: {version: "desc"}, take: 25,
  })));
  return rows.flatMap(history => history.map(managedRow));
}

export function createOperationsRouter(resolve: RequestHandler = withUser) {
  const router = Router();
  const adminPath = "/admin/clients/:id/operations";
  const clientPath = "/client/operations";
  router.use([adminPath, clientPath], resolve);
  router.use(adminPath, (req, res, next) => {
    if ((req as AuthedRequest).atgUser?.isImpersonating) { res.sendStatus(403); return; }
    next();
  });
  const clientId = (req: AuthedRequest) => req.atgUser?.clientId;

  router.get(`${adminPath}/playbooks`, requireAdmin, async (req, res) => {
    if (!await prisma.client.findUnique({where: {id: String(req.params.id)}, select: {id: true}})) {res.sendStatus(404); return;}
    const playbooks = managedPlaybookOptions.map(option => ({...option,
      guided: managedPlaybook(option.serviceId, {mode: "guided", specification: {id: option.id, version: 1}, reviews: []}),
      dfy: managedPlaybook(option.serviceId, {mode: "dfy", specification: {id: option.id, version: 1}, reviews: []}),
    }));
    res.set("Cache-Control", "private, no-store");
    res.json({playbooks});
  });
  router.get(adminPath, requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const plan = await prisma.operatingPlan.findUnique({where: {clientId: id}, include: {events: {orderBy: {createdAt: "desc"}, take: 50}}});
    const content = plan && OperatingPlanSchema.parse(JSON.parse(plan.content));
    res.set("Cache-Control", "private, no-store");
    res.json({plan, governanceHolds: plan ? await governanceHolds(prisma, id, plan) : [],
      managedReviews: content?.workflows.some(item => item.playbook)
        ? await managedReviews(prisma, id, content.workflows.filter(item => item.playbook).map(item => item.id)) : []});
  });

  router.post(`${adminPath}/workflows/:workflowId/reviews`, requireAdmin, async (req, res) => {
    const clientId = String(req.params.id);
    const workflowId = String(req.params.workflowId);
    const actorUserId = (req as AuthedRequest).atgUser!.id;
    const input = z.object({expectedVersion: z.number().int().nonnegative(), review: ManagedWorkflowReview}).strict().safeParse(req.body);
    if (!input.success) {res.status(422).json({error: "Provide a valid reviewed source or remediation decision."}); return;}
    const {review, expectedVersion} = input.data;
    const result = await prisma.$transaction(async db => {
      await lockClientGovernance(db, clientId);
      const plan = await db.operatingPlan.findUnique({where: {clientId}});
      const published = plan?.publishedContent && OperatingPlanSchema.parse(JSON.parse(plan.publishedContent));
      const item = published && published.workflows.find(row => row.id === workflowId);
      if (!plan || !item || !item.playbook) return "missing";
      const where = {...managedScope(clientId), period: workflowId};
      const latest = await db.engagementRevision.findFirst({where, orderBy: {version: "desc"}});
      if ((latest?.version ?? 0) !== expectedVersion) return "stale";
      if (review.kind === "telemetry") {
        if (Date.parse(review.occurredAt) > Date.now()) return "invalid";
        const all = await db.engagementRevision.findMany({where: managedScope(clientId), select: {content: true}});
        if (all.some(row => {
          const existing = ManagedWorkflowReview.parse(JSON.parse(row.content));
          return existing.kind === "telemetry" && managedSource(existing.sourceSystem) === managedSource(review.sourceSystem) &&
            managedSource(existing.sourceRecord) === managedSource(review.sourceRecord);
        })) return "duplicate";
      } else {
        const link = managedReviewLink(review)!;
        const parent = await db.engagementRevision.findFirst({where: {...where, version: link.version}});
        const linked = parent && ManagedWorkflowReview.parse(JSON.parse(parent.content));
        if (!linked || linked.kind !== link.kind || (linked.kind === "telemetry" && linked.status === "healthy")) return "invalid";
        const next = await db.engagementRevision.findMany({where: {...where, version: {gt: link.version}}, select: {content: true}});
        if (next.some(row => {
          const candidate = ManagedWorkflowReview.parse(JSON.parse(row.content));
          return candidate.kind === review.kind && managedReviewLink(candidate)?.version === link.version;
        })) return "duplicate";
        if (review.kind === "verified" && (await governanceHolds(db, clientId, plan)).some(hold => hold.workflowId === workflowId)) {
          return "held";
        }
      }
      return db.engagementRevision.create({data: {...where, version: expectedVersion + 1,
        content: JSON.stringify(review), actorUserId, status: "internal"}});
    });
    if (result === "missing") {res.sendStatus(404); return;}
    if (result === "invalid") {res.status(422).json({error: "Use existing reviewed evidence for this workflow and a valid event date."}); return;}
    if (result === "held") {res.status(409).json({error: "Resolve the workflow authorization review before verifying remediation."}); return;}
    if (result === "stale" || result === "duplicate") {res.status(409).json({error: "This review changed or already exists. Reload the workflow history."}); return;}
    res.status(201).json({review: managedRow(result)});
  });

  router.post(adminPath, requireAdmin, async (req, res) => {
    const id = req.params.id as string;
    if (!await prisma.client.findUnique({ where: { id }, select: { id: true } })) { res.status(404).json({ error: "Client not found." }); return; }
    if (await prisma.operatingPlan.findUnique({ where: { clientId: id } })) { res.status(409).json({ error: "A plan already exists. Edit it rather than overwriting progress." }); return; }
    const intake = await prisma.discoveryIntake.findFirst({ where: { clientId: id, consentGiven: true }, orderBy: { createdAt: "desc" } });
    try {
      const plan = await prisma.operatingPlan.create({ data: { clientId: id, content: JSON.stringify(buildOperatingPlan(intake?.answers)) } });
      await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: "OPERATING_PLAN_CREATED", entity: "OperatingPlan", entityId: plan.id });
      res.status(201).json({ plan });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") { res.status(409).json({ error: "A plan was just created. Reload it." }); return; }
      throw err;
    }
  });
  router.put(adminPath, requireAdmin, async (req, res) => {
    const body = z.object({ version: z.number().int().positive(), content: OperatingPlanSchema, internalNotes: z.string().max(10000) }).safeParse(req.body);
    if (!body.success) { res.status(422).json({ error: body.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }); return; }
    const client = req.params.id as string;
    const result = await saveOrPublish(client, (req as AuthedRequest).atgUser!.id, body.data.version, body.data.content, body.data.internalNotes);
    if (result !== "ok") { res.status(result.status).json({error: result.error}); return; }
    await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: "OPERATING_PLAN_UPDATED", entity: "Client", entityId: req.params.id as string });
    res.json({ ok: true });
  });
  router.post(`${adminPath}/publish`, requireAdmin, async (req, res) => {
    const body = z.object({ version: z.number().int().positive() }).safeParse(req.body);
    if (!body.success) { res.status(422).json({ error: "A saved version is required." }); return; }
    const id = String(req.params.id);
    const result = await saveOrPublish(id, (req as AuthedRequest).atgUser!.id, body.data.version);
    if (result !== "ok") { res.status(result.status).json({error: result.error}); return; }
    await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: "OPERATING_PLAN_PUBLISHED", entity: "Client", entityId: id });
    res.json({ ok: true });
  });
  async function saveOrPublish(id: string, actorUserId: string, expectedVersion: number, draft?: OperatingPlanContent, internalNotes?: string) {
    return prisma.$transaction(async db => {
      await lockClientGovernance(db, id);
      const plan = await db.operatingPlan.findUnique({where: {clientId: id}});
      if (!plan) return {status: 404, error: "No plan yet."};
      if (plan.version !== expectedVersion) return {status: 409, error: "The plan changed. Reload before continuing."};
      const saved = OperatingPlanSchema.safeParse(JSON.parse(plan.content));
      if (!saved.success) return {status: 422, error: "Review and save a valid plan first."};
      const governance = await operatingContext(db, id);
      const content = draft ?? saved.data;
      const published = plan.publishedContent ? OperatingPlanSchema.parse(JSON.parse(plan.publishedContent)) : null;
      const reasons = operatingGovernanceReasons({...governance, current: content, prior: saved.data, published});
      if (reasons.length) return {status: 409, error: reasons.join(" ")};
      if (draft) {
        const activate = draft.workflows.filter(item => item.playbook && item.status === "live" &&
          saved.data.workflows.find(row => row.id === item.id)?.status !== "live");
        if (activate.some(item => !published?.workflows.some(row => row.id === item.id && row.status === "tested" &&
          row.playbook?.specification.id === item.playbook?.specification.id) || plan.acceptedVersion !== plan.publishedVersion)) {
          return {status: 409, error: "Publish the tested playbook and record the client's review before marking managed work live."};
        }
        if (activate.length && (await governanceHolds(db, id, plan)).some(hold => activate.some(item => item.id === hold.workflowId))) {
          return {status: 409, error: "Publish and accept new test evidence under the current context before marking this workflow live."};
        }
      }
      const data = draft ? {content: JSON.stringify(content), internalNotes, version: {increment: 1}}
        : {publishedContent: JSON.stringify(publishedOperatingPlan(content)), publishedVersion: expectedVersion, publishedAt: new Date()};
      const updated = await db.operatingPlan.updateMany({where: {id: plan.id, version: expectedVersion}, data});
      if (!updated.count) return {status: 409, error: "The plan changed. Reload before continuing."};
      if (!draft) {
        const key = publicationKey(id, expectedVersion);
        await db.engagementRevision.upsert({where: {clientId_workspace_kind_period_version: key},
          create: {...key, content: JSON.stringify(content), actorUserId, status: "internal"}, update: {}});
      }
      return "ok" as const;
    }).catch(error => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return {status: 409, error: "The client's governance context changed. Reload and review."};
      throw error;
    });
  }

  router.get(clientPath, requireAuth, async (req, res) => {
    const id = clientId(req as AuthedRequest);
    if (!id) { res.status(404).json({ error: "No client profile." }); return; }
    const plan = await prisma.operatingPlan.findUnique({ where: { clientId: id }, select: { id: true, publishedContent: true, publishedVersion: true, publishedAt: true, acceptedVersion: true, acceptedAt: true, events: { orderBy: { createdAt: "desc" }, take: 50 } } });
    res.set("Cache-Control", "private, no-store");
    const content = plan?.publishedContent ? OperatingPlanSchema.parse(JSON.parse(plan.publishedContent)) : null;
    const holds = plan && content ? await governanceHolds(prisma, id, plan) : [];
    const managed = content?.workflows.filter(item => item.playbook) ?? [];
    res.json({plan: plan && content ? {...plan, publishedContent: JSON.stringify(publishedOperatingPlan(content))} : null,
      governanceHolds: holds.map(({workflowId}) => ({workflowId})),
      playbooks: managed.flatMap(item => item.serviceId && item.playbook
        ? [{workflowId: item.id, guide: managedPlaybook(item.serviceId, item.playbook)}] : []),
      managedReviews: managed.length ? clientManagedEvidence(await managedReviews(prisma, id, managed.map(item => item.id))) : []});
  });
  router.get(`${clientPath}/download`, requireAuth, async (req, res) => {
    const id = clientId(req as AuthedRequest);
    if (!id) { res.status(404).json({ error: "No client profile." }); return; }
    const plan = await prisma.operatingPlan.findUnique({ where: { clientId: id }, select: {publishedContent: true, publishedVersion: true} });
    if (!plan?.publishedContent) { res.status(404).json({ error: "Your guide has not been published yet." }); return; }
    res.set("Cache-Control", "private, no-store");
    const content = publishedOperatingPlan(OperatingPlanSchema.parse(JSON.parse(plan.publishedContent)));
    const held = new Set((await governanceHolds(prisma, id, plan)).map(item => item.workflowId));
    const workflowId = typeof req.query.workflow === "string" ? req.query.workflow : null;
    const workflow = workflowId ? content.workflows.find((w) => w.id === workflowId) : null;
    if (workflow && held.has(workflow.id)) { res.status(409).json({error: "Authorization review is required for this workflow."}); return; }
    if (workflowId && !workflow) { res.status(404).json({ error: "Workflow not found in your published guide." }); return; }
    res.setHeader("Content-Disposition", `attachment; filename="ATG-${workflow ? workflow.id : "operating-guide"}.md"`);
    const allowed = workflow ? [workflow] : content.workflows.filter(item => !held.has(item.id));
    const output = operatingPlanMarkdown({...content, workflows: allowed}) +
      (held.size && !workflow ? "\n\nWorkflows under authorization review are excluded from the setup instructions.\n" : "");
    res.type("text/markdown").send(workflow ? `${output}\n\n## Installation checklist\n\n1. Confirm the platform supports every required read/write action.\n2. Connect only the customer's authorized accounts; keep personal and business contexts separate.\n3. Configure the trigger, instructions, permissions, and approval gates above.\n4. Test a normal case, duplicate input, changed date, missing information, revoked access, and failed write.\n5. Check the resulting records, not just the agent's response.\n6. Demonstrate pause, retry, and manual recovery to the owner.\n7. Record dated evidence and obtain acceptance before enabling the agreed schedule.\n\nThis is a setup brief, not executable software. Importing text alone does not connect accounts or activate automation.\n` : output);
  });
  router.post(`${clientPath}/accept`, requireAuth, async (req, res) => {
    const body = z.object({ version: z.number().int().positive(), confirmed: z.literal(true) }).safeParse(req.body);
    const id = clientId(req as AuthedRequest);
    if ((req as AuthedRequest).atgUser?.isImpersonating) { res.sendStatus(403); return; }
    if (!id || !body.success) { res.status(422).json({ error: "Confirm that you reviewed this published version." }); return; }
    const result = await prisma.$transaction(async db => {
      await lockClientGovernance(db, id);
      const plan = await db.operatingPlan.findUnique({where: {clientId: id}, select: {publishedVersion: true, publishedContent: true}});
      if (!plan?.publishedContent || plan.publishedVersion !== body.data.version) return false;
      if ((await governanceHolds(db, id, plan)).length) return false;
      const accepted = await db.operatingPlan.updateMany({where: {clientId: id, publishedVersion: body.data.version,
        publishedContent: {not: null}}, data: {acceptedVersion: body.data.version, acceptedAt: new Date()}});
      return accepted.count > 0;
    });
    if (!result) { res.status(409).json({error: "Reload the current guide after any pending authorization review."}); return; }
    await audit({ actorUserId: (req as AuthedRequest).atgUser!.id, action: "OPERATING_PLAN_ACCEPTED", entity: "Client", entityId: id });
    res.json({ ok: true });
  });
  const EventBody = z.object({ kind: z.enum(["feedback", "test_result", "incident", "successful_run", "measurement"]), note: z.string().trim().min(5).max(2000) });
  router.post(`${clientPath}/events`, requireAuth, async (req, res) => {
    const body = EventBody.safeParse(req.body);
    const id = clientId(req as AuthedRequest);
    if ((req as AuthedRequest).atgUser?.isImpersonating) { res.sendStatus(403); return; }
    if (!id || !body.success) { res.status(422).json({ error: "Choose a report type and enter 5–2,000 characters." }); return; }
    const plan = await prisma.operatingPlan.findUnique({ where: { clientId: id }, select: { id: true, publishedContent: true } });
    if (!plan?.publishedContent) { res.status(404).json({ error: "No published operating guide." }); return; }
    const event = await prisma.operatingEvent.create({ data: { planId: plan.id, actorUserId: (req as AuthedRequest).atgUser!.id, ...body.data } });
    res.status(201).json({ event });
  });
  router.patch(`${adminPath}/events/:eventId`, requireAdmin, async (req, res) => {
    const body = z.object({ resolved: z.boolean() }).safeParse(req.body);
    if (!body.success) { res.status(422).json({ error: "A resolution status is required." }); return; }
    const result = await prisma.operatingEvent.updateMany({ where: { id: req.params.eventId as string, plan: { clientId: req.params.id as string } }, data: { resolvedAt: body.data.resolved ? new Date() : null } });
    if (!result.count) { res.status(404).json({ error: "Report not found." }); return; }
    res.json({ ok: true });
  });
  return router;
}
export default createOperationsRouter();
