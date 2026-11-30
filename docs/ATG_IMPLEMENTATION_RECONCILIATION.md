# R4 execution precedence | November 27, 2026

Use the [phase-gated implementation protocol](qa/ATG_R4_PHASE_GATED_IMPLEMENTATION.md) and [execution ledger](qa/ATG_R4_PHASE_EXECUTION_LEDGER.md). R3 did not close substantive product criteria. Complete one phase, test, commit, update canonical status and evidence, then continue. External staging and release acceptance remain separate. Do not reinterpret earlier partial implementation as completed.

P0 passed. See the [baseline checkpoint](qa/checkpoints/P0.md).

P1 passed on `cbafbf3`. [P1 checkpoint](qa/checkpoints/P1.md). The [P2 checkpoint](qa/checkpoints/P2.md) records discovery, measurement links, negotiated terms, signed custody and agreement lifecycle evidence.

P3 passed the product gate at `1e22c77` for R3-03/04/05 and W16/W22/W23/W24. The PostgreSQL fixture covers an amended accepted measurement plan, different sample windows, matched provider/manual cash, a later refund, SLA timing across two periods, and reopening the original report through the admin, client and print routes. The [P3 checkpoint](qa/checkpoints/P3.md) records source paths, exact evidence and the qualifying CI evidence. Source-backed manual invoices, reversals and delivery costs are part of the same fixture. Client output excludes internal cost, margin and private source references. Earlier passed phase evidence remains in the [ledger](qa/ATG_R4_PHASE_EXECUTION_LEDGER.md).

P4 passed its product gate at `15d3248` with approved Guided/DIFY implementation stage reviews, current-context activation, tenant-safe health and remediation, reviewed offboarding, and the fractional outcome, hours and renewal workflow. The [P4 checkpoint](qa/checkpoints/P4.md) records targeted results and the passing CI run. Real provider acceptance remains separate.

P5 passed its gate at `a3800a7` with reconciled admin-only monthly cash, delivery economics, capacity, renewal reviews and approved aggregate benchmarks. See the [P5 checkpoint](qa/checkpoints/P5.md) for targeted evidence and the gate status.

P6 passed its qualifying CI on the application tree `2344730` and implements bounded CRM reconciliation, exact Gmail evidence, acquisition cohorts and reviewed search snapshots. See the [P6 checkpoint](qa/checkpoints/P6.md).

P7 passed its product gate at `d923c7d` for interactive prospecting and inbound visibility, five guides, founder portfolio, printable packet and the [UI matrix](qa/ATG_R4_UI_MATRIX.md). See the [P7 checkpoint](qa/checkpoints/P7.md).

P8 completed the populated-base migration replay and four integrated route journeys locally. The [P8 checkpoint](qa/checkpoints/P8.md) tracks final CI and external prerequisites. The [acceptance crosswalk](qa/ATG_R4_ACCEPTANCE_CROSSWALK.md) supersedes stale product gaps in the historical verification rows below.

# ATG Consulting implementation reconciliation

November 26, 2026 · Feature branch `feat/ai-transformation-phase-1` · PR #81

This document reconciles the [commercial launch roadmap](COMMERCIAL_LAUNCH_MASTER_PLAN_V4.md) from PR #80, the [transformation amendment](master-plan-v4-ai-transformation.md), the [historical decision register](MASTER_IMPLEMENTATION_PLAN.md), the November 17 master plan, and the November 26 owner approvals and final implementation mandate. The commercial roadmap retains the 24 workstreams. This reconciliation defines their current priority and resolves overlapping decisions.

## Commercial and release policy

- Free Tools retain existing access and personal workflows. Guided and Do-It-For-You use bespoke scopes supported by the existing quote and delivery process. Fractional AI leadership is an approved customizable engagement. Public prices and automatic subscription enrollment are outside this plan.
- Estimates use independent, editable ATG delivery costs and client ROI assumptions. Historical $35 examples and the older $90 reference create no binding rate. Additional hourly work has a USD $100 minimum on new scoped agreements, subject to prior written authorization and a separately agreed change order. The $125 example is not an approved default. Honor existing accepted agreements.
- Separate setup, recurring fees, expenses, and invoice installments. Stripe uses project-specific, one-time payments. Manual invoicing remains available. Production payment activation, OAuth beyond the read-only GSC and GA4 allowlist, external outreach, production deploys, and main merges require separate authorization.
- ATG Value Realization Framework uses period-specific baselines, projections, observed outcomes, and documented realized value. Each material KPI needs a source, method, owner, attribution assessment and dependencies. Comparisons need comparable data. Monthly reports require explicit review and publication.
- For the manual pilot, source business contact information from official public business websites. A paid or licensed database is optional. Record the public source and date, verify the contact, and reconcile the ATG Sheet, Gmail evidence and durable suppression before outreach.
- AI voice is an inbound pilot. Integrations and delivery capabilities are marketed as scoped services, with provider and risk gates checked before implementation.

