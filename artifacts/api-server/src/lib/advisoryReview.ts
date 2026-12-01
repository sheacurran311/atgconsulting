import { z } from "zod";

const title = z.string().trim().min(1).max(180);
const detail = z.string().trim().min(1).max(1500);
const date = z.string().date();
const uuid = z.string().uuid();
const reference = z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,26}$/);
export const AdvisoryReview = z.object({
  objectives: z.array(z.object({id: uuid, title, owner: title, due: date,
    status: z.enum(["planned", "active", "achieved", "at-risk"]),
    measurement: z.object({version: z.number().int().positive(), kpiId: title, workstreamId: uuid}).strict().nullable(),
    opportunity: z.object({reference, version: z.number().int().positive()}).strict().optional(),
    evidence: z.string().trim().max(1500), clientOutcome: z.string().trim().max(1500),
  }).strict()).max(25),
  meetings: z.array(z.object({on: date, title, objectiveId: uuid, summary: detail}).strict()).max(25),
  time: z.array(z.object({id: uuid, on: date, objectiveId: uuid, minutes: z.number().int().min(1).max(1440),
    status: z.enum(["included", "pending", "approved-additional"]), changeReference: reference.optional(), evidence: detail,
  }).strict()).max(100),
  obligations: z.array(z.object({title, due: date, owner: title, status: z.enum(["open", "complete", "at-risk"])}).strict()).max(25),
  renewal: z.object({reviewOn: date, noticeOn: date, status: z.enum(["review", "renewed", "handoff", "ended"]), summary: detail}).strict().nullable(),
}).strict().superRefine((review, ctx) => {
  const issue = (message: string) => ctx.addIssue({code: "custom", message});
  const objectives = new Set(review.objectives.map(row => row.id));
  if (objectives.size !== review.objectives.length || new Set(review.time.map(row => row.id)).size !== review.time.length) {
    issue("Use unique objective and time record IDs.");
  }
  if ([...review.meetings, ...review.time].some(row => !objectives.has(row.objectiveId))) issue("Link work to an objective in this review.");
  if (review.objectives.some(row => row.status === "achieved" && (!row.measurement || !row.evidence || !row.clientOutcome))) {
    issue("An achieved objective requires a measurement source and reviewed outcome evidence.");
  }
  if (review.time.some(row => Boolean(row.changeReference) !== (row.status === "approved-additional"))) {
    issue("Approved additional time requires an accepted change order.");
  }
});

export type AdvisoryReviewInput = z.infer<typeof AdvisoryReview>;

export function advisoryUtilization(review: AdvisoryReviewInput | undefined, allocatedHours: number, priorHours: number) {
  if (!review) return {allocatedHours, includedHours: priorHours, pendingHours: null, approvedAdditionalHours: null};
  const hours = (status: AdvisoryReviewInput["time"][number]["status"]) =>
    review.time.reduce((total, row) => total + (row.status === status ? row.minutes : 0), 0) / 60;
  return {allocatedHours, includedHours: hours("included"), pendingHours: hours("pending"), approvedAdditionalHours: hours("approved-additional")};
}

export function clientAdvisoryReview(review: AdvisoryReviewInput) {
  return {objectives: review.objectives.map(({evidence: _evidence, opportunity: _opportunity, ...row}) => row), meetings: review.meetings,
    obligations: review.obligations, renewal: review.renewal};
}
