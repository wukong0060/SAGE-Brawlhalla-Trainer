# Forge v2.8.0 — Legend Stance & Movement Calibration

## Summary

v2.8.0 strengthens the playable movement sandbox with a complete stance reference for Hattori, Yumiko and Petra, dash-jump recognition, corrected deterministic sample lengths and repeated-trial calibration.

## Added

- Ten reference configurations per Legend: Base, four standard stances, four Super Stances and Challenge Stance.
- Legend-specific stat values and stance unlock levels, displayed separately from movement physics.
- Dash input and forward/backdash event labels.
- Nine-frame dash-jump input window based on the public movement reference.
- Provisional dash-jump carry controls and carry-aware trajectory preview.
- Seven calibration samples, including 9-frame dash, 30-frame dash-jump and 30-frame wall-jump measurements.
- Three-to-five trial comparison using median, mean, range, standard deviation and coefficient of variation.
- Fresh-trial protections when the selected sample, Legend, stance or stage changes.
- Progress history enriched with selected Legend stats and dash/dash-jump counts.

## Corrected

- Corrected Yumiko Super Speed stance reference to STR 3 / DEX 7 / DEF 3 / SPD 9.
- Air-steer and wall-jump deterministic samples now execute exactly 30 frames.
- Dash-jump and air trajectory prediction now includes remaining sandbox carry.
- Updated release assertions and desktop metadata to v2.8.0.

## Compatibility

- Existing v2.6 global movement calibration remains available as a starting point for new profiles.
- Existing per-Legend/stance profiles and locally saved comparison history retain their current storage keys.
- No existing Training Dojo, Training Environment, Academy, Replay Viewer, Match Vault or Progress record schema is reset.

## Accuracy notes

Stance stat values and unlock levels are sourced reference data. The nine-frame dash-jump input window is documented in the movement reference. Dash velocity, dash-jump carry, general movement coefficients and stage geometry remain Forge calibration estimates. Dash does not grant invulnerability; the simulator does not model the separate dodge state. This is still a movement-only learning sandbox, not an exact recreation of Brawlhalla's engine.

## Validation results

- `npm run check`: 319 passed, 0 failed, 1 skipped (the replay fixture is run separately).
- `FORGE_REPLAY_SAMPLE='/mnt/data/[11.00] SmallFortressof (4).replay' npm run test:sample`: 1 passed.
- `npm run build`: passed.
- Local server smoke checks: `/`, app source, movement model, calibration model, simulator UI, simulator stylesheet and replay decoder all returned HTTP 200.
- Structural audit: 465 unique HTML IDs, no duplicate IDs, no broken anchors, no missing local references, and no zero-byte files under `src/`, `tests/` or `docs/`.
- Runtime-source scan found no TODO/FIXME/WIP/placeholder markers.
- Clean-archive extraction, integrity and SHA-256 are checked during packaging.

## Uncertified environment-dependent checks

- Interactive browser rendering and hands-on visual controls were not certified in this environment; the previous headless-browser attempt was blocked by the environment.
- A native Windows/Tauri installer was not built because the Rust/Cargo desktop toolchain was unavailable.
