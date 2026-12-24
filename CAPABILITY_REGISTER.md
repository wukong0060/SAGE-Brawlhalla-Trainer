# CA## Dodge Intelligence & Live Training (v15.0.0, 2026-11-26)

| Capability | Status | Location | Evidence |
|---|---|---|---|
| DodgeRecognitionEngine (input + frame tiers, full vocabulary, uncertainty) | VERIFIED | `src/dodge-intelligence.js` | `tests/dodge-intelligence.test.js` (25 tests incl. measured precision/recall 1.0 on labelled synthetic sets); real-replay demo (`scripts/dodge_replay_demonstration.mjs`, format 271, 5 events, agreement 1.0) |
| OpponentDodgeProfileService (recency-weighted, corrections, evidence-linked predictions) | VERIFIED | `src/dodge-intelligence.js` | same file (small-sample floor, moderate-confidence gate, corrections excluded) |
| HardReadCoach / SoftReadCoach (coverage fail-closed, outcomes split) | VERIFIED | `src/dodge-reads.js` | `tests/dodge-reads-labs.test.js` (generic-table rejection, uncovered lists, hit/miss separation) |
| Reaction / Prediction / Execution labs + Personal Defensive Profile | VERIFIED | `src/dodge-labs.js` | same file (resolution floor, Brier calibration, presses-are-not-dodges, single-match refusal) |
| InputAccuracyEngine + misinput decision tree | VERIFIED | `src/input-accuracy.js` | `tests/input-accuracy.test.js` (consent gate, out-of-scope dropping, 16 diagnoses, five categories) |
| Live Companion coordinate repair + region editor + adaptive capture | VERIFIED | `src/live-companion.js`, `src/live-capture.js`, `src/ui/pages/LiveCompanionPage.jsx` | `tests/live-capture-companion.test.js` (synthetic-buffer regression, drag math, backpressure, interruption, debriefs); E2E companion journey |
| BrawlhallaRuntimeBridge (JS state machine + difficulty triad) | VERIFIED | `src/brawlhalla-runtime-bridge.js` | `tests/dodge-support.test.js` (lifecycle, manual mode, triad honesty) |
| Bridge native commands (detect/validate/launch/process-state) | IMPLEMENTED_UNVERIFIED (Windows-host compile/run pending; no Rust toolchain here) | `src-tauri/src/main.rs` | stdlib-only, cfg-guarded with honest non-Windows errors; owner-run gate per AGENTS discipline |
| Chosen placement layer (Medium foundation, five stages, non-punitive support) | VERIFIED | `src/chosen-placement.js` | `tests/dodge-support.test.js` (recommendations, triad ledger, support-not-lock, course IDs preserved) |
| Evidence provider + clean-win statuses | VERIFIED | `src/evidence-provider.js` | `tests/dodge-support.test.js` (fail-closed kinds, immutable provenance, unknown-never-zero) |
| Patch compatibility record (11.01 baseline, adapter boundary) | VERIFIED | `src/patch-compatibility.js` | `tests/dodge-support.test.js` |
| Dodge Intelligence page (nine panels) | VERIFIED | `src/ui/pages/DodgeIntelligencePage.jsx` | E2E dodge journey (panels, labelled stream, uncertainty notes); visual evidence `sage-forge-v150-dodge-intelligence-1366.png` |
| Python dodge tooling + calibration tuner | VERIFIED | `backend/dodge_intelligence.py`, `backend/main.py` | `backend/tests/test_dodge_intelligence.py` (9 tests incl. routes) |
| ForgeScript dodge-rules Lua example | VERIFIED | `src/forge-script-sdk.js` | `tests/forge-script-sdk.test.js` (runs on real fengari; thresholds asserted) |
| C# BrawlhallaProbe | IMPLEMENTED_UNVERIFIED (owner-built on Windows; no dotnet here) | `native/BrawlhallaProbe/*` | README documents the honest gate; nothing claims an execution |
| Collapsible bottom taskbar | VERIFIED | `src/app.js`, `index.html`, `src/remaster.css` | E2E taskbar journey (expand, navigate via recents, collapse persisted) |
| Official-art coach surfaces / zero AI-hint text | VERIFIED | `src/coach-view.js`, `index.html`, `src/ui/components/HattoriOrb.jsx` | `tests/companion-art-motion.test.js` (both directions pinned); visual evidence |

PABILITY_REGISTER — SAGE FORGE audit extract (2026-11-24)

Statuses: `VERIFIED` (working path + tests + runtime evidence) · `IMPLEMENTED_UNVERIFIED` · `PARTIAL` · `SPECIFIED_ONLY` · `EXPERIMENTAL` · `BLOCKED`. The full 465-row platform register lives at `docs/concept-register/CONCEPT_REGISTER_431.{csv,json}` (177 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED); this file is the audit extract for the surfaces this session touched or was asked about.

