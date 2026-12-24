# Forge v2.7.0 — Legend Calibration & Stage Lab

**Release date:** 7 November 2026

## Summary

Forge v2.7.0 expands the playable movement-only simulator with per-Legend calibration, Brawlhalla-inspired abstract stage layouts and a repeatable comparison workflow. The existing Training Environment planner, Training Dojo, Academy, Replay Viewer, Match Vault, Progress and local data systems remain part of the same project.

## New capabilities

- Added Hattori, Yumiko and Petra reference cards with base Strength, Dexterity, Defense and Speed values.
- Added Base, Speed and Dexterity stance references. Speed/Dexterity stance changes are displayed as game attributes only; no unsupported attribute-to-physics formula is applied.
- Added independent local physics profiles for all supported Legend/stance pairs.
- Added a safe v2.6 legacy-calibration read path: the old general profile becomes a starting point for unsaved profiles; saving creates an independent per-Legend/stance profile without deleting the old key.
- Added five Brawlhalla-inspired map variants in addition to the original Forge Training Grid: Brawlhaven Small/Standard, The Great Hall Small/Standard and Mammoth Fortress Small.
- Added four repeatable comparison samples: 60-frame ground run, jump-to-apex frame count, apex-to-landing with down held and 30-frame right air-steer.
- Added local comparison history with a 60-record bound and selected Legend/stance/stage context.
- Fixed movement-distance accounting so the moving Mammoth platform's own motion is not counted as player-authored horizontal travel.
- Extended Progress session context to include selected Legend, stance and stage where the session summary is logged.

## Accuracy boundaries

Legend attributes and high-level map descriptions are reference-derived. Stage collision positions and dimensions are Forge approximations. Mammoth Fortress uses a 21-second dwell (midpoint of a published 20–22-second interval) and a one-second linear transition assumption. The public Developer API does not expose the complete movement engine or exact physics curves. Physics sliders remain manually calibrated sandbox values. The comparison workflow is user-measured and does not claim exact engine equivalence.

## Data and compatibility

- Existing `forge.movement-simulator.v1` calibration values remain readable as a legacy starting point.
- New profiles use `forge.movement-simulator.profiles.v1`.
- New comparisons use `forge.movement-simulator.comparisons.v1`, bounded to 60 records.
- Existing Progress session records, Replay Viewer storage and training data formats are not intentionally reset by this change.

## Validation

Validation results are recorded in the project status document and are only reported after the packaged archive has been re-extracted and retested.
