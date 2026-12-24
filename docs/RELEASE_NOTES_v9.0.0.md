# RELEASE NOTES — SAGE FORGE v9.0.0 "R4 Valhallan Ascension"

**Released:** 2026-11-13 · **Validation:** 616 Node tests — 615/0/1 (skipped = the opt-in real-sample gate) · 50 pytest backend tests · 48/48 E2E journeys · build + budgets respected · real-replay gate passed (`FORGE_REPLAY_SAMPLE`).

v9.0.0 executes the R4 architecture milestone end-to-end: a **Python (FastAPI) AI sidecar**, a **React 18 + Vite R4 feature workspace** layered over the audited static shell, the **All-15-Weapons Combo & Timing Lab**, the **Daily Dojo**, the **EAC-Safe Live Companion**, the **Competitive Prep hub**, the **adaptive player model**, **curriculum domains C–L**, and the **R5 remainder** (capability health + backup/migration manager) — plus the **R6 desktop sidecar wiring**.

## 1. Python FastAPI backend (`backend/`) — online/offline hybrid, fail-closed

- **GLM-5.3-Flash via the official `zai-sdk`** (`ZaiClient`): `/api/ai/status`, `/api/ai/chat`, `/api/ai/analyst`, `/api/ai/debrief`, `/api/ai/adaptive-plan`, `/api/ai/orchestrate`. Without `ZAI_API_KEY` every AI route answers **501 with an honest setup message**; the deterministic rule pipeline still works fully offline. 12/min request guard.
- **Fail-closed contracts (Pydantic):** `forge.recommendation.v1` (single-focus enforced structurally), `forge.debrief.v1`, `forge.evidence_ledger.v1`, `forge.player_model.v1`, `forge.adaptive-plan.v1`, `forge.coach-reply.v1`. Invalid model output is **visibly discarded** (`status: "rejected"` + reasons), never silently rewritten.
- **Anti-hallucination guardrails (`coach_prompts.py`):** every persona prompt embeds the honesty boundaries; the post-model guardrail rejects unverified frame/damage/force numbers without citations, positional/hitbox claims from input-only replays, and replies missing an evidence-basis tag or an actionable next step.
- **Four-agent coaching pipeline (`backend/agents/pipeline.py`):** deterministic **auditor** (evidence ledger with per-metric printed methods) → **strategist** (GLM-backed or deterministic rule diagnosis, ledger-cited) → **architect** (`forge.adaptive-plan.v1` with intensity scaling from the player model: ≥85% consistency → high, <55% → low with prerequisite subskills) → **verifier** (fail-closed citation/claim gate — always deterministic, never model-generated).
- **Python `.replay` decoder (`backend/replay_reader.py`):** bit-exact port of the verified Node engine (formats 268–271, XOR layer, embedded checksum 173-mod, same safety limits, same `forge.replay.v3` schema). Validated against the real consented sample: format 271, checksum valid, 2 participants, 72 input samples, 542,132 ms — identical facts.
- **Local replay scanner + zero-hook watcher (`backend/scanner.py`):** `POST /api/replays/scan` scans `~/Documents/Brawlhalla/Replays` (or a custom path) with per-file checksum verification and honest badges; `GET /api/replays/watch` polls mtimes (plain filesystem reads only — EAC-safe by construction).
- **Brawlhalla official API proxy** with TTL cache; fails closed 503 without `FORGE_BRAWLHALLA_API_KEY`; keys never echoed.
- **50 pytest tests** (`backend/tests/`): decoder parity (bit reader, synthetic format-270 round-trip built by a bit-writer fixture, real-sample parity), contract validators, agent pipeline, guardrails, scanner, fail-closed API gates (TestClient).

## 2. React 18 + Vite R4 feature workspace (`src/ui/`)

