# EXPANDED_MASTER_PRODUCT_SPEC — SAGE FORGE

**Specification:** 2.0 (expanded) · **Date:** 2026-11-07 · **Status:** product specification; implementation statuses live in the concept register, not here
**Reconciles:** Forge Master Product Specification v1.0 (`upload/Forge_Master_Product_Specification_v1.0.md` mirror) + Expanded Concept Pack v2.0 (`docs/concept-pack/`) + audited baseline v2.9.1

## 0. Executive definition

SAGE FORGE (product identity of the audited Forge v2.9.1 codebase) is a local-first Brawlhalla player-development platform. Its defining loop is unchanged:

**UNDERSTAND → OBSERVE → ANALYZE → DIAGNOSE → TRAIN → REVIEW → IMPROVE**

implemented today as: replay/evidence intake → normalized model → contract-validated recommendation (`forge.recommendation.v1`) → exactly one focus → prescribed practice (native planner / labelled simulator / curriculum) → review gate → next focus.

## 1. Product promise and non-goals (unchanged from v1.0 §0)

Promise: *turn game knowledge and match evidence into a structured, measurable player-development process.*
Non-goals: no live-client control or automation; no memory reading/input injection; no claiming input-only replays render gameplay; no claiming the sandbox is the Brawlhalla engine; no invented stats/frame data/intent; no Forge-difficulty-as-rank equivalences.

## 2. The six ecosystem goals (user directive)

1. **Learn the game** — Game Codex + curriculum engine (R1/R3).
2. **Understand the game** — Codex matchups/mechanics + scenario lab + pro study.
3. **Train the game** — native Training companion (verified), labelled movement sandbox (verified), scenario/decision lab (verified), curriculum-driven sessions (R3).
4. **Study the best** — Pro Study workspace (manual-evidence model; verified) + tournament intelligence (R4).
5. **Understand yourself** — progress store, snapshots, insights, notebook (verified).
6. **Improve systematically** — Training Director one-focus loop (verified) + curriculum-driven adaptive practice (R3).

## 3. Concept catalogue (expanded counts — adopted)

- **72 foundations** (competencies across inputs, movement, positioning, match flow, fair play, observation, stage control, legend knowledge, replay literacy, competitive/team, psychology, learning science) — *competency catalogue, not 72 pages*.
- **72 training suites** (repeatable workflows: briefing → baseline → guided drill → variant → applied challenge → debrief → re-test).
- **72 capability modules in 12 bounded contexts** — consolidated into ~30 concrete modules (no microservices).
- **72 recommendations** — backlog with value/feasibility gating.
- **143 legacy requirements** — preserved, traceable.
- Traceability: 431 IDs in one register; statuses audited (73 VERIFIED / 153 PARTIAL / 191 SPECIFIED_ONLY / 9 MISSING / 5 BLOCKED).

## 4. Navigation (14 views, 6 groups — implemented)

Command Centre · Training Dojo (session studio, scenario lab, foundation drills, movement simulator) · Legend & Account Library (Academy, Account & Legend Data, **Game Codex — new**) · Match & Replay Lab (replays, intelligence, data viewer, opponent notebook) · Pro Study & Tournament Intelligence · Adaptive Coach & Performance (progress, settings). Global: command palette (Ctrl/Cmd+K), import/export, data & privacy.

## 5. Evidence and status model (pack §03 — normative)

Evidence types kept separate: official source · replay-recorded event · user-supplied file · reproducible in-app observation · community guidance · model hypothesis · unknown/unsupported. Statuses: `NOT_AUDITED / MISSING / SPECIFIED_ONLY / PARTIAL / IMPLEMENTED_UNVERIFIED / VERIFIED / BLOCKED / DEPRECATED`. VERIFIED requires source path + working flow + automated test (+ browser evidence for UI) + reproducible instructions + known limitations.

## 6. System cores (v1.0 §5 sixteen cores → pack 12 bounded contexts — reconciliation)

The sixteen v1.0 cores remain valid responsibilities; the pack's 12 bounded contexts are their consolidation. Mapping table: `docs/SYSTEM_INTEGRATION_MATRIX.md`. Every core exchanges typed records; the recommendation contract is the single coaching channel; one normalized replay record feeds viewer, intelligence, vault and coach.

## 7. Accuracy boundaries (normative, enforced by tests where possible)

Input-only replays never yield positions/hitboxes/damage/accuracy/reaction claims. Simulator results always carry "Forge simulator result" + model signature. API stats stay separate from replay-derived facts. Community/model/user content stays labelled. Bot labels (native) are distinct from Forge intensity labels. Unknown stays unknown — "No sample yet", never zero.

## 8. Data architecture (unchanged, verified)

Local-first; versioned storage keys (`forge.*.v1`); validate-before-write; merge preview; export/import; pseudonymous opponents; no external upload of replays/video without explicit action; credentials server-side only.

## 9. Definition of done (v1.0 §16, adopted verbatim)

A passing unit suite is necessary but not sufficient. Release gates: unit/integration/regression/static-UI/browser E2E/a11y/package/data-integrity. Replay-touching releases run the §16.3 gate. Release notes list features, migrations, limits and **exact** test results.

## 10. Roadmap

v1.0 P0–P3 complete (certified baseline, replay hardening, contracts, Training Director). Continuing phases R1–R6: `docs/PRIORITIZED_RECONSTRUCTION_ROADMAP.md`. v2.10.0 remains documented-unverified (Interactive Training Arena) and is skipped in versioning; this spec's first new release is **v3.0.0**. *(Update 2026-11-13, v9.1.0: the Interactive Training Arena claim is now formally withdrawn — see CHANGELOG 9.1.0; the capability ships as the Movement Simulator + Scenario Lab.)*
