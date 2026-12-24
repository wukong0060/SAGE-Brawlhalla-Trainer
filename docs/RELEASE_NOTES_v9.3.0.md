# RELEASE NOTES v9.3.0 — Competition Operations & Format Foundation (SAGE FORGE)

**Date:** 2026-11-24 · **Baseline:** v9.2.0 → **v9.3.0** · Prompt-compliance review: `AUDIT/PROMPT_COMPLIANCE_REVIEW.md`

## What shipped

Six engines, three R4 destinations (rail 13 → 16), one System Hub panel, one format layer — all deterministic, fail-closed, provenance-printed.

| Module | R4 | What it does | Tests |
| --- | --- | --- | --- |
| `src/tournament-director.js` | Tournament & League (14) | 8 competition formats; standard seeding; match-conservation double elimination with conditional bracket reset; circle-method round robin; deterministic Swiss with rematch avoidance; snake-seeded group stage + cross-paired knockout; league season; validated custom rounds; fail-closed result reporting (Bo-series integrity); standings; spectator desk (conditional matches counted separately); bracket view; Patch 11.01 in-game beta preset as structure-only | 14 |
| `src/practice-league.js` | Tournament & League (14) | Glicko-2 verified against Glickman's worked example (1441.49 / 193.21 / 0.059996); placement gate (provisional until 5 matches); rating-confidence bands; divisions with promotion/demotion eligibility; inactivity flag; AI Skill Assessment (9 evidence categories, bands, confidence, no overall number by construction); three-rank-system separation card | 11 |
| `src/ghost-study.js` | Ghost Study (15) | 5 ghost types over user-supplied sources; `self-report` habit stamping; validated events; merged two-track timelines; comparison plans; experimental overlay alignment (confirmed anchors, spread-aware); no-live-ghost boundary on-panel | 9 |
| `src/frame-academy.js` | Frame Academy (16) | 26-term sourced glossary (validator bans per-move frame numbers); frames ↔ ms at 60/120/144/240; frame-advantage calculator over user-supplied provenance; labelled synthetic demos; deterministic quizzes; retention view | 9 |
| `src/device-intelligence.js` | System Hub panel | provenance-tagged report (UNAVAILABLE not zero); Node host report labelled; sample-gated 1%/0.1% lows; benchmark compare without causation claims; low-end-mode rule; general-vs-game-server network records | 10 |
| `src/forge-formats.js` + `src/forge-hash.js` | engine layer | 9-format registry with unique IDs; `.forgepack` container (magic header, manifest, payload) with dependency-free SHA-256 verified against node:crypto; safe import: size/per-file limits, traversal ban, duplicate paths, executable rejection, version checks, extension-never-trusted | 12 |

## Honesty boundaries added (full text in `KNOWN_LIMITATIONS.md`, boundaries 15–20)

Brackets are user-run records — never official results; the in-game beta preset is structure-only. The three rating systems stay separate; the Practice League is never official Elo. Ghosts study recordings; a replay/VOD is not a live ghost opponent. The glossary teaches concepts with sources, not move data; demos are labelled synthetic. Device fields carry provenance; PresentMon/OBS/LibreHardwareMonitor are R6 desktop work and are not claimed; general RTT ≠ Brawlhalla ping. The format layer is SFS 1.0 — binary/encryption/signatures/migration are SFS 2.0 and not claimed.

## Validation (2026-11-24, all commands run and checked)

- `npm test` — **725 tests: 724 pass / 0 fail / 1 skipped** (the standing external real-replay sample skip; +58 over the 667 baseline).
- `cd backend && python3 -m pytest -q` — **58 passed**.
- `npm run e2e` — **54/54 journeys** (3 new: Tournament & League bracket + Glicko-2 ladder + placement gate; Ghost Studio boundary + fail-closed add; Frame Academy glossary + frame lab + synthetic labelling).
- `npm run build` + `node scripts/perf_budget.mjs` — **all budgets respected** (ui-layer 582.5 KiB / 1367.2 KiB; dist-total 5020.2 KiB / 5761.7 KiB).
- Version 9.3.0 across `package.json`, `src/app.js` (`APP_VERSION`), `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `index.html` (5 refs) and 51 pinned references in 17 test files (plain + escaped-regex pass).

## Known limitations entering the next cycle

Desktop-native integrations (PresentMon frame-times, LibreHardwareMonitor sensors, OBS capture → Replay-to-Movie Bridge, Brawlhalla Runtime Bridge) await the R6 Tauri layer. The AI vision pipeline over recording frames requires that media path. ForgeCore consolidation, ForgeScript (Lua), the Research Foundry ML stack, Universal File Hub breadth and SFS 2.0 are specified-only — the full cluster-by-cluster map is `AUDIT/PROMPT_COMPLIANCE_REVIEW.md`. Register rows for the six new engines (TOUR-*/LEAG-*/GHST-*/ACAD-*/DEV-*/SFS-*) are the next register pass.
