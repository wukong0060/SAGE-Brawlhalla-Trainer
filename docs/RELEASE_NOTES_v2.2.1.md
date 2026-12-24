# Forge Brawlhalla Pro Coach 2.2.1

**Release:** Replay Viewer Reliability  
**Release type:** Patch release  
**Baseline:** 2.2.0 Replay Viewer Rebuild

## Fixed

- Corrected companion video synchronization when the video begins after replay clock zero. Replay playback now waits until the configured offset and starts the video when it maps to a non-negative video time.
- Added explicit timestamp mapping states for before-video, valid-in-video and after-video positions. Invalid timestamps and negative offsets are rejected by the pure mapper.
- Manual pause now suspends automatic following while replay data keeps moving; pressing play again resumes following. A failed video source does not delete the loaded replay data.
- Corrected Stop loop control state so it is disabled when no loop is active.
- Prevented pre-KO looping when the clip contains less than 250 ms of lead-up footage.

## Verified import path

- Added direct tests for the bounded JSON file-reader function, including missing files, oversized JSON and malformed JSON.
- Expanded the supplied real format-271 regression to verify native binary decode, stored/calculated checksum, all 993 input samples, participant snapshots at the final timestamp, JSON export, file-based JSON re-import and the final viewer snapshot.
- The JSON import remains explicitly unverified as binary data; it does not inherit the original checksum pass.

## Files added/changed

- `src/replay-video-sync.js` — pure and tested replay-to-video timestamp mapping.
- `src/app.js` — companion follow logic, manual pause/resume behaviour, timeline event seek validation and loop control state.
- `tests/watch-ui-contract.test.js`, `tests/replay-adapter.test.js`, `tests/replay-sample.test.js` — expanded regression coverage.
- `docs/REPLAY_VIEWER.md` — detailed Replay Viewer usage and troubleshooting guide.
- `docs/REPLAY_SCHEMA.md`, `docs/PRODUCT_ARCHITECTURE.md`, `PROJECT_STATUS.md`, `README.md`, `DESIGN.md`, `CHANGELOG.md` — release alignment and implementation boundaries.

## Verification

The supplied fixture is read from an external test path and is not embedded in this release ZIP.

- Automated suite: **259 passed, 0 failed, 0 skipped** using `FORGE_REPLAY_SAMPLE="/path/to/[11.00] SmallFortressof (4).replay" npm run check`.
- Dedicated real-fixture regression: **1 passed**; native format 271 and checksum verified, all 993 samples retained, final-time snapshot resolved, and binary → JSON → file-based JSON → viewer snapshot round-trip passed.
- Production build: `npm run build` passed.
- Archive: ZIP integrity and SHA-256 verified; a clean extracted-folder test suite and production rebuild passed.
- Local HTTP smoke checks on a fresh port: app entry, replay data modules and styles returned HTTP 200; unsupported API path returned the expected HTTP 400.
- HTML structure: **370 unique IDs**, no duplicate IDs, broken in-page anchors or missing local assets; no zero-byte files in `src`, `tests` or `docs`.
- Runtime source audit: no TODO/FIXME/WIP or “Coming soon”/“Not implemented” markers, empty catch callbacks, `javascript:void` actions or `href="#"` placeholders found in `src` and `index.html`.
- Visual browser review: **not certified**. Browser navigation was blocked by the execution environment and standalone headless Chromium did not complete. Logic, file paths, server responses and static structure are verified, but this is not a substitute for interactive testing in the user's browser.
- Native Windows installer: not built because the environment has no usable Cargo/Rust toolchain. GitHub publication was not performed.

## Known boundaries (not bugs)

- A native `.replay` file is structured match data, not a video container. Forge displays timestamped input states and recorded KO/death events; it does not reconstruct fighter animation, position, hitboxes, damage or collisions.
- Actual rendered match footage requires a separate local video recording. Codec support depends on browser/WebView capabilities.
- Format 271 is validated against one real sample. Separate golden samples are still required before claiming the same compatibility for all versions 268–270 or later versions.
- Native Windows installer compilation and GitHub publication are separate release steps and are not claimed by these source/package checks.
