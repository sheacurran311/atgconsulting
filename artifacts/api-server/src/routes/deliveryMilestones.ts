import { catalog, specificationRef } from "../lib/workflowRegistry";
import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/db";
import { withUser, requireAdmin, type AuthedRequest } from "../lib/auth";
import { governanceReview } from "../lib/businessContext";
import { lockClientGovernance } from "../lib/clientGovernanceLock";
import { audit } from "../lib/audit";
import { acceptedDelivery, managedMilestoneHolds } from "../lib/acceptedDelivery";

const path = "/admin/clients/:clientId/discovery/:intakeId/delivery";
const assignment = z.object({
  consultationId: z.string().min(1).max(100), owner: z.enum(["CLIENT", "ADMIN"]), dueAt: z.string().date(),
  clientVisible: z.boolean(), done: z.boolean(), evidenceReference: z.string().trim().max(500),
  workflow: z.object({reference: specificationRef, stage: z.enum(["specified", "validated-template", "installed", "production-tested"])}).strict().nullable().optional(),
  activation: z.object({contextVersion: z.number().int().positive(), approvedOn: z.string().date(),
    authorizationReference: z.string().trim().min(1).max(200)}).strict().optional(),
  expectedUpdatedAt: z.string().datetime().nullable(),
}).strict().refine(item => !item.done || !!item.evidenceReference, "Completed milestones require verification evidence.");
const action = {id: true, consultationId: true, owner: true, done: true, dueAt: true,
  specificationId: true, specificationVersion: true, specificationStage: true,
  clientVisible: true, evidenceReference: true, updatedAt: true, sourceMilestoneKey: true} as const;

