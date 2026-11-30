import { useState } from "react";
import { adminJson } from "@/lib/adminWork";

type Fields = {businessName: string; industry: string};
type Preview = {domain: string; digest: string; canonicalId: string | null; current: Fields | null; sheet: Fields;
  resolution?: "sheet" | "canonical"; blocked: boolean; lastAttempt: {action: string; createdAt: string} | null;
  plan: {desired: Fields; toSheet: boolean; toCanonical: boolean; conflicts: string[]}};

export function ProspectSyncPanel({afterSync}: {afterSync: () => Promise<void>}) {
  const [domain, setDomain] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function review(resolution?: "sheet" | "canonical") {
    setBusy(true); setMessage("");
    try {
      const params = new URLSearchParams({domain, ...(resolution ? {resolution} : {})});
      setPreview(await adminJson<Preview>("/api/admin/prospecting/sync?" + params));
    } catch (error) {setPreview(undefined); setMessage(error instanceof Error ? error.message : "Preview failed.");}
    finally {setBusy(false);}
  }
  async function apply() {
    if (!preview) return;
    setBusy(true); setMessage("");
    try {
      const result = await adminJson<{canonicalId: string}>("/api/admin/prospecting/sync", {method: "POST",
        headers: {"Content-Type": "application/json"}, body: JSON.stringify({
          domain: preview.domain, expectedDigest: preview.digest, resolution: preview.resolution, confirmed: true,
        })});
      setMessage("Reconciled canonical prospect " + result.canonicalId);
      setPreview(undefined);
      await afterSync();
    } catch (error) {setPreview(undefined); setMessage(error instanceof Error ? error.message : "Refresh the preview and retry.");}
    finally {setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border border-canvas-border p-4">
    <h2 className="font-semibold">Reconcile a Sheet prospect</h2>
    <label className="block text-sm">Official business domain<input className="field-input block w-full" value={domain}
      onChange={event => {setDomain(event.target.value); setPreview(undefined);}}/></label>
    <button type="button" className="btn-secondary" disabled={busy || !domain.trim()} onClick={() => void review()}>Preview changes</button>
    {preview && <div className="space-y-2 text-sm">
      <p>Canonical prospect {preview.canonicalId ?? "will be created after approval"}.</p>
      <p>Sheet · {preview.sheet.businessName} · {preview.sheet.industry || "No industry"}</p>
      <p>Canonical · {preview.current ? preview.current.businessName + " · " + preview.current.industry : "No matched record"}</p>
      {preview.lastAttempt && <p>Latest sync event · {preview.lastAttempt.action} · {new Date(preview.lastAttempt.createdAt).toLocaleString()}</p>}
      {preview.blocked ? <p>Suppressed. Reconcile opt-outs through the suppression review.</p> : preview.plan.conflicts.length ?
        <div className="flex flex-wrap gap-2">
          <p className="w-full">Conflicting fields: {preview.plan.conflicts.join(", ")}.</p>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void review("sheet")}>Use Sheet values</button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void review("canonical")}>Use canonical values</button>
        </div> : <>
          <p>Reviewed values · {preview.plan.desired.businessName} · {preview.plan.desired.industry || "No industry"}</p>
          <p>{preview.plan.toSheet ? "The Sheet will be updated. Coordinate with any other Sheet editors before applying." :
            preview.plan.toCanonical ? "The canonical record will be updated." : "The current values agree."}</p>
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void apply()}>Apply reviewed sync</button>
        </>}
    </div>}
    {message && <p role="status" className="break-words text-sm">{message}</p>}
  </section>;
}
