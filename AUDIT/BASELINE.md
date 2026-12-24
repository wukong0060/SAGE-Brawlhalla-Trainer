# AUDIT/BASELINE — SAGE FORGE baseline certification

**Audited on:** 2026-11-07
**Workspace:** `/home/z/my-project/forge-extract` (source of `Forge-Brawlhalla-Pro-Coach` v2.9.1)
**Product naming:** the user directive names the product **SAGE FORGE**; the codebase is the Forge line. This audit treats SAGE FORGE as the product identity going forward and Forge v2.9.1 as the certified technical baseline.

## 1. Actual version and state

| Item | Finding |
|---|---|
| `package.json` version | **2.9.1** (Shared Contracts, Training Director v1, AI Analyst Bridge) |
| Source ZIP in workspace | `upload/Forge-Brawlhalla-Pro-Coach-v2.9.0.zip` → extracted, then advanced to v2.9.1 by the previous development cycle (release archive `download/Forge-Brawlhalla-Pro-Coach-v2.9.1.zip` + `.sha256`) |
| Git state | Not a git repository (archive-based distribution with SHA-256 checksums; treat the checksum as the integrity anchor) |
| Framework | Framework-free front end: vanilla ES modules (`src/*.js`) + static `index.html` + `server.mjs` (Node, zero runtime dependencies) + Tauri shell config |
| Test runner | `node --test --test-concurrency=1` |
| Docs baseline | `docs/RELEASE_NOTES_v1.7.1..v2.9.1.md`, `PROJECT_STATUS.md`, `CHANGELOG.md` |

## 2. Reproduced verification results (this audit, 2026-11-07)

- `npm run check`: **368 tests — 367 passed, 0 failed, 1 skipped** (skipped = optional `FORGE_REPLAY_SAMPLE` real-replay fixture test). Matches `PROJECT_STATUS.md` exactly.
- Test-function count per module cross-checked against `tests/*.test.js` (372 test functions declared across 49 files).
- Prior cycle evidence retained: production build passed; browser E2E (agent-browser) on 2026-11-06 covered zero-console-error navigation of all 14 views, replay import → viewer playback/scrub → KO marker, and honest status labels (PLAYABLE / LIMITED / PERSONAL DESK).

## 3. Module inventory (30 source modules, 15,429 lines)

| Bounded context (pack §20) | Modules |
|---|---|
| Product & identity | `index.html`, `src/app.js` (4,709 L shell: navigation, command palette, views), 14 views |
| Game knowledge & data | `knowledge-base.js`, `knowledge-intelligence.js`, `competitive-data.js` (Brawlhalla API client: allowlist, TTLs, rate guards) |
| Replay intake & parsing | `replay-binary.js` (format ≥268, bounded 268–271), `replay-adapter.js`, `replay-time.js` |
| Replay viewing & analysis | `replay-viewer.js`, `replay-video-sync.js`, `replay-quality.js`, `replay-intelligence.js`, `match-intelligence.js` (vault + annotations) |
| Training orchestration | `training-lab.js` (Dojo programmes, foundation drills, guided sessions), `brawlhalla-training-environment.js` (native Training Mode planner incl. Frame Step/Power-Force registry) |
| Simulation & scenarios | `movement-simulator.js`, `movement-simulator-ui.js`, `movement-calibration.js`, `movement-challenges.js` |
| Player intelligence & analytics | `player-development.js`, `practice-cycles.js`, `match-notebook.js` |
| Coaching & learning | `adaptive-coach.js`, `coach-engine.js` (evidence-literacy scenarios), `coach-insights.js`, `learning-workflow.js` (read-only join layer), `contracts.js`, `training-director.js`, `analyst-bridge.js` |
| Professional & competitive | `study-room.js`, `study-organization.js`, `competitive-academy.js` |
| Data, security & operations | `server.mjs` (static + `/api/analyst` + `/api/brawlhalla` proxy), export/import + backups in stores, `src-tauri/` desktop config |

## 4. Implemented / partial / broken / missing — summary

Full per-concept mapping: `docs/concept-register/CONCEPT_REGISTER_431.csv` (431 IDs, all audited).

- **Verified (73):** replay pipeline end-to-end, viewer/sync/quality, Match Vault, opponent notebook, native-training planner, movement simulator + challenges + calibration, contracts + Training Director + analyst bridge, API client, export/import/backup, test/release pipeline.
- **Partial (153):** largest groups — knowledge coverage (3-legend stance data, no complete roster), comparison/annotation surfaces, progression scheduling, study workspace depth, persistence abstraction.
- **Specified only (191):** most of the expanded 72-foundations / 72-suites catalogues, tournament/team workspaces, scenario sharing, skill graph.
- **Missing from v1.0 promises (9):** notifications/reminders, patch history, anti-passive curriculum, edgeguard programme, scenario replay recording, technique library, debug overlay, performance budgets, feature flags.
- **Blocked by data availability (5):** position/risk/phase analysis from input-only replays (RPLY-012, INTEL-004/007/008/009) — excluded by the accuracy boundary, not by omission.

## 5. Reported-failure reproduction

- "Broken replay viewer": **not reproduced** on v2.9.x. Binary import → decode → viewer playback/scrub/marker navigation verified with both a synthetic JSON export and a Forge-authored format-271 binary fixture. The v2.9.1 marker-offset fix removed the one real defect found in v2.9.0 (overlapping `.watch-timeline-marker` hit targets). See `AUDIT/REPLAY_STUDIO_DIAGNOSIS.md`.
- "v2.10.0 Interactive Training Arena (348 tests)": **still documented-but-unverified** — no Arena code exists in this source line. Do not claim it.
- Real `.replay` fixture: **still absent** from the workspace; the skipped sample test remains the only unexercised layer. Needed: one consented real `.replay` (Windows: `%localappdata%\BrawlhallaReplays` or in-game Account → Replays → folder icon).

## 6. Baseline verdict

The v2.9.1 baseline is sound, honest, and reproducible. It is a **modular monolith with verified core loops** (replay evidence → contracts → one-focus coaching → review gate). The parity gap against the expanded concept pack is real but concentrated in **content breadth** (knowledge catalogue, foundations/suites curricula) and **secondary workspaces** (tournament/team, scenario sharing) — not in the core architecture. No rebuild is justified; the correct strategy is incremental expansion on the existing contracts.