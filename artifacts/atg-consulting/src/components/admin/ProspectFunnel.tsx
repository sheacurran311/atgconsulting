import { useState } from "react";
import { adminJson } from "@/lib/adminWork";
import { usd } from "@/lib/engagementWorkspace";

const labels = {
  created: "New prospects", researched: "Researched", qualified: "Qualified", draftReady: "Draft ready",
  approved: "Approved drafts", confirmedSent: "Verified sent", reply: "Replies", positiveReply: "Positive replies",
  booked: "Booked", heldFitCall: "Held fit calls", intake: "Consented intakes", assessment: "Approved assessments",
  proposal: "Approved proposals", accepted: "Accepted proposals", reviewedWin: "Reviewed wins", lost: "Reviewed losses",
  cashRecorded: "Recorded cash", recurringAccepted: "Accepted recurring work", suppressed: "Suppressed",
};
type Funnel = {period: string; cohort: string | null; cohortSize: number; limited: boolean; totals: Record<string, number>;
  rows: {id: string; businessName: string; stages: string[]; netCashCents: number | null}[]};

export function ProspectFunnel() {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [cohort, setCohort] = useState("");
  const [result, setResult] = useState<Funnel>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true); setError("");
    try {setResult(await adminJson("/api/admin/prospecting/funnel?" + new URLSearchParams({period, ...(cohort ? {cohort} : {})})));}
    catch (err) {setError(err instanceof Error ? err.message : "Unable to load acquisition activity.");}
    finally {setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border border-canvas-border p-4">
    <h2 className="font-semibold">Acquisition activity</h2>
    <div className="grid gap-2 sm:grid-cols-2">
      <label>Activity month<input type="month" className="field-input block w-full" value={period} onChange={event => setPeriod(event.target.value)}/></label>
      <label>Prospect entry cohort<input type="month" className="field-input block w-full" value={cohort} onChange={event => setCohort(event.target.value)}/></label>
    </div>
    <button type="button" className="btn-secondary" disabled={busy || !period} onClick={() => void load()}>Load acquisition activity</button>
    {error && <p role="alert">{error}</p>}
    {result && <>
      <p className="text-sm">{result.period} · {result.cohortSize} canonical prospects in scope. Each stage counts distinct prospects with recorded activity.</p>
      {result.limited && <p role="status">Coverage is capped. Treat conversion shares as provisional.</p>}
      <dl className="grid gap-2 sm:grid-cols-3">
        {Object.entries(labels).map(([key, label]) => <div key={key}>
          <dt className="text-sm">{label}</dt><dd>{result.totals[key] ?? "No recorded events"}</dd>
        </div>)}
      </dl>
      {!!result.cohortSize && <p className="text-sm">Recorded qualification share {((result.totals.qualified ?? 0) / result.cohortSize * 100).toFixed(1)}% ·
        Accepted proposal share {((result.totals.accepted ?? 0) / result.cohortSize * 100).toFixed(1)}% of this cohort.</p>}
      <details>
        <summary className="cursor-pointer">Prospect activity sources</summary>
        <ul className="list-disc pl-5">{result.rows.map(row => <li key={row.id}><a className="underline" href={"/admin/prospecting?prospect=" + encodeURIComponent(row.id)}>{row.businessName}</a>
          {" · "}{row.stages.map(stage => labels[stage as keyof typeof labels] ?? stage).join(", ")}
          {row.netCashCents !== null && " · Reconciled net " + usd(row.netCashCents)}</li>)}</ul>
      </details>
    </>}
  </section>;
}