## AI Coach conversation (Adaptive AI / Hattori Offline Mentor)

| Capability | Status | Location | Evidence |
|---|---|---|---|
| Hattori Offline Mentor (companion: knowledge answers, reminders, memory, trust, check-ins, mascot) | VERIFIED | `src/companion/*`, `src/companion/ui.js` | `tests/companion-engine/memory/reminders/knowledge.test.js`; E2E companion journeys; works with server unreachable |
| Companion knowledge library (9 domains, 222 entries, 4 provenance tiers) | VERIFIED | `src/companion/knowledge.js` | `tests/companion-knowledge.test.js` (ids, dates, tiers, ≥120 entries, zero frame/damage/win-rate, links resolve) |
| Per-legend gameplans (LG: methodology + one plan per atlas legend, 70/70) | VERIFIED | `src/companion/knowledge.js` (`LEGEND_GAMEPLAN_*`) | `tests/companion-knowledge.test.js` coverage tests (unique legend tags, canonical weapons in topics, doctrine completeness, deterministic archetype) |
| Matchup theory (MU: 16 entries) | VERIFIED | `src/companion/knowledge.js` | same contract; retrieval test surfaces MU domain hits |
| Adaptive AI (LLM dock chat/analyst/debrief, fail-closed validation) | VERIFIED | `src/ai-server-routes.js`, `src/ai-coach.js`, `src/analyst-bridge.js` | `tests/ai-server-routes.test.js` (501/422/502 branches, invented-evidence rejection) |
| Shared persona voice across both layers (server-side system prompt) | VERIFIED | `src/ai-coach.js: buildCoachChatSystemPrompt`, `src/ai-server-routes.js: handleAiChat`, `src/ai-ui.js`, `src/app.js` | `tests/coach-persona-voice.test.js` (extension text verbatim in the request system message; mode stamped; default fallback; unknown mode 422) |
| Provider resolution (zsdk → OpenAI-compatible → honest none) | VERIFIED | `src/ai-provider.js` | `tests/ai-provider.test.js`; key never enters browser |
| Live provider round-trip in THIS sandbox | NOT EXERCISED (no provider key/env in the audit environment) | — | E2E treats honest "NOT CONFIGURED" as the pass path; zsdk/key paths are unit-tested with fakes |

## Replay & evidence

| Capability | Status | Location | Evidence |
|---|---|---|---|
| Native replay parse (format 268–271), checksum, input-state viewer | VERIFIED | `src/replay-binary.js`, `src/replay-viewer.js` | `tests/replay-binary/replay-viewer/replay-failure-modes.test.js` (25-test failure contract) |
| Input-data reconstruction ("Replay Cinema", watermarked, not footage) | VERIFIED | `src/replay-renderer.js` | `tests/replay-renderer.test.js`; honest-labelling E2E |
| Positions/hitboxes/damage from replays | BLOCKED (by design) | — | KNOWN_LIMITATIONS boundary 1; AI prompts repeat the boundary |

## Platform foundation (SAGE Engine mapping)

| Capability | Status | Location | Evidence |
|---|---|---|---|
| Backup registry (51 keys, both-ways machine verification) | VERIFIED | `src/workspace-backup.js` | `tests/workspace-backup.test.js`; E2E round-trip |
| ForgeCore registry + event bus (milestone 1) | PARTIAL | `src/forge-core.js` | `tests/forge-core.test.js` |
| Global search / command palette | VERIFIED | `src/global-search.js` | `tests/global-search.test.js`; E2E |
| Device intelligence (read-only, provenance-labelled) | PARTIAL | `src/device-intelligence.js` | `tests/device-intelligence.test.js`; sensors UNAVAILABLE without OS support |
| Brawlhalla API bridge (ranked/leaderboards) | BLOCKED without key (fail-closed 503 by design) | `server.mjs`, `src/competitive-data.js` | honest setup message; `tests/competitive-data.test.js` |
| Desktop (Tauri) metadata + icons | IMPLEMENTED_UNVERIFIED on Windows | `src-tauri/` | `tests/desktop-config.test.js` pins metadata; installer build needs a Windows host |
| SAGE Workout separate product / Six-Eared Path | SPECIFIED_ONLY | — | no repository; see `PROJECT_LINEAGE.md` |
| Arise connector | NOT_VERIFIED (none assumed) | — | master-pack rule: no API verified, manual logging only in any future work |

Rule honoured: a screen, button or mock never proves a capability — every VERIFIED row above cites its tests and its runtime evidence.
