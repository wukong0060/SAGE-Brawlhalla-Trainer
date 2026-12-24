# Forge v2.6.0 — Playable Movement Simulator

**Release date:** 7 November 2026  
**Baseline:** Forge v2.5.0  
**Feature:** A separate, local, movement-only 2D platform sandbox.

## What shipped

- A playable canvas arena with an original abstract avatar and original platform layout.
- A fixed 60 Hz simulation loop; pause/resume, single-frame advance and 0.5×, 1× and 2× speeds.
- Keyboard controls: A/Left, D/Right, Space/W/Up and S/Down. Touch controls are provided for smaller screens.
- Ground movement, air steering, ground jump, the documented two-aerial-jump baseline, side-wall jumps, fast-fall input, elevated-platform collision, soft-platform drop-through and off-stage reset logic.
- Five practice scenarios: Free Movement, Platform Circuit, Precision Landing, Stage Return and Wall Return.
- Run telemetry: frames, horizontal speed, jumps, aerial jumps, wall jumps, landings, falls, maximum height and distance. Landing and distance counters exclude idle platform overlap and spawn teleports.
- Six calibration controls and three local presets. Calibration data is saved in `forge.movement-simulator.v1`.
- Manual session logging to Progress, with text that identifies the entry as simulator practice rather than a live Brawlhalla match.

## Accuracy contract

The public Brawlhalla Developer API documents static Legend data and general attributes. It does not expose the complete movement-physics engine or authoritative numeric acceleration/gravity constants. Public movement references describe concepts such as fast-falling and aerial jumps, but do not provide enough information to certify the initial simulation constants as exact.

Accordingly:

- The fixed-step loop and state transitions are implemented and automated-tested.
- Physics defaults are explicitly marked as calibration estimates, not official game values.
- Users can tune parameters against observations from the real game and retain a local calibration profile.
- The simulator does not claim exact reproduction of game timing, camera, collision dimensions, character-specific variations or online conditions.
- It does not read game process memory, inject input, control Brawlhalla or reconstruct a live match.

## Deliberate scope

This release is movement-only and uses original graphics. It does not reproduce the game's combat, weapons, attack moves, projectiles or hitbox systems, and it does not include copied Brawlhalla artwork or character assets.

## Validation

- Automated test suite: 306 passed, 0 failed, 1 skipped (fixture-only replay test, run separately).
- Movement simulator data tests: 17 passed after the wall-jump and telemetry-accounting regression fixes.
- Movement simulator UI contract tests: 5 passed.
- Production build passed. The supplied format-271 replay test passed separately.
- Structural audit: 441 unique HTML IDs, no missing local assets, no broken in-page anchors, no empty source/test/docs files and no runtime placeholder markers in the app surface.
- Local server smoke test: page and simulator assets returned HTTP 200; unsupported API POST returned HTTP 405.
- The release ZIP passed integrity testing; a clean extraction passed the automated suite, production build and supplied replay test; SHA-256 verification passed.
- Browser-level visual interaction and native Windows installer generation remain uncertified in this environment.

## Files added

- `src/movement-simulator.js`
- `src/movement-simulator-ui.js`
- `src/movement-simulator.css`
- `tests/movement-simulator.test.js`
- `tests/movement-simulator-ui.test.js`
- `docs/BRAWLHALLA_MOVEMENT_SIMULATOR.md`
