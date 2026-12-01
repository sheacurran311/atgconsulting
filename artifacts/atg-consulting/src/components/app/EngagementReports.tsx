import { SlaPerformance } from "./SlaPerformance";
import { EngagementFinanceSummary } from "./EngagementFinanceSummary";
import { useEffect, useState } from "react";
import type { ClientFinancialSummary, PublishedIncident, WorkspaceRecord } from "@/lib/engagementWorkspace";
import { EngagementRecord } from "./EngagementRecord";

type PublishedRecord = Exclude<WorkspaceRecord, {kind: "estimate" | "opportunity" | "financial" | "sla-incident"}>;
type ReadinessRecord = Extract<PublishedRecord, {kind: "readiness"}>;

export default function EngagementReports() {
  const [reportPeriod, setReportPeriod] = useState("");
  const [records, setRecords] = useState<PublishedRecord[]>([]);
  const [incidents, setIncidents] = useState<PublishedIncident[]>([]);
  const [finance, setFinance] = useState<ClientFinancialSummary[]>([]);
  const [baselines, setBaselines] = useState<ReadinessRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/client/engagement-workspace", {credentials: "include", cache: "no-store", signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load published engagement records.");
        const data: {records: PublishedRecord[]; readinessBaselines?: ReadinessRecord[]; finance?: ClientFinancialSummary[]; incidents?: PublishedIncident[]} = await response.json();
        setRecords(data.records);
        setFinance(data.finance ?? []);
        setIncidents(data.incidents ?? []);
        setBaselines(data.readinessBaselines ?? []);
        setStatus("ready");
      }).catch(() => {if (!controller.signal.aborted) setStatus("error");});
    return () => controller.abort();
  }, []);
  const [seriesKey,setSeriesKey]=useState("");
  const periods = [...new Set(records.map(item => item.period).filter(period => /^\d{4}-\d{2}$/.test(period)))].sort().reverse();
  const visibleRecords = reportPeriod ? records.filter(item => item.period === reportPeriod || !/^\d{4}-\d{2}$/.test(item.period)) : records;
  const series=new Map<string,{label:string;points:{month:string;observed:number|null;target:number|null;version:number}[]}>();
  for(const record of records){
    if(record.kind!=="value")continue;
    for(const row of record.reviewedEvidence?.observations ?? []){
      if(!row)continue;
      const key=JSON.stringify([record.workspace,row.workstreamId,row.kpiId,row.basis ?? "reported"]);
      const group=series.get(key) ?? {label:row.label+" · "+row.kpiId+(row.basis === "per-unit" ? " · Per unit" : ""),points:[]};
      group.points.push({month:record.period,observed:row.observed,target:row.target,version:row.version});
      series.set(key,group);
    }
  }
  const selected=series.get(seriesKey) ?? Array.from(series.values())[0];
  const points=selected?.points.filter(point=>!reportPeriod || point.month<=reportPeriod).sort((a,b)=>a.month.localeCompare(b.month)) ?? [];
  const minimum=Math.min(0,...points.flatMap(p=>[p.observed ?? 0,p.target ?? 0]));
  const maximum=Math.max(1,...points.flatMap(p=>[p.observed ?? 0,p.target ?? 0]));
  const queryHistory = new Map<string, Array<{period: string; date: string; mention: boolean; citations: number; limitations?: string}>>();
  for (const item of records) {
    if (item.kind !== "seo") continue;
    for (const sample of item.content.aeo) {
      if (!sample.queryReference) continue;
      const key = JSON.stringify([item.workspace, sample.queryReference, sample.queryVersion, sample.question, sample.platform, sample.model, sample.locationContext]);
      const history = queryHistory.get(key) ?? [];
      history.push({period: item.period, date: sample.sampledOn, mention: sample.observedMention,
        citations: sample.citations.length, limitations: sample.limitations});
      queryHistory.set(key, history);
    }
  }
  return <section className="mb-8 space-y-3" aria-labelledby="engagement-reports">
    <h2 className="text-xl font-extrabold" id="engagement-reports">Engagement reports and agreements</h2>
    {status === "loading" && <p role="status" className="text-sm">Loading engagement reports…</p>}
    {status === "error" && <p className="text-sm" role="alert">Engagement reports could not be loaded.</p>}
    {status === "ready" && !records.length && !finance.length && !incidents.length && <p className="text-sm">No engagement reports or agreements have been published yet.</p>}
    {periods.length > 0 && <label className="block text-sm font-medium">Report month
      <select className="field-input ml-2" value={reportPeriod} onChange={event => setReportPeriod(event.target.value)}>
        <option value="">All months</option>{periods.map(period => <option key={period} value={period}>{period}</option>)}
      </select>
    </label>}
    {selected && <section className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">Workstream outcomes</h3>
      <label className="block text-sm">Workstream and KPI<select className="field-input w-full" value={series.has(seriesKey)?seriesKey:[...series.keys()][0]} onChange={e=>setSeriesKey(e.target.value)}>
        {[...series].map(([key,row])=><option key={key} value={key}>{row.label}</option>)}</select></label>
      {points.length===0 && <p>No reviewed observations through this month.</p>}
      {points.map(point=><div key={point.month} className="space-y-1 text-sm">
        <p>{point.month} · Observed {point.observed ?? "Unavailable"} · Target {point.target ?? "Unavailable"} · Plan v{point.version}</p>
        {point.observed!==null && <div aria-hidden="true" className="relative h-2 rounded bg-canvas-2"><div className="absolute h-2 rounded bg-blue" style={{left:(Math.min(0,point.observed)-minimum)/(maximum-minimum)*100+"%",width:Math.abs(point.observed)/(maximum-minimum)*100+"%"}}/></div>}
      </div>)}
    </section>}
    {queryHistory.size > 0 && <section className="space-y-3 rounded-xl border border-canvas-border bg-canvas-1 p-4">
      <h3 className="font-semibold">Repeat answer-engine observations</h3>
      <p className="text-sm">Each result describes an individual sample. Results can vary between runs.</p>
      {[...queryHistory].map(([key, samples]) => {
        const [, reference, version, question, platform, model, location] = JSON.parse(key);
        return <details key={key} className="min-w-0 break-words text-sm">
          <summary className="cursor-pointer font-medium">{question} · {reference} v{version}</summary>
          <p>{platform}{model ? " · " + model : ""} · {location}</p>
          <ul className="mt-2 list-disc pl-5">{samples.sort((a, b) => a.date.localeCompare(b.date)).map((sample, index) =>
            <li key={index}>{sample.date} · {sample.mention ? "Mention observed" : "No mention observed"} · {sample.citations} citations{sample.limitations && " · " + sample.limitations}</li>)}</ul>
        </details>;
      })}
    </section>}
    {incidents.length > 0 && <SlaPerformance incidents={incidents}/>}
    {finance.map((summary, index) => <section key={summary.workspace} className="rounded-xl border border-canvas-border bg-canvas-1 p-4">
      <h3 className="mb-2 font-semibold">Cumulative value realization{finance.length > 1 ? " · Engagement " + (index + 1) : ""}</h3>
      <EngagementFinanceSummary summary={summary} contracted={summary.contractedFeeCents} reconciliation={summary.reconciliation} />
    </section>)}
    {baselines.map(baseline => {
      const latest = records.filter((item): item is ReadinessRecord => item.kind === "readiness" && item.workspace === baseline.workspace)
        .sort((a, b) => b.period.localeCompare(a.period) || b.version - a.version)[0] ?? baseline;
      const score = (assessment: ReadinessRecord) => assessment.calculation.score === null
        ? "Awaiting evidence (" + assessment.calculation.coverage + "/6 dimensions)" : assessment.calculation.score + "/100";
      return <details key={baseline.workspace} className="rounded-xl border border-canvas-border bg-canvas-1 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Readiness baseline and comparison</summary>
        <p className="my-2">Original baseline ({baseline.period}) · {score(baseline)}. Latest period ({latest.period}) · {score(latest)}.</p>
        <EngagementRecord record={baseline} />
      </details>;
    })}
    {visibleRecords.map(item => <details className="space-y-4 rounded-xl border border-canvas-border bg-canvas-1 p-4"
      key={item.workspace + item.kind + item.period + item.version}>
      <summary className="cursor-pointer break-words font-semibold">{item.kind === "value" ? "Monthly value report · " + item.period :
        item.kind === "readiness" ? "Readiness assessment · " + item.period :
        item.kind === "measurement" ? "Current Value Measurement Plan · revision " + item.version :
        item.kind === "seo" ? "Search visibility report · " + item.period :
        item.kind === "change" ? item.content.reference + " · " + item.content.title + " · " + (item.status === "accepted" ? "Accepted" : "Review") :
        item.content.title + (item.kind === "sla" ? item.status === "executed" ? " · Executed SLA" : " · SLA review copy" : " · Advisory update")}</summary>
      {item.kind === "value" ? <PublishedValueReport item={item}/> : <EngagementRecord record={item} />}
      {item.kind === "change" && item.status === "published" && <AcceptChange item={item}
        onAccepted={next => setRecords(current => current.map(row => row === item ? next : row))} />}
    </details>)}
  </section>;
}


