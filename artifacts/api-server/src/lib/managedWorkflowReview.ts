import { z } from "zod";

const note = z.string().trim().min(1).max(1500);
const reference = z.string().trim().min(1).max(200);
const reviewedAt = z.string().datetime({offset: true});
const version = z.number().int().positive();
export const ManagedWorkflowReview = z.discriminatedUnion("kind", [
  z.object({kind: z.literal("telemetry"), occurredAt: reviewedAt, status: z.enum(["healthy", "degraded", "failed"]),
    sourceSystem: reference, sourceRecord: reference, costCents: z.number().int().nonnegative().max(100_000_000).nullable(),
    evidence: note, clientSummary: z.string().trim().max(1500)}).strict(),
  z.object({kind: z.literal("proposed"), incidentVersion: version, action: note, evidence: note, clientSummary: z.string().trim().max(1500)}).strict(),
  z.object({kind: z.literal("approved"), proposalVersion: version, authorization: note, clientSummary: z.string().trim().max(1500)}).strict(),
  z.object({kind: z.literal("verified"), approvalVersion: version, evidence: note, clientSummary: z.string().trim().max(1500)}).strict(),
]);
export type ManagedWorkflowReviewInput = z.infer<typeof ManagedWorkflowReview>;

export function managedReviewLink(change: ManagedWorkflowReviewInput) {
  if (change.kind === "proposed") return {version: change.incidentVersion, kind: "telemetry" as const};
  if (change.kind === "approved") return {version: change.proposalVersion, kind: "proposed" as const};
  if (change.kind === "verified") return {version: change.approvalVersion, kind: "approved" as const};
  return null;
}

export const managedSource = (value: string) => value.trim().normalize("NFKC").toLowerCase();

export type ManagedReviewRow = {workflowId: string; version: number; reviewedOn: string; content: ManagedWorkflowReviewInput};

export function clientManagedEvidence(rows: ManagedReviewRow[]) {
  return rows.flatMap(({workflowId, version, reviewedOn, content}) => content.clientSummary ? [{
    workflowId, version, reviewedOn, kind: content.kind, clientSummary: content.clientSummary,
    ...(content.kind === "telemetry" ? {status: content.status, occurredAt: content.occurredAt} : {}),
  }] : []);
}