## Execution order

| Priority | Workstreams | Acceptance |
|---|---|---|
| P0 baseline | W1–3 and W6 | Reproduce the repository build, test existing routes and data contracts, and isolate local validation from production providers. |
| P0 consulting and delivery | W8, W12–14, W16, W21–23 | Reuse the 12-service registry and existing quote flow. Verify revisioned client workspaces, proposal linkage and locks, scoped SLA and advisory review, and client-visible published evidence. |
| P0 acquisition | W4–5, W7, W9–10 | Verify intake and public service and industry entry points, internal prospect review, provenance, and safe attribution. Provider sourcing and first live outreach remain gated. |
| P1 ongoing delivery | W11, W15, W17–19, W22–24 | Review internal CRM/Docs, SEO monitoring and AEO evidence, recurring delivery and capacity. Prove separate data source boundaries and tenant isolation. |
| Release | W2–3, W6, W20 | Run repeatable security, migration, responsive and production-readiness checks. Require owner approval before production, live transactions, or notifications. |

Use the verification ledger at the end of this file for implementation status. A repository change alone does not establish acceptance.

## Verification ledger

“Verified locally” means the code passed the stated local tests. Stripe and Google provider fixtures verify request handling and data boundaries. Live provider acceptance requires separate staging evidence.

| Workstream | Verified in the branch | Remaining release work |
|---|---|---|
| W1 Plan and policy | PR #80 roadmap preserved. Latest transformation, commercial, pricing and evidence decisions reconcile here. | Reconcile any later owner-approved policy change before enabling its feature. |
| W2 Build and database | Workspace typechecks and production builds passed. The additive Prisma diff applied from main to a disposable PostgreSQL database, with zero remaining schema drift. | Confirm the deployed SHA and exact production schema. Review backup, provider-generated SQL and rollback before applying to production. |
| W3 Public and authenticated journeys | Public pages checked in Chromium at 390px and 1440px. Admin and client UI fixture journeys and PostgreSQL route tests exercise protected flows. | Verify staging Clerk sessions, actual booking and callback flow, notifications to the ATG inbox, approved legal copy and final live page performance. |
| W4 Site research | Explicit admin review, approved HTTPS source, robots restrictions, address validation and DNS pinning, bounded response, saved observations and a Denver-day limit of 20. Local test responses contain synthetic HTML. | Official-site business mailbox candidates, URL and observation review are implemented. Confirm staging connector/site permissions and review the small cohort against suppression and identity rules. |
| W5 Prospect CRM and suppression | Existing Sheet/Gmail/Calendar review and internal draft paths retain their tests. New prospect invitation attribution binds the submitted intake. | Durable domain/email suppression and explicit imports are implemented. Bidirectional canonical synchronization, stable Sheet row IDs, partial-write recovery and live connector acceptance remain open. |
| W6 Provider configuration | Production build and isolated verification used no production credentials. New provider flags default off. | Verify ATG connector identities, sender authentication, no-send controls, daily operational limits and a staging schedule. |
| W7 Sales collateral | Public service examples, existing growth workflow demonstration, value calculator and intake routes. [Sales launch kit drafts](atg-sales-launch-kit.md) cover one-page copy, the demonstration, discovery and proposal framing. | Print-ready collateral is available. Interactive before/after demo and approved founder portfolio presentation remain open. |
| W8 Quote-to-delivery | Client-scoped estimate, append-only source and price review, stale source handling, copy into a balanced draft only, existing approval/acceptance behavior, and milestone assignment. | Versioned readiness, opportunity and measurement editors, reviewed proposal bindings and linked client summaries are implemented. Verify a signed-in staging journey for each representative service and confirm executed-document handling. |
| W9 SEO/AEO diagnostic | Search service and industry pages, manual evidence-based SEO/AEO review, review signals, remediation evidence and the public value scenario. | Run a real ATG-owned diagnostic and decide if any public sample report needs publication. |
| W10 Attribution | Known public entry labels are stored on consented submissions. Private prospect invitations bind to a particular intake and reject replay against unrelated data. | Founder operations snapshot includes current prospect stages, intake, fit-call and proposal totals. Cohort conversion denominators, positive replies, full event history and cross-system attribution remain open. |
| W11 CRM | Existing reviewed connectors and bounded Sheet writeback preserved. | Durable suppression is imported explicitly from the Sheet. Stable cross-system IDs, bidirectional synchronization, reconciliation beyond the bounded Sheet read and scoped retry evidence remain open. |
| W12 Workflow catalog | 50 approved workflow sizing entries are versioned and linked to the internal estimate UI. Existing native recipe, template and Guided mappings remain. | Twelve service-specific implementation specifications are viewable in admin. Continue toward 100 unique specifications and validate installations per client. |
| W13 Engagement estimator | Setup and recurring workstreams, labor and direct costs, shared costs, reserves, fee overrides, contribution margin, terms and 12-month scenario. The $100 additional-work minimum is enforced server-side. | Field-level provenance, stale-source checks and terms up to 60 months are implemented. Recalibrate with actual hours and costs and extend source reconciliation and pass-through handling. |
| W14 Delivery milestones | Existing consultation actions are mapped to immutable accepted milestones, with deduplication, visibility, due dates, verification and private evidence. | Confirm a signed-in staging handoff for each delivery model and the specific client entitlements being sold. |
| W15 Docs export | Existing operator-only export gate and proposal document tests remain. | Verify actual ATG Workspace ownership, private folder and receipt of a synthetic export. |
| W16 One-time billing | Live and sandbox mode segregation, per-installment operator authorization, signed webhook verification, matching currency/amount/client, duplicate and refund reconciliation. Local tests used synthetic Stripe responses. | Run a separate Stripe sandbox end-to-end test and reconcile hosted receipts, refunds and accounting. Use manual invoicing until release approval. |
| W17 GSC/GA4 OAuth | Only approved scopes, PKCE/state and authenticated actor binding, token encryption, selected properties, disconnect and no token exposure. Provider-mocked PostgreSQL route tests. | Verify Google consent configuration, scope approval, consent screen, key custody, grants and revocation with opted-in test properties. |
| W18 Search monitoring | Selected-property snapshots, idempotent capture, source-separated evidence, freshness status, review signals and a protected, opt-in cron handler. | Verify the real provider schedule, quotas, denial handling, vendor key rotation, and first successful real data pull. Manual authorized exports are available. |
| W19 AEO | Manual sampling captures prompts, engines, dates, location context and citations. Reviewed snapshots can be published to clients. | Establish the actual monthly query sets and validate them against opted-in client properties. |
| W20 Controlled outbound | Existing draft and review controls preserved. No production send workflow was enabled or exercised. | Owner approval, verified SPF and actual signing selector, postal address, staged connector and opt-out acceptance are still required. Keep sending manual. |
| W21 Change orders | Versioned addenda, original scope preserved, additional-work rate floor, stale version rejection, authenticated client acceptance and immutable accepted copies. | Verify invoicing and contract administration with counsel-approved terms under a staging agreement. |
| W22 Ongoing service | Customized SLA with coverage, separate response and restoration targets, signed-document reference, reporting and fractional advisory roadmap, decisions and utilization. | Recorded incident timing uses the executed SLA revision, covered hours, holidays and authorized pauses. Legacy agreements have a reviewed timestamp fallback. Verify negotiated targets and actual signatures per engagement. |
| W23 Value realization | Monthly projections, comparable period evidence, attribution confidence, recorded financial benefits and costs, calculated realized ROI and separately published customer reports. | Measurement plans, three forecasts, cross-period financial evidence, approved cumulative ROI and print-ready reports are implemented. Live client baselines, portfolio retention and complete workstream-level comparisons remain open. |
| W24 Capacity and assignments | Engagement decision owners and milestones use existing operator/client roles. | Founder capacity scenario and accepted recurring effort estimates are implemented. Persisted actual time and spend reconciliation remain open. Multi-consultant assignment awaits additional staffing. |

