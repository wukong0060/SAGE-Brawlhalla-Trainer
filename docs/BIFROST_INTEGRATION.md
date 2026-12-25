# Bifrost integration — user-provided exports, read on-device

> **Status:** built in `3.0.0-remake.13` under
> [ADR 0009](decisions/0009-user-provided-file-contracts.md); the signature
> table and header probes were widened in `3.0.0-remake.14` under
> [ADR 0010](decisions/0010-signature-inspection-and-share-formats.md). The
> importer tests run on **synthetic** JSON, not on a real Bifrost export.
> **Hard line:** Forge never ships, installs, launches, hooks or plugs into
> Bifrost or the game. It only reads files the player exports and picks in the
> Lab.

## What Forge reads

Open **Lab → Read an exported file** and pick a file (≤ 2 MB in the picker;
the core importer itself is bounded to `MAX_IMPORT_BYTES` = 1,000,000 bytes).
The file is read in the browser through `file.arrayBuffer()`; nothing is
uploaded, saved or executed.

| File you pick | Reader in `packages/core/src/bifrost.ts` | Result shown | Provenance stamped |
| --- | --- | --- | --- |
| `replay-stats/<name>.json` | `parseBifrostStats` | `forge.fg-bifrost-stats.v1`: match id, players with damage curve (`t`, `damage`), strings (`t`, `hits`, `damage`), `attackCount`, optional summary | `third-party client measured (Bifrost), user-provided` |
| `replay-notes.json` (+ optional index) | `parseBifrostNotesIndex` | `forge.fg-bifrost-annotations.v1`: notes (`t`, `text`, `tags`), KO markers (`t`, `player`), tags, match id | `user-recorded, via Bifrost` |
| Frame-data log (`.log`, `.txt`) | `parseBifrostFrameLog` | `forge.fg-bifrost-framelog.v1`: one entry per line (`time`, `kind`, `name`), **each `admitted: false`, evidence `community-referenced`, confidence `low`** | `community-referenced · low` |
| Exported `.avi` | `probeAvi` | `forge.fg-avi-probe.v1`: `width`, `height`, `totalFrames`, `microSecPerFrame`, `fps`, `durationSeconds` (null when absent), `fileBytes` | `video-observation (Bifrost-exported), user-provided` |
| Notation text (e.g. `236P`) | `parseNumpad` (in `fg.ts`) | Parsed steps; nothing is stored | — |
| Any other file | `detectFileSignature` (in `fileSignatures.ts`) | Name of the detected type, or a named refusal for executables, plugins, pickles and PEM files | — |

JSON that is neither a stats export nor a notes file comes back as errors, not
as a guess. A JSON notes file placed in the picker is parsed by the stats
adapter first and then by the notes adapter; whichever validates is reported.

## Format fields

All three formats are versioned (`format`, `version: 1`) and returned through
one result type, `{ ok: true, value } | { ok: false, errors }` — the importer
never throws and never partially accepts.

- **Stats** — `players[].name` (string), `damageCurve[]` (`t ≥ 0`, `damage` in
  0–999), `strings[]` (`t`, `hits`, `damage` non-negative), `attackCount`
  (non-negative number or `null`). Unknown extra fields are ignored; a missing
  `matchId`, `summary` or `attackCount` is `null`. Empty `players` fails.
- **Notes and index** — `notes[]` (`t ≥ 0`, `text`, optional `tags`; non-string
  tags are dropped), optional `kos[]` (`t`, optional `player`), optional
  top-level `tags`. The index argument is optional; a malformed index fails the
  whole import.
- **Frame log** — lines `time kind name`, `#` starts a comment, CRLF or LF.
  Known kinds: `move-start`, `recovery-end`, `combo`. Malformed lines are
  reported with their line number and fail the import.

The exact types are in `packages/core/src/bifrost.ts`; the tests in
`packages/core/test/bifrost.test.ts` pin the shapes and the failure cases.

## What the frame log can and cannot do

A frame log is the highest-risk input because it looks like frame data. Forge
treats every line as a **candidate only**:

- `parseBifrostFrameLog` marks every entry `admitted: false`, evidence
  `community-referenced`, confidence `low`, and adds the note *"Candidates only:
  …"*.
- The mechanics change queue (`applyMechanicsChange` in
  `packages/core/src/mechanics.ts`, see [FORGE_SIMULATOR.md](FORGE_SIMULATOR.md))
  refuses any change whose evidence is not `training-mode-observed` with a
  written `testProcedure`. A frame-log line cannot be promoted by the queue.
- The Lab shows the entries and counts; it does not write them into the
  mechanics database.

## What Forge does not do

- It does not ship, install, download, launch, attach to, hook or inject into
  Bifrost, the game or any process.
- It does not import `client/symbols/*.json`, Bifrost configuration, source or
  any other file the plan mentioned; only the four export shapes above.
- It does not fetch anything from the network (ADR 0003).
- It does not save imported content to `localStorage`; the reader output lives
  in the Lab component's memory until the view is left.
- It does not decode `.bhreplay` / `.replay` (ADR 0004) or extract frames from
  video (ADR 0004, ADR 0009).

## Still needed before real imports are claimed

A real Bifrost export (stats JSON, notes file, frame log, AVI) from the owner's
own recording is needed to confirm the field names and shapes against a real
file. Until then the importers are tested against synthetic fixtures only, and
this page says so.
