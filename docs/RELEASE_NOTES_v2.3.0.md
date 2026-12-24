# Forge v2.3.0 — Six-Track Competitive Academy

## Summary

This release upgrades the Competitive Academy from four broad tracks to six clearer learning paths. The purpose is to make practice more specific while keeping source limitations visible and preserving the existing local-first workflow.

## New learning paths

1. **Fundamentals** — review habits, evidence quality and one-variable practice.
2. **Game Sense & Match Reading** — context, pattern checks, counterexamples and interpretation.
3. **Neutral & Spacing** — relative distance, centre/edge awareness and stage-space review.
4. **Movement & Recovery** — dash/dodge distinction, airborne movement awareness and return-to-stage evidence.
5. **Tournament IQ** — set preparation, one adjustment at a time and between-game notes.
6. **Mental Performance** — focus routines, confidence calibration and sustainable breaks.

Every track contains four original assessment questions and three guided practice blocks. The totals are **24 assessment questions** and **18 practice blocks**.

## UI and workflow

- Six track cards describe each focus area and its learning outcomes.
- Each track card starts the matching assessment directly.
- The practice library can be filtered by track and reports the number of blocks currently shown.
- Logging a practice block still records the session in Competitive Academy and the existing Progress history.
- New track IDs map to existing personal-development focus areas, so replay-derived assignments continue to work with goals, cycles and journal reflections.

## Compatibility

- Academy local storage remains `forge.competitive-academy.v1`.
- Academy storage schema remains version 1.
- Academy backup format remains version 1.
- Existing IDs such as `fundamentals`, `game-sense`, `tournament-iq` and `mental-performance` remain unchanged, preserving saved records.
- New IDs are `spacing-positioning` and `movement-recovery`.

## Research notes and scope

The movement curriculum uses the Brawlhalla Wiki movement reference for high-level distinctions between dash, dodge, fast-fall and airborne recovery resources. The practice instructions avoid presenting replay input data as a world-position trace: when a lesson requires visible location or contact events, it explicitly asks for matching video.

External references:
- Brawlhalla Wiki — Movement: https://brawlhalla.wiki.gg/wiki/Movement
- Brawlhalla Wiki — Training: https://brawlhalla.wiki.gg/wiki/Training

Exact timing values are not embedded into this curriculum. Game mechanics can change; players should verify any timing-sensitive detail in the current game client.

## Validation

The v2.3.0 source tree was checked with the following results:

- `npm run check`: **265 tests, 264 passed, 0 failed, 1 skipped**. The skipped case is the fixture-dependent sample replay test, which was run separately.
- `FORGE_REPLAY_SAMPLE='[11.00] SmallFortressof (4).replay' npm run test:sample`: **1 passed, 0 failed** using the supplied format-271 replay fixture.
- `npm run build`: passed.
- HTML integrity audit: **373 IDs, no duplicates**, one in-page anchor with a valid target, and all seven local source assets present.
- Source audit: no zero-byte files in `src`, `tests` or `docs`; no TODO/FIXME/WIP/Coming soon/Not implemented markers or dead `href="#"` links in the app source and HTML.
- Local server smoke test: page, app module, Academy module and Academy stylesheet returned HTTP 200; unsupported API method returned HTTP 405.

Browser-level visual/interaction certification is **not claimed**. Headless Chromium did not complete page rendering in this environment. Native Windows desktop installers were not built in this environment. These limitations do not affect the passing unit suite, replay fixture test or static build.
