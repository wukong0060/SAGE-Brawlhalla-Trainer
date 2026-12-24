# ARCHITECTURE_V9 — SAGE FORGE (R4 Valhallan Ascension)

**Version:** 9.0.0 · **Companion:** `ARCHITECTURE.md` (static shell), `docs/SYSTEM_INTEGRATION_MATRIX.md`, `MASTER_SPEC.md` invariants.

## System map

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Desktop (Tauri 2, src-tauri/)                                            │
│   main.rs: brawlhalla_api_request (native proxy)                         │
│           start_python_sidecar → spawns backend/main.py on a free port   │
│           shutdown_sidecar on CloseRequested (fail-soft to offline)      │
└───────────────┬──────────────────────────────────────────────────────────┘
                │ frontendDist = ../dist
┌───────────────▼──────────────────────────────────────────────────────────┐
│ dist/ (served by server.mjs @ 4173 in dev; e2e drives the same build)    │
│   index.html          — static nine-destination shell (audited)          │
│   src/app.js          — shell orchestration + window.ForgeBridge         │
│   src/engines (flat)  — replay-binary, replay-stage, curriculum, ...     │
│   ui/forge-ui.js      — React 18 + Vite entry (+14 lazy chunks)          │
│   assets/img/         — 70 legend portraits + 12 hero assets             │
└───────────────┬──────────────────────────────────┬───────────────────────┘
                │ fetch /api/* (same origin)       │ fetch sidecar :8000
┌───────────────▼───────────────┐   ┌──────────────▼──────────────────────┐
│ Node server (server.mjs)      │   │ Python FastAPI sidecar (backend/)   │
│  static files + CSP           │   │  main.py: /api/ai/*  /api/brawlhalla/*│
│  /api/ai/* (z-ai sdk optional)│   │           /api/replays/{scan,watch}  │
│  /api/brawlhalla/* (proxy)    │   │           /api/system/health         │
│  fail-closed without keys     │   │  agents/pipeline.py: auditor →      │
│  ai-server-routes + provider  │   │    strategist → architect → verifier │
└───────────────────────────────┘   │  replay_reader.py (268–271 port)    │
                                    │  analytics/fingerprint.py (twin)    │
                                    │  fail-closed: 501 w/o ZAI_API_KEY   │
                                    └─────────────────────────────────────┘
```

## Layer responsibilities

| Layer | Owns | Never does |
|---|---|---|
| Static shell (`index.html` + `src/app.js`) | nine destinations (§12 names), stores, destination registry, replay import/cinema, mentor, curriculum UI, preferences/flags | hold AI keys; fabricate metrics |
| React R4 layer (`src/ui/`) | tour, floating coach, R4 workspace (10 destinations), timing trainer, quizzes, zones calibration UI, backup manager | mutate shell stores directly; bypass contracts |
| Node engines (`src/*.js`) | contracts, replay decode/stage, curriculum validation, catalog validation, fingerprint, gamification, workouts, VOD, live companion, competitive prep, player model | claim game truth |
| Node server (`server.mjs`) | static serving + CSP, optional AI routes (z-ai sdk), Brawlhalla proxy, rate guards | echo keys |
| Python sidecar (`backend/`) | GLM-5.3-Flash chat/analyst/debrief/adaptive-plan/orchestrate, Pydantic contracts, agent pipeline, guardrails, replay scanner/watcher, TTL proxy, health | trust model output; require a key to boot |

## Contracts crossing boundaries

- `forge.recommendation.v1` / `forge.focus-record.v1` — JS (`contracts.js`) ⇄ Python (`contracts.py`) mirrored semantics; single focus structural in both.
- `forge.replay.v3` — Node decoder ⇄ Python port, parity-tested (synthetic + real sample).
- `forge.player_model.v1` — built in `src/player-model.js`, consumed by `/api/ai/adaptive-plan`.
- `forge.evidence_ledger.v1` / `forge.adaptive-plan.v1` / `forge.coach-reply.v1` — sidecar outputs, validator-gated before reaching the UI.
- `forge.drillpack.v1` / `forge.workspace-backup.v1` — portable JSON with strict allow-lists and SHA-256.
- `forge:view-changed` / `forge:open-r4` / `forge:close-r4` / `forge:open-tour` — DOM CustomEvents (shell ⇄ React).

## Build & release chain

1. `npm run build` = `node build.mjs && vite build` → `dist/` (shell) + `dist/ui/` (React).
2. `npm run check:budget` — budgets incl. the new `ui-layer` line; `dist-total` re-baselined with recorded justification.
3. `npm test` (616 Node) + `python -m pytest backend/tests` (50).
4. `npm run e2e` — 48 journeys over the built app.
5. `node scripts/package_release.mjs` (workspace gate) → `download/SAGE-FORGE-v9.0.0.zip` + sha256, clean-extract gate re-runs the suite.

## Data flow examples

- **Replay → debrief:** file drop → `replay-binary.js` (or sidecar `/api/replays/decode`) → `forge.replay.v3` → fingerprint (`input-fingerprint.js` or `fingerprint.py`) → auditor ledger → strategist diagnosis (GLM or deterministic) → architect plan → verifier gate → UI renders windows + drills with deep links.
- **Drill → adaptation:** timing trainer consistency → `gamification.js` XP + `player-model.js` trend → `/api/ai/adaptive-plan` (intensity ≥85% high / <55% low) → next `forge.recommendation.v1` → dashboard focus ring.
- **Live session:** `getDisplayMedia` → canvas sampling → zone signatures → transition events → Web Audio cues (local only).
