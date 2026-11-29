import {kpiRegistry,type MeasurementPlanInput} from "./engagementMeasurement";
import type {ValueReportInput} from "./engagementWorkspace";

type Observation=ValueReportInput["kpis"][number];
export function reviewObservation(row:Observation, plan:MeasurementPlanInput,version:number){
  const ref=row.planMetric;
  if(!ref || ref.version!==version)return null;
  const definition=kpiRegistry.find(metric=>metric.id===ref.kpiId);
  const source=plan.metrics.find(metric=>metric.kpiId===ref.kpiId && metric.estimateWorkstream?.id===ref.workstreamId);
  if(!definition || !source || row.unit!==(definition.unit==="%"?"percent":definition.unit) || row.direction!==definition.direction)return null;
  const sample=row.sample;
  const comparable=row.comparable && row.observed!==null;
  const normalized=comparable && sample?.basis==="per-unit" && sample.denominator && sample.count>0 ? row.observed!/sample.denominator :
    comparable && sample?.basis!=="per-unit" ? row.observed : null;
  const variance=(value:number|null)=>normalized===null || value===null ? null : normalized-value;
  return {kpiId:ref.kpiId,version,workstreamId:ref.workstreamId,label:source.workstream,baseline:source.baseline,target:source.target,
    observed:normalized,baselineVariance:variance(source.baseline),targetVariance:variance(source.target),forecastVariance:variance(row.projected)};
}
