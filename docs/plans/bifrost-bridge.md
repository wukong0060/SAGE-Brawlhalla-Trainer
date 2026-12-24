# Bifrost bridge — user-provided exports as inputs

> **Status in the remake: needs an ADR change for any importer; the hard line
> does not move.** Written against v17 (`legacy/v17-app`) on 24 Dec 2026; see
> [README.md](README.md).

## The hard line

SAGE cannot ship, launch, hook or be a plugin on Bifrost. Bifrost is a modified
client (an AS3 layer over the game or its own engine) and Bifrost's own README
warns that a modified client on official servers risks a ban. The rule that
Brawlhalla stays the authoritative runtime — no memory access, no injection, no
modified-client integration — does not change.

The shape the plan proposed instead: **the player uses Bifrost on its own
servers or offline, exports files, and SAGE reads the files** (read-only,
user-provided, attribution only). Files in, nothing executed.

## What Bifrost writes that could be read

| Bifrost output | Proposed SAGE input | Feeds | Provenance label |
| --- | --- | --- | --- |
| `replay-stats/<name>.json` (saved per played, watched and replay-analysed match: per-player damage curve over match time, strings, post-match summary) | new adapter → damage-curve / strings / attack-count schema | Replay review: damage curves and strings a `.replay` file cannot carry | `third-party client measured (Bifrost), user-provided` — never "SAGE-measured" |
| `replay-notes.json` + `replay-index.json` (KO timeline, notes, tags) | notebook annotation adapter | Match notebook attached to the player's own `.replay` | user-recorded, via Bifrost |
| Replay video export (AVI, fixed fps, chosen resolution) | AVI signature + bounded header probe | First footage source for the vision pipeline — better than hand capture: fixed fps, no dropped frames | `VIDEO_OBSERVATION`, Bifrost-exported |
| Frame-data log (text lines: move start, recovery end, combo name) | text import | Candidate move values for the mechanics DB at `community-referenced · low`, confirming what to measure — never the admitted value | candidate only |
| `client/symbols/*.json` (builds through 11.02.43) | not imported | Build-cadence hint only, not balance evidence | — |

None of this closes the five blocked intel rows on its own; it gives a real,
provenance-honest data channel for damage, strings and notes and a video source.

## Bifrost as a parity checklist

Its feature list was used as a concrete checklist for SAGE's own trainer:
saved states → position presets; dummy recording → `fg-dummy-script` multi-slot;
frame-data overlay + hitbox trail → frame meter + hitbox display on measured
records; input display → input history overlay; KO timeline/tags → notebook;
post-match stats → companion data. See
[file-hub-and-parity.md](file-hub-and-parity.md) and the Safe Bifrost table in
[client-plan.md](client-plan.md).

## Where it was going to sit

- **Track A Phase 1:** add `.avi` (RIFF/AVI) signature.
- **New sub-phase A1b / B1b — Bifrost importers:** stats-JSON adapter,
  notes/index adapter, AVI header probe, frame-data log parser — each
  fail-closed, with fixtures built from the real formats (bounded size, schema
  validation, provenance stamp).
- **Vision pipeline:** first test clip = a Bifrost replay export (fixed fps), so
  the extractor's frame indexing is calibrated before hand-recorded clips.
- **Spec doc:** `docs/BIFROST_INTEGRATION.md` documenting the exact file
  contract, provenance rules and what SAGE will not do.

## Where it stands in the remake

- The remake decodes no `.replay` files and extracts no video frames (ADR 0004),
  and opens no catalogued or blocked file types (ADR 0005). A stats-JSON or
  notes-JSON importer would be a new import path with its own provenance rules
  and tests, and needs an ADR change first.
- The AVI header probe and the frame-data log parser belong to the vision /
  mechanics track, which also needs that ADR change.
- The boundary stays as written: files in, nothing executed; no launching,
  hooking or bundling the client; no Brawlhalla assets.
