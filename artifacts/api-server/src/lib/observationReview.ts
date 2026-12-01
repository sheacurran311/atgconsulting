import { kpiRegistry, type MeasurementPlanInput } from "./engagementMeasurement";
import type { ValueReportInput } from "./engagementWorkspace";

type Observation = ValueReportInput["kpis"][number];

export function reviewObservation(row: Observation, plan: MeasurementPlanInput, version: number) {
  const ref = row.planMetric;
  if (!ref || ref.version !== version) return null;
  const definition = kpiRegistry.find(metric => metric.id === ref.kpiId);
  const source = plan.metrics.find(metric => metric.kpiId === ref.kpiId && metric.estimateWorkstream?.id === ref.workstreamId);
  if (!definition || !source || row.unit !== (definition.unit === "%" ? "percent" : definition.unit) || row.direction !== definition.direction) return null;
  if (row.baselineStart !== source.baselineStart || row.baselineEnd !== source.baselineEnd) return null;
  const sample = row.sample;
  const usableBaseline = source.baseline !== null && ["System verified", "Document verified", "Client reported"].includes(source.evidenceClass);
  const comparable = row.comparable && usableBaseline && row.observed !== null;
  const normalized = comparable && sample?.basis === "per-unit"
    ? sample.denominator && sample.count > 0 ? row.observed! / sample.denominator : null
    : comparable ? row.observed : null;
  const observed = normalized !== null && Number.isFinite(normalized) ? normalized : null;
  const variance = (value: number | null) => observed === null || value === null ? null : observed - value;
  return {
    kpiId: ref.kpiId, version, direction: definition.direction, registryVersion: plan.registryVersion, workstreamId: ref.workstreamId,
    estimateVersion: source.estimateWorkstream!.version, label: source.workstream, baseline: source.baseline, target: source.target,
    projected: row.projected, observed, baselineVariance: variance(source.baseline), targetVariance: variance(source.target),
    forecastVariance: variance(row.projected), basis: sample?.basis ?? "reported", denominatorLabel: definition.denominator,
    baselineStart: source.baselineStart, baselineEnd: source.baselineEnd,
  };
}
