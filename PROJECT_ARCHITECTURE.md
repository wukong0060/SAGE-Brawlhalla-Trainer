# PROJECT_ARCHITECTURE — SAGE FORGE (audit of the actual stack)

**Audited:** 2026-11-24 · Companion long-form doc: `ARCHITECTURE.md` (in-repo, detailed) · This file records the audit verdict and the ecosystem mapping.

## Actual technology stack (verified)

- **Client:** vanilla-JS single-page app (`index.html` + `src/app.js`, ~6.4k lines) with a **React 18 + Vite sub-application** for the R4 workspaces (`src/ui/`, 17 pages, `FloatingCoachChat`, `R4Workspace`, `OnboardingTour`). No CSS framework; token-driven stylesheets (`styles.css`, `remaster.css`, `valhallan.css`, `coachdeck.css`, …).
- **Server:** plain Node `http` server (`server.mjs`, no framework) serving `dist/`, the fail-closed AI routes and the Brawlhalla API bridge; port resolution via `src/server-port.js` (strict `PORT`, else scan 4173→4189).
- **AI (server-side only):** `src/ai-provider.js` — provider auto-resolution: z-ai-web-dev-sdk (no key egress) → OpenAI-compatible endpoint (`FORGE_AI_API_KEY`) → honest "none". Route handlers in `src/ai-server-routes.js` are pure and unit-tested; keys never reach the browser.
- **Offline coach:** `src/companion/` (knowledge / personality / memory / reminders / mascot / engine / ui) — deterministic, provider-free, Capri-desktop-inspired, Hattori persona.
- **Desktop:** Tauri 2 config (`src-tauri/`, `tauri.conf.json` + Cargo) — metadata and icons present; building Windows installers requires a Windows host (operator input, see KNOWN_LIMITATIONS).
- **Replays:** native binary parser (`src/replay-binary.js`, format 268–271), input-state viewer, clips/annotations/diagnostics, honest "input-data reconstruction, not footage" boundary.
- **Data:** browser storage behind a store registry (`src/workspace-backup.js`, 51 keys, machine-verified), versioned schemas, JSON import/export with validation.
- **Tests:** Node built-in runner (`node --test`, 884 tests), browser E2E (`scripts/e2e.mjs`, 66 journeys), perf budget gate (`scripts/perf_budget.mjs`), release gate (`scripts/package_release.mjs`).

## SAGE Engine mapping (embedded foundation, not a separate repo)

`SAGE Engine → Product SDKs/Contracts → FORGE` is realised **inside this repository**:

| SAGE pack concept | Actual module(s) | Status |
|---|---|---|
| Core runtime (lifecycle, events, jobs, logs, health) | `src/forge-core.js` (registry + bus, milestone 1) | PARTIAL — milestone 1 of the planned surface |
| Data (storage, migration, backup/export, provenance) | `src/workspace-backup.js`, `src/preferences.js`, per-module stores | VERIFIED for backup/export; migrations are per-store |
| Identity/profile | local profile conventions in stores (no cross-product ID yet) | PARTIAL |
| AI gateway (registry, health, adapters, fallback) | `src/ai-provider.js`, `src/ai-server-routes.js`, `src/analyst-bridge.js` | VERIFIED (fail-closed, tested) |
| Knowledge (searchable docs, tiers, confidence) | `src/companion/knowledge.js`, `src/knowledge-base.js`, `src/game-codex.js`, `src/knowledge-intelligence.js` | VERIFIED |
| Connector SDK (versioned import/export) | per-module import/merge/preview validators (`*-import` surfaces, `src/file-hub.js`) | PARTIAL |
| UI system (tokens, surfaces, states) | stylesheet token system + shared component CSS | VERIFIED (test-pinned budgets) |
| Operations (diagnostics, updates, capability matrix) | `src/device-intelligence.js`, System Hub, `KNOWN_LIMITATIONS.md` | PARTIAL/VERIFIED mix — see `CAPABILITY_REGISTER.md` |

Extracting these into a literal separate "SAGE Engine" package is **not planned for its own sake**: the boundary discipline (products never touch each other's private stores; cross-product data via consented, versioned events) is already enforced by module contracts and the backup registry. A physical split would be a migration with regression cost and no current consumer.

## FORGE pillar map (six pillars, preserved)

1. **Forge Command Centre** — dashboard bands (`src/dashboard-placements.js`), deck vitals, notices.
2. **Training Dojo** — training lab, curriculum, competitive academy, movement programmes/simulator, practice cycles, scenario recording.
3. **Weapon & Legend Lab** — weapons catalog, weapon matrix, combo routes, Legend Atlas + stance calculator, game codex, technique library, frame academy.
4. **Match & Replay Lab** — replay intake/parser/viewer/cinema, clips, annotations, diagnostics, match notebook, match intelligence, video sync (companion-video), vault/library.
5. **Pro Study & Tournament Intelligence** — VOD study, ghost study, tournament director, competitive prep, stage striking, practice league, 2v2 synergy.
6. **Adaptive Coach & Performance** — AI dock (Adaptive AI), Hattori Companion (Offline Mentor), coach engine/insights/director, adaptive coach, device intelligence, skill passport, player development.

The AI Coach conversation is **one surface with two engines** since v12.1.0: the deterministic offline Companion and the optional LLM layer share `personaSystemPromptExtension(mode)` at the server-side system prompt (`src/ai-coach.js: buildCoachChatSystemPrompt`), with the mode validated fail-closed at `src/ai-server-routes.js: handleAiChat`.

## Design targets

1366×768 first, modest hardware (i5-6300U/8 GB/IHD 520 class): no always-on vision, no background services, budget-gated bundle sizes, reduced-motion and low-end postures via preferences. Honest loading/empty/offline/error states are E2E journeys, not aspirations.
