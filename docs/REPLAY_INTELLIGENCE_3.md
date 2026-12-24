# Replay Intelligence 3.0

## Purpose

Replay Intelligence 3.0 connects current-replay review, saved Match Vault reports and Competitive Academy learning tasks. It is an evidence-review system, not a gameplay simulator or player-grade generator.

## Current replay workspace

### Participant comparison

The participant table describes available timestamped input-state samples, including:

- Sample count and recorded KO-marker count.
- Active share for each available input-state flag.
- Left/right/neutral/both directional sample distribution.
- Directional state-change counts and duration-normalized rates when duration is available.
- Median and 90th-percentile intervals between input samples.

The values describe samples in the replay file. They do not measure physical keyboard/controller latency, successful attacks, hit confirmation, world position or player intent.

### KO context explorer

Each recorded KO marker can be expanded to inspect a configurable-by-code bounded window around the timestamp. The current interface uses a five-second pre-window and two-second post-window, clipped to the replay duration and a maximum of 30 markers. It displays per-participant sample counts and selected input-state activity before and after the marker. It does not identify what caused the KO.

### Participant-lane timeline

The timeline provides separate lanes for participants and bounded markers for recorded KO events and sampled input-state transitions. Selecting a marker opens the matching timestamp in Watch Lab. This is an event index over the available replay evidence, not a reconstructed simulation of character movement or collisions.

## Cross-match trends

- Select 3–30 saved Match Vault reports.
- Confirm explicitly that the selected participant is the same person across those reports. Match Vault does not establish account identity; names are labels, not proof.
- Forge compares available saved summary values and reports averages, medians, ranges, first-to-latest differences and per-metric coverage.
- Context warnings identify differing display names, playlist/mode, map IDs, replay format versions, checksum status and low input-sample counts.
- Input activity fields that were not recorded in older reports remain unavailable. A missing field is not reinterpreted as zero.
- Cross-match findings are descriptive. They do not assign a skill grade, infer cause, forecast wins or claim that a training change produced an improvement.

## Academy connection

A cross-match review candidate can be sent to Competitive Academy as a Game Sense learning assignment. It stores the assignment title, a careful review prompt and the source Match Vault report IDs. The player is asked to inspect representative videos, compare mode/map context and note counterexamples before deciding whether an observed variation matters. Assignments can be completed or reopened and are included in Academy backup/export/import.

## Data migration

Match Vault normalization accepts older report records. The v1.7 schema adds selected-participant KO count, per-input active sample counts, active-field availability and rising-edge counts. Missing legacy activity fields remain explicitly unavailable. Raw replay and video source files are not copied into cross-match results or Academy assignments.