## Starting branch local checks

- Frozen dependency install with pnpm 10.33.0, workspace typecheck, and full production builds passed.
- The API suite ran with `ATG_INTEGRATION_DATABASE_URL` limited to a disposable PostgreSQL instance. **273 passed, zero failed, zero skipped.** Stripe and Google responses were simulated.
- The SQL diff from main `bf18a28` added six tables, columns on four existing tables, and supporting indexes and foreign keys. It contained no drops. Prisma reported no schema difference after applying it to the isolated database.
- Playwright verified the public homepage, fractional leadership page, industry SEO and website pages, calculator, assessment CTA, and unauthenticated intake fallback at 390px and 1440px. Crawlers received complete initial HTML for the verified landing pages. The signed-in browser fixture exercised the admin and client shells with intercepted responses.
- The production dependency audit found zero advisories after patching Zod, Express's body-parser and qs dependencies and updating the SDK used for the existing Grok client. The full build remains above Vite's initial bundle size warning threshold.

## Release requirements

1. Prepare a staging database and capture a verified backup. Compare the deployed release SHA and schema with the migration source. Review additive SQL for the workspace history, Search Console and GA4 connections, prospect records, installment fields, prospect attribution and delivery action updates. The repository uses the established Replit development and publish schema flow and has no historical Prisma migration chain. Follow [database recovery and release guidance](operations-launch.md).
2. Install with the declared pnpm version. On staging, generate Prisma and run the full suite against an isolated PostgreSQL schema. Use disposable accounts to verify Clerk login, admin and client roles, publication, acceptance and the assessment-to-delivery handoff.
3. Verify site identity, tracking consent, intake responses and the ATG booking/callback path from the staged artifact. Use reviewed fixtures and avoid production data. Verify canonical tags, sitemap and 404 handling on the actual hosting layer.
4. Keep standard billing disabled. Verify the sandbox project-specific Checkout and signed webhooks in a separate database, including a receipt, duplicate event, refund and restart/retry. Only after authorization, configure the live signing secret and test operational readiness before individually enabling an agreed installment. The manual invoice path is the default.
5. Enable only read-only Search Console and GA4 using a dedicated Google OAuth configuration and consent. Review redirect and account ownership, scope approval and token encryption key storage. Confirm opt-in property access and disconnect with an ATG-owned test property before enabling the separately gated scheduled job.
6. Keep approved official-site research bounded. Launch requires an owner-reviewed cohort, sender authentication and mailing address, opt-out and duplicate/reply checks, and a functioning contact path. Live communication and production changes require separate authorization.
7. Obtain explicit approval to merge and separately approve the production deployment and any provider activation. Stage changes to permissions, environment and billing independently when possible.


