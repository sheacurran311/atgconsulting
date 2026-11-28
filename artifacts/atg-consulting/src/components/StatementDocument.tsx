import type { StatementRevision } from "@/lib/api";
import PrintableAgreement from "./PrintableAgreement";

export default function StatementDocument({revision}:{revision:StatementRevision}){
  const {content}=revision;
  return <section className="space-y-3 rounded-lg border p-4"><PrintableAgreement title={"statement of work v"+revision.version}><article className="space-y-3 break-words">
    <h3 className="text-lg font-bold">Statement of work · Revision {revision.version}</h3>
    <p>{revision.status}{content.amends && " · Amends executed revision "+content.amends}</p>
    <h4>Agreed scope</h4><p className="whitespace-pre-wrap">{content.scope}</p>
    <h4>Milestones</h4><ul>{content.milestones.map((m,i)=><li key={i}>{m.title} · {m.deliverable}</li>)}</ul>
    <h4>Commercial terms</h4><p className="whitespace-pre-wrap">{content.terms}</p>
    <ul>{content.workstreams.map((w,i)=><li key={i}>{w.label} · USD {w.amount}</li>)}</ul>
    <h4>Installments</h4><ul>{content.installments.map((w,i)=><li key={i}>{w.label} · USD {w.amount}</li>)}</ul>
    <p>Authorized additional work · USD {(content.additionalHourlyCents/100).toFixed(2)} per hour</p>
    <h4>Acceptance</h4><p>{content.acceptance}</p>
    {content.execution && <p>Signed copy for approved revision {content.execution.approvedVersion} · <a href={"/api/documents/"+encodeURIComponent(content.execution.documentId)+"/download"}>Download document</a></p>}
    </article></PrintableAgreement></section>;
}
