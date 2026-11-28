# R4 phase execution ledger

Starting R3 head: 058acf3fce082f4c1531e5f286ef61eeea7458f3. Main after PR80: 61daede2f654cf8347ae7202bc691d24aac3eb81. See [phase protocol](ATG_R4_PHASE_GATED_IMPLEMENTATION.md) and [R3 handoff](ATG_R3_FINAL_COMPLETION_HANDOFF.md). No product acceptance is asserted by this documentation update.

| Phase | Status | Evidence / next action |
|---|---|---|
| P0 | PRODUCT_GATE_PASSED | All three tasks verified locally and in CI at 51091b8. See [P0 checkpoint](checkpoints/P0.md). |
| P1 | PRODUCT_GATE_PASSED | [P1 checkpoint](checkpoints/P1.md), 287 API tests and both browser suites passed. |
| P2 | IN_PROGRESS | Complete R3-01/02 |
| P3 | OPEN | Complete R3-03/04/05 |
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

P2 progress at `de09772`. The private fit-call worksheet covers all 12 services, stores exact source revisions, and retains revision history. Readiness and opportunity reviews support linked completed fit calls and 30/90/180-day reassessments. Estimate workstreams have stable IDs and can reference reviewed opportunities. [Full CI passed](https://github.com/sheacurran311/atgconsulting/actions/runs/46191148371). P2 remains open. Next is binding estimate workstream IDs to accepted milestones and measurement entries. Pricing and SOW acceptance criteria remain outstanding.

P2 active tasks

- P2-01: Service-specific discovery and readiness/opportunity evidence history (R3-01).
- P2-02: Stable source, workstream, milestone and measurement identities across revisions (R3-01).
- P2-03: Pricing provenance and conflict resolution, combined terms, protected expense and labor details (R3-02).
- P2-04: Versioned SOW lifecycle, document custody, print/export, commercial consistency and four synthetic journeys (R3-02).

## Checkpoint template

Phase; starting SHA; ending SHA; passed criteria; outstanding product tasks; test commands and totals; CI URL/status; UI evidence; security/schema impact; external blockers; explicit gate decision; next task. A phase remains OPEN until its product criteria pass. No placeholder counts or implied production approval.
