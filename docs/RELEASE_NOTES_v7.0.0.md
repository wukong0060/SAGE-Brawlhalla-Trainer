# RELEASE NOTES — SAGE FORGE 7.0.0 "Nine Destinations"

**Date:** 2026-11-11 · **Baseline:** 6.0.0 (AI Analyst) · **Tests:** 505 total — 504 passed, 0 failed, 1 env-gated skip · **E2E:** 33/33 journeys, zero uncaught page errors (headless Chromium 1560×950) · **Budgets:** respected.

## Why 7.0.0

The product-owner review of 6.0.0 named three failures: **missing APIs** (the Brawlhalla bridge shipped without a key path and without player search, so ranked data and opponent scouting could not actually run), **a structure that no longer matched the product specification** (16 flat views with invented names against the master prompt's nine major destinations), and **a design that still read as generic**. 7.0.0 addresses all three and promotes the AI layer from a dashboard dock to the specification's own destination.

## Delivered

### 1. Nine destinations (master prompt §12, implemented literally)

| # | Destination | Contents |
|---|---|---|
| 01 | **Main Dashboard** | One-focus hero, today rail, metrics + 7-day bars, AI link card, recommendations, reminders, product map |
| 02 | **AI Coach** | Chat, one-focus analyst, replay debrief (moved out of the dashboard), "how this works", input-state boundary panel |
| 03 | **Training Lab** | Session studio · Scenario engine · Foundations · Movement simulator (destination tabs) |
| 04 | **Replay Studio** | Replay review · Replay data player |
| 05 | **Match Intelligence** | Match vault · Pattern analysis |
| 06 | **Knowledge Codex** | Patch-aware, provenance-gated game reference |
| 07 | **Pro Academy** | Study workspace (sourced references, collections, review queue) |
| 08 | **Competitive Hub** | Ranked & account data (Brawlhalla API) · Opponent Scouting search · Competitive academy |
| 09 | **Progress Centre** | Director focus history, cycles, development goals |

Sidebar shows the nine numbered destinations (+ Settings as a utility). Keys `1`–`9` jump between destinations; letter shortcuts cover grouped workspaces. Breadcrumbs read `01 · FORGE — MAIN DASHBOARD / Main Dashboard` style. The dashboard product map renders exactly these nine with honest maturity labels.

### 2. Brawlhalla API bridge completed

- `FORGE_BRAWLHALLA_API_KEY` is read once per boot by the local server (and the Tauri native command) and attached to upstream requests **server-side only** — it is never present in the browser bundle, never echoed in errors or payloads.
- Without a key the bridge fail-closes with HTTP 503 and an actionable setup message instead of surfacing upstream 401 noise; upstream 401 maps to a key-specific error.
- New official endpoint `search` (player index lookup by tag): validated (`player_name`, ≤32 chars), TTL-cached, sanitised to bounded `{brawlhalla_id, name, region?, tier?, rating?}` records.
- **Opponent Scouting** (Competitive Hub): search by name → *Load ranked profile* (runs the normal opt-in sync) or *Keep as scouting target* (writes an opponent label + API-snapshot note into Match Intelligence). Results are memory-only until an explicit action.
- Tauri `main.rs` parity: `"search" => Some(&["player_name"])`, env-key handling, 401 mapping, array sanitisation. Contract-tested (`tests/desktop-config.test.js`).

### 3. Design system: "Forge Steel"

Graphite base (`#0a0b0e`), molten-amber accent (`#f59e0b`→`#f97316` gradient), sharper radii, darker destination sidebar with numbered items, in-view destination tab bars, AI destination layout, scouting rows. Applied at token level in `src/styles.css` with component layers in `src/remaster.css` and recolour of `src/coachdeck.css` / `src/movement-simulator.css`.

### 4. Accuracy and honesty boundaries (unchanged)

- Replay data stays input-state only: no positions, hitboxes, damage, reaction time or confirmed hits anywhere — including AI output ("recorded input flags").
- AI remains optional, labelled and fail-closed; chat history is memory-only; nothing auto-writes to evidence stores.
- The Codex still contains zero frame-data/damage/combo-truth facts until the evidence bar is met.
- No gameplay automation; credentials never reach the client.

## Validation (2026-11-11)

- `npm test`: **505 tests — 504 passed, 0 failed, 1 skipped** (real-replay fixture test stays env-gated). Includes new tests: search endpoint validation/sanitisation, search helper, upstream URL key attachment, native bridge key contract.
- `FORGE_REPLAY_SAMPLE="…/[11.00] SmallWasteland (7).replay" npm run test:sample`: **passed**.
- `npm run e2e`: **33/33 journeys**, zero uncaught page errors — all 15 views render; dashboard shows 9 destination cards, live clock, ring, 3-step rail, 7 week bars and the AI chip; the AI Coach destination reports provider state honestly and completes a **live fail-closed analyst round-trip** (`glm-4.6` via the local z-ai SDK); the real replay imports with `FORMAT 271 · CHECKSUM VERIFIED`, draws stage lanes, plays/pauses and accepts annotations; global search, a11y presets and export gating all verified.
- `npm run check:budget`: respected (shell-html 149.6/214.8 KiB · app-engine 413.2/429.7 KiB · styles 115.6/117.2 KiB · shell-css 30.1/58.6 KiB · dist-total 1429.4/2539.1 KiB).
- Live proxy check without a key: honest 503 setup message; `/api/ai/status`: `configured: true, provider: zsdk, model: glm-4.6`.

## Register delta

- COMP-005 (Opponent Scouting Board): evidence extended with `src/competitive-data.js` player search + Competitive Hub wiring; stays PARTIAL (the dedicated scouting board remains notebook-based) — no status inflation.

## Known limits of this release

- The Brawlhalla bridge is only live when the operator sets `FORGE_BRAWLHALLA_API_KEY`; without it the Competitive Hub shows the honest setup message (by design).
- Player search matches the official index exactly (case-sensitive upstream); no fuzzy matching is claimed.
- `app.js` remains a single orchestrator (~6,100 lines → 6,300 with v7 additions); the per-view split stays scheduled for R3/R4 under the performance budget.
- Tournament/team workspaces (CAP-052/053/054, COMP-002..004/006/009, PRO-007/008) remain SPECIFIED_ONLY (R4).
