# R4 phase execution ledger

Starting R3 head: 058acf3fce082f4c1531e5f286ef61eeea7458f3. Main after PR80: 61daede2f654cf8347ae7202bc691d24aac3eb81. See [phase protocol](ATG_R4_PHASE_GATED_IMPLEMENTATION.md) and [R3 handoff](ATG_R3_FINAL_COMPLETION_HANDOFF.md). No product acceptance is asserted by this documentation update.

| Phase | Status | Evidence / next action |
|---|---|---|
| P0 | PRODUCT_GATE_PASSED | All three tasks verified locally and in CI at 51091b8. See [P0 checkpoint](checkpoints/P0.md). |
| P1 | PRODUCT_GATE_PASSED | [P1 checkpoint](checkpoints/P1.md), 287 API tests and both browser suites passed. |
| P2 | PRODUCT_GATE_PASSED | [P2 checkpoint](checkpoints/P2.md) |
| P3 | PRODUCT_GATE_PASSED | `1e22c77` passed 298 API tests, zero failures/skips, and responsive, database, build and audit checks. [CI](https://github.com/sheacurran311/atgconsulting/actions/runs/46330305515/job/141558339789) · [P3 checkpoint](checkpoints/P3.md). |
| P4 | PRODUCT_GATE_PASSED | `15d3248` passed 300 API tests, zero failures/skips, and database, build, browser and audit checks. [CI](https://github.com/sheacurran311/atgconsulting/actions/runs/46332401454/job/141564981831) · [P4 checkpoint](checkpoints/P4.md). |
| P5 | PRODUCT_GATE_PASSED | Candidate `a3800a7`. [Period reconciliation, capacity, renewal and privacy evidence](checkpoints/P5.md). [Qualifying CI](https://github.com/sheacurran311/atgconsulting/actions/runs/46537538307/job/142267350041). |
| P6 | PRODUCT_GATE_PASSED | Application `2344730`. [CRM, Gmail, acquisition and search evidence](checkpoints/P6.md). [Qualifying CI](https://github.com/sheacurran311/atgconsulting/actions/runs/46539065445/job/142272674018). |
| P7 | PRODUCT_GATE_PASSED | [Marketing and UI checkpoint](checkpoints/P7.md). [Qualifying CI](https://github.com/sheacurran311/atgconsulting/actions/runs/46540208296/job/142276600253). |
| P8 | PRODUCT_GATE_PASSED | Application `08f0192`, 303 API tests passed with zero failures and zero skips. [Final CI](https://github.com/sheacurran311/atgconsulting/actions/runs/46541342291/job/142280528339) · [P8 checkpoint](checkpoints/P8.md). |

## Task-level record

| Task ID | R3 / W ID | Exact acceptance criterion | Status | Source / UI paths | Commit | Test evidence | External blocker / owner action |
|---|---|---|---|---|---|---|---|
| P0-01 | R3-15 / W2 | Establish exact refs, ancestry and conflict-free tree | LOCALLY_VERIFIED | Entire tracked tree, no route/schema change | `7a90f12` | Tree matched GitHub and marker scan returned no matches. Main is an ancestor. | None |
| P0-02 | R3-16 / W1 | Establish durable repository instructions and test entry points | CI_VERIFIED | `AGENTS.md`, canonical plans, this ledger | 51091b8 | Root instructions and all linked entry points present. | None |
| P0-03 | R3-15 / W2, W3, W6 | Reproduce applicable build, API, database and browser baseline | CI_VERIFIED | `.github/workflows/verify.yml`; admin/client/public UI suites | `7a90f12` | Baseline CI passed 285 tests, zero failures/skips, both browser suites and audit. Linux replay at 51091b8 passed the full suite, zero drift and audit. | See checkpoint. |
| P1-01 | R3-06 / W12 | 100 distinct, detailed, versioned procedures across 12 services with 50 sizing references mapped and tested | CI_VERIFIED | API workflow catalog | 6194067 | Count, content, service, sizing and KPI integrity | None |
| P1-02 | R3-06 / W12 | Search, filter and inspect procedures by service, industry, difficulty and readiness | CI_VERIFIED | Admin engagement workspace | Pending | Combined filter regression in scripts/src/engagement-ui-smoke.mjs at three widths. CI passed. | None |
| P1-03 | R3-06 / W12 | Select correct specification revision for opportunity, estimate and delivery, limit client brief to approved scope | CI_VERIFIED | Existing engagement and milestone routes | 7e6859f, afa33a0 | Validate reference, tenant, stale version and visibility | None |

| P3-01 | R3-03 / W23 | Reproduce exact plan and normalized comparison | PRODUCT_GATE_PASSED | Observation review, measurement editor and Client Reports | 1e22c77 | [P3 source/revision evidence](checkpoints/P3.md) | Real customer measurements |
| P3-02 | R3-04 / W16, W23, W24 | Reconcile provider/manual receipts, refunds, invoices and corrections | PRODUCT_GATE_PASSED | Financial ledger, reconciliation and finance editor | 1e22c77 | [P3 period arithmetic](checkpoints/P3.md) | Stripe sandbox later |
| P3-03 | R3-05 / W22, W23 | Cutoff clocks and immutable client-safe report | PRODUCT_GATE_PASSED | SLA clock, Workspace and Client Reports, print | 1e22c77 | [P3 two-period report](checkpoints/P3.md) | Real SLA custody later |
| P4-01 through P4-03 | R3-07/08 / W14, W22 | Guided/DIFY, governed managed lifecycle and fractional outcomes | PRODUCT_GATE_PASSED | Admin/client Operations and Advisory | 15d3248 | [P4 management and tenant evidence](checkpoints/P4.md) | Provider validation per engagement |
| P5-01 | R3-09 / W10, W24 | Founder financial, capacity, renewal and benchmark drilldowns | PRODUCT_GATE_PASSED | Admin Today and owner metrics | a3800a7 | [P5 period and privacy evidence](checkpoints/P5.md) | Staffing conditional |
| P6-01 | R3-10 / W4, W5, W11, W20 | Bounded canonical reconciliation, conflict, retry and durable suppression | PRODUCT_GATE_PASSED | Prospecting sync and Sheets adapters | 2344730 | [P6 synthetic Sheets](checkpoints/P6.md) | ATG Workspace later |
| P6-02 | R3-10/11 / W7, W10, W20 | Exact Gmail/reply evidence and deduplicated cohort cash | PRODUCT_GATE_PASSED | Prospecting review and funnel | 2344730 | [P6 Gmail and funnel](checkpoints/P6.md) | Real mailbox and sender later |
| P6-03 | R3-12 / W9, W17–19 | Authorized, source-separated, versioned SEO/AEO evidence | PRODUCT_GATE_PASSED | SEO review editor and Client Reports | 2344730 | [P6 measurement and print](checkpoints/P6.md) | Customer test properties later |
| P7-01 through P7-03 | R3-13/14 / W3, W7, W9 and UI matrix | Demos, portfolio, guides, collateral, crawlability and privacy mapping | PRODUCT_GATE_PASSED | Home, SEO/AEO, Guides and Portfolio, print | d923c7d | [P7 screenshots and PDF](checkpoints/P7.md) | Real auth later |
| P7-04 | R3-13/14 / W3, W7, W9 | Normal-motion homepage scroll and actionable intake link across viewport sizes | LOCALLY_VERIFIED | Homepage GrowthWorkflowScroll and marketing browser suite | Follow-up commit containing this entry, based on a977db7 | [P7 focused browser evidence](checkpoints/P7.md#independent-normal-motion-homepage-verification) | None |
| P7-05 | R3-13/14 / W3, W9 | Visual hierarchy and responsive interaction audit of home and SEO/AEO | LOCALLY_VERIFIED | Home, SEO/AEO overview and industry routes, shared slider and prerender | Follow-up commit containing this entry, based on 3c588d0 | [Visual audit](checkpoints/P7.md#homepage-and-seoaeo-visual-audit) and marketing browser suite | Production smoke after owner merge |
| P8-01 through P8-04 | R3-15/16 / W1–W24 | Populated replay, integrated journeys, final CI and reconciliation | PRODUCT_GATE_PASSED | DB replay, proposal, SOW, delivery, reports, CI and docs | 08f0192 | [P8 CI and external gates](checkpoints/P8.md) | Independent review, staged providers and owner release |

[P2 verification](checkpoints/P2.md) records the four commercial requirements, source commits and regression evidence. Local and GitHub regressions passed at 91de9f6. P3-01 covers accepted observations and normalized variance. P3-02 covers cash/accrual and receipt reconciliation. P3-03 covers incident reporting and frozen monthly evidence.

## Checkpoint template

Phase; starting SHA; ending SHA; passed criteria; outstanding product tasks; test commands and totals; CI URL/status; UI evidence; security/schema impact; external blockers; explicit gate decision; next task. A phase remains OPEN until its product criteria pass. No placeholder counts or implied production approval.

### Current checkpoint

P3-01, P3-02 and P3-03 passed locally and on the candidate CI tree. See the [P3 checkpoint](checkpoints/P3.md) for the exact SHA and evidence. The startup application baseline remains 295 API tests on `535acf5`. P3 adds three checks and one additive migration. Do not rerun this gate simply because an agent resumes.

P4-01, P4-02 and P4-03 passed on the candidate application tree at `15d3248`. The P5 founder dashboard reuses P3 reconciliation and P4 fractional review records. See the [P4 checkpoint](checkpoints/P4.md).

P5–P8 passed on their recorded application trees. The P8 application finished 303 API tests passed with zero failures and zero skips. The [crosswalk](ATG_R4_ACCEPTANCE_CROSSWALK.md) maps all 16 R3 criteria, 24 workstreams and the original mandate. The [final handoff](ATG_R4_FINAL_COMPLETION_HANDOFF.md) records the next staging action.
