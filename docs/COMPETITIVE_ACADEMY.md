# Forge Competitive Academy — v1.9.0 reference

The Competitive Academy is a local learning and goal-setting workspace that uses the official API snapshots already stored by the Competitive Data module. It does not create match history from aggregate API records and does not estimate a player's future rank.

## Rank goals

Players can create personal rating goals for 1v1, 2v2 and 3v3. If a matching snapshot exists, the current rating is recorded as the goal baseline. If the goal is created before a profile is synced, the first matching snapshot may establish its baseline. Progress is calculated only from the baseline and latest matching local snapshot. A missing baseline is shown as unavailable rather than being treated as zero.

Each goal can be paused, resumed or removed. There may be up to three active goals per queue. Historical goal records are kept locally up to the Academy storage limit.

## Assessments

Four original assessment tracks are included:

- Fundamentals
- Game Sense
- Tournament IQ
- Mental Performance

Each track contains four multiple-choice scenarios with immediate explanations. A saved result includes the question count, correct count, percentage, learner confidence and elapsed duration. These results describe only the specific question set. They are not an IQ score, rank prediction, execution rating or complete assessment of game sense.

## Practice blocks

Six guided blocks cover evidence review, situation review, tournament-set reflection, focus routines, input-evidence literacy and learning transfer. A completed block is recorded both in Academy history and the existing Progress journal. The record contains the selected exercise, actual minutes and an optional reflection; it does not store replay or video files.

## Competitive readiness

The readiness checklist is a self-reflection record for warm-up, one learning objective, post-session review and willingness to take a break if focus drops. A partial checklist is still saved and is not treated as a judgement about whether a player should compete.

## Replay-derived assignments

Replay Intelligence can send a bounded cross-match review candidate into the Academy as a learning assignment. The assignment retains the source Match Vault report IDs and a descriptive review prompt. Users can complete or reopen it; completion is an educational log entry, not proof that a mechanic or skill has improved.

## Export and import

The Academy workspace can export a portable JSON pack and import a validated pack up to 512 KB. Imports are previewed before merge. Identical records are ignored, conflicting IDs block the merge, and the import routine detects conflicts both against local records and within one incoming pack. Existing records are never silently overwritten.

## Storage and boundaries

Academy data is stored in browser local storage under `forge.competitive-academy.v1`. It is separate from official API profile snapshots and the existing Progress storage. Removing a Competitive Data profile does not remove Academy goals or assessments. Users should remove personal Academy records from the same browser profile if they no longer want them retained.

All assessment prompts are generic learning scenarios. The Academy does not contain weapon-specific moves, combo routes, attack sequences or instructions for automated gameplay.

## Connected assignments — v1.9.0

An Academy assignment may be linked to a Player Development personal goal and one or more practice cycles. Its source Match Vault report IDs are retained as identifiers, and completion records from linked Training Dojo drills, practice cycles or Adaptive Studio sessions may be added to the assignment's journal-entry references. The Progress Learning Workflow panel displays current links and flags missing or orphaned references. The workflow join is read-only; Academy remains the source of assignment status and text.
