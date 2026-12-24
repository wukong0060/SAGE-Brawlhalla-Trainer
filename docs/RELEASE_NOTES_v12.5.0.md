# RELEASE NOTES — SAGE FORGE 12.5.0 "Hattori Deck" (2026-11-25)

The customer's 2026-11-25 order executed end to end: **the approved AI Coach interface artwork is now the shipped interface** — rebuilt as real, store-backed components, not artwork cosplay — and the **replay decoder accepts the community's format 272 files** (the `[11.01] MishimaDojo.replay` class) under checksum-verified forward compatibility.

## 1. Replay format 272 — the MishimaDojo gate opens (honestly)

- `src/replay-binary.js` + `backend/replay_reader.py`: the decoder's version gate moves from the documented 268–271 range to **268–272**. Format 272 is parsed under the documented 271 layout, and the game's own **embedded player-data checksum verifies that assumption on every file**: a 272 file whose checksum verifies decodes normally; a 272 file whose checksum fails is **rejected with a specific honest error** ("the embedded checksum shows this file uses a changed layout, so it is rejected instead of decoded with guessed fields") — never guessed, never silently mis-parsed. Versions **273+ stay rejected** until a real sample confirms the layout still holds.
- The parse result records the forward-compatibility facts in `source.parserFormat` and `source.layoutAssumption`, and pushes a plain-language warning ("fields added in 272, if any, are ignored, never guessed").
- **Note on the trigger file:** `[11.01] MishimaDojo.replay` arrived as a local-only attachment (17.3 KB) and did **not** reach this workspace, so the 272 path is proven by the checksum-verified synthetic fixture, not by that file. Re-attach the file and the live decode either verifies (green) or stops at the honest layout-mismatch error — both outcomes are correct behaviour.
- Test coverage: `tests/replay-synthetic-binary.test.js` (new `synthetic-format272.replay` fixture decodes with a verified checksum + warning), `tests/replay-failure-modes.test.js` (272 parses, 273 rejects, corrupted-checksum 272 rejects with the layout message), `backend/tests/test_replay_reader.py` (272 forward-compat + 273 rejection). Fixture generator parametrized: `scripts/gen_synthetic_replay.mjs [version]`.

## 2. The AI Coach artboard — the picture, rebuilt as real components

The approved interface artwork ("SAGE FORGE — AI Coach Redesign") is now the shipped AI Coach destination, with every dynamic value store-backed or honestly empty. The artwork's sample numbers (Seiten Taisei · Gold IV · 68% · 72% · "Connected") are **sample data in a picture and remain unimplemented** — the honesty contract from v12.3.0 stands and is test-enforced (`tests/coach-deck-artboard.test.js`).

