import { z } from "zod";
import { transformationServices } from "./transformationServices";
import { catalog, specificationRef } from "./workflowRegistry";

const reviewStages = ["kickoff", "access", "testing", "acceptance", "training", "handoff", "support", "offboarding"] as const;
export const ManagedPlaybook = z.object({
  mode: z.enum(["guided", "dfy"]),
  specification: specificationRef,
  reviews: z.array(z.object({stage: z.enum(reviewStages), reviewedOn: z.string().date(),
    evidence: z.string().trim().min(1).max(1500)}).strict()).max(reviewStages.length),
}).strict().superRefine(({reviews}, ctx) => {
  const reviewed = new Set(reviews.map(row => row.stage));
  if (reviewed.size !== reviews.length) ctx.addIssue({code: "custom", message: "Record one review per playbook stage."});
});
export type ManagedPlaybookInput = z.infer<typeof ManagedPlaybook>;
export const managedPlaybookOptions = catalog.map(({id, serviceId, title}) => ({id, serviceId, title}));

export function managedPlaybook(serviceId: string, selection: ManagedPlaybookInput) {
  const service = transformationServices.find(row => row.id === serviceId);
  const spec = catalog.find(row => row.id === selection.specification.id && row.serviceId === serviceId);
  if (!service || !spec || !service.delivery.includes(selection.mode)) return null;
  const guided = selection.mode === "guided";
  const guide = {
    kickoff: [service.kickoff, service.proposal],
    access: [spec.dependency, spec.inputs, spec.approval],
    testing: [...spec.tests, spec.duplicate, spec.exception],
    acceptance: [spec.acceptance, spec.output],
    training: [spec.handoff, spec.recovery],
    handoff: [...spec.steps, spec.output],
    support: [spec.monitoring, spec.support, spec.expenses],
    offboarding: [spec.recovery, "Transfer the guide and deliverables, review retention and confirm account access removal with the owner."],
  };
  return {
    title: spec.title, service: service.name, mode: selection.mode,
    stages: reviewStages.map(id => ({
      id, guidance: guide[id], owner: id === "acceptance" ? "Client decision owner" :
        guided ? "Client operator with ATG guidance" : "ATG operator with client approval",
    })),
  };
}

export function requiredPlaybookStages(status: string) {
  if (status === "configured") return reviewStages.slice(0, 2);
  if (status === "tested") return reviewStages.slice(0, 3);
  if (status === "live") return reviewStages.slice(0, 7);
  return status === "offboarded" ? ["offboarding"] as const : [];
}
