import { useState } from "react";
import type { clientManagedEvidence, ManagedReviewRow, ManagedWorkflowReviewInput } from "../../../../api-server/src/lib/managedWorkflowReview";

type VisibleReview = ReturnType<typeof clientManagedEvidence>[number];
const money = (cents: number) => new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"}).format(cents / 100);

export function ManagedWorkflowHealth({reviews, visible, save, disabled}: {
  reviews: ManagedReviewRow[]; visible: VisibleReview[]; save?: (expectedVersion: number, review: ManagedWorkflowReviewInput) => void; disabled: boolean;
}) {
  const [kind, setKind] = useState<ManagedWorkflowReviewInput["kind"]>("telemetry");
  const [parent, setParent] = useState(0);
  const [occurredAt, setOccurredAt] = useState("");
  const [status, setStatus] = useState<"healthy" | "degraded" | "failed">("healthy");
  const [sourceSystem, setSourceSystem] = useState("");
  const [sourceRecord, setSourceRecord] = useState("");
  const [cost, setCost] = useState("");
  const [action, setAction] = useState("");
  const [proof, setProof] = useState("");
  const [clientSummary, setClientSummary] = useState("");
  const latest = Math.max(0, ...reviews.map(row => row.version));
  const telemetry = reviews.filter(row => row.content.kind === "telemetry");
  const lastSuccess = telemetry.find(row => row.content.kind === "telemetry" && row.content.status === "healthy");
  const editable = !!save;
  const post = () => {
    const review: ManagedWorkflowReviewInput = kind === "telemetry"
      ? {kind, occurredAt, status, sourceSystem, sourceRecord, costCents: cost ? Math.round(Number(cost) * 100) : null, evidence: proof, clientSummary}
      : kind === "proposed" ? {kind, incidentVersion: parent, action, evidence: proof, clientSummary}
      : kind === "approved" ? {kind, proposalVersion: parent, authorization: proof, clientSummary}
      : {kind, approvalVersion: parent, evidence: proof, clientSummary};
    save?.(latest, review);
  };
  return <details className="space-y-3 text-sm">
    <summary className="cursor-pointer font-semibold">Managed workflow health and remediation</summary>
    <p>Reviewed event records and agreed operator actions.</p>
    {editable && lastSuccess?.content.kind === "telemetry" && <p>Last documented successful observation {lastSuccess.content.occurredAt}</p>}
    {!editable && !visible.length && <p>No approved history yet.</p>}
    {editable && <ol className="space-y-2">
      {reviews.map(row => <li key={row.version} className="rounded border border-canvas-border p-2">
        <p>Revision {row.version} · {row.content.kind} · {new Date(row.reviewedOn).toLocaleDateString()}</p>
        {row.content.kind === "telemetry" && <p>{row.content.status} · {row.content.sourceSystem} · {row.content.sourceRecord}
          {row.content.costCents === null ? "" : " · " + money(row.content.costCents)}</p>}
        <p>{row.content.kind === "approved" ? row.content.authorization : row.content.evidence}</p>
        {row.content.clientSummary && <p>Client summary · {row.content.clientSummary}</p>}
        {row.content.kind === "telemetry" && row.content.status !== "healthy" && <button className="btn-secondary" type="button"
          onClick={() => {setKind("proposed"); setParent(row.version);}}>Propose remediation</button>}
        {row.content.kind === "proposed" && <button className="btn-secondary" type="button"
          onClick={() => {setKind("approved"); setParent(row.version);}}>Record approval</button>}
        {row.content.kind === "approved" && <button className="btn-secondary" type="button"
          onClick={() => {setKind("verified"); setParent(row.version);}}>Verify remediation</button>}
      </li>)}
    </ol>}
    {!editable && <ul className="list-disc pl-5">{visible.map(row => <li key={row.version}>
      {row.status ?? row.kind} · {new Date(row.reviewedOn).toLocaleDateString()} · {row.clientSummary}
    </li>)}</ul>}
    {editable && <fieldset className="space-y-2">
      <legend className="font-semibold">{kind === "telemetry" ? "Record an observation" : kind + " · source revision " + parent}</legend>
      {kind === "telemetry" && <>
        <label className="block">Event timestamp with offset<input className="field-input w-full" value={occurredAt}
          onChange={e => setOccurredAt(e.target.value)} placeholder="2026-11-29T10:00:00-07:00"/></label>
        <label className="block">Observed status<select className="field-input w-full" value={status} onChange={e => {
          const selected = e.target.value;
          if (selected === "healthy" || selected === "degraded" || selected === "failed") setStatus(selected);
        }}><option>healthy</option><option>degraded</option><option>failed</option></select></label>
        <label className="block">Source system<input className="field-input w-full" value={sourceSystem} onChange={e => setSourceSystem(e.target.value)}/></label>
        <label className="block">Stable source record<input className="field-input w-full" value={sourceRecord} onChange={e => setSourceRecord(e.target.value)}/></label>
        <label className="block">Documented operating cost (USD)<input className="field-input w-full" type="number" min="0" step="0.01"
          value={cost} onChange={e => setCost(e.target.value)}/></label>
      </>}
      {kind === "proposed" && <label className="block">Proposed operator action<textarea className="field-input w-full" value={action} onChange={e => setAction(e.target.value)}/></label>}
      <label className="block">{kind === "approved" ? "Private written authorization" : "Private evidence"}
        <textarea className="field-input w-full" value={proof} onChange={e => setProof(e.target.value)}/></label>
      <label className="block">Approved client summary<textarea className="field-input w-full" value={clientSummary} onChange={e => setClientSummary(e.target.value)}/></label>
      <button type="button" className="btn-primary" disabled={disabled} onClick={post}>Record reviewed workflow evidence</button>
      {kind !== "telemetry" && <button type="button" className="btn-secondary" onClick={() => {setKind("telemetry"); setParent(0);}}>Record a new observation</button>}
    </fieldset>}
  </details>;
}
