# 0009 — User-provided file contracts: Bifrost imports, header probing, signatures and an offline extractor prototype

- **Status:** Superseded by [ADR 0015](0015-analysis-pipeline-and-evidence.md) (2026-12-25) — kept as history; the offline importers and the never-execute rule carry over.
- **Date:** 2026-12-25
- **Code:** `packages/core/src/bifrost.ts`, `packages/core/src/fileSignatures.ts`, `apps/web/src/features/Lab.tsx` (file reader), `services/sidecar-python/extractor.py`, `services/sidecar-python/sidecar.py` (manifest), `packages/core/test/{bifrost,fileSignatures}.test.ts`
- **Amends:** ADR 0004 (items 8–9 scope), ADR 0005 (item 3 consumer list), ADR 0006 (item 7 pattern and not-allowed list) — each only as stated below
- **Builds on:** `docs/plans/bifrost-bridge.md`, `docs/plans/file-hub-and-parity.md`, `docs/BIFROST_INTEGRATION.md`

## Context

Three plans from the archive needed a boundary before any code could exist: the
Bifrost bridge (import exports a third-party client produces), the file-hub
parity work (recognise a file's real type from its bytes, probe video timing
without decoding), and the measurement pipeline (find boxes and damage changes
in frames). ADR 0004 refused frame extraction, hitbox overlays and audio
analysis; ADR 0005 kept catalogued and blocked formats closed; ADR 0006 kept the
Python sidecar a not-started stub. This ADR records the narrow opening that lets
the first, offline, user-driven pieces exist while those hard lines stay.

## Decision

1. **Everything is user-provided and read locally.** The only way any of these
   readers see bytes is a file the player picks themselves in the Lab. Forge
   never downloads, records, watches a folder, launches or attaches to Bifrost
   or the game. Nothing leaves the device; no network request is added.
2. **Bifrost importers are fail-closed and provenance-stamped.** `bifrost.ts`
   parses three shapes, all bounded to `MAX_IMPORT_BYTES` (1,000,000 bytes) and
   returning a typed `{ ok: true, value } | { ok: false, errors }` result:
   - **Stats** (`parseBifrostStats`) → `forge.fg-bifrost-stats.v1` with
     `provenance: "third-party client measured (Bifrost), user-provided"`.
     Unknown extra fields are ignored; a missing `matchId`, `summary` or
     `attackCount` becomes `null`; bad shapes, negative times, damage outside
     0–999 or a negative `attackCount` fail with errors.
   - **Notes and index** (`parseBifrostNotesIndex`) → merged into one
     `forge.fg-bifrost-annotations.v1` record with
     `provenance: "user-recorded, via Bifrost"`. The index is optional.
   - **Frame log** (`parseBifrostFrameLog`) → `forge.fg-bifrost-framelog.v1`.
     Every entry is a candidate only: `admitted: false`,
     `evidence: "community-referenced"`, `confidence: "low"`. The parser never
     admits a value into the mechanics database, and ADR 0008's change queue
     refuses community-referenced changes by construction.
   - Nothing here imports `client/symbols/*.json`, Bifrost settings or Bifrost
     source; Forge does not hook or inject into Bifrost.
3. **The file-signature inspector classifies headers only.** `fileSignatures.ts`
   recognises 24 signatures from magic bytes (media containers, SQLite, ZIP,
   gzip, PDF as `inspect-header`; PEM, PE, ELF, Mach-O, WebAssembly and pickle
   as `refuse-run`) and classifies text heads as JSON, XML, FG notation, CSV,
   TSV or plain text. `refuse-run` files are named and declined — never opened,
   parsed, executed, loaded or stored. This is a Lab-side reader; the ADR 0005
   registry levels for those extensions are **not** changed by this ADR, and
   the registry's capability semantics still govern the Library and Replay
   viewer.
4. **The AVI header probe reads a header, not frames.** `probeAvi(bytes)`
   checks `RIFF`/`AVI `, scans the first `MAX_PROBE_BYTES` (65,536 bytes) for the
   `avih` chunk and returns dimensions, `microSecPerFrame`, `totalFrames`, `fps`
   and `durationSeconds` (`null` when absent) as `forge.fg-avi-probe.v1` with
   `provenance: "video-observation (Bifrost-exported), user-provided"`. It
   decodes no video or audio, returns no frame data and extracts no frames.
   Reading the header stays in the TypeScript core; the Python side does not
   read containers.
5. **The measurement extractor is an offline, stdlib-only, by-hand prototype.**
   `services/sidecar-python/extractor.py` (`0.1.0-prototype`) reads only a
   binary PPM (P6) path passed on the command line, performs colour-mask
   segmentation, connected-component rectangle fitting, largest-box centroid
   tracking and the frame-N-box / frame-N+1-damage-change self-check over
   **synthetic** frames (its `--selftest` builds 64×48 PPM frames in memory).
   - It is never started by the app or by `sidecar.py`, makes no network
     request and imports nothing outside the standard library.
   - **Damage-readout OCR is a stub** (`read_damage_stub` returns nothing).
   - **No dependency is added.** `opencv-python`, Pillow, numpy or any other
     package would need a written proposal and owner approval first.
   - **Extracting frames from real video remains closed.** Reading PPM frames
     from disk is not the same as decoding a video container; the latter still
     needs a separate proposal (capture procedure, labelled data, dependency
     and fixture plan) and is not authorised here.
6. **`.replay` / `.bhreplay` decoding stays closed.** ADR 0004 is unchanged on
   game replays: they stay `filename-only`, referenced by name, never opened.
   Nothing in this ADR permits a `catalogued` or `blocked` format to be opened.

## Consequences

- The Lab can read a Bifrost export, a framelog, a notation file or probe a
  video header the player picks, with every result labelled by provenance and
  every refusal explained.
- Measured data enters the mechanics database only through a queued change with
  a written procedure (ADR 0008); Bifrost frame logs can suggest candidates but
  never become facts.
- A future real extractor — OCR, video frame decoding, an approved dependency —
  is a new ADR that states which clause of item 5 it replaces; the manifest in
  `sidecar.py` names this ADR as the current contract.

## What this does not claim

- A Bifrost stats export is what the third-party client measured, not an
  official Brawlhalla record; no Bifrost export has been parsed against a real
  file in this change (tests use synthetic JSON).
- Header probing verifies timing fields, not playable codecs or video content.
- The extractor prototype has only been run on synthetic PPM frames; it has
  not seen a real capture and does not read damage digits.
