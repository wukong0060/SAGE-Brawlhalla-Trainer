# SYSTEM_INTEGRATION_MATRIX — SAGE FORGE

**Date:** 2026-11-07 · 12 bounded contexts (pack §20) × concrete modules × contracts × evidence

| Bounded context | Concrete modules | Consumes | Produces | Contract / schema | Tests |
|---|---|---|---|---|---|
| A. Product & identity | `index.html`, `app.js` (14 views, command palette) | all stores (read), contracts | navigation, view state | DOM contracts (`data-view`, element IDs asserted by UI tests) | product-architecture-ui, *-ui.test.js (12 files) |
| B. Game knowledge & data | `knowledge-base.js`, `knowledge-intelligence.js`, **`game-codex.js` (new)** | — | curated entries, custom packs, codex records | `KNOWLEDGE_PACK_SCHEMA.json`, Codex validator | knowledge-base (7), knowledge-intelligence (8), game-codex (new) |
| C. Replay intake & parsing | `replay-binary.js`, `replay-adapter.js`, `replay-time.js` | `.replay` files, JSON exports | normalized replay record + warnings | REPLAY_SCHEMA.md | replay-binary (4), replay-adapter (7), replay-time (3), synthetic-binary (3) |
| D. Replay viewing & analysis | `replay-viewer.js`, `replay-video-sync.js`, `replay-quality.js`, `replay-intelligence.js`, `match-intelligence.js` | normalized record | timeline state, comparisons, quality, annotations, vault | REPLAY_INTELLIGENCE_2/3.md | replay-viewer (6), watch-ui-contract (7), replay-quality (4+1), replay-intelligence (8+5), match-intelligence (10+3) |
| E. Training orchestration | `training-lab.js`, `brawlhalla-training-environment.js` | progress store | programmes, presets, guided sessions | TRAINING_DOJO_PROGRAMS.md, PRACTICE_CYCLE_SCHEMA.md | training-lab (15), bte (11), training-programs-ui (3) |
| F. Simulation & scenarios | `movement-simulator.js`, `movement-simulator-ui.js`, `movement-calibration.js`, `movement-challenges.js`, `coach-engine.js` | calibration profiles | deterministic attempts, grades, scenario scores | MOVEMENT docs + calibration docs | movement-simulator (24+7), calibration (7), challenges (9), coach-engine (9) |
| G. Player intelligence & analytics | `player-development.js`, `practice-cycles.js`, `match-notebook.js` | sessions, matches | goals, cycles, journal, hypotheses, snapshots | MATCH_NOTEBOOK_SCHEMA.json | player-development (12+3), practice-cycles (8+6), match-notebook (15+2) |
| H. Coaching & learning | `adaptive-coach.js`, `coach-insights.js`, `learning-workflow.js` (read-only join), `contracts.js`, `training-director.js`, `analyst-bridge.js` | evidence registry, stores | **`forge.recommendation.v1`** records, focus ledger | contracts.js (in-code) | contracts (8), training-director (9+5), adaptive-coach (16+7), coach-insights (12), learning-workflow (5+3), analyst-bridge (11) |
| I. Professional & competitive | `study-room.js`, `study-organization.js`, `competitive-academy.js`, `competitive-data.js` | API (allowlisted), user records | collections, bookmarks, academy progress, API snapshots | STUDY_WORKSPACE_SCHEMA.json, COMPETITIVE_DATA.md | study-room (4), study-organization (12+4), academy (18+7), competitive-data (13+7) |
| J. Integrations & media | `server.mjs` (static, `/api/analyst`, `/api/brawlhalla` proxy), companion video | local files, optional LLM/API keys | proxied responses (validated) | analyst bridge fail-closed semantics | analyst-bridge (11), desktop-config (4) |
| K. Data, security & operations | versioned `forge.*.v1` stores, export/import, backups | user data | backups, exports | per-store schemas + docs | covered via store tests + release audit |
| L. Quality & productivity | `node --test` suite (49 files / 368 tests), `build.mjs`, checksums, **concept register (new)** | everything | release evidence | release gates | full suite re-run per release |

## Cross-cutting integration rules (verified this audit)

1. **One replay record everywhere** — viewer, intelligence, vault, coach brief and quality all consume the single normalized model (`tests/replay-synthetic-binary.test.js` proves the chain).
2. **Single coaching channel** — all advice flows through `forge.recommendation.v1`; UI never renders unvalidated AI output.
3. **Read-only join** — `learning-workflow.js` never mutates source stores; missing references are surfaced, not repaired silently.
4. **API isolation** — only `competitive-data.js` talks to Brawlhalla endpoints (allowlist + TTLs + guards); only `server.mjs` proxies keys.
5. **Labelled provenance travels with data** — knowledge records, replay quality, simulator results and recommendations all carry source/status labels end-to-end.
