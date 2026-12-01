# R4 acceptance crosswalk

The [phase ledger](ATG_R4_PHASE_EXECUTION_LEDGER.md) gives statuses and application SHAs. The [R3 mandate](ATG_R3_FINAL_PRODUCT_COMPLETION_MANDATE.md) defines acceptance. Earlier section numbers are the mapping preserved in R3 and the November 26 QA handoff. See the [UI matrix](ATG_R4_UI_MATRIX.md) for normal entry points and test boundaries and the [P8 checkpoint](checkpoints/P8.md) for external prerequisites.

| Requirement | Workstreams and prior sections | Implementation and verification |
|---|---|---|
| R3-01 structured linkage | W8, W13, W14 · 7–10, 27 | [P2](checkpoints/P2.md), [P8](checkpoints/P8.md). Consultant discovery, reviewed opportunities, stable estimate/implementation/measurement identity, stale approval rejection and four integrated route journeys. |
| R3-02 commercial integrity | W13, W21, W22 · 10–12 | [P2](checkpoints/P2.md), [P8](checkpoints/P8.md). Pricing provenance, proposal, SOW lifecycle, SLA, protected access to signed references and private custody metadata. |
| R3-03 Value Realization Framework | W23 · 14–23 | [P3](checkpoints/P3.md). Registry, exact approved observation links, three forecasts, normalized variance and client drilldown. Original monthly report survives amended scope and measurement. |
| R3-04 reviewed accounting | W16, W23, W24 · 19–21, 50–52 | [P3](checkpoints/P3.md), [P5](checkpoints/P5.md). Reviewed cash, invoices, refunds, corrections, evidence coverage and founder costs. |
| R3-05 monthly and SLA reporting | W22, W23 · 13, 23 | [P3](checkpoints/P3.md). Open timing, exceptions, nine-section historical report, revision-specific print and privacy. |
| R3-06 workflow catalog | W12 · 26 | [P1](checkpoints/P1.md). 100 detailed specifications, 50 sizing references, 12 services, catalog filters, selection and milestone stages. |
| R3-07 managed delivery and governance | W14, W22 · 24–29 | [P4](checkpoints/P4.md). Guided/DIFY service playbooks, current authorization, telemetry/remediation, revocation hold and offboarding. |
| R3-08 fractional leadership | W22 · 28 | [P4](checkpoints/P4.md), [P5](checkpoints/P5.md). Linked objectives, decision evidence, time approval, scoped changes, scorecards and renewals. |
| R3-09 founder operations | W10, W24 · 50–52 | [P5](checkpoints/P5.md). Admin Today has period filters, reconciliation, cost and margin source drilldown, capacity calendar, retention and aggregate sample thresholds. |
| R3-10 CRM and suppression | W4, W5, W11, W20 · 33–38 | [P6](checkpoints/P6.md). Official-site source safeguards, canonical domain, reviewed bidirectional business field sync and recovery, durable suppression and exact Gmail evidence. |
| R3-11 acquisition funnel | W7, W10, W20 · 38–39 | [P6](checkpoints/P6.md). Reviewed replies, private consented attribution, deduplicated period/cohort events and reconciled cash. |
| R3-12 search reporting | W9, W17–19 · 30–32 | [P6](checkpoints/P6.md). Source separation, versioned AEO query sets, measurement linkage, and current-property authorization on claims. |
| R3-13 public education | W3, W7, W9 · 40–49 | [P7](checkpoints/P7.md). 38 crawlable routes, 2 responsive demos, 5 practical guides, founder portfolio and 8-page print packet. |
| R3-14 UI and privacy | All · 40, 54 | [UI matrix](ATG_R4_UI_MATRIX.md), [P7](checkpoints/P7.md), [P8](checkpoints/P8.md). 390/768/1440 browser coverage, protected route fixtures and custody-response and homepage checks. |
| R3-15 integrated QA | W2, W3, W6 · 53–62 | [P8](checkpoints/P8.md). Actual PR base, representative existing records, additive bridge and committed migrations, drift, four journeys and required CI. |
| R3-16 canonical handoff | W1–W24 · 65–66 | [Phase ledger](ATG_R4_PHASE_EXECUTION_LEDGER.md), [commercial plan](../COMMERCIAL_LAUNCH_MASTER_PLAN_V4.md), [reconciliation](../ATG_IMPLEMENTATION_RECONCILIATION.md), this crosswalk and [handoff](../../HANDOFF.md). |

