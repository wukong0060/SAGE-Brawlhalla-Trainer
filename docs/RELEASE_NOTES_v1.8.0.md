# Forge 1.8.0 — Player Development Journal

## Release summary

v1.8.0 deepens the personal-development side of Forge. It adds a structured session journal and goal tracker to the existing Progress & Coach History workspace, while preserving the replay, Academy, account and adaptive-practice foundations from earlier releases.

## Delivered

- Session journal with seven session types and eight personal-development focus categories.
- Planned/actual session duration, before/after focus self-ratings, break marker, intention, reflection and next step.
- Personal goals with a target of 1–30 sessions, linked-entry completion counts, pause/resume and delete controls.
- Summary metrics for session count, total time, weekly sessions/minutes, focus-rating change and breaks recorded.
- Local-only storage with strict validation, text bounds, duplicate-ID handling and collection limits.
- Standalone journal JSON backup export, conflict-aware merge import and inclusion in the combined Progress backup.
- Command Centre recent-activity feed now includes journal reflections.
- Clear-history workflow includes the Player Development store.
- Product system 03 renamed to Legend & Account Library to describe the actual scope of the existing official API integration.

## Data and privacy boundaries

- Journal entries are user-authored reflections; Forge does not capture live gameplay telemetry for this feature.
- Focus ratings are subjective self-reflections, not automated player-skill grades or health measurements.
- Replay/video files and source content are not copied into journal records.
- All journal data remains in browser-local storage unless the user explicitly exports a backup.

## Preserved

Replay Intelligence 3.0, Match Vault, Watch Lab, Competitive Academy, Competitive Data, Adaptive Coach, Practice Cycles, Knowledge Base, general foundation modules and local Progress history.

## Validation

- `npm run check`: 210 tests discovered; 209 passed, 0 failed and 1 skipped. The skipped case is the replay-sample test when no fixture path is supplied to the general suite.
- Separate real replay regression: 1 passed using the supplied format-271 replay fixture; the parser verified its embedded checksum.
- `npm run build`: passed. The production output includes `src/player-development.js` and matches the current source files.
- Extracted ZIP verification: `unzip -t` passed; the extracted copy passed the same test suite, production build and real replay regression.
- Local HTTP smoke test: `/`, `/src/app.js`, `/src/player-development.js`, `/src/styles.css`, `/src/replay-intelligence.js` and `/src/match-notebook.js` returned HTTP 200. An unsupported Brawlhalla API endpoint was rejected with HTTP 400.
- HTML structure audit: 304 IDs, no duplicate IDs, no broken in-page anchors and no navigation targets without a workspace.
- Package, Tauri and Cargo project metadata all report version 1.8.0.

## Not certified in this release environment

- No native Tauri/Windows installer was built because the Rust/Cargo toolchain is unavailable in the environment.
- A pixel-level browser screenshot review was not completed. The static build, source/production comparison and HTTP smoke tests do not substitute for that review.
- No GitHub push or release publication was performed.
