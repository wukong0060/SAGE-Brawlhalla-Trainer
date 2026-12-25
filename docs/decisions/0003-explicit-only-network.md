# 0003 — Network only on explicit user action

- **Status:** Superseded by [ADR 0012](0012-network-external-services-and-consent.md) (2026-12-25) — kept as history; ADR 0012 is the binding network rule.
- **Date:** 2026-12-24
- **Code:** `packages/core/src/brawlhalla.ts`, `packages/core/src/tracker.ts`, `apps/web/src/state/brawlhallaClient.ts`, `apps/web/src/features/Settings.tsx`, `apps/web/src/features/Library.tsx`, `apps/web/src/features/Tracker.tsx`, `apps/web/src/shared/legend.tsx`
- **Amended:** 2026-12-24 — tracker lookups added (player lookup, tracked-player stats, ladder fetch); still explicit-only.
- **Amended:** 2026-12-24 — Tracker rewritten to the real public v1 endpoints after a live check (the earlier `/v1/player/search` and `/v1/leaderboard/1v1` shapes did not exist and were replaced: player lookup by numeric ID, ranked leaderboard with `game_mode`/`region`/`page`/`max_results`). Still explicit-only, still cached locally.

## Context

The app makes statements about your ranked record and the legend roster. Those
should be current, but a training tool that phones home on launch, pulls
analytics or fetches assets in the background would contradict the local-first
promise and make offline behaviour unpredictable.

## Decision

1. **Every outbound request is user-triggered (originally stats sync and
   legend refresh only; tracker lookups were added later and obey the same
   rule):**
   - **Stats sync** —
     `GET https://api.brawlhalla.com/v1/player/stats?brawlhalla_id=<id>&mode=ranked_1v1`
     (or `mode=all`, or `mode=ranked_3v3` for the 3v3 ladder record) with
     the player's own Brawlhalla ID, entered in Settings. The public API needs no
     key and sends `Access-Control-Allow-Origin: *`, so the request is made
     directly from the webview.
   - **Legend roster refresh** — `GET https://api.brawlhalla.com/v1/static/legends`.
     With no player ID needed, this refreshes names, weapon pairs and base stats
     (0–10) for every legend and stores the answer as `rosterCache` in saved
     state.
   - **Tracker lookups** (Tracker view, `apps/web/src/state/brawlhallaClient.ts`,
     endpoints in `packages/core/src/tracker.ts`): player lookup
     `GET /v1/player/stats?brawlhalla_id=<id>&mode=ranked_1v1` plus `mode=all`
     (lifetime stats and account level) when **Look up player** is pressed —
     the v1 API has no search by name, and an unknown ID answers HTTP 500,
     shown as a readable "no player with that ID" message; tracked-player
     stats via the same endpoint when **Track & load stats** or **Refresh** is
     pressed; leaderboard
     `GET /v1/leaderboard/ranked?game_mode=1v1|2v2|3v3|solo_2v2&region=<code>&page=1|2&max_results=50`
     (ranks 1–100) when **Fetch leaderboard** is pressed. Answers are cached
     locally as `trackedPlayers` and one `leaderboardSnapshots` entry per
     bracket, with the chosen region (top 100 rows); nothing is fetched to
     refresh them automatically. A defensive in-app fixture refresh
     (`GET /v1/static/legends`) is the only other endpoint used.
2. **No request runs automatically.** No polling, no background timers, no
   "refresh on focus". The privacy sentence in the UI is literal: *"Forge only
   goes online when you press a button — stats sync, legend refresh or a
   tracker lookup."*
3. **Nothing is sent anywhere else.** No analytics, crash reporting, telemetry,
   fonts, CDNs or ads. The web build is a static bundle; fonts are system fonts.
   The desktop shell's Content-Security-Policy allows `api.brawlhalla.com` and
   nothing else.
4. **Parsing is defensive and offline-testable.** `parsePlayerStats` /
   `parseStaticLegends` accept unknown JSON and return a typed `Parsed<T>` result
   with an error string; they have no side effects. Tests replay recorded
   response *shapes* (synthetic fixtures, see `tests/fixtures/README.md`). The
   Tracker client (`fetchBrawlhallaLeaderboard`, `lookupBrawlhallaPlayer`,
   `fetchLiveLegends`) was run against the live v1 API on 2026-12-24 from a
   Linux job: all four ladders returned 100 rows over two pages, ID lookup
   returned ranked and lifetime stats, and unknown IDs were mapped to the
   friendly "no player" message. The browser preview has no outbound network,
   so live behaviour is verified there only through that job, not the preview.
5. **Roster cache is additive, never destructive.** `mergeLegendRoster(bundled,
   cache)` overlays live values on bundled legends and appends legends the API
   knows but the bundle does not. Bundled legends missing from the answer are
   kept. Artwork does not refresh live: the API has no image fields (see ADR 0006).

## Consequences

- Offline, the app is fully usable; sync and refresh fail with a readable error
  and leave saved state untouched.
- Legend stats can be fresher than the build without shipping a release, at the
  cost of the bundle and the live roster briefly differing after a patch.
- Brawlhalla's API is a third-party service: this app cannot guarantee its
  availability, rate limits or terms.

## What this does not claim

- It does not verify that the Brawlhalla ID belongs to the person entering it;
  it is a public lookup the user initiates.
- It does not sync game data from Steam, consoles or the game client.
- The Brawlhalla Developer API terms are the user's to respect when querying it.