- **Hero band** (`#coach-hero-band`): the purple art banner with the *"Train Smart. Play Better." — Forge* quote and a **real player card** (Hattori avatar, local profile name, ranked tier from your own sync — honest "Connect a Brawlhalla ID" state otherwise). The card is a button into the Player Profile workspace.
- **Tab bar** (`#coach-tabbar`): AI Coach / Training / Analysis / Progress quick sections (destination views `ai` / `pro` / `intelligence` / `progress`), with the **three route pills docked into it** — Adaptive AI / Offline Mentor / Auto move out of the conversation panel to exactly where the artwork puts them (`#coach-mode-dock`; the move is listener-safe and skips itself in embedded harnesses).
- **Welcome card**: Hattori avatar + live "Welcome back, {profile}." greeting from the local profile, the analysis copy from the artwork, and the original-art provenance line kept on-panel (v12.4 e2e contract preserved).
- **Four quick actions with the artwork labels**: Analyze My Last Match / Find My Weaknesses / Create a Training Plan / Ask Hattori — same four real workflows as before (match review, recorded weaknesses, director session, concept library), plus Ask Hattori focusing the composer. Each card is a real workflow button; empty-evidence states stay honest.
- **Composer**: "Ask me anything about Brawlhalla…" placeholder, three **real** shortcut tools (import replay → Replay Studio, data player, pattern analysis) and the round purple send button; the artwork's "FORGE AI is powered by advanced analysis and real coaching logic." line ships verbatim under it.
- **Right rail**: **Your Stats** (gold crown tier, win-rate donut, W/L row and rating delta — all from the stored ranked snapshot of your own Competitive Hub sync; the disconnected state prints "NOT CONNECTED" guidance instead of numbers), **Recent Activity** (restyled feed rows), **Forge Modules** (the artwork's 2×3 tile grid: Analysis → Pattern analysis, Training → Training Lab, Research → Pro Academy, Replay → Replay Studio, Device → Settings, More → the real command palette), **Priorities** (Training Director, unchanged) and the snapshot rows preserved in an expandable "Snapshot details" block.
- **Training Focus card**: the artwork's split layout — purple art card (focus statement, rationale, **Start Drill →** into the Training Lab) beside a focus-contract ring + checklist. The ring shows **contract completeness** (the share of the five real focus-contract rows currently filled: objective / rationale / drill / success criterion / review) — a real measure of the record, never a made-up "improvement" percentage.
- **Identity fill**: `buildCoachData()` now carries `snapshot.playerName` and `snapshot.stats` (tier, region, rating, peakRating, wins, losses, winRate, deltaRating) computed only from stored snapshots; anything missing stays `null` and prints its honest empty state.

## 3. Shell — sidebar, topbar and palette

- **Sidebar**: rebuilt to the artwork — the 壽 brand glyph with the SAGE **FORGE** wordmark, destination rows with the artwork's naming (Replay Theater, Analytics, Research Foundry; §12 nine-destination registry unchanged underneath — same views, same numbers, tests enforce both), a **FORGE Core card** whose button opens the real R4 workspace (no fake "Upgrade to Pro"), and an honest ecosystem footer ("SAGE Ecosystem / All systems local").
- **Topbar**: "Brawlhalla • Pro Coach" title line in the breadcrumb; the honest service pill, version pill (v12.5.0), notice bell, command palette and help controls keep their contracts (test-enforced).
- **Design tokens**: the fourth generation of the Valhallan identity — **"Hattori Deck"**: deep indigo canvas `#070910`, purple-led primary `#8B5CF6`, Arc Cyan `#4CC9F0`, Valhallan Gold retained; aurora gradient, selection and focus colors shifted; damage ramp untouched. Token *names* stay historical for module compatibility.

## 4. Validation (2026-11-25)

- **960 Node tests — 959 pass / 0 fail / 1 conditional skip** (the skip is the real-sample parity test that skips when the consented upload sample is absent). Includes the new 11-test `tests/coach-deck-artboard.test.js` artboard contract and the expanded replay suites.
- **72/72 E2E journeys pass** with zero uncaught page errors, including the rewritten coach-rail journey (stats card + expandable snapshot + honest focus contract) and the rewritten coach-deck artwork journey (avatar decodes at 512 px, route pills verified docked, provenance printed).
- Build green; `npm run check` (14-file syntax pass + full suite) green.
- 1366×768 visual verification against the artwork: `download/sage-forge-v125-ai-coach-1366.png`, `sage-forge-v125-dashboard-1366.png`, `sage-forge-v125-ai-coach-focus-1366.png`.
- Release packaged only through `scripts/package_release.mjs` (launcher + runtime + dist + SHA-256, per the standing release gate).

## 5. Version discipline

- Bumped via `scripts/bump_12_5_0.py` (30 files): package.json, tauri.conf.json, Cargo.toml, index.html (5 pins incl. `BUILD 12.5.0 · HATTORI DECK`), `APP_VERSION`, and the current-release test pins. Historical comments (forge-script headers, perf-budget justifications) are records and were left alone. The `127.0.0.1` guard from the v7.0.0 bump re-checked.