- **Architecture:** Vite 6 library-mode build → `dist/ui/` beside the static shell; Tauri 2 keeps pointing at `dist/`; e2e drives the built app over `node server.mjs` exactly as before. Route-level `React.lazy` + Suspense splits the workspace into 14 chunks (entry 239 KB / 61 KB gzip). CSP extended minimally: `connect-src` gains the local sidecar origin, `frame-src` gains `https://www.youtube-nocookie.com` — everything else stays locked.
- **Bridge (`window.ForgeBridge`):** minimal read-only surface (active view, loaded replay summary, openView) + `forge:view-changed` / `forge:open-r4` / `forge:close-r4` / `forge:open-tour` events. The React layer is additive: the nine-destination shell, its engines, stores and contracts are untouched.
- **Onboarding Tour (`OnboardingTour.jsx`):** auto-launches on first visit (persisted `forge.onboarding.v1`), 7 spotlight steps with **Next / Back / Skip** and progress dots (`1 of 7` → `7 of 7`), Escape/arrows supported, re-triggerable from the topbar **Intro tour** button. Step flow: Command Centre & focus ring → .replay reader & Replay Cinema → 15-weapon lab → Training simulator → EAC-safe companion → R4 competitive hub → floating AI coach.
- **Floating AI Coach (`FloatingCoachChat.jsx`):** persistent **bottom-left dock across every destination**; collapsible to a badge reading `GLM-5.3-Flash ONLINE` or `OFFLINE RULE COACH` (probed from the sidecar, then the Node server, fail-closed); context-aware of the active view and loaded replay; quick chips ("Analyze my last replay", "Explain Bow true combos", "Build a 15-min warmup", "How do I stop panic dodging?"); own persistent thread (capped 40); **deterministic offline rule coach** answers without any network, each reply carrying an evidence label and a deep-link button.
- **R4 Workspace (Shift+R or topbar button):** ten destinations —
  - **01 Weapon Lab:** all 15 weapons (Sword → Chakram) with tap-to-inspect True Combos / Strings / Dodge Reads (spot/in/out/up/down + diagonal coverage) / Kill Confirms & Neutral Tools; damage **bands** (HUD ramp, not numbers); every entry carries `community-referenced · low · awaitingValidation` provenance, a printed Training-Mode verification procedure, and a **Test in Timing Trainer** deep link. The fail-closed catalog validator bans invented frame/damage numbers — the only numeric window allowed is the wiki-documented nine-frame dash-jump window with its citation.
  - **02 Forge Arena:** boss trials scaled to the weakest recorded habit + movement-challenge personal bests + the authentic native Training-Mode settings mirror (bot difficulties Pushover→Chosen, nine dodge reactions, resets, frame step — documented as native-game features Forge does not simulate).
  - **03 Daily Dojo:** deterministic 15-minute warmup + boss trial from the player model; shot-clock mini-games (Guess the Punish / Spot the Habit / Stage-Strike Speedrun) authored from fingerprint metric definitions; pre-queue readiness check-in; the **60-second tilt reset protocol** (XP, streaks, titles and medals measure Forge practice and say so — never ranked Elo).
  - **04 Live Companion:** `getDisplayMedia` + canvas pixel sampling + Web Audio cues; HUD zone calibration; damage-tier transitions (nearest-match against the White→Yellow→Orange→Red ramp, labelled approximate); stock-loss luminance heuristic; metronome with any frame interval; **Alt+M mute hotkey**. Frames never leave the page.
  - **05 Competitive Prep:** ruleset registry (patch-tagged pools, the two patch-removed stages flagged), 1-2-2-1 striking simulator, set-prep dossiers (bans + IF/THEN adaptation triggers), **side-by-side replay comparison (RPLY-017)** — input-rate/dodge/jump/attack/KO-timing deltas from two locally decoded `.replay` files, boundary printed.
  - **06 Workout Builder:** custom playlists with rest timers, rep targets and timing thresholds; `forge.drillpack.v1` export/import with a strict field allow-list (zero executable code) and fail-closed validation.
  - **07 VOD Study:** youtube-nocookie embeds only, strict URL validation, timestamp bookmarks by category, A-B loops (≤2 min), deterministic "User-Sourced Video Notes · Model Summary" drill synthesis.
  - **08 Rankings Hub:** official API leaderboards through the fail-closed bridge; region/bracket filters; honest 503 setup state; a manual rank tracker kept separate from API stats by contract.
  - **09 Legend Guide:** all 70 official portraits (lazy-loaded) with the interactive stance wheel computed from the Atlas's official infobox takeaways.
  - **10 System Hub:** live capability health (sidecar/provider/proxy/storage probes), the 5 BLOCKED telemetry concepts with their reasons, and the **REC-049 Backup/Export/Migration manager** — versioned `forge.workspace-backup.v1` archives with SHA-256 integrity verification and a conflict preview before any overwrite.

