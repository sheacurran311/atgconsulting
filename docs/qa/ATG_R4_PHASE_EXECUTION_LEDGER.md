# R4 phase execution ledger

Starting R3 head: 058acf3fce082f4c1531e5f286ef61eeea7458f3. Main after PR80: 61daede2f654cf8347ae7202bc691d24aac3eb81. See [phase protocol](ATG_R4_PHASE_GATED_IMPLEMENTATION.md) and [R3 handoff](ATG_R3_FINAL_COMPLETION_HANDOFF.md). No product acceptance is asserted by this documentation update.

| Phase | Status | Evidence / next action |
|---|---|---|
| P0 | PRODUCT_GATE_PASSED | All three tasks verified locally and in CI at 51091b8. See [P0 checkpoint](checkpoints/P0.md). |
| P1 | PRODUCT_GATE_PASSED | [P1 checkpoint](checkpoints/P1.md), 287 API tests and both browser suites passed. |
| P2 | PRODUCT_GATE_PASSED | [P2 checkpoint](checkpoints/P2.md) |
| P3 | IN_PROGRESS | Gate application candidate `1e22c77`. Focused application verification passed. Qualifying CI pending. See [P3 checkpoint](checkpoints/P3.md). |
| P4 | OPEN | Complete R3-07/08 |
| P5 | OPEN | Complete R3-09 |
| P6 | OPEN | Complete R3-10/11/12 |
| P7 | OPEN | Complete R3-13/14 |
| P8 | OPEN | Complete R3-15/16 |

## Task-level record (populate before each phase)

| Task ID | R3 / W ID | Exact acceptance criterion | Status | Source / UI paths | Commit | Test evidence | External blocker / owner action |
|---|---|---|---|---|---|---|---|
| P0-01 | R3-15 / W2 | Establish exact refs, ancestry and conflict-free tree | LOCALLY_VERIFIED | Entire tracked tree, no route/schema change | `7a90f12` | Tree matched GitHub and marker scan returned no matches. Main is an ancestor. | None |
| P0-02 | R3-16 / W1 | Establish durable repository instructions and test entry points | CI_VERIFIED | `AGENTS.md`, canonical plans, this ledger | 51091b8 | Root instructions and all linked entry points present. | None |
| P0-03 | R3-15 / W2, W3, W6 | Reproduce applicable build, API, database and browser baseline | CI_VERIFIED | `.github/workflows/verify.yml`; admin/client/public UI suites | `7a90f12` | Baseline CI passed 285 tests, zero failures/skips, both browser suites and audit. Linux replay at 51091b8 passed the full suite, zero drift and audit. | See checkpoint. |
| P1-01 | R3-06 / W12 | 100 distinct, detailed, versioned procedures across 12 services with 50 sizing references mapped and tested | CI_VERIFIED | API workflow catalog | 6194067 | Count, content, service, sizing and KPI integrity | None |
| P1-02 | R3-06 / W12 | Search, filter and inspect procedures by service, industry, difficulty and readiness | CI_VERIFIED | Admin engagement workspace | Pending | Combined filter regression in scripts/src/engagement-ui-smoke.mjs at three widths. CI passed. | None |
| P1-03 | R3-06 / W12 | Select correct specification revision for opportunity, estimate and delivery, limit client brief to approved scope | CI_VERIFIED | Existing engagement and milestone routes | 7e6859f, afa33a0 | Validate reference, tenant, stale version and visibility | None |

[P2 verification](checkpoints/P2.md) records the four commercial requirements, source commits and regression evidence. Local and GitHub regressions passed at 91de9f6. P3-01 covers accepted observations and normalized variance. P3-02 covers cash/accrual and receipt reconciliation. P3-03 covers incident reporting and frozen monthly evidence.

## Checkpoint template

Phase; starting SHA; ending SHA; passed criteria; outstanding product tasks; test commands and totals; CI URL/status; UI evidence; security/schema impact; external blockers; explicit gate decision; next task. A phase remains OPEN until its product criteria pass. No placeholder counts or implied production approval.

### P3 working checkpoint

The startup base was verified at `535acf5` with 295 API tests, zero failures and zero skips. The `fab55d0` documentation-only head has equivalent green evidence. See the [P3 checkpoint](checkpoints/P3.md) for the exact application SHA, reviewed report evidence, schema replay and remaining acceptance criteria. P3-01, P3-02 and P3-03 have locally verified workflow evidence. The gate awaits qualifying CI.

Next: inspect automatic CI and screenshot evidence for candidate `1e22c77`. The interim failure was isolated to the generated schema transform in job 141555737318. Its fix passed the local four-migration replay and zero drift. On green candidate CI, close P3 with the job link and begin P4-01 at Guided/DIFY activation. Reuse evidence per the [test execution rules](ATG_R4_PHASE_GATED_IMPLEMENTATION.md#test-execution-and-evidence-reuse).
