# ATG Consulting implementation handoff for the orchestrator

**Decision requested:** Assign the next implementation agent to resume at P3 and continue through P8 on draft PR #81. P0, P1 and P2 passed their product gates. P3 is partially implemented. P4 through P8 remain open. Existing features in an open phase should be reused and checked against the mandate before anyone rebuilds them.

## Repository and evidence

- Repository: `sheacurran311/atgconsulting`. Branch: `feat/ai-transformation-phase-1`. The PR was open, draft and mergeable when checked on November 29, 2026. Main was at `61daede`. [PR #81](https://github.com/sheacurran311/atgconsulting/pull/81)
- Last application commit audited: `535acf5d07ce9032ced9870994bb2fee368c45c9`. Its GitHub run passed **295 API tests, zero failures and zero skips**, the build, database checks, engagement and marketing browser suites, and production dependency audit. The ledger's 294-test figure describes the earlier observation batch. Use the 295-test run as the starting baseline. [Verified job](https://github.com/sheacurran311/atgconsulting/actions/runs/46317320079/job/141517082917)
- Read `AGENTS.md`, `docs/qa/ATG_R4_PHASE_GATED_IMPLEMENTATION.md`, `docs/qa/ATG_R3_FINAL_PRODUCT_COMPLETION_MANDATE.md` and `docs/qa/ATG_R4_PHASE_EXECUTION_LEDGER.md`. R4 sets the order and evidence requirements. R3 contains the detailed acceptance criteria. Keep `docs/COMMERCIAL_LAUNCH_MASTER_PLAN_V4.md` and `docs/ATG_IMPLEMENTATION_RECONCILIATION.md` synchronized. [Execution protocol](https://github.com/sheacurran311/atgconsulting/blob/535acf5/docs/qa/ATG_R4_PHASE_GATED_IMPLEMENTATION.md) · [Detailed mandate](https://github.com/sheacurran311/atgconsulting/blob/535acf5/docs/qa/ATG_R3_FINAL_PRODUCT_COMPLETION_MANDATE.md)

## Completed phases

| Phase | What the next agent can build on | Acceptance evidence |
|---|---|---|
| P0. Baseline | Reconciled main and the feature branch. Established the execution ledger and disposable PostgreSQL replay. | 285 API tests, zero schema drift, admin/client and marketing browser checks. See `docs/qa/checkpoints/P0.md`. |
| P1. Workflow catalog | 100 distinct versioned specifications across 12 services and all 50 sizing references. Admin filters and selection into opportunities, estimates and accepted delivery milestones. Private evidence supports verification stages. | 287 API tests, additive migration replay and browser checks at 390, 768 and 1440 pixels. See `docs/qa/checkpoints/P1.md`. Catalog entries describe procedures. Individual installations require their own evidence. |
| P2. Commercial and delivery | Twelve private discovery tracks and fit-call revision history. Readiness and opportunity reassessments. Stable links between opportunity, estimate, workstream, measurement plan and accepted milestone. Bespoke project, recurring and combined pricing, source conflicts, pass-through costs and installment checks. Versioned SOW approval, execution and amendment, signed-document custody, and printable SOW/SLA views. | 293 API tests, four synthetic website, automation, combined and fractional journeys, zero drift and responsive browser checks. Product gate recorded at `91de9f6`. See `docs/qa/checkpoints/P2.md`. |

## P3 is the immediate assignment

**Already in the PR.** Admins can select a measurement-plan revision, KPI and workstream when recording an observation. The implementation supports sample size, denominator, review date and normalized comparisons. Clients can inspect published workstream trends. Fee reconciliation distinguishes known provider invoices, receipts, refunds and manual payments, and can match a manual entry to a provider installment. Earlier code already provides the 26-KPI registry, three-scenario forecast, financial benefit ledger, SLA clock, client reports and printable monthly report.

**Start in these files.** Under `artifacts/api-server/src/lib/`, inspect `observationReview.ts`, `feeReconciliation.ts`, `financialBenefitLedger.ts`, `slaClock.ts` and `valueReportDocument.ts`. Trace save, publish and client reads through `artifacts/api-server/src/routes/engagementWorkspace.ts`. The main UI entry points are `EngagementDeliveryEditors.tsx`, `EngagementFinancialEditor.tsx`, `EngagementReports.tsx` and `EngagementRecord.tsx`.

| Requirement | What remains to implement or prove before P3 can pass |
|---|---|
| R3-03. Value realization | Follow one accepted KPI from its original baseline and three forecasts through amendment, monthly observation, client drilldown and report export. Check that later edits preserve the original comparison. Exercise unequal sample windows, zero and missing denominators, negative change and insufficient evidence. Verify that every displayed comparison uses the same units and normalization. |
| R3-04. Financial coverage | Trace the same receipt through reconciliation, the benefit ledger, cumulative ROI and a published report. A matched payment must count once across sources, workstreams and periods. Verify partial payments, manual invoices, expenses, refunds, reversals, corrections, zero investment and incomplete source coverage. Keep contracted fees, invoice balances, cash received, realized benefit and recovered capacity separately identifiable. |
| R3-05. Monthly reports and SLA | Verify open incidents against their executed SLA, timezone, coverage calendar, pauses, exclusions and reporting cutoff. Confirm that the nine report sections freeze the reviewed revisions and expose coverage gaps. Check that client views and print/export agree and omit internal costs, private evidence and other clients' records. |

The first high-value test is one synthetic engagement with an accepted measurement plan, a normalized observation, a receipt recorded in both Stripe and the manual ledger, a partial refund, and an incident spanning two reporting periods. Publish the report, amend the underlying records, then reopen the original report. Compare the figures and source revisions in the admin view, client dashboard and export. Use failures to prioritize implementation.

## Remaining phases in execution order

| Phase and mandate | Implementation and exit evidence |
|---|---|
| P4. Managed delivery and fractional leadership, R3-07/08 | Complete service-specific Guided and DIFY playbooks across all 12 services. Exercise kickoff, authorized access, testing, client acceptance, training, handoff and offboarding. Verify governance on every activation path, including revocation and stale context. Connect workflow health, costs, incidents and approved remediation. For fractional engagements, link advisory time, allocations, decisions, vendor spend, roadmap outcomes, scorecards and renewals. Prove an operator and client journey with tenant isolation. |
| P5. Founder operations, R3-09 | Reconcile estimated versus actual delivery time and costs. Show forecast, contracted, invoiced, collected and refunded amounts, contribution margin, recurring commitments, capacity, renewals and retention. Each total needs a period, a source drilldown and a clear treatment for missing data. Reuse P3 reconciliation. Verify that founder economics stay private. |
| P6. CRM, acquisition and SEO/AEO, R3-10/11/12 | Finish canonical prospect identity, bounded pagination, durable suppression, bidirectional Sheets/Postgres conflict handling and recovery. Connect Gmail evidence and reply review to acquisition events, funnel conversion and cohorts. Version AEO query sets and distinguish sampled answers, GSC and GA4 evidence. Prove retry, duplicate, opt-out, stale-data and attribution cases with synthetic connectors. |
| P7. Marketing, education and UI coverage, R3-13/14 | Complete the interactive prospecting and inbound SEO/AEO demonstrations, accurate founder portfolio, practical guides and branded, printable sales collateral. Map backend capabilities to admin, client and public entry points. Check Free Tools, all service and industry pages, accessibility, privacy and responsive interactions. Capture evidence for the 31 known marketing routes and relevant additional routes. |
| P8. Integrated verification and handoff, R3-15/16 | Replay main-to-feature migrations with representative existing records. Run the full suite on the final application commit. Exercise website, automation, combined and fractional journeys end to end. Reconcile W1-W24, R3-01 through R3-16 and the original mandate against source paths, user workflows, commits and test evidence. Record independent staging and provider checks separately. |

## Execution and credit use

1. Fetch the actual PR head once at startup. Resume the first open ledger item. Use the repository checkpoints as project memory. The catalog is already published on the PR.
2. Work in coherent feature batches. During development, use the smallest check that can catch the regression. Each push can trigger full CI, so group related edits before pushing. Reuse passing evidence for identical code. Run the required full regression at the phase checkpoint and investigate specific failures.
3. Before advancing, update the ledger, both canonical plans and the phase checkpoint with the exact application SHA, affected routes and UI, test results, limitations and next requirement. A passing CI run verifies its tests. Closing a phase also requires evidence for each product criterion.
4. Continue automatically after each passed gate. Give the owner a final completion update after P8. Escalate only a concrete blocker or a decision that requires the owner's authority.

## Commercial and release boundaries

Preserve Free Tools, Guided, DIFY, fractional leadership, all 12 services and the short public intake. Keep individual pricing, written authorization for additional work, the $100/hour minimum for newly agreed out-of-scope work, ad hoc Stripe installments and manual invoicing. Keep client ROI separate from ATG labor and margins. Prospect research uses official public business websites and respects suppression. Customer GA4/GSC access is read-only. Voice AI is limited to the authorized inbound pilot.

Keep PR #81 in draft. Main merge, deployment, live outreach, billing activation, customer notifications and production provider changes require separate authorization. Report real Clerk/booking, signed-document custody, Stripe sandbox, Google consent/revocation and internal Workspace checks as verified only when corresponding environment evidence exists.
