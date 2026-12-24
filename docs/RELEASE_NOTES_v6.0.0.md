# Release notes — SAGE FORGE 6.0.0 "AI Analyst"

**Date:** 2026-11-10 · Base: 5.0.0 Complete Remake · Register after release: **90 VERIFIED / 150 PARTIAL / 186 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED**

## Why 6.0.0

The product owner asked for three things: **add the LLMs**, **finish the incomplete features and mechanics**, and — a third time — **change the dashboard**. This release answers all three with working, validated features and a dashboard that is structurally new, not a re-skin.

## 1. The LLMs (fail-closed by architecture)

The browser never calls a model and never holds credentials. All AI runs through the **local Forge server** (`server.mjs`) behind four JSON endpoints (`/api/ai/status`, `/api/ai/analyst`, `/api/ai/chat`, `/api/ai/debrief`), rate-limited (12/min) and size-capped (200 KB). Two optional providers, auto-detected:

- **z-ai SDK provider** (`src/ai-provider.js`): the `z-ai-web-dev-sdk` package when installed next to the server (or via `FORGE_AI_SDK_PATH`). Preferred in `auto` — no key ever leaves the machine.
- **OpenAI-compatible provider**: `FORGE_AI_API_KEY` + optional `FORGE_AI_BASE_URL`/`FORGE_AI_MODEL` (desktop build path, unchanged contract).

Three AI surfaces shipped on the dashboard's **AI Analyst dock**:

- **Coach Chat (COACH-012, CAP-043):** multi-turn, memory-only, grounded in the workspace bundle you send (focus, sessions, replay import facts, reports, annotations). Server-side history validation (roles, caps), reply sanity validation, every reply labelled "AI interpretation — verify against your recorded evidence."
- **AI Analyst:** one-focus recommendation through the hardened analyst bridge — the response must validate against `forge.recommendation.v1` and cite ONLY registered evidence IDs; anything else is discarded and shown as discarded (fail-closed, never silently dropped).
- **Replay Debrief:** structured debrief (`forge.debrief.v1`) built from the replay's **verified import diagnostics** + your annotations and clips; 1–4 observations labelled `recorded|interpretation`, 1–3 hypotheses with tests, one next check. Invented evidence IDs invalidate the whole debrief.

New server modules: `src/ai-provider.js`, `src/ai-coach.js`, `src/ai-server-routes.js` (pure, unit-tested handlers). Tests: `tests/ai-provider.test.js`, `tests/ai-coach.test.js`, `tests/ai-server-routes.test.js`. A live E2E journey performs a real model round-trip when a provider is present and passes honestly when not.

## 2. The dashboard changed — "Coach Deck" (structural redesign)

`view-overview` was rebuilt top to bottom:

- **Status strip:** live clock (30 s tick), time-of-day greeting, streak/storage/AI/version chips.
- **Focus hero:** today's one focus as the visual centrepiece with a **gradient progress ring** (cycle sessions or studio progress) and three real CTAs.
- **Today's rail:** three computed step cards — Warm-up (enrolled movement programme, else calibration), Core (adaptive plan + reason), Evidence (loaded replay, else import). Every step is a real jump action.
- **Metrics + 7-day bars:** the four stat tiles plus a real bar chart of minutes practised per day over the last week, computed from logged sessions.
- **AI Analyst dock** where the dead analyst button used to be a hidden shame.
- Product map and release lane demoted below the work surfaces; all e2e-critical ids preserved (`#overview-welcome-copy`, `#system-status-grid`, `#overview-notices`, metric ids).

## 3. Incomplete features and mechanics closed (register rows)

- **Global content search (PROD-004):** the command palette (Ctrl+K) now searches Codex records, technique library, match reports, replay library, knowledge base and drills — scored, capped, deep-links into technique/codex filters. `src/global-search.js` + tests.
- **Replay report export (RPLY-018, REC-066):** Markdown, CSV and standalone HTML exports of the review report, all carrying the evidence boundaries in-document; buttons honestly disabled until a report is built. `src/replay-export.js` + tests (escaping, quoting, hostile-input).
- **Accessibility presets (REC-005, PROD-006, PROD-009):** reduced motion, high contrast and compact density — applied as data-attributes on `<html>`, persisted under `forge.preferences.v1`, styled in `coachdeck.css`. `src/preferences.js` + tests + E2E journey.
- **In-viewer annotations (RPLY-014):** re-audited — the annotation capture is bound to the data player's playhead position; row closed with the E2E annotation journey as evidence.

## 4. Honest boundaries (unchanged, restated)

- Replay data is input-state data only: no positions, hitboxes, damage, reaction time or confirmed hits anywhere — including AI output, which is instructed to say "recorded input flags".
- AI replies are interpretations; they are never written into evidence stores automatically. The five BLOCKED replay-analytics concepts stay blocked.
- No AI provider configured? Every AI surface degrades to an explicit, self-explanatory disabled state. The rule-based coach, director and replay insights never needed a provider.

## Validation (2026-11-10)

- Automated suite: **501 tests — 500 passed, 0 failed, 1 skipped** (the optional real-replay fixture test remains environment-gated).
- Real-replay conformance (`FORGE_REPLAY_SAMPLE=… npm run test:sample`): **passed** against `[11.00] SmallWasteland (7).replay` (format 271, checksum 93/93 valid).
- In-repo E2E (`npm run e2e`, headless Chromium 1560×950): **33/33 journeys passed, zero uncaught page errors** — including "coach deck renders (3 rail steps, 7 bars, AI chip)", "AI dock reacts honestly to provider state", "global search finds workspace content", "a11y preset applies and persists", "report export buttons honestly disabled", and the **live AI analyst round-trip: "validated recommendation rendered with evidence labels"**.
- Performance budgets (`npm run check:budget`): **respected** (shell-html 142.7/214.8 KiB · app-engine 407.3/429.7 KiB · styles 115.5/117.2 KiB · shell-css 27.0/58.6 KiB · dist 1410.6/2539.1 KiB — the new deck CSS lives in its own `coachdeck.css`).
- Production build: **passed**.
