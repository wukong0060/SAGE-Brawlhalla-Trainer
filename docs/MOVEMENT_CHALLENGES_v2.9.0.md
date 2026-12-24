# Guided Movement Challenges — Forge v2.9.0

## Purpose

The Guided Movement Challenge Loop turns the movement-only sandbox into a repeatable practice workflow. The five exercises are Forge-authored drills. They are not official Brawlhalla game modes, ranked placement tests, or a measure of a player's overall skill.

## Challenge catalogue

| Challenge | Stage | Simulator scenario | Completion condition |
|---|---|---|---|
| Platform Circuit | Forge Training Grid | Platform circuit | Land on all ordered checkpoints |
| Precision Landing | Brawlhaven · Small (abstracted) | Precision landing | Record a main-platform landing within the centre target |
| Stage Return | Brawlhaven · Small (abstracted) | Stage return | Land grounded on the main platform after the attempt begins |
| Wall Return | Brawlhaven · Small (abstracted) | Wall return | Record a wall jump and then land grounded on the main platform |
| Dash-Jump Landing | Brawlhaven · Standard (abstracted) | Free movement | Record a dash-jump followed by a landing |

The stage layouts are simplified Forge collision studies, not extracted official map collision data. The dash-jump challenge references the documented nine-frame input window, but dash speed and carry remain provisional simulator parameters.

## Attempt lifecycle

1. Select a challenge.
2. Press Start challenge. Forge applies that challenge's stage and scenario, resets the movement state and starts its fixed-step attempt clock.
3. The active attempt updates on each 60 Hz simulation frame.
4. Reaching the objective finalises the attempt automatically and pauses the simulator.
5. Forge records elapsed simulation frames, falls, missed checkpoints, execution-quality label, and a coaching note.
6. The user may log the completed attempt to the general Progress history.

The active attempt locks the challenge selector, stage, scenario, Legend, stance, calibration sliders and presets. This prevents the user from changing the comparison conditions mid-attempt. Pausing does not discard the run. Pressing the main Reset button abandons the active attempt and restores the selected challenge's ready state.

## Execution-quality labels

- **Clean clear:** no stage resets and no missed checkpoints.
- **Recovered clear:** no more than one stage reset and no more than one missed checkpoint.
- **Completed with resets:** the objective was completed, but the run included more resets or missed checkpoints.

These labels describe the recorded attempt only. They are not competitive grades or official Brawlhalla rank equivalents.

## Personal-best comparison

A completion is compared with previous results only when all of the following match:

- Challenge ID
- Legend
- Stance
- Stage
- Complete normalized physics profile signature

The saved comparison label is one of: First completion, New personal best, Within 5% of personal best, or Previous best. The side-panel fastest-saved display is explicitly labelled across profiles, while each completion's personal-best label uses the exact profile match.

## Persistence and privacy

- Challenge results use local browser storage key `forge.movement-challenges.v1`.
- The history is capped at 50 completed records, newest first.
- No replay file, video, account identifier, or online service is needed.
- Existing v2.8.0 calibration profile and comparison storage keys are unchanged.
- Logging to Progress is a separate action; saving a challenge result locally does not silently create a general session entry.

## Accuracy boundary

The challenge checks are deterministic against Forge's own movement model. They do not reconstruct the Brawlhalla game engine, read live Brawlhalla state, or establish exact in-game physics. The precision target tolerance and abstract stage geometry are Forge practice parameters. The nine-frame dash-jump input window is based on the public movement reference; dash speed, air control, gravity and jump impulses remain calibration estimates.

## Testing

The challenge module has tests for catalogue integrity, attempt snapshots, completion rules, progress, execution labels, exact-profile best comparisons, local storage limits and rejection of incomplete records. Simulator tests cover the precision-landing spawn and target tracking. UI contract tests cover all challenge controls and Progress integration.
