# AUDIT/ARCHITECTURE_ASSESSMENT — Architecture vs. the expanded pack

**Audited on:** 2026-11-07 · Baseline: v2.9.1

## 1. Verdict

**Keep the modular monolith. Do not rebuild.** The pack's own guidance (§20: "Do not create 72 microservices; prefer a modular monolith") matches what the codebase already is. The 72 capability modules map onto ~30 concrete ES modules across 12 bounded contexts; several contexts share one module by design. This is consolidation with preserved traceability, exactly as the directive permits.

## 2. Mapping: pack bounded contexts → actual modules

| # | Pack bounded context | Actual module(s) | Assessment |
|---|---|---|---|
| A | Product and identity | `index.html`, `app.js` shell, 14 views | Sound; shell is 4,709 lines and should be split by view (P8 candidate) |
| B | Game knowledge and data | `knowledge-base.js`, `knowledge-intelligence.js`, `competitive-data.js` | Sound contracts; **coverage is the gap, not architecture** (no patch records, 3-legend roster) |
| C | Replay intake and parsing | `replay-binary.js`, `replay-adapter.js`, `replay-time.js` | Verified, fail-closed, version-bounded |
| D | Replay viewing and analysis | `replay-viewer.js`, `replay-video-sync.js`, `replay-quality.js`, `replay-intelligence.js`, `match-intelligence.js` | Verified; annotation capture missing |
| E | Training orchestration | `training-lab.js`, `brawlhalla-training-environment.js` | Sound; no progression scheduler |
| F | Simulation and scenarios | `movement-simulator*.js`, `movement-calibration.js`, `movement-challenges.js`, `coach-engine.js` | Sound, deterministic, honestly labelled |
| G | Player intelligence and analytics | `player-development.js`, `practice-cycles.js`, `match-notebook.js` | Sound; skill graph intentionally absent |
| H | Coaching and learning | `adaptive-coach.js`, `coach-engine.js`, `coach-insights.js`, `learning-workflow.js`, `contracts.js`, `training-director.js`, `analyst-bridge.js` | Strongest area post-v2.9.1: contract-validated, one-focus loop |
| I | Professional and competitive | `study-room.js`, `study-organization.js`, `competitive-academy.js`, `competitive-data.js` | Manual-evidence model works; tournament/team workspaces missing |
| J | Integrations and media | `server.mjs` proxy, companion video | Sound; key stays server-side |
| K | Data, security and operations | versioned `forge.*.v1` stores, export/import, backups | Sound; no formal migration manager |
| L | Quality and productivity | `node --test` suite (49 files), `build.mjs`, checksums | Sound; browser automation not in-repo |

## 3. Layering check (pack §20)

- **Presentation / Application / Domain** boundaries exist de facto (views in `app.js` + domain modules with pure exports + storage keys). Not enforced mechanically — no lint rule prevents a view from embedding business rules. *Weakness W1.*
- **Evidence/provenance layer** exists (`contracts.js`, knowledge `record()` provenance, replay quality labels) and is the codebase's defining strength.

## 4. Technical weaknesses (ranked)

| ID | Weakness | Impact | Recommended response |
|---|---|---|---|
| W1 | App-shell monolith (`app.js` 4,709 L) mixes view rendering with orchestration | Maintenance cost grows with every new view | Split per-view renderers into `src/views/*.js` during P4+ work, opportunistically |
| W2 | No patch-aware game-data store | Knowledge cannot answer "is this true in patch 11.00?" | **Game Codex v1 (implemented this cycle)** |
| W3 | Cross-module data flow relies on conventions (storage keys, view names) | Hidden coupling risk | Keep `contracts.js` as the only recommendation channel; add integration matrix doc (done) |
| W4 | No in-repo browser automation | Regression risk on UI changes is caught only by manual E2E cycles | Add a minimal scripted E2E (P8) |
| W5 | `learning-workflow.js` is read-only join — good — but several views still read stores directly | Duplicated interpretation risk | Route new surfaces through join/contract layers |

## 5. Data-flow integrity (spot check)

Replay import → normalized model → viewer → intelligence → vault → coach evidence → contracts → Training Director → review gate: **single normalized record, no duplicate parsers** (verified by `tests/replay-synthetic-binary.test.js` driving viewer + coach brief + quality from one decode). This satisfies Master Spec §5 "Core integration principle".

## 6. Rebuild assessment

No rebuild. All four "rebuild triggers" (unverifiable claims, duplicated parsers, fabricated data, dead UI) are absent. Expansion continues by adding modules inside the existing contexts and keeping every new fact provenance-gated.