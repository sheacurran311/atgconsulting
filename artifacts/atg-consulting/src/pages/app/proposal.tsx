import StatementDocument from "@/components/StatementDocument";
import { usd } from "@/lib/engagementWorkspace";
import { EngagementRecord } from "@/components/app/EngagementRecord";
/**
 * /app/proposal — the proposal Shea has approved.
 * Reachable before an intake is linked. Drafts are not shown.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "wouter";
import AppShell from "@/components/app/AppShell";
import { portalApi, type ClientProposal, type PortalProposal } from "@/lib/api";

function Paragraphs({ text }: { text: string }) {
  const parts = text.split(/\n\n+/).map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <div className="space-y-3">
      {parts.map((part, i) => (
        <p key={i} className="text-sm leading-relaxed" style={{ color: "var(--canvas-text-2)" }}>{part}</p>
      ))}
    </div>
  );
}

function Section({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <section>
      <p className="font-mono text-2xs mb-1" style={{ color: "var(--blue)", letterSpacing: "0.1em" }}>{label}</p>
      <h2 className="font-bold text-lg mb-3" style={{ color: "var(--canvas-text)", letterSpacing: "-0.02em" }}>{title}</h2>
      {children}
    </section>
  );
}

function ReadyView({ proposal }: { proposal: ClientProposal }) {
  const [acceptedAt, setAcceptedAt] = useState<string | null>(proposal.acceptedAt);
  const [acceptedByName, setAcceptedByName] = useState<string | null>(proposal.acceptedByName);
  const [paymentNotice,setPaymentNotice] = useState("");
  const [paying,setPaying] = useState(false);
  async function openPayment(stage:number, live = false) {
    setPaying(true); setPaymentNotice("");
    try {
      const result = await (live ? portalApi.liveInstallment : portalApi.testInstallment)(proposal.id,stage);
      if(result.url) window.location.assign(result.url);
      else if(result.paid) setPaymentNotice(live ? "This installment has already been paid." : "This installment has already been paid in test mode.");
    } catch(error) { setPaymentNotice(error instanceof Error ? error.message : "Could not open Checkout."); }
    finally {setPaying(false);}
  }
  const [reviewedTerms, setReviewedTerms] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const scope = proposal.scope.split("\n").map((line) => line.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  const investment = proposal.investment;
  const hasInvestment = !!(investment.tier || investment.price || investment.care || investment.notes);
  const approved = proposal.approvedAt
    ? new Date(proposal.approvedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;

  return (
    <div className="space-y-10">
      <div className="rounded-xl p-5" style={{ background: "var(--canvas-2)", border: "1px solid var(--canvas-border)" }}>
        <p className="font-mono text-2xs mb-1" style={{ color: "var(--canvas-text-3)", letterSpacing: "0.08em" }}>
          REVIEWED BY SHEA{approved ? ` · ${approved}` : ""}
        </p>
        <p className="text-sm" style={{ color: "var(--canvas-text-2)" }}>
          {proposal.contactName ? `Prepared for ${proposal.contactName}. ` : ""}
          This is the proposal Shea approved. It is not sent anywhere from this page.
        </p>
      </div>

      {(proposal.statementsOfWork ?? (proposal.statementOfWork ? [proposal.statementOfWork] : [])).map((revision,index)=>
        index===0 ? <StatementDocument key={revision.version} revision={revision}/> :
          <details key={revision.version}><summary>Statement of work v{revision.version} · {revision.status}</summary><StatementDocument revision={revision}/></details>)}
      {proposal.execSummary.trim() && (
        <Section label="01 — EXECUTIVE SUMMARY" title="The short version">
          <Paragraphs text={proposal.execSummary} />
        </Section>
      )}

      {proposal.understanding.trim() && (
        <Section label="02 — OUR UNDERSTANDING" title="Where you are today">
          <Paragraphs text={proposal.understanding} />
        </Section>
      )}

      {scope.length > 0 && (
        <Section label="03 — SCOPE" title="What we'll build">
          <ul className="space-y-2">
            {scope.map((item) => (
              <li key={item} className="text-sm flex gap-2" style={{ color: "var(--canvas-text-2)" }}>
                <span style={{ color: "var(--blue)" }}>›</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {proposal.howWeConnect.trim() && (
        <Section label="04 — HOW IT CONNECTS" title="Working inside your existing tools">
          <Paragraphs text={proposal.howWeConnect} />
        </Section>
      )}

      {proposal.milestones.length > 0 && (
        <Section label="05 — MILESTONES" title="Key milestones">
          <div className="space-y-3">
            {proposal.milestones.map((milestone) => (
              <div key={`${milestone.label}-${milestone.description}`} className="rounded-xl p-4" style={{ border: "1px solid var(--canvas-border)", background: "var(--canvas-1)" }}>
                {milestone.label && (
                  <p className="font-mono text-2xs mb-1" style={{ color: "var(--blue)", letterSpacing: "0.08em" }}>{milestone.label}</p>
                )}
                {milestone.description && (
                  <p className="text-sm" style={{ color: "var(--canvas-text-2)" }}>{milestone.description}</p>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {hasInvestment && (
        <Section label="06 — INVESTMENT" title="What it costs">
          <div className="rounded-xl p-5" style={{ border: "2px solid var(--blue)", background: "var(--canvas-1)" }}>
            {investment.tier && (
              <p className="font-mono text-2xs mb-1" style={{ color: "var(--blue)", letterSpacing: "0.1em" }}>{investment.tier}</p>
            )}
            {investment.price && (
              <p className="font-extrabold text-3xl" style={{ color: "var(--canvas-text)", letterSpacing: "-0.03em" }}>{investment.price}</p>
            )}
            {investment.care && (
              <p className="text-sm mt-2" style={{ color: "var(--canvas-text-2)" }}>{investment.care}</p>
            )}
            {investment.notes && (
              <p className="whitespace-pre-line text-xs mt-3" style={{ color: "var(--canvas-text-3)" }}>{investment.notes}</p>
            )}
          </div>
        </Section>
      )}

      <Section label="07 — ACCEPTANCE" title="Ready to move forward">
          {proposal.commercialTerms && <div className="space-y-3">
            <p className="text-sm">Additional work is {usd(proposal.commercialTerms.additionalHourlyCents)}/hour and requires prior written approval through a separate change order.</p>
            <details className="space-y-3"><summary className="cursor-pointer font-semibold">Value Measurement Plan included in this proposal</summary>
              <EngagementRecord record={proposal.commercialTerms.measurement} /></details>
            {proposal.commercialTerms.sla && <details className="space-y-3"><summary className="cursor-pointer font-semibold">SLA included in this proposal</summary>
              <EngagementRecord record={proposal.commercialTerms.sla} /></details>}
            {!acceptedAt && <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={reviewedTerms} onChange={event => setReviewedTerms(event.target.checked)} />
              I have reviewed the measurement plan and any SLA included with this proposal, and I am authorized to accept these terms.
            </label>}
          </div>}
          {proposal.acceptanceClause.trim() ? <Paragraphs text={proposal.acceptanceClause} /> : null}
          {acceptedAt ? (
            <p className="text-sm font-semibold mt-4" style={{ color: "var(--canvas-text)" }}>
              Accepted {new Date(acceptedAt).toLocaleString()}{acceptedByName ? ` by ${acceptedByName}` : ""}.
            </p>
          ) : (
            <button
              type="button"
              className="btn-primary mt-4"
              disabled={accepting || (!!proposal.commercialTerms && !reviewedTerms)}
              onClick={() => {
                setAccepting(true);
                setAcceptError(null);
                portalApi.acceptProposal(proposal.id, proposal.approvedAt, proposal.commercialTerms?.digest)
                  .then((result) => {
                    setAcceptedAt(result.acceptedAt);
                    setAcceptedByName(result.acceptedByName);
                  })
                  .catch(() => setAcceptError("Could not record acceptance. Try again."))
                  .finally(() => setAccepting(false));
              }}
            >
              {accepting ? "Saving…" : "I accept this proposal"}
            </button>
          )}
          {acceptedAt && !!proposal.testInstallments?.length && <div className="mt-4 space-y-2">
            <h3 className="font-semibold">Test installment payments</h3>
            {proposal.testInstallments.map((item,stage)=><button key={stage} disabled={paying || item.status !== "Unpaid"} type="button"
              className="btn-secondary block px-3 py-2 text-sm" onClick={()=>void openPayment(item.stage ?? stage)}>
              {item.label} · USD {item.amount} · {item.status}
            </button>)}
          </div>}
          {acceptedAt && !!proposal.liveInstallments?.length && <div className="mt-4 space-y-2">
            <h3 className="font-semibold">Authorized installment payments</h3>
            {proposal.liveInstallments.map(item => <button key={item.stage} disabled={paying || item.status !== "Unpaid"} type="button"
              className="btn-secondary block max-w-full whitespace-normal px-3 py-2 text-sm" onClick={() => void openPayment(item.stage, true)}>
              {item.label} · USD {item.amount} · {item.status}
            </button>)}
          </div>}
          {paymentNotice && <p role="status">{paymentNotice}</p>}
          {acceptError && <p className="text-sm mt-2" style={{ color: "var(--red, #b91c1c)" }}>{acceptError}</p>}
          <p className="text-xs mt-4" style={{ color: "var(--canvas-text-3)" }}>
            This records your name and the time. It does not start billing or change your tier.
          </p>
        </Section>
    </div>
  );
}

function StatusCard({ title, body, action }: { title: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-2xl p-8 text-center" style={{ border: "1px solid var(--canvas-border)", background: "var(--canvas-1)" }}>
      <h2 className="font-bold text-lg mb-2" style={{ color: "var(--canvas-text)", letterSpacing: "-0.02em" }}>{title}</h2>
      <p className="text-sm leading-relaxed" style={{ color: "var(--canvas-text-2)" }}>{body}</p>
      {action && (
        <Link to={action.href}>
          <span className="btn-primary inline-flex mt-5">{action.label}</span>
        </Link>
      )}
    </div>
  );
}

export default function ProposalPage() {
  const [data, setData] = useState<PortalProposal | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    portalApi.proposal()
      .then((result) => { if (!cancelled) setData(result); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, []);

  return (
    <AppShell allowWithoutIntake>
      <div className="mb-8">
        <p className="font-mono text-2xs mb-2" style={{ color: "var(--blue)", letterSpacing: "0.1em" }}>PROPOSAL</p>
        <h1 className="font-extrabold text-2xl" style={{ color: "var(--canvas-text)", letterSpacing: "-0.03em" }}>
          Your proposal
        </h1>
      </div>

      {error && (
        <StatusCard
          title="Couldn't load your proposal"
          body="Refresh the page. If it still fails, email shea@atgconsulting.io."
        />
      )}

      {!error && !data && (
        <p className="font-mono text-xs" style={{ color: "var(--canvas-text-3)", letterSpacing: "0.08em" }}>LOADING…</p>
      )}

      {data?.state === "empty" && (
        <StatusCard
          title="No proposal yet"
          body="Complete the intake with the email on this account. Grok drafts a diagnosis, and Shea reviews it before a proposal appears here."
          action={{ href: "/intake", label: "Start the intake" }}
        />
      )}

      {data?.state === "pending" && (
        <StatusCard
          title="Shea is reviewing your intake"
          body="Your proposal will show here after he approves it. Nothing is sent to you until then."
        />
      )}

      {data?.state === "ready" && data.proposal && <ReadyView key={data.proposal.id} proposal={data.proposal} />}
    </AppShell>
  );
}