## Original workstreams

| Workstream | Latest engineering evidence and remaining dependency |
|---|---|
| W1 plan and policy | R3-16. R4 precedence, canonical plans and checkpoints. |
| W2 build and database | R3-15. Replay on a populated disposable database. Backup/restore rehearsal requires the authorized target. |
| W3 public and authenticated journeys | R3-13–15. Marketing browser, protected component fixtures and integrated route journeys. Real Clerk, booking/callback and notifications require staging. |
| W4 bounded research | R3-10. Official-site source restrictions and reviewed provenance. Real cohort needs owner release review. |
| W5 CRM and suppression | R3-10. Durable normalized keys, Sheet/Postgres reconciliation and connector fixtures. |
| W6 provider configuration | R3-12, R3-15. Gated provider paths and mocks. Real accounts and scope proof remain external. |
| W7 sales collateral | R3-11, R3-13. Printable packet, discovery material, ungated educational demos and website guides. |
| W8 quote-to-delivery | R3-01, R3-02, R3-15. Four representative scopes reach accepted delivery and print. |
| W9 SEO/AEO diagnostic | R3-12, R3-13. Versioned reviewed evidence, client isolation and inbound education. |
| W10 attribution | R3-09, R3-11. Private intake linkage, cohort denominators, events and reconciled cash. |
| W11 CRM integration | R3-10, R3-11. Stable identity and retry, Gmail metadata, existing Calendar integration. Real ATG Workspace tests remain external. |
| W12 workflow catalog | R3-06. 100 specifications and 50 mapped sizing references. |
| W13 estimator | R3-01, R3-02, R3-09. Source provenance and conflicts, custom terms, actual time/cost and contribution. |
| W14 milestones | R3-01, R3-07. Exact accepted scope, verified assignments and governance hold. |
| W15 Docs export | Existing operator-only flow and mocks preserved. Verify real owner/Drive folder and private synthetic Docs export. |
| W16 ad hoc billing | R3-04. Stripe signature/event fixtures and receipt/refund reconciliation. Hosted sandbox proof remains external; manual invoicing supported. |
| W17 Google read-only OAuth | R3-12. State, PKCE, property and token boundaries in fixtures. Real consent and revoke remain external. |
| W18 search monitoring | R3-12. Idempotent pulls, freshness and protected scheduler. Staging cadence, quotas and actual property data remain external. |
| W19 AEO sampling | R3-12. Versioned sets and repeat query evidence. Operator chooses real scoped prompts. |
| W20 controlled outreach | R3-10, R3-11. Unsent drafts and suppression. Sender authentication, postal address and explicit release remain prerequisites. |
| W21 changes | R3-02, R3-04. Written and immutable acceptance, applicable rate floor, corrections and manual settlement. |
| W22 SLA and fractional leadership | R3-02, R3-05, R3-07, R3-08. Executed references, case timing, advisory tracking and renewals. Real signature/custody review remains external. |
| W23 value realization | R3-03–05. Frozen KPI, reconciled cash evidence, coverage, activity and SLA in client-approved reports. |
| W24 capacity and assignments | R3-04, R3-09. Actual time/cost, calendar, reserve, overcommitment and retention. Multi-consultant staffing is conditional. |

## Earlier mandate setup and release sections

| Original sections | Current verification |
|---|---|
| 1–6 · mission, references, baseline, positioning, delivery models and commercial policy | [P0](checkpoints/P0.md), [commercial plan](../COMMERCIAL_LAUNCH_MASTER_PLAN_V4.md), [canonical reconciliation](../ATG_IMPLEMENTATION_RECONCILIATION.md) and the [R3 policies](ATG_R3_FINAL_PRODUCT_COMPLETION_MANDATE.md#2-non-negotiable-policies). Retain Free Tools, Guided, DIFY, fractional leadership, all 12 services, short assessment and negotiated commercial terms. |
| 63–64 · launch prioritization and release prohibitions | [R4 gates](ATG_R4_PHASE_GATED_IMPLEMENTATION.md), [P8 external prerequisites](checkpoints/P8.md#external-release-prerequisites) and [release guidance](../operations-launch.md). Staging and launch actions require separate owner authorization. |

The R3 mapping and the November 26 independent QA handoff preserve the earlier mandate's numbered scope. The current crosswalk uses those recorded references and the original prompt's setup and release topics.
