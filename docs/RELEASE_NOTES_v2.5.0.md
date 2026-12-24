# Forge v2.5.0 — Brawlhalla Training Environment

## Summary

Adds a local Training Environment planner for general Brawlhalla practice, all six named bot difficulty settings, supported movement-focused bot behaviour, jump responses, Training Mode tools, reusable presets and Progress integration.

## Delivered

- Added `src/brawlhalla-training-environment.js` with local schema validation, mode/route catalogue, six bot settings, movement behaviours, jump responses and reusable presets.
- Added a Training Environment builder to Timing & Review Lab.
- Added the six named bot settings: Pushover, Easy, Medium, Hard, Extreme and Chosen, with a scope distinction for Pushover.
- Added movement-focused Stand, Jump, Evasive and Selected difficulty AI behaviour selections.
- Added movement-only jump response choices.
- Added Frame Step and Show Force to the Training tools reference and saved-session checklist.
- Added route cards for Standard Training, Training Mode in Queue, Bot Match, Custom Bot Lobby, Tutorial, Challenges and Offline Tournament.
- Added five reusable environment presets, local setup saving, clipboard checklist copy and Progress session logging.
- Replaced unverified generic builder assumptions with settings tied to documented Brawlhalla Training features.
- Added UI and data tests for route coverage, all bot labels, scope normalization, saved setup round-trip, presets, and Training-room-only options.
- Added `docs/BRAWLHALLA_TRAINING_REFERENCE.md` with research notes, official sources and feature boundaries.

## Scope and non-capabilities

- Forge is a setup planner and session log; it does not connect to or control Brawlhalla.
- Forge only represents the general movement and observation portion of the wider in-game Training menus.
- The current builder does not reproduce every setting in every Training tab or every mode variation.
- Bot difficulty is not a player-rank or human skill measurement.
- The selected setup is user-applied and user-reported; Forge does not verify execution.
- Native Windows installer generation and full browser interaction testing require separate environment validation.

## Validation

- `npm run check`: 285 tests total, 284 passed, 0 failed, 1 fixture-dependent skip.
- Dedicated real sample replay regression: 1 passed, 0 failed.
- `npm run build`: passed.
- Static UI audit: 403 unique HTML IDs, no duplicate IDs, no broken in-page anchors, no missing local assets.
- Source/test/docs scan: no zero-byte files; obsolete, unsupported Training Environment controls are absent.
- Local server smoke test: app page, app module, Training Environment module and stylesheet all returned HTTP 200.
- Browser-level interactive certification and native Windows installer generation remain unverified in this environment.
