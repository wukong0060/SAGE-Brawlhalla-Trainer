# Practice Cycle schema v1

Storage key: `forge.practice-cycles.v1`

The store is a versioned JSON object with one active cycle at a time. The normalizer bounds the archive to 40 cycles and 30 sessions per cycle, validates all IDs, dates, ratings and replay aggregate fields, and drops malformed records. If multiple cycles are marked active in a malformed local payload, the first remains active and later ones are marked abandoned.

## Cycle fields

- `id`, `title`, `focus`, `planId`, `target`, `status`
- `createdAt`, `completedAt`
- `baselineClarity`, `followUpClarity`, `outcome`
- `baselineNote`, `reflection`
- `baselineSnapshot`, `followUpSnapshot`
- `sessions[]` with `id`, `createdAt`, `minutes`, `clarity` and a bounded note

## Replay snapshot fields

- `capturedAt`, `fingerprint`, `formatVersion`, `durationMs`
- `inputSampleCount`, `directionStateChanges`
- `medianIntervalMs`, `p90IntervalMs`
- `dodgeDashActivePercent`, `jumpActivePercent`
- `koEventsAgainstPlayer`, `hasInputData`

The fingerprint is a compact local comparison token. The snapshot deliberately excludes the replay's raw inputs, participant names, entity IDs, player account IDs, original replay file and companion video.

## Lifecycle

1. Start: requires a baseline snapshot, valid Training Studio plan, one observable target and a self-rated clarity value from 1 to 5.
2. Practice: log at least three sessions, each with 1–180 minutes, a 1–5 clarity rating and an optional note.
3. Follow-up: requires a different replay fingerprint, an after-rating and one user-selected outcome.
4. Archive: the completed cycle retains before/after aggregate snapshots and the user's reflection.

## Interpretation

Clarity ratings are self-reported and are not objective gameplay measurements. The descriptive replay comparisons may vary because match length, match context and sample content vary. They do not prove that a change in practice caused an observed difference and are not used to produce a player skill score.
