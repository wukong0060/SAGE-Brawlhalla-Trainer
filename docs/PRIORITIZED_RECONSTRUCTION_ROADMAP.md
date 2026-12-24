# PRIORITIZED_RECONSTRUCTION_ROADMAP — SAGE FORGE

**Date:** 2026-11-07 · User-facing companion of `AUDIT/IMPLEMENTATION_ROADMAP.md` · Dependency-first; no new pages while shared contracts or core paths are unreliable

## Where the original P0–P8 plan stands

| Original phase | State |
|---|---|
| P0 certify baseline | ✅ v2.9.0 certified (331/0/1) → v2.9.1 shipped (367/0/1, re-verified 2026-11-07) |
| P1 Replay Studio hardening | ✅ v2.9.1 (marker-offset fix, binary fixture, diagnostics) |
| P2 Shared evidence & data contracts | ✅ v2.9.1 (`contracts.js`, fail-closed) |
| P3 Training Director v1 | ✅ v2.9.1 (ladder, focus ledger, review gate, analyst bridge) |
| P4 Game Codex + patch-aware data | ▶ **This cycle (v3.0.0)** — Game Codex v1 |
| P5 Specialist mechanics labs | ⏳ schema ready (`COMBAT_MECHANICS_DATABASE_SPEC.md`); content awaits verified sources |
| P6 Scenario & Decision Lab expansion | ⏳ authored scenarios verified; scenario creator + sharing scheduled R3/R4 |
| P7 Pro Academy & tournament intelligence | ⏳ R4 |
| P8 Product quality & desktop readiness | ⏳ R5/R6 |

## Reconstruction phases (dependency-ordered)

### R1 — Game Codex v1 ✅ this cycle
Patch-aware, provenance-gated reference + search + staleness + patch timeline + UI view.
**Exit:** every codex fact traceable to source+date; Patch 11.00 recorded with awaiting-validation label; tests green; register updated.

### R2 — Evidence surface completion
In-viewer annotation capture at scrubber timestamps → evidence registry (`contracts.js`-compatible); Markdown/HTML review-report export; annotation templates.
**Exit:** annotation captured in viewer appears as citable evidence in a recommendation; export round-trips.

### R3 — Curriculum engine + first content
Validated curriculum/suite JSON packs; assessment rubrics; progression links; consolidated player-profile view; first authored domains (A inputs, B movement, I replay literacy).
**Exit:** an authored foundation drives a real recommendation→practice→review cycle; validator tests; no hand-coded pages.

### R4 — Study & competitive workspaces
Ruleset registry, set-preparation planner, team review, side-by-side study, set notebook.
**Exit:** workspaces live with honest empty states; all records sourced or explicitly unverified.

### R5 — Product infrastructure
Local notifications, capability health page (driven by the register), feature flags, in-repo browser automation, performance budgets, migration manager.
**Exit:** `npm run e2e` exists; health page reflects register statuses automatically.

### R6 — Desktop & release readiness
Windows packaging validation, accessibility pass (automated checks + toggles), final release pipeline hardening.
**Exit:** installer validated on Windows; a11y checks automated; release notes template includes exact test results.

## Standing constraints

- **Never scheduled:** the 5 BLOCKED analytics concepts (need positional data); rank automation; input injection; fabricated frame data.
- **Reserved version:** v2.10.0 (documented-unverified Interactive Training Arena) — cannot be reused until its source is supplied or the claim is withdrawn. *(Update 2026-11-13, v9.1.0: the claim is now formally withdrawn — see CHANGELOG 9.1.0.)*
- **Versioning:** next release line is **v3.0.x**.
- **Register discipline:** every phase updates `docs/concept-register/CONCEPT_REGISTER_431.csv` with evidence paths before its exit criteria are claimed.