export function createDeliveryMilestonesRouter(auth = [withUser, requireAdmin]) {
  const router = Router();
  router.use(path, ...auth, (req, res, next) => {
    const actor = (req as AuthedRequest).atgUser;
    res.set("Cache-Control", "private, no-store");
    if (!actor || actor.role !== "ADMIN" || actor.isImpersonating) {res.sendStatus(403); return;}
    next();
  });
  router.get(path, async (req, res) => {
    const clientId = String(req.params.clientId);
    const accepted = await acceptedDelivery(prisma, clientId, String(req.params.intakeId));
    const consultations = accepted ? await prisma.consultation.findMany({
      where: {clientId, status: {not: "CANCELLED"}}, orderBy: {createdAt: "desc"}, take: 100, select: {id: true, title: true},
    }) : [];
    const rows = accepted ? await prisma.actionItem.findMany({
      where: {consultation: {clientId}, sourceMilestoneKey: {in: accepted.milestones.map(item => accepted.id + ":" + item.sequence)}}, select: action,
    }) : [];
    const holds = await managedMilestoneHolds(prisma, clientId, rows);
    res.json({consultations, milestones: accepted?.milestones.map(item => {
      const assignment = rows.find(row => row.sourceMilestoneKey === accepted.id + ":" + item.sequence);
      return {...item, assignment: assignment ? {...assignment, authorizationReviewRequired: holds.has(assignment.id)} : null};
    }) ?? []});
  });
  router.put(path + "/:sequence", async (req, res) => {
    const input = assignment.safeParse(req.body);
    if (!input.success) {res.status(422).json({error: input.error.issues.map(item => item.message).join(" · ")}); return;}
    const clientId = String(req.params.clientId);
    const intakeId = String(req.params.intakeId);
    const actor = (req as AuthedRequest).atgUser!;
    try {
      const result = await prisma.$transaction(async db => {
        await lockClientGovernance(db, clientId);
        const accepted = await acceptedDelivery(db, clientId, intakeId);
        const sequence = Number(req.params.sequence);
        const milestone = accepted?.milestones.find(item => item.sequence === sequence);
        if (!accepted || !milestone || !await db.consultation.findFirst({
          where: {id: input.data.consultationId, clientId, status: {not: "CANCELLED"}}, select: {id: true},
        })) return "missing";
        const sourceMilestoneKey = accepted.id + ":" + milestone.sequence;
        const item = await db.actionItem.findUnique({where: {sourceMilestoneKey}});
        if ((item?.updatedAt?.toISOString() ?? null) !== input.data.expectedUpdatedAt) return "stale";
        const bound=milestone.estimateWorkstream?.specification;
        if(bound && input.data.workflow!==undefined && input.data.workflow?.reference.id!==bound.id)return "scope";
        const workflow = input.data.workflow ?? (bound && !item?.specificationId ? {reference:bound,stage:"specified"} : input.data.workflow);
        const stage = workflow === undefined ? item?.specificationStage : workflow?.stage;
        if (stage && stage !== "specified" && !input.data.evidenceReference) return "evidence";
        const activeStage = stage === "installed" || stage === "production-tested";
        const priorActive = item?.specificationStage === "installed" || item?.specificationStage === "production-tested";
        if (priorActive && (!activeStage || (workflow && workflow.reference.id !== item?.specificationId))) return "scope";
        const promoted = activeStage && (!priorActive || stage !== item?.specificationStage || (!item?.clientVisible && input.data.clientVisible));
        if (promoted) {
          const activation = input.data.activation;
          const selection = workflow?.reference ?? bound ?? (item?.specificationId ? {id: item.specificationId} : null);
          const serviceId = catalog.find(spec => spec.id === selection?.id)?.serviceId;
          const context = await db.businessContextVersion.findFirst({where: {clientId}, orderBy: {version: "desc"}});
          if (!activation || !context || activation.contextVersion !== context.version || activation.approvedOn > new Date().toISOString().slice(0, 10) ||
              !serviceId || governanceReview(JSON.parse(context.content), clientId, serviceId).status !== "cleared") return "governance";
          const where = {clientId, workspace: intakeId, kind: "managed-milestone-authorization", period: String(sequence)};
          const previous = await db.engagementRevision.findFirst({where, orderBy: {version: "desc"}, select: {version: true}});
          await db.engagementRevision.create({data: {...where, version: (previous?.version ?? 0) + 1, status: "internal",
            actorUserId: actor.id, content: JSON.stringify({activation, serviceId, stage, specificationId: selection?.id})}});
        }
        const data = {
          ...(workflow === undefined ? {} : {specificationId: workflow?.reference.id ?? null,
            specificationVersion: workflow?.reference.version ?? null, specificationStage: workflow?.stage ?? null}),
          consultationId: input.data.consultationId, owner: input.data.owner, done: input.data.done,
          clientVisible: input.data.clientVisible, evidenceReference: input.data.evidenceReference || null,
          dueAt: new Date(input.data.dueAt + "T00:00:00.000Z"),
        };
        return item ? db.actionItem.update({where: {id: item.id}, data, select: action}) : db.actionItem.create({
          data: {...data, sourceMilestoneKey, text: (milestone.title + " · " + milestone.deliverable).slice(0, 500)}, select: action,
        });
      }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
      if(result==="scope"){res.status(409).json({error:"The selected specification must match the accepted estimate workstream."});return;}
      if (result === "governance") { res.status(409).json({error: "Use reviewed authorization for the current client context before marking this milestone installed or production-tested."}); return; }
      if (result === "evidence") {res.status(422).json({error: "Record private evidence for the selected verification stage."}); return;}
      if (result === "missing") {res.status(404).json({error: "An accepted milestone and a consultation for this client are required."}); return;}
      if (result === "stale") {res.status(409).json({error: "This assignment changed. Reload before saving."}); return;}
      await audit({actorUserId: actor.id, action: "DELIVERY_MILESTONE_ASSIGNED", entity: "ActionItem", entityId: result.id,
        meta: {clientId, intakeId, clientVisible: result.clientVisible}});
      res.json(result);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
        res.status(409).json({error: "This assignment changed. Reload before saving."}); return;
      }
      throw error;
    }
  });
  return router;
}
export default createDeliveryMilestonesRouter();
