import type { AdvisoryReviewInput } from "../../../../api-server/src/lib/advisoryReview";
import type { MeasurementPlanInput } from "@/lib/engagementWorkspace";
import { card, choices, formGrid, NumericField, SelectField, TextField } from "./EngagementFields";

const initial: AdvisoryReviewInput = {objectives: [], meetings: [], time: [], obligations: [], renewal: null};
export type AdvisoryMeasurement = {version: number; metrics: MeasurementPlanInput["metrics"]};

export type AdvisoryOpportunity = {reference: string; version: number; title: string};

export function StrategicAdvisoryEditor({value, change, measurement, opportunities}: {
  value?: AdvisoryReviewInput; change: (value?: AdvisoryReviewInput) => void; measurement?: AdvisoryMeasurement | null; opportunities: AdvisoryOpportunity[];
}) {
  if (!value) return <button className="btn-ghost" type="button" onClick={() => change(initial)}>Add a strategic review</button>;
  const set = <K extends keyof AdvisoryReviewInput>(key: K, entries: AdvisoryReviewInput[K]) => change({...value, [key]: entries});
  const objectives = [{value: "", label: "Select objective"}, ...value.objectives.map(row => ({value: row.id, label: row.title || "Untitled objective"}))];

  return <section className={card}>
    <h3 className="font-bold">Strategic review and time</h3>
    {value.objectives.map((row, index) => {
      const assign = (patch: Partial<typeof row>) => set("objectives", value.objectives.map((item, i) => i === index ? {...item, ...patch} : item));
      const options = (measurement?.metrics ?? []).filter(metric => metric.estimateWorkstream).map(metric => ({
        key: metric.kpiId + "@" + metric.estimateWorkstream!.id,
        text: metric.workstream + " · " + metric.kpiId,
        link: {version: measurement!.version, kpiId: metric.kpiId, workstreamId: metric.estimateWorkstream!.id},
      }));
      return <fieldset className={formGrid} key={row.id}>
        <legend className="font-semibold">Outcome objective {index + 1}</legend>
        <TextField label="Objective title" value={row.title} onChange={title => assign({title})}/>
        <TextField label="Objective owner" value={row.owner} onChange={owner => assign({owner})}/>
        <TextField label="Objective due date" type="date" value={row.due} onChange={due => assign({due})}/>
        <SelectField label="Outcome status" value={row.status} choices={choices(["planned", "active", "achieved", "at-risk"] as const)}
          onChange={status => assign({status})}/>
        <SelectField label="Accepted KPI and workstream" value={row.measurement ? row.measurement.kpiId + "@" + row.measurement.workstreamId : ""}
          choices={[{value: "", label: "Select when measurement is available"}, ...options.map(option => ({value: option.key, label: option.text}))]}
          onChange={key => assign({measurement: options.find(item => item.key === key)?.link ?? null})}/>
        <SelectField label="Reviewed opportunity" value={row.opportunity?.reference ?? ""}
          choices={[{value: "", label: "No backlog link"}, ...opportunities.map(item => ({value: item.reference, label: item.title}))]}
          onChange={key => {
            const selected = opportunities.find(item => item.reference === key);
            assign({opportunity: selected ? {reference: selected.reference, version: selected.version} : undefined});
          }}/>
        <TextField label="Private outcome evidence" value={row.evidence} onChange={evidence => assign({evidence})}/>
        <TextField label="Client-visible outcome" value={row.clientOutcome} onChange={clientOutcome => assign({clientOutcome})}/>
        <button className="btn-ghost" type="button" disabled={[...value.meetings, ...value.time].some(item => item.objectiveId === row.id)}
          onClick={() => set("objectives", value.objectives.filter(item => item.id !== row.id))}>Remove outcome objective</button>
      </fieldset>;
    })}
    <button className="btn-ghost" type="button" disabled={value.objectives.length >= 25} onClick={() => set("objectives", [...value.objectives,
      {id: crypto.randomUUID(), title: "", owner: "", due: "", status: "planned", measurement: null, evidence: "", clientOutcome: ""}])}>Add outcome objective</button>
    {value.meetings.map((row, index) => {
      const assign = (patch: Partial<typeof row>) => set("meetings", value.meetings.map((item, i) => i === index ? {...item, ...patch} : item));
      return <fieldset key={index} className={formGrid}>
        <legend className="font-semibold">Executive meeting {index + 1}</legend>
        <TextField label="Meeting date" type="date" value={row.on} onChange={on => assign({on})}/>
        <TextField label="Meeting title" value={row.title} onChange={title => assign({title})}/>
        <SelectField label="Meeting objective" value={row.objectiveId} choices={objectives} onChange={objectiveId => assign({objectiveId})}/>
        <TextField label="Approved meeting summary" value={row.summary} onChange={summary => assign({summary})}/>
        <button className="btn-ghost" type="button" onClick={() => set("meetings", value.meetings.filter((_, i) => i !== index))}>Remove meeting</button>
      </fieldset>;
    })}
    <button className="btn-ghost" type="button" disabled={!value.objectives.length || value.meetings.length >= 25} onClick={() => set("meetings",
      [...value.meetings, {on: "", title: "", objectiveId: value.objectives[0]!.id, summary: ""}])}>Add executive meeting</button>
    {value.time.map((row, index) => {
      const assign = (patch: Partial<typeof row>) => set("time", value.time.map((item, i) => i === index ? {...item, ...patch} : item));
      return <fieldset key={row.id} className={formGrid}>
        <legend className="font-semibold">Advisory time {index + 1}</legend>
        <TextField label="Time date" type="date" value={row.on} onChange={on => assign({on})}/>
        <SelectField label="Time objective" value={row.objectiveId} choices={objectives} onChange={objectiveId => assign({objectiveId})}/>
        <NumericField label="Minutes worked" value={row.minutes} min={1} onChange={minutes => assign({minutes: minutes ?? 1})}/>
        <SelectField label="Allocation status" value={row.status} choices={choices(["included", "pending", "approved-additional"] as const)}
          onChange={status => assign({status, changeReference: undefined})}/>
        {row.status === "approved-additional" && <TextField label="Accepted change order reference" value={row.changeReference ?? ""}
          onChange={changeReference => assign({changeReference: changeReference.toUpperCase()})}/>}
        <TextField label="Private time evidence" value={row.evidence} onChange={evidence => assign({evidence})}/>
        <button className="btn-ghost" type="button" onClick={() => set("time", value.time.filter(item => item.id !== row.id))}>Remove time record</button>
      </fieldset>;
    })}
    <button className="btn-ghost" type="button" disabled={!value.objectives.length || value.time.length >= 100} onClick={() => set("time",
      [...value.time, {id: crypto.randomUUID(), on: "", objectiveId: value.objectives[0]!.id, minutes: 1, status: "included", evidence: ""}])}>Add reviewed time</button>
    {value.obligations.map((row, index) => {
      const assign = (patch: Partial<typeof row>) => set("obligations", value.obligations.map((item, i) => i === index ? {...item, ...patch} : item));
      return <fieldset key={index} className={formGrid}>
        <legend className="font-semibold">Recurring obligation {index + 1}</legend>
        <TextField label="Recurring obligation" value={row.title} onChange={title => assign({title})}/>
        <TextField label="Obligation owner" value={row.owner} onChange={owner => assign({owner})}/>
        <TextField label="Obligation due date" type="date" value={row.due} onChange={due => assign({due})}/>
        <SelectField label="Obligation status" value={row.status} choices={choices(["open", "complete", "at-risk"] as const)}
          onChange={status => assign({status})}/>
        <button className="btn-ghost" type="button" onClick={() => set("obligations", value.obligations.filter((_, i) => i !== index))}>Remove obligation</button>
      </fieldset>;
    })}
    <button className="btn-ghost" type="button" disabled={value.obligations.length >= 25} onClick={() => set("obligations",
      [...value.obligations, {title: "", owner: "", due: "", status: "open"}])}>Add recurring obligation</button>
    {value.renewal ? <fieldset className={formGrid}>
      <legend className="font-semibold">Renewal or handoff</legend>
      <TextField label="Renewal review date" type="date" value={value.renewal.reviewOn} onChange={reviewOn => set("renewal", {...value.renewal!, reviewOn})}/>
      <TextField label="Notice date" type="date" value={value.renewal.noticeOn} onChange={noticeOn => set("renewal", {...value.renewal!, noticeOn})}/>
      <SelectField label="Renewal or offboarding status" value={value.renewal.status} choices={choices(["review", "renewed", "handoff", "ended"] as const)}
        onChange={status => set("renewal", {...value.renewal!, status})}/>
      <TextField label="Approved renewal or handoff summary" value={value.renewal.summary}
        onChange={summary => set("renewal", {...value.renewal!, summary})}/>
    </fieldset> : <button className="btn-ghost" type="button" onClick={() => set("renewal", {
      reviewOn: "", noticeOn: "", status: "review", summary: "",
    })}>Record renewal or handoff review</button>}
  </section>;
}
