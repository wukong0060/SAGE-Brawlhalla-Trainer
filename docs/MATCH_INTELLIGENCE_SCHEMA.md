# Match Intelligence workspace schema — v2.1.0

The v2.1.0 Advanced Match Intelligence layer stores user-authored opponent observations and references to compact Match Vault reports. It does not ingest live opponents, search account IDs, automatically classify player behaviour or infer intent.

## Local storage

- Browser storage key: `forge.match-intelligence.v1`
- Schema version: `1`
- Portable format: `forge-match-intelligence`
- Portable format version: `1`
- Limits: 100 opponent labels, 500 observations, 50 evidence links per observation, 1 MB per backup.

## Opponent label

Each opponent label contains:

- `id`: local generated identifier.
- `label`: user-entered pseudonym or shorthand (64 characters maximum).
- `notes`: optional private context (500 characters maximum).
- `createdAt` and `updatedAt`: ISO timestamps.

Do not enter real names, account IDs, contact details or other sensitive identifiers. The feature is intended for neutral review labels such as `Opponent A`.

## Observation

Each observation contains:

- `id`, `opponentId`: local references.
- `category`: one of tempo, space, approach, defence, recovery, adaptation or other.
- `statement`: user-authored description (500 characters maximum).
- `context`: optional match/set conditions (500 characters maximum).
- `confidence`: user self-rating of low, medium or high.
- `status`: hypothesis, repeated, challenged or retired.
- `referenceUrl`: optional credential-free HTTPS companion-video/reference URL; this is a bookmark, not a verified source.
- `evidence`: one or more links to saved Match Vault report IDs and in-match timestamps.
- `createdAt` and `updatedAt`: ISO timestamps.

Every new observation must begin with one supporting Match Vault evidence link. Timestamps must be inside the saved report's known duration when duration is available.

## Evidence link

Each evidence link contains:

- `id`: local generated identifier.
- `kind`: `support` or `counterexample`.
- `reportId`: saved Match Vault report ID.
- `timestampMs`: in-match time in milliseconds.
- `note`: optional user-authored note (300 characters maximum).
- `createdAt`: ISO timestamp.

A report reference may become unavailable if the user deletes the corresponding Match Vault report. Forge flags the missing reference; it does not invent a replacement or silently delete the observation.

## Status rules

- `hypothesis`: default state; one or more observations have been recorded but the user has not promoted the claim.
- `repeated`: available only after supporting evidence from at least two distinct saved reports is linked.
- `challenged`: available only after at least one counterexample is linked.
- `retired`: user marks the observation as no longer useful.

Adding fresh evidence returns the item to `hypothesis` so the user explicitly reassesses it. Imported records that claim `repeated` or `challenged` without the required evidence are normalized back to `hypothesis`.

## Review timeline

The combined timeline joins recorded KO markers from saved reports with user-authored timestamp annotations. It sorts by saved-match date and in-match timestamp. This timeline is a review index; it does not reconstruct full match footage or infer what caused an event.

## Comparison semantics

Two-report comparison includes:

- Recorded report metrics and sample counts.
- Input-state share for each field only when that field was present in the report and sample count is available.
- Explicit mode, map, format and source-integrity context checks.
- Warnings for missing context, low sample coverage, duration mismatch and unverified source integrity.

A missing input field is not displayed as zero. Percentages describe stored input-state samples, not successful actions, player skill or improvement.

## Backup and restore

The opponent notebook has a separate JSON export/import from Match Vault. Imports validate shape, IDs, evidence records and references to local opponent labels; identical records are skipped and conflicting IDs block the merge. Existing records are never overwritten automatically. Match Vault reports must be backed up separately so that evidence links can resolve on another browser/device.
