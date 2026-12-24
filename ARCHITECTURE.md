# ARCHITECTURE — SAGE FORGE (concrete)

**Updated:** 2026-11-24 (v12.2.0) · Detailed rationale: `AUDIT/ARCHITECTURE_ASSESSMENT.md` · Context mapping: `docs/SYSTEM_INTEGRATION_MATRIX.md` · Honest current-state register: `CAPABILITY_REGISTER.md`

## Shape

**Hybrid app: an audited vanilla shell plus a React 18 feature layer**, served by a zero-dependency Node server, packaged by Tauri 2 for desktop.

- `index.html` static shell + vanilla ES modules (`src/*.js`) — the nine destinations, the Legend Atlas, the replay pipeline, the Training Director.
- `src/ui/` — React 18 + Vite R4 feature layer (16 workspaces: Weapon Lab, Daily Dojo, Live Companion, Competitive Prep, VOD Study, Rankings, Legend Guide, System Hub, Tournament League, Frame Academy, Edgeguard Lab, Ghost Study, Research Hub, Forge Arena, Competitive Prep pages and the R4 workspace shell) mounted into `#forge-react-root` with lazy-loaded chunks.
- `server.mjs` — static assets, the fail-closed AI routes (`/api/ai/status|analyst|chat|debrief`) and the allowlisted Brawlhalla API proxy.
- `src-tauri/` — Tauri 2 desktop shell (1366×768 window) with the native Brawlhalla API command, the Python sidecar spawner (ephemeral port, published to the frontend) and clean shutdown.
- `backend/` — optional Python sidecar (FastAPI + zai-sdk): GLM-5.3-Flash routes, replay folder scanner. Not required to boot; every surface fails closed without it.
- Tests: `node --test` (884 tests as of v12.1.0; v12.2.0 adds the provider-contract, UI-honesty and gameplan suites) + 58 pytest backend tests + 66 Playwright-driven E2E journeys (`npm run e2e`).

The static shell is built by `build.mjs` (no transpilation); the React layer by Vite. `npm run check:budget` caps both.

## Layers

- **Presentation (shell):** nine destinations in `index.html` + render functions in `src/app.js` (per-view renderers, command palette, keyboard navigation, dashboard bands). Views never contain business rules for new modules; older views are migrated opportunistically (W1 debt stands).
- **Presentation (R4 React layer):** lazy workspace pages over a minimal read-only bridge (`window.ForgeBridge`) plus the floating coach and onboarding tour. The React layer never mutates shell stores directly.
- **Domain (pure modules):** replay pipeline (`replay-binary/adapter/time/viewer/video-sync/quality/intelligence/cinema`), knowledge (`knowledge-base/intelligence`, `game-codex`, `companion/*` — knowledge/personality/memory/reminders/mascot/engine/ui), coaching (`contracts`, `training-director`, `adaptive-coach`, `coach-engine`, `coach-insights`, `analyst-bridge`, `ai-coach`, `learning-workflow`), training (`training-lab`, `brawlhalla-training-environment`, `movement-simulator*`, `movement-calibration`, `movement-challenges`, `movement-programmes`), intelligence (`player-development`, `practice-cycles`, `match-notebook`, `match-intelligence`, `scenario-recording`, `technique-library`), study/competitive (`study-room`, `study-organization`, `competitive-academy`, `competitive-data`, `weapon-matrix`, `combo-router`, `skill-passport`, `knowledge-graph`, `research-hub`, `forge-core`, `dashboard-placements`, `feature-flags`, `notifications`), data (`atlas-legends-data`, `atlas-reference-data`, `legend-atlas`, `atlas-ui`).
- **Infrastructure:** `server.mjs` (static + fail-closed AI routes + allowlisted API proxy), versioned `forge.*.v1` localStorage stores (51 backup-registered keys), the provider contract (`src/ai-provider.js` ↔ `backend/provider.py`, one canonical model default and one key-resolution order — `docs/AI_PROVIDER_CONTRACT.md`), the R4 bridge (`src/ui/bridge.js`: sidecar-base resolution → status probe → one honest chat send path), Tauri config.
- **Evidence/provenance (cross-cutting):** `contracts.js` (recommendation contract), codex provenance validator, replay-quality labels, companion knowledge tiers, research-hub trust index — every derived value keeps a source label.

## Core data flows

1. **Replay:** file → `replay-binary`/`replay-adapter` (fail-closed, formats 268–271) → one normalized record → viewer + intelligence + vault + coach brief + quality panel + Replay Cinema render (WebM of the input-state visualization, watermarked, never claimed as footage).
2. **Coaching:** stores → evidence registry → `training-director` ladder (review-due → user-override → repeated-tendency → adaptive-fallback → cold-start; + legend-gameplan as a doctrine-seeded focus from v12.2.0) → `forge.recommendation.v1` → Command Centre card → accept/review gate. Optional AI output (`analyst-bridge`, `ai-coach`) discarded unless it validates against registered evidence.
3. **AI layer:** `src/ui/bridge.js` probes the sidecar then the Node route, reports the *actual* configured model, and `aiChatSend` posts through the same route class the badge found (cross-fallback before offline). Server-side, `buildCoachChatSystemPrompt` heads with the companion persona (one voice), and every reply passes `validateChatReply`/debrief evidence validation before display.
4. **Knowledge:** official API (allowlist + TTLs) or curated/community records with provenance → knowledge base / Game Codex / companion library (222+ entries, 9 domains) → search, filters, stale badges, patch timeline.

## Storage keys (versioned, local)

51 backup-registered stores under `forge.*.v1` — competitive, knowledge custom/review, training environment, match-notebook, match-intelligence, study-workspace, player-development, practice-cycles, weapon-matrix, dashboard placements, atlas art mode, companion memory/reminders/personality, focus ledger, and the rest registered in the backup engine. Export/import with merge preview; backups validate before write (no misses, no phantoms).

## Extension rules

New capability → new pure module + tests + (if shell UI) a view registered in `sectionNames`/`navigate`, or (if R4) a lazy page under `src/ui/pages/` + bridge surface, + register rows in `docs/concept-register/` updated with evidence. No second replay parser, no unvalidated advice channel, no unlabelled fact, no hardcoded model name in any UI source (test-enforced).