type ValueRecord = Extract<PublishedRecord, {kind: "value"}>;

function PublishedValueReport({item}: {item: ValueRecord}) {
  const [selected, setSelected] = useState(item);
  const [revisions, setRevisions] = useState<number[]>([]);
  const [before, setBefore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = "/api/client/engagement-workspace/" + encodeURIComponent(item.workspace) + "/value/" + item.period;

  async function loadHistory(cursor?: number) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url + (cursor ? "?before=" + cursor : ""), {cache: "no-store"});
      if (!response.ok) throw new Error("Report history could not be loaded.");
      const page: {revisions: number[]; nextBefore: number | null} = await response.json();
      setRevisions(current => [...new Set([...(cursor ? current : []), ...page.revisions])]);
      setBefore(page.nextBefore);
    } catch {
      setError("Report history could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  async function openRevision(version: number) {
    if (version === item.version) {setSelected(item); return;}
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url + "/" + version, {cache: "no-store"});
      if (!response.ok) throw new Error("Report revision could not be loaded.");
      setSelected(await response.json());
    } catch {
      setError("Report revision could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>Published revision {selected.version}</span>
      {!revisions.length && <button className="underline" type="button" disabled={busy} onClick={() => void loadHistory()}>View published revisions</button>}
      {revisions.length > 1 && <label>Report revision
        <select aria-label="Report revision" className="field-input ml-2" value={selected.version} disabled={busy} onChange={event => void openRevision(Number(event.target.value))}>
          {revisions.map(version => <option key={version} value={version}>{version}</option>)}
        </select>
      </label>}
      {revisions.length === 1 && <span>No earlier published revisions</span>}
      {before && <button className="underline" type="button" disabled={busy} onClick={() => void loadHistory(before)}>Load older revisions</button>}
    </div>
    {error && <p role="alert" className="text-sm">{error}</p>}
    <EngagementRecord record={selected}/>
    <a className="inline-block text-sm font-semibold underline" href={url + "/" + selected.version + "/print"}
      target="_blank" rel="noopener noreferrer">Open print-ready report</a>
  </div>;
}

function AcceptChange({item, onAccepted}: {item: Extract<WorkspaceRecord, {kind: "change"}>;
  onAccepted: (record: Extract<WorkspaceRecord, {kind: "change"}>) => void}) {
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <div className="space-y-2 border-t border-canvas-border pt-3">
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
      I am authorized to accept this change and its commercial terms.</label>
    <button className="btn-primary" type="button" disabled={busy || !confirmed} onClick={async () => {
      setBusy(true);
      setError("");
      try {
        const response = await fetch("/api/client/engagement-workspace/change/accept", {
          method: "POST", credentials: "include", headers: {"Content-Type": "application/json"}, body: JSON.stringify({
            workspace: item.workspace, reference: item.content.reference, expectedVersion: item.version, authorized: true,
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.status !== "accepted") throw new Error(result?.error ?? "Acceptance could not be confirmed.");
        onAccepted(result);
      } catch (err) {setError(err instanceof Error ? err.message : "Acceptance could not be confirmed.");}
      finally {setBusy(false);}
    }}>Accept this change order</button>
    {error && <p role="alert" className="text-sm">{error}</p>}
  </div>;
}
