import type { Prisma } from "@prisma/client";
import { governanceReview } from "./businessContext";
import { z } from "zod";
import { specificationRef } from "./workflowRegistry";

const milestoneSchema = z.object({
  source: z.literal("approved_proposal"),
  milestones: z.array(z.object({sequence: z.number().int().positive(), title: z.string(), deliverable: z.string(),estimateWorkstream:z.object({workstreamId:z.string().uuid(),estimateVersion:z.number().int().positive(),label:z.string(),specification:specificationRef.optional()}).optional()})).max(50),
});
type Database = Pick<Prisma.TransactionClient, "discoveryIntake" | "discoveryProposal" | "consultation" | "actionItem">;
export async function acceptedDelivery(db: Database, clientId: string, intakeId: string) {
  if (!await db.discoveryIntake.findFirst({where: {id: intakeId, clientId}, select: {id: true}})) return null;
  const proposal = await db.discoveryProposal.findUnique({where: {discoveryIntakeId: intakeId}});
  if (!proposal?.acceptedAt || !proposal.approvedAt || !["approved", "portal_published"].includes(proposal.status)) return null;
  try {
    const parsed = milestoneSchema.safeParse(JSON.parse(proposal.deliveryPlanJson));
    return parsed.success ? {id: proposal.id, approvedAt: proposal.approvedAt, milestones: parsed.data.milestones} : null;
  } catch {return null;}
}

type AuthorizationDatabase = Pick<Prisma.TransactionClient, "businessContextVersion" | "discoveryProposal" | "discoveryIntake" | "engagementRevision">;

export async function managedMilestoneHolds(db: AuthorizationDatabase, clientId: string,
  items: {id: string; sourceMilestoneKey?: string | null; specificationStage?: string | null}[]) {
  const active = items.flatMap(item => {
    if (item.specificationStage !== "installed" && item.specificationStage !== "production-tested") return [];
    const [proposalId, sequence] = (item.sourceMilestoneKey ?? "").split(":");
    return proposalId && sequence ? [{id: item.id, proposalId, sequence}] : [];
  });
  if (!active.length) return new Set<string>();
  const [context, proposals] = await Promise.all([
    db.businessContextVersion.findFirst({where: {clientId}, orderBy: {version: "desc"}}),
    db.discoveryProposal.findMany({where: {id: {in: active.map(item => item.proposalId)}},
      select: {id: true, discoveryIntakeId: true}}),
  ]);
  const intakes = await db.discoveryIntake.findMany({where: {clientId, id: {in: proposals.map(row => row.discoveryIntakeId)}}, select: {id: true}});
  const allowed = new Set(intakes.map(row => row.id));
  const workspaces = new Map(proposals.filter(row => allowed.has(row.discoveryIntakeId)).map(row => [row.id, row.discoveryIntakeId]));
  const reviews = await db.engagementRevision.findMany({where: {clientId, workspace: {in: [...workspaces.values()]},
    kind: "managed-milestone-authorization"}, distinct: ["workspace", "period"], orderBy: {version: "desc"}});
  const byKey = new Map(reviews.map(row => [row.workspace + ":" + row.period, JSON.parse(row.content) as {
    activation: {contextVersion: number}; serviceId: string;
  }]));
  return new Set(active.filter(item => {
    const proof = byKey.get(workspaces.get(item.proposalId) + ":" + item.sequence);
    return !context || !proof || proof.activation.contextVersion !== context.version ||
      governanceReview(JSON.parse(context.content), clientId, proof.serviceId).status !== "cleared";
  }).map(item => item.id));
}
