# RELEASE_NOTES — v7.1.0 (SAGE FORGE)

**Date:** 2026-11-12 · **Type:** minor — R3 curriculum engine · **Register:** 109 VERIFIED / 138 PARTIAL / 179 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED

## What shipped

SAGE FORGE 7.1.0 implements **R3 — the curriculum engine**, the phase declared next in `DEVELOPMENT_ROADMAP.md`, meeting its exit criteria exactly:

- **An authored foundation drives a real recommendation→practice→review cycle.** The weakest available subskill becomes a rule-based `forge.recommendation.v1` proposal (self-validated, fail-closed) on the Player profile page; accepting it hands the focus to the Training Director's review gate; practising uses real workspaces; the cycle closes with a recorded assessment against the focus.
- **Validated curriculum/suite JSON packs.** `forge.curriculum.v1` ships three authored domains — **A. Inputs, controls and execution** (FND-001..006), **B. Movement and spatial control** (FND-007..012), **I. Replay and evidence literacy** (FND-050..054) — 17 subskills, each with sourced lessons (checked dates), practice wired to real existing capabilities (5 movement challenges, the Replay Data Player, native Training Mode checklists, Match Comparison, ranked snapshots) and an assessment with a printed rubric.
- **Validator tests; no hand-coded pages.** `validateCurriculumPack` is fail-closed: unique IDs, real foundation IDs, real challenge refs, dated sources, rubric weights summing to 1, no frame/damage/combo-truth claims, no replay-overclaim language in claim fields, mandatory boundary notes (input-state for replay reviews, Forge-approximation for simulator assessments), acyclic progression. The UI renders exclusively from the validated pack — an invalid pack renders an explicit error panel, never a partial page. A contract test asserts no content IDs are duplicated in the UI layer.
- **Assessment rubrics with honest evaluation (CAP-025/026/029 closed).** Four assessment types per Master Spec §11.2 (knowledge check, training checklist, simulator assessment, replay review — the two unauthored types are explicitly not claimed). Bands (`not-started → emerging → developing → consistent → transfer-ready`) print their calculation method and sample coverage; there is deliberately no overall numeric rating. Honesty rules are enforced by code: one replay-review sample caps at "developing" (one review is an incident, not a habit); three completed reviews earn "consistent"; review-only progress never reaches "transfer-ready"; simulator records must cite a stored Forge run with its physics/model signature; checklists confirm only what the user actually did in the real game.
- **Progression links are enforced, not decorative.** A subskill's prerequisites must hold at least one recorded attempt before its own results are accepted (progression gate in the results engine), locked rows render non-clickable with the blocker named, and proposals only pick available subskills.
- **Consolidated player profile (Progress Centre → Player profile).** Per-domain weakest-band aggregates with printed calculations, sample coverage, the active focus, the rule-based proposal with its full contract fields (observation, labelled interpretation, evidence, confidence, success criterion, review trigger) and the append-only recent-results record (`forge.curriculum-results.v1`, 500-entry cap, fail-closed storage).

## New modules

- `src/curriculum.js` — pack, validator, results engine, band computation, profile aggregation, recommendation bridge.
- `src/curriculum-ui.js` + `src/curriculum-labels.js` + `src/curriculum.css` — data-driven workspaces.
- `index.html` — Training Lab gains the **Curriculum** tab (five tab bars), Progress Centre gains **Player profile**; command palette entries `C` and `P`.

## Honest boundaries (unchanged where they apply)

- Curriculum content is authored for domains **A, B and I only**; the register's other foundation domains remain SPECIFIED_ONLY until authored.
- Knowledge-check answers teach the documented facts (Frame Step, the nine-frame dash-jump window, Show Force, the duration invariant) and never invent numbers; lesson bodies state the replay/simulator boundaries instead of stretching them.
- Simulator practice produces Forge approximation results with a model signature; replay reviews describe recorded input flags, never positions, damage or confirmed hits.
- AI is untouched: the curriculum bridge is rule-based (`source: "rule"`), and no curriculum output is auto-written to any evidence store.

## Validation (2026-11-12)

- Automated suite: **526 tests — 525 passed, 0 failed, 1 skipped** (21 new: 14 engine + 7 UI contracts).
- Real-replay conformance (`FORGE_REPLAY_SAMPLE` → `npm run test:sample`): **passed**.
- `npm run e2e`: **35/35 journeys** — the two new journeys verify the knowledge-check band recording and the profile's proposal→accept round-trip with the Training Director gate; zero uncaught page errors.
- `npm run build` passed; `npm run check:budget` respected (curriculum.css lives outside the styles budget; dist-total has ample headroom).
- Version 7.1.0 aligned across `index.html` (5 sites), `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `APP_VERSION` and the thirteen version-pinned contracts.
- Register: CAP-025, CAP-026, CAP-029 + FND-001..006, FND-007..012, FND-050..054 → **VERIFIED** with evidence paths (CSV + JSON).
