import type { Prisma } from "@prisma/client";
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
