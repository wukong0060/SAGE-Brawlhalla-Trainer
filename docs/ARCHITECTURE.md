# Forge architecture

Current release: **2.2.2 — Replay Data Viewer Import Flow**. Forge is a local-first web app with a Tauri 2 Windows desktop release path configured. Native Windows installers have not been compiled in this authoring environment.

## Frontend structure

- `src/app.js`: workspace navigation, rendering, local UI orchestration and event binding.
- `src/player-development.js`: bounded local session reflections, goal tracking, summaries, relationship IDs, sanitization and backup serialization.
- `src/learning-workflow.js`: read-only join layer for Academy assignments, development goals, practice cycles, journal entries and Match Vault report references.
- `src/competitive-data.js`: official API request validation, rate limits, payload filtering, account snapshots and static Legend catalogue.
- `src/replay-binary.js`, `src/replay-adapter.js`, `src/replay-quality.js`, `src/replay-viewer.js`: bounded replay parsing, normalized JSON import, quality checks and indexed timestamped input-state playback.
- `src/replay-intelligence.js`, `src/match-notebook.js`, `src/study-room.js`: descriptive replay comparisons, local Match Vault records and study-session helpers.
- `src/competitive-academy.js`, `src/training-lab.js`, `src/practice-cycles.js`, `src/adaptive-coach.js`: guided learning, linked assignment IDs, practice history, cycle tracking and rules-based recommendations.
- `src/knowledge-base.js`, `src/knowledge-intelligence.js`: attributed reference summaries and local knowledge-pack review/import.
- `build.mjs`: copies the web app into `dist/` for local hosting and Tauri packaging.

## Player Development data

The Player Development store is independent of the existing Progress store and uses the key `forge.player-development.v1`.

- Schema version: 1.
- Entry limit: 300.
- Personal goal limit: 30.
- Each entry stores a session type, personal-development focus, planned/actual duration, before/after focus self-ratings, break marker, intention, reflection, next step and optional goal, Academy assignment, practice-cycle and source-report IDs.
- Goals store a short title, focus category, target session count, completed count and status, plus optional Academy assignment, practice-cycle and source-report references.
- Sanitizers bound input lengths and numeric ranges before saving or exporting.
- The dedicated export contains only this journal. The combined Progress backup also includes it.
- Clear History resets the Player Development store alongside other local progress systems.

No replay or video file bytes are stored in this module. It does not record live gameplay telemetry. The Learning Workflow module composes identifiers and summaries from the separate stores; it does not merge or rewrite their source records.

## Data boundaries

- Replays are processed locally. The current parser's recorded input samples are not equivalent to full game-state reconstruction.
- Match and replay comparisons remain descriptive; they do not establish causality or predict outcomes.
- API responses are filtered to allowlisted fields before local persistence.
- Browser-local storage can be removed by clearing site data; explicit backups are user initiated.
- Tauri build configuration does not prove a native installer exists. Build and clean-install checks must be performed in a supported Windows environment.

## Verification

`npm run check` performs syntax checks and runs the Node test suite. `npm run build` regenerates `dist/`. The release workflow should additionally test a real replay fixture and extracted ZIP contents. Pixel-level browser review and native installer packaging are reported separately from unit/build results.
