import type { CatalogOptions } from "./SpecificationPicker";
import { useEffect, useState } from "react";
import { adminJson } from "@/lib/adminWork";
import { card, formGrid, SelectField, TextField } from "./EngagementFields";

type Consultation = {id: string; title: string};
type Assignment = {consultationId: string; owner: "CLIENT" | "ADMIN"; dueAt: string | null; clientVisible: boolean;
  authorizationReviewRequired?: boolean; specificationId?: string | null; specificationStage?: string | null;
  done: boolean; evidenceReference: string | null; updatedAt: string | null};
type Milestone = {estimateWorkstream?:{workstreamId:string;estimateVersion:number;label:string;specification?:{id:string;version:1}};sequence: number; title: string; deliverable: string; assignment: Assignment | null};
export default function EngagementMilestones({clientId, intakeId, specifications}: {specifications: CatalogOptions; clientId: string; intakeId: string}) {
  const [data, setData] = useState<{milestones: Milestone[]; consultations: Consultation[]}>();
  const [error, setError] = useState("");
  const path = "/api/admin/clients/" + encodeURIComponent(clientId) + "/discovery/" + encodeURIComponent(intakeId) + "/delivery";
  useEffect(() => {
    let active = true;
    adminJson<{milestones: Milestone[]; consultations: Consultation[]}>(path)
      .then(result => {if (active) setData(result);}).catch((err: Error) => {if (active) setError(err.message);});
    return () => {active = false;};
  }, [path]);
  return <section className={card}>
    <h3 className="font-bold">Delivery milestones</h3>
    {error && <p role="alert" className="text-sm">{error}</p>}
    {data && (data.milestones.length === 0 ? <p className="text-sm">Milestones appear here after the client accepts a proposal with a delivery plan.</p> :
      data.consultations.length === 0 ? <p className="text-sm">Create a consultation for this client before assigning a milestone.</p> :
      data.milestones.map(item => <MilestoneEditor specifications={specifications} key={item.sequence} path={path + "/" + item.sequence} item={item} consultations={data.consultations} />))}
  </section>;
}

function MilestoneEditor({path, item, consultations, specifications}: {specifications: CatalogOptions; path: string; item: Milestone; consultations: Consultation[]}) {
  const [value, setValue] = useState<Assignment>(item.assignment ?? {
    specificationId:item.estimateWorkstream?.specification?.id,consultationId: "", owner: "ADMIN", dueAt: "", clientVisible: false, done: false, evidenceReference: "", updatedAt: null,
  });
  const [authorization, setAuthorization] = useState({contextVersion: "", approvedOn: "", authorizationReference: ""});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  return <details className="space-y-3 rounded-lg border border-canvas-border p-3">
    <summary className="cursor-pointer break-words font-semibold">{item.title}{value.updatedAt && (value.done ? " · Complete" : " · Assigned")}</summary>
    <p className="break-words text-sm">{item.deliverable}</p>
    {value.authorizationReviewRequired && <p className="text-sm" role="status">Review current authorization for this installed milestone.</p>}
    {item.estimateWorkstream && <p>Accepted estimate v{item.estimateWorkstream.estimateVersion} · {item.estimateWorkstream.label}</p>}
    <div className={formGrid}>
      <SelectField label="Delivery workflow specification" value={value.specificationId ?? ""}
        choices={[{value: "", label: "No specification selected"}, ...specifications.filter(spec=>!item.estimateWorkstream?.specification || item.estimateWorkstream.specification.id===spec.id).map(spec => ({value: spec.id, label: spec.title}))]}
        onChange={specificationId => setValue({...value, specificationId, specificationStage: "specified", evidenceReference: ""})} />
      {value.specificationId && <SelectField label="Verification stage" value={value.specificationStage ?? "specified"}
        choices={["specified", "validated-template", "installed", "production-tested"].map(stage => ({value: stage, label: stage}))}
        onChange={specificationStage => setValue({...value, specificationStage, evidenceReference: ""})} />}
      {["installed", "production-tested"].includes(value.specificationStage ?? "") && <fieldset className="space-y-2">
        <legend className="font-semibold">Installation authorization for the current context</legend>
        <TextField label="Context revision" type="number" value={authorization.contextVersion}
          onChange={contextVersion => setAuthorization({...authorization, contextVersion})}/>
        <TextField label="Authorization date" type="date" value={authorization.approvedOn}
          onChange={approvedOn => setAuthorization({...authorization, approvedOn})}/>
        <TextField label="Private written authorization reference" value={authorization.authorizationReference}
          onChange={authorizationReference => setAuthorization({...authorization, authorizationReference})}/>
      </fieldset>}
      <SelectField label="Consultation" value={value.consultationId}
        choices={[{value: "", label: "Choose consultation"}, ...consultations.map(row => ({value: row.id, label: row.title}))]}
        onChange={consultationId => setValue({...value, consultationId})} />
      <SelectField label="Owner" value={value.owner} onChange={owner => setValue({...value, owner})}
        choices={[{value: "ADMIN", label: "ATG"}, {value: "CLIENT", label: "Client"}]} />
      <TextField label="Due date" type="date" value={value.dueAt?.slice(0, 10) ?? ""} onChange={dueAt => setValue({...value, dueAt})} />
      <TextField label="Private verification evidence" value={value.evidenceReference ?? ""} onChange={evidenceReference => setValue({...value, evidenceReference})} />
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={value.clientVisible}
        onChange={event => setValue({...value, clientVisible: event.target.checked})} /> Show this action in client consultations</label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={value.done}
        onChange={event => setValue({...value, done: event.target.checked})} /> Mark complete</label>
    </div>
    <button type="button" className="btn-ghost" disabled={busy || !value.consultationId || !value.dueAt || (value.done && !value.evidenceReference?.trim())}
      onClick={async () => {
        setBusy(true);
        setNotice("");
        try {
          const {consultationId, owner, dueAt, clientVisible, done, evidenceReference, updatedAt, specificationId, specificationStage} = value;
          const result = await adminJson<Assignment>(path, {
            method: "PUT", headers: {"Content-Type": "application/json"},
            body: JSON.stringify({consultationId, owner, clientVisible, done, dueAt: dueAt?.slice(0, 10), evidenceReference: evidenceReference ?? "", expectedUpdatedAt: updatedAt,
              activation: authorization.contextVersion ? {...authorization, contextVersion: Number(authorization.contextVersion)} : undefined,
              workflow: specificationId ? {reference: {id: specificationId, version: 1}, stage: specificationStage ?? "specified"} : null}),
          });
          setValue({consultationId: result.consultationId, owner: result.owner, dueAt: result.dueAt, clientVisible: result.clientVisible,
            specificationId: result.specificationId, specificationStage: result.specificationStage, done: result.done, evidenceReference: result.evidenceReference, updatedAt: result.updatedAt});
          setNotice("Milestone assignment saved.");
        } catch (err) {setNotice(err instanceof Error ? err.message : "Could not save the assignment.");}
        finally {setBusy(false);}
      }}>Save milestone assignment</button>
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </details>;
}
