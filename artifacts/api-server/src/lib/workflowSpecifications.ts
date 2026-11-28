import { catalog } from "./workflowRegistry";
export type { Spec } from "./workflowRegistry";
import { kpiRegistry } from "./engagementMeasurement";
import { workflowCandidates } from "./serviceWorkflowLinks";

import { workflowEstimateCatalog } from "./workflowEstimateCatalog";

export const workflowSpecifications = catalog.map(spec => {
  const sizing = workflowEstimateCatalog.find(item => item.id === spec.sizingId);
  if (!sizing) throw new Error("Unknown sizing reference for " + spec.id);
  return {
    ...spec, difficulty: sizing.difficulty,
    effort: sizing.low + " to " + sizing.high + (sizing.openRange ? "+" : "") + " preliminary implementation hours. Size discovery, QA and training separately.",
    support: sizing.support + " preliminary support level. " + spec.support,
    dependency: sizing.guard + ". " + spec.dependency,
    version: 1, status: "implementation specification" as const, candidates: workflowCandidates(spec.serviceId),
    metric: kpiRegistry.find(metric => metric.id === spec.kpi)?.name ?? spec.kpi,
  };
});