## Final-mandate expansion and acceptance ledger

| ID | Priority | Status | Source and interface | Verification and dependency |
|---|---|---|---|---|
| F-07/08/09 | P0 | Locally verified in part | `consultingIntelligence.ts`, `engagementMeasurement.ts`, admin engagement Readiness and Opportunities, client Reports, existing Fit Call | PostgreSQL readiness history, redacted evidence and governance precedence. Explicit approved opportunity links exist on proposals; estimate links and per-service discovery UI depth still need review. |
| F-10/11 | P0 | Locally verified in part | Engagement editor and proposal approval in Discovery; `engagementContract.ts` | Estimate, plan, SLA and selected opportunity references bind to exact approved revisions. Client digest, $100 rate floor and historical plan tested. Source reconciliation and stand-alone SOW lifecycle remain open. |
| F-12/13 | P0 | Locally verified in part | SLA and SLA Performance tabs, client Reports, SLA template | Tested DST, off-hours, holiday and pause logic. Executed document retention, reviewed end-to-end with the signer, remains external. |
| F-14–23 | P0 | Locally verified in part | Measurement, Financial Evidence and Monthly ROI tabs; client Proposal and Reports | Tested unknown and negative ROI, immutable measurement plan, cross-period deduplication, correction, private print route and cumulative ROI. Workstream variance charts, full-period completeness and structured observation linkage remain open. |
| F-24/25 | P0 | Locally verified in part | `operatingPlan.ts`, `operations.ts`, admin Business Context and Operations | Latest context and written client authorization are checked on save and publish. Shared row lock orders review and publication. No proof of broad activation or alternate endpoint acceptance; Voice AI remains gated. |
| F-26–29 | P1 | Implemented in part | Admin engagement workflow specifications, existing consultation milestones, advisory and reporting | Twelve specifications and service coverage test. Catalog expansion, advanced advisory links, monitoring telemetry and implementation acceptance are open. |
| F-30–32 | P0/P1 | Provider fixtures only | Google SEO, SEO/AEO reporting and internal ATG connectors | Real test property, Google configuration, ATG-owned connector roles and private document receipt are outstanding. |
| F-33–39 | P0 | Implemented in part | Prospecting admin, suppression table, bounded site and Gmail metadata review, Admin Today | Official-site sourcing and manual pilot policy revised. Gmail requires SENT metadata. Cross-system operating acceptance, sender and fully reconciled cohort remain outstanding. |
| F-40–49 | P0/P1 | Locally verified in part | Admin, client and marketing routes; printed sample packet | Three-width crawl and two-width fixture UI checks. Production hosting, real authenticated journeys, interactive demo and deeper accessibility/performance remain open. |
| F-50–52 | P1 | Implemented in part | Admin Today Business Operations and capacity scenario | Stated accounting bases and modeled capacity. Actual cost/schedule/time coverage, retention and benchmark aggregates remain open. |
| F-53–62 | P0 | Locally verified in part | Existing stack, isolated DB, API and Playwright scripts, CI definition | See final QA handoff for exact results and CI availability. Production, real providers and release authorization remain separately gated. |

## November 27 implementation priority

The owner directed continued development of the complete product, admin and client dashboards, and public experience. Outreach preparation is secondary to the outstanding engineering. The [R3 mandate](qa/ATG_R3_FINAL_PRODUCT_COMPLETION_MANDATE.md) retains the existing 24 workstreams and earlier commercial policies. The [R3 execution ledger](qa/ATG_R3_EXECUTION_LEDGER.md) and [QA handoff](qa/ATG_R3_FINAL_COMPLETION_HANDOFF.md) record implementation and acceptance per requirement.
