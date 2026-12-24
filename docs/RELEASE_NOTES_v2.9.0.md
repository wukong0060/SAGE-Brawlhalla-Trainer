# Forge v2.9.0 — Guided Movement Challenge Loop

## Summary

v2.9.0 upgrades the existing movement-only sandbox with five guided, objective-driven practice challenges and a deterministic attempt-recording workflow.

## Delivered

- Platform Circuit: ordered elevated-platform checkpoints and a return to the main stage.
- Precision Landing: a left-side start, highlighted target zone and recorded landing error.
- Stage Return: off-stage start and grounded main-platform landing objective.
- Wall Return: wall-jump requirement followed by a grounded main-platform landing.
- Dash-Jump Landing: dash-jump requirement followed by a recorded landing.
- Fixed 60 Hz attempt timing and per-challenge progress updates.
- Three Forge-only execution-quality labels: Clean clear, Recovered clear and Completed with resets.
- Local challenge history, 50-record cap, result detail and personal-best labels.
- Personal-best comparisons restricted to the same challenge, Legend, stance, stage and normalized physics profile.
- Active-attempt control locking so the challenge's comparison conditions cannot be altered halfway through.
- Challenge attempt details included when a completed run is logged to the general Progress history.
- Existing calibration profile, repeated-trial comparison, Replay Viewer, Training Dojo, Competitive Academy and other project modules remain in place.

## Accuracy and limitations

Forge challenges are exercises in its own abstract 2D movement sandbox. They are not official Brawlhalla modes, game-engine reconstruction, ranked skill grades or live client integration. The public movement reference documents the nine-frame dash-jump window; the simulator's acceleration, dash impulse, gravity, jump impulse, platform collision dimensions and precision-target tolerance remain adjustable or Forge-defined estimates.

## Validation

Validation: 331 passed, 0 failed, 1 optional replay-fixture test skipped in the standard suite (332 total); the real format-271 replay fixture passed separately. Production build and local server smoke checks passed. Structural audit found 475 unique HTML IDs, no broken anchors, missing local assets or empty source/test/docs files. The clean extracted archive is retested before the release is considered ready. Browser-level visual interaction and native Windows installer compilation are not certified.
