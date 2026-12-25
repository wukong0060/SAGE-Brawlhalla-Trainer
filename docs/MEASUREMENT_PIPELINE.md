# Measurement pipeline — signatures, header probe and the extractor prototype

> **Status:** first pieces built in `3.0.0-remake.13` under
> [ADR 0009](decisions/0009-user-provided-file-contracts.md). The extractor is a
> **prototype run by hand on synthetic PPM frames**; it has not seen a real
> capture, and damage OCR is a stub. Game replay decoding and video frame
> decoding stay closed (ADR 0004, ADR 0009).

The plan (`docs/plans/client-plan.md`, the five-step vision pipeline, and the
`docs/plans/file-hub-and-parity.md` file-inspection ideas) is split into small
stages. Each stage below says what exists now, where it lives and what it
refuses.

## Stage 0 — What is the file? (`fileSignatures.ts`)

`detectFileSignature(bytes)` classifies a file by its first bytes; it reads the
header only and never opens a parser for the file. 24 signatures are known:

| Disposition | Types | What Forge does |
| --- | --- | --- |
| `inspect-header` | AVI, WebP, WAV, PNG, JPEG, BMP, TIFF, MP4/MOV (`ftyp`), WebM/MKV, FLV, MPEG-TS (0x47 at 0 and 188), FLAC, Ogg, MP3 (`ID3` or `0xFF Ex`), SQLite, ZIP, gzip, PDF | Names the type in the Lab. Only AVI can be probed further. No media is decoded. |
| `refuse-run` | PE (`MZ`), ELF, Mach-O, WebAssembly, Python pickle, PEM private key | Named refusal: Forge never opens, runs or loads this kind of file. |

`classifyTextHead(head)` labels a text file as JSON, XML, FG notation, CSV, TSV
or plain text; `looksLikeText(bytes)` rejects bytes containing NUL or a high
share of control characters. `knownSignatures()` lists every rule; the tests
pin that the six `refuse-run` ids stay refused.

This is **not** the ADR 0005 registry: the registry in
`packages/content/data/file-types.json` still sets the capability level of
every extension for the Library and Replay viewer. The inspector only names
what a file is so the Lab can route or refuse it.

## Stage 1 — Video header fields (`bifrost.ts`, `probeAvi`)

`probeAvi(bytes)` accepts a user-picked AVI file (or its first bytes):

- checks `RIFF` and the `AVI ` form type;
- scans the first `MAX_PROBE_BYTES` (65,536 bytes) for the `avih` chunk and reads
  `dwMicroSecPerFrame`, `dwTotalFrames`, `dwWidth`, `dwHeight`;
- derives `fps` and `durationSeconds` (`null` when the header has no timing);
- returns `forge.fg-avi-probe.v1` with `kind: "avi"`, `fileBytes` and the
  provenance `video-observation (Bifrost-exported), user-provided`.

It fails closed on non-RIFF, non-AVI, missing `avih`, zero dimensions or a
truncated file. It does **not** decode frames, read audio or claim the codec
plays. Reading the header stays in the TypeScript core; the Python side never
opens a container.

## Stage 2 — Boxes in a single frame (`services/sidecar-python/extractor.py`)

`extractor.py` is the measurement-extractor prototype (`0.1.0-prototype`,
format `sage-forge-extractor` version 1). It is standard-library only, offline,
never started by the app or by `sidecar.py`, and reads **only** a binary PPM
(P6) path passed on the command line:

```sh
python services/sidecar-python/extractor.py --selftest
python services/sidecar-python/extractor.py --manifest
python services/sidecar-python/extractor.py --frame FILE.ppm
```

What it implements:

1. `parse_ppm` — P6 header and pixels, ≤ 8 MB, dimensions 1–4096, max value 255.
2. `colour_mask` — per-channel tolerance mask around a named colour.
3. `fit_boxes` — 4-neighbour connected components, bounding box per component
   with at least 12 pixels.
4. `extract` — boxes per named colour (`hitbox` red `(220, 60, 60)`, `player`
   blue `(60, 140, 220)`).
5. `track` — links the largest box between two consecutive frames by centroid
   (`dx`, `dy`).
6. `self_check(frame_n_boxes, frame_n1_boxes, damage_change)` — returns
   `linked` only when a box was seen at frame N, a non-zero damage change is
   known at frame N+1 and the box is still seen; otherwise one of
   `no-box-at-frame-n`, `no-damage-readout`, `no-damage-change`,
   `box-lost-after-hit`.

`--selftest` builds synthetic 64×48 PPM frames in memory and runs 8 checks
(header, red box fit, blue box fit, centroid tracking, the three self-check
outcomes and the OCR stub). No real frame is read by the self-test.

## Stage 3 — Damage readout (`read_damage_stub`)

**Not implemented.** Reading digits from a damage counter needs either a
labelled clip set or a vision dependency; both need the owner's approval first
(ADR 0009 item 5). `read_damage_stub()` returns nothing and
`--frame` reports `"damageReadout": null`. The self-check therefore reports
`no-damage-readout` unless a number is supplied by a caller.

## Stage 4 — Promotion into the mechanics database (`mechanics.ts`)

A measurement only becomes a mechanics value through
`applyMechanicsChange(record, change)`:

- the change must be `open`, target the record and be `training-mode-observed`;
- `testProcedure` must be a non-empty written procedure;
- the result must validate as an `FgMoveRecord`.

Bifrost frame logs (`parseBifrostFrameLog`) and the extractor prototype produce
candidates only; neither can write into `forgeModelMoveset()`. Every shipped
record stays `evidence: "model"` until an observation is actually recorded.

## What stays closed

- **Game replays** — `.bhreplay` / `.replay` are never opened or decoded
  (ADR 0004).
- **Video frame decoding** — reading PPM frames from disk is not decoding a
  video container. Extracting frames from MP4/WebM/MOV/MKV stays closed until a
  separate ADR or amendment authorises it, with a capture procedure, fixture
  plan and dependency decision.
- **Hitbox overlays and audio analysis** over game footage (ADR 0004).
- **Dependencies** — `opencv-python`, Pillow, numpy or any other package are
  not added. The sidecar folder remains standard-library only.
- **Auto-capture** — no screen recording, game hooks or process reads.

## What the owner needs to provide next

1. A real capture workflow decision (how frames would be produced and whether
   video frame extraction is authorised) and a labelled clip set for OCR.
2. An explicit approval if a vision dependency is wanted; otherwise OCR stays
   a stub or is done by hand through the training-mode observation procedure
   ([FORGE_SIMULATOR.md](FORGE_SIMULATOR.md)).
3. Synthetic fixtures with known damage values once OCR exists, so the
   frame-N-box / frame-N+1-damage-change self-check can be run end to end.