## 3. Engines + data (pure Node, tested)

- `src/weapons-catalog.js` — the 15-weapon catalog + fail-closed validator; 34 catalog entries per weapon family, all provenance-tagged.
- `src/player-model.js` — `forge.player_model.v1`: rolling habit trends (3+ samples before "habit"), retention/rust flags (>7 days), readiness & tilt intensity scaling, sidecar payload.
- `src/input-fingerprint.js` — Node twin of the sidecar fingerprint: dodge tempo/bursts, movement balance, attack mix, jump tempo, neutral share, post-KO input rates, post-dodge variety entropy — every metric with its printed method.
- `src/gamification.js` — XP/streaks/titles/medals (Forge progression, explicitly not Elo), Daily Dojo generator, quiz banks, tilt protocol.
- `src/workout-builder.js` — playlists + `forge.drillpack.v1` + two authored starter workouts.
- `src/vod-study.js` — URL validation/bookmarks/loops/synthesis.
- `src/live-companion.js` — zones/signatures/tier classification/cue validation/metronome schedule.
- `src/competitive-prep.js` — ruleset registry, striking simulation, set-prep dossiers, replay comparison.
- `src/data/curriculum-packs-cl.js` — **Domains C–L authored** (C spacing, D conversions, E dodge reading, F disadvantage, G edgeguarding, H signature discipline, J adaptation, K tournament prep, L mindset): 27 new subskills, 27 sourced lessons, 54 practice items wired to real workspaces, rubric-backed assessments with honest bands. Merged `CURRICULUM_FULL_PACK` validates fail-closed at import: **12 domains (A–L), 44 subskills, 44 lessons, 72 practice items**.

## 4. R6 desktop readiness

- `src-tauri/src/main.rs` gains `start_python_sidecar` (free-port reservation, exe-dir or CWD backend resolution, fail-soft to offline mode) and a clean `shutdown_sidecar` on window close.
- The Windows workflow installs Python 3.12, runs `pytest backend/tests` offline, stages `backend/` beside the exe, then builds NSIS + MSI.
- `backend/.env.example` documents `ZAI_API_KEY`, `FORGE_AI_MODEL`, `FORGE_BRAWLHALLA_API_KEY`, `FORGE_REPLAY_FOLDER`.

## 5. Honesty ledger updates

- Register re-statused to **446 rows: 151 VERIFIED / 133 PARTIAL / 157 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED** — CAP-052/053/054, PRO-007/008, RPLY-017, CAP-069, PROD-010, REC-049 and 27 curriculum FND rows closed with evidence; FND-073..081 authored.
- KNOWN_LIMITATIONS updated: the React layer's scope (feature layer over the audited static shell), the Python sidecar's optional runtime role, and the live-companion heuristics are documented boundaries, not silently narrowed claims.
- The 5 BLOCKED telemetry concepts remain blocked (position inspector, approach patterns, risk/commitment, neutral-phase, advantage/disadvantage).

## 6. Invariants held

- Input-only replay truth: zero positions/hitboxes/damage/confirmed-hit claims anywhere new; the curriculum validator, weapons-catalog validator and the Python guardrails all enforce it by test.
- Provenance: every catalog/combo entry keeps `community-referenced · low · awaitingValidation` + printed verification; the only numeric window cites the wiki Movement page.
- Fail-closed AI: browser never holds keys; invalid LLM output is discarded visibly; offline mode is first-class.
- Single-focus coaching: `forge.recommendation.v1` unchanged (Python mirror validates identically).
- The nine destinations, their §12 names, engines, stores and test contracts are untouched — **615/0/1 Node tests, 48/48 E2E, budgets respected.**
