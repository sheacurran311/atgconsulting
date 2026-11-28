import {useEffect,useState} from "react";
import {adminJson} from "@/lib/adminWork";
import type {StatementRevision} from "@/lib/api";
import StatementDocument from "../StatementDocument";
import {SelectField,TextField} from "./EngagementFields";

export default function StatementEditor({intakeId}:{intakeId:string}){
  const path="/api/admin/discovery/"+encodeURIComponent(intakeId)+"/statement-of-work";
  const [state,setState]=useState<{latest:StatementRevision|null;documents:{id:string;title:string}[]}>();
  const [terms,setTerms]=useState(""),[documentId,setDocument]=useState(""),[retention,setRetention]=useState("");
  const [error,setError]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;
    adminJson<NonNullable<typeof state>>(path).then(data=>{if(active){setState(data);setTerms(data.latest?.content.terms ?? "");}})
      .catch((e:Error)=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[path]);
  async function save(action:string){
    if(!state || busy)return;
    setBusy(true);setError("");
    try{
      const latest=await adminJson<StatementRevision>(path,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({expectedVersion:state.latest?.version ?? 0,change:{action,terms,documentId,retention}})});
      setState({...state,latest});
    }catch(e){setError(e instanceof Error ? e.message : "Could not save revision.");}finally{setBusy(false);}
  }
  return <section className="space-y-3"><h3 className="font-bold">Statement of work revisions</h3>
    {error && <p role="alert">{error}</p>}
    {state && <>{state.latest && <StatementDocument revision={state.latest}/>}
      <TextField label="Customized statement terms" multiline value={terms} onChange={setTerms}/>
      <button type="button" disabled={busy||!terms.trim()} onClick={()=>save("draft")}>{state.latest?.status==="executed"?"Draft amendment":"Save draft revision"}</button>
      {state.latest?.status==="draft" && <button type="button" disabled={busy} onClick={()=>save("review")}>Submit for review</button>}
      {state.latest?.status==="review" && <button type="button" disabled={busy} onClick={()=>save("approve")}>Approve client copy</button>}
      {state.latest?.status==="approved" && <>
        <SelectField label="Signed document" value={documentId} onChange={setDocument} choices={[{value:"",label:"Choose a client document"},...state.documents.map(doc=>({value:doc.id,label:doc.title}))]}/>
        <TextField label="Agreed document retention" value={retention} onChange={setRetention}/>
        <button type="button" disabled={busy||!documentId||!retention.trim()} onClick={()=>save("execute")}>Record external execution</button>
      </>}
    </>}
  </section>;
}
