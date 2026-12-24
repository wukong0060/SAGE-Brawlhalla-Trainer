# RELEASE NOTES v10.0.0 — ForgeCore & Builder Suite (SAGE FORGE)

**Date:** 2026-11-24 · **Baseline:** v9.3.0 → **v10.0.0** · Companion audits: `AUDIT/PROMPT_COMPLIANCE_REVIEW.md`, `KNOWN_LIMITATIONS.md`

## What shipped

One consolidation milestone (the FORGE 4.0 open item's first rung), four new builder/analysis engines, one intake hub, four new shell workspaces (the §12 nine-destination registry keeps exactly nine destinations — the new views join as destination tab members), two Settings hub panels, and the register-hygiene pass the compliance review queued.

| Module | Where it lives | What it does | Tests |
| --- | --- | --- | --- |
| `src/forge-core.js` | Settings hub → ForgeCore registry panel | **ForgeCore, milestone 1:** a fail-closed registry of 54 engines mapped to their real modules (id · name · module · purpose · since · status: active / optional / honest-boundary), an in-process event bus (topic validation, 4 KB payload cap, 120-entry history ring, handler-error isolation), and a health snapshot. It inventories and routes; it owns no store, loads no code, executes nothing — REC-068 (plugin capability interface) stays SPECIFIED_ONLY by design | 6 |
| `src/combo-router.js` | Training Lab → **Combo routes** (new tab) | **Combo Route Builder:** named, ordered routes composed strictly from the provenance-gated weapons catalog — every step points at a catalogued entry id (free-text moves are structurally impossible), inherits that entry's provenance verbatim and re-prints its Training-Mode verification procedure. Goal-based suggestions (openers / punish / kill / neutral) take the catalog's own order; 60-route store with verification sheets | 7 |
| `src/weapon-matrix.js` | Competitive Hub → **Weapon matrix** (new tab) | **Weapon Interaction Matrix:** a 15×15 self-report matrix seeded **empty** (no invented matchup facts). Notes are user-recorded, dated, patch-scoped; pairs normalise to unordered keys so double-counting is impossible; aggregation prints its method and marks every pair below 3 notes PROVISIONAL; empty cells are unknown, never zero | 7 |
| `src/skill-passport.js` | Progress Centre → **Skill passport** (new tab) | **Skill Passport:** a dated snapshot of what your recorded evidence says across the three separate systems — curriculum domain bands (the weakest-assessed-subskill calculation, reprinted), the Practice League's Glicko-2 status (provisional until placements complete, never official Elo) and the evidence-gated assessment row. The headline is **coverage, not a rating**; snapshot history (cap 20) with per-domain band-movement deltas | 6 |
| `src/knowledge-graph.js` | Knowledge Codex → **Knowledge graph** (new tab) | **Knowledge graph store:** nodes + edges built **only** from stored relation fields — codex `relatedView` + weapon tags, glossary `related` terms, curriculum domain→subskill structure and `requires` prereqs. Capped BFS traversal (3 hops / 200 nodes), shortest-path over stored edges only, deterministic radial SVG map (142 nodes / 181 edges from the shipped stores), neighbourhood explorer and a path finder that answers "no path" honestly | 9 |
| `src/file-hub.js` | Settings hub → Universal File Hub panel | **Universal File Hub v1:** content-first kind detection (extensions never trusted alone), RFC-4180 CSV parser (quoted fields, `""` escapes, ragged-row warnings, 2000-row cap), SRT + WebVTT subtitle parser (validated cues, overlap warnings) with VOD-bookmark **drafts** (explicit save, 60-per-entry cap), Markdown structure extraction (headings, TOC, word count), and import records that store metadata + SHA-256 + bounded preview — never file bytes, nothing executes | 7 |
| `src/builder-ui.js` | the four views + two Settings panels | Dependency-injected UI module in the `competitive-tools-ui.js` pattern: every number comes from the engines above; every honesty envelope is printed on-panel; catalog/store snapshots shown inline | 7 (contract) |

## Shell wiring

- Four new workspaces as destination tab members: `combo-routes` (Training Lab 03), `weapon-matrix` (Competitive Hub 08), `passport` (Progress Centre 09), `graph` (Knowledge Codex 06) — each destination group's tab bar lists the new member in every member view; `DESTINATIONS` still holds **exactly nine** destinations (test-pinned).
- Command palette gains the four views; global search indexes saved combo routes and a capped (120) subset of graph nodes; Settings hub gains the ForgeCore registry and Universal File Hub panels.
- No existing store changed shape; the nine destinations, their engines and all contracts are untouched.

## Register hygiene (compliance review item 6 — done)

- Six v9.3.0 engines receive their register rows with evidence: **TOUR-001** (Tournament Simulation Centre), **LEAG-001** (FORGE Practice League), **GHST-001** (Ghost Studio, study scope), **ACAD-001** (Frame & Gaming Education), **DEV-001** (Device Intelligence, browser scope), **SFS-001** (SFS 1.0 format layer) — all VERIFIED.
- Five v10.0.0 rows: **FCORE-001**, **CBRT-001**, **WMAT-001**, **PASS-001**, **FHUB-001** — all VERIFIED with engine + test + view evidence.
- Two named concepts close: **CAP-037** (Player skill graph) and **REC-007** (Mechanics relationship graph) → VERIFIED on the knowledge-graph evidence (structure over stored relations; the skill graph claims structure, not skill values). **REC-068** (Plugin capability interface) stays SPECIFIED_ONLY — ForgeCore deliberately does not execute plugins.
- Register: **457 rows — 169 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED** (from 446 rows, 156/128/157/5).

## Honesty boundaries added (full text in `KNOWN_LIMITATIONS.md`, boundaries 21–24)

ForgeCore inventories and routes — no plugin execution, no dynamic code loading, no out-of-process orchestration. Combo routes re-sequence catalogued entries only; every step inherits catalog provenance and a verification procedure. The weapon matrix ships empty and aggregates self-reports with a printed method; below three notes everything is provisional. The File Hub validates and stages — it never executes content, never auto-writes to evidence stores, and persists metadata, not files. The knowledge graph's edges exist only where stored records reference each other; traversal is capped.

## Validation (2026-11-24, all commands run and checked)

- `npm test` — **774 tests: 773 pass / 0 fail / 1 skipped** (the standing external real-replay sample skip; +49 over the 725 baseline: 42 engine tests + 7 shell-wiring contract tests).
- `cd backend && python3 -m pytest -q` — **58 passed** (unchanged; no backend code touched).
- `npm run e2e` — **62/62 journeys** (8 new: the four views render through destination-tab navigation, plus deep journeys — combo route save with per-step verification; matrix note round-trip returning to the honest empty seed; passport coverage headline + snapshot; the 142-node stored-relations map with neighbourhood explorer).
- `npm run build` + `node scripts/perf_budget.mjs` — **all budgets respected** (ui-layer 582.5 KiB / 1367.2 KiB; dist-total 5136.9 KiB / 5761.7 KiB; new modules are separate files, `app-engine` untouched at 422.1 / 429.7 KiB).
- Version 10.0.0 across `package.json`, `src/app.js` (`APP_VERSION`), `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `index.html` (5 refs) and the pinned version assertions in 14 test files (plain + escaped-regex pass — the v7-era `9\.3\.0` regex trap was checked for explicitly).

## What did NOT change (by design)

- The §12 nine-destination registry, every existing engine, store and contract.
- The five BLOCKED replay-analytics concepts stay blocked; the Codex still holds zero frame/damage truth.
- R6 desktop integrations, the ML research stack (Research Foundry), ForgeScript/Lua, the plugin interface and SFS 2.0 remain honestly specified-only — see `AUDIT/PROMPT_COMPLIANCE_REVIEW.md` §4 for the updated, still-honest remainder.
