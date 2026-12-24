# Forge v2.2.2 — Replay Viewer Import Flow

**Release type:** Reliability patch
**Baseline:** v2.2.1 Replay Viewer Reliability

## Changes

- Successful native `.replay` and compatible JSON imports now open the Replay Data Viewer automatically after all replay summary, viewer, intelligence, timeline and coach panels have been populated.
- Failed imports remain on Replay Review, display the actual import error and preserve any previously loaded valid replay.
- Renamed the user-facing destination to **Replay data viewer** so the interface distinguishes timestamped replay data from actual rendered gameplay footage.
- Added a regression contract verifying native decode, state assignment, summary rendering, viewer rendering, Watch Lab rendering and successful navigation occur in order; failed imports do not navigate away from the error.
- Preserved the bounded native decoder, checksum validation, participant input snapshots, event stepping, scrubber, data playback, optional companion video and replay-to-video synchronization.

## Verified results

- `npm run check`: **259 passed, 0 failed, 1 skipped**. The skipped test requires the external replay fixture and is run separately.
- `FORGE_REPLAY_SAMPLE="/path/to/[11.00] SmallFortressof (4).replay" npm run test:sample`: **1 passed**. The supplied format-271 replay's checksum, 993 samples, participant snapshots, final timestamp and JSON round-trip all passed.
- `npm run build`: passed.
- Static HTML, source asset and package metadata checks passed.
- Browser-based interactive review was attempted, but this environment blocked Chromium navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`; therefore visual/browser interaction is not certified in this release.
- Native Windows installer compilation and GitHub publication were not performed.

## Important distinction

A native Brawlhalla `.replay` file is structured replay data, not a rendered video. Forge can decode the supported binary format and display timestamped participant input states and recorded events. Actual moving gameplay footage must come from a separate video recording selected by the user. The replay file alone does not provide the game-world positions, animation frames, hitboxes or damage state required to reconstruct the fight.

## Known compatibility boundary

The binary decoder is validated against the supplied real format-271 fixture. This does not establish compatibility with every historical or future replay format.
