# File hub and universal-training parity (Track A / Track B)

> **Status in the remake: legacy only. Not adopted.** Written against the v17
> application (`legacy/v17-app`), where `src/file-hub.js`, `contracts.js`,
> `codex-change-queue.js` and the Training Room simulator existed. In the remake
> the file-type registry is policy only (ADR 0005) and there is no file hub, no
> simulator and no combat mechanics database.

## The starting point

A pasted list of 120+ file extensions was triaged. The conclusion: file-type
breadth is not the constraint. The v17 file hub's own contract was
"content-first, nothing executed, nothing trusted by extension", so every opened
type is a parser, a size/depth bound, fail-closed tests and a workflow that
consumes it. A 120-extension picker is not a feature.

Triage of the twelve sections of that list (abridged):

| Section | Verdict |
| --- | --- |
| Replay / data | Keep json, bin, log, `.replay`. Skip protobuf, msgpack, xml, cap, trace, mcap, rpl. `.pcap` — no: network traffic capture is not a SAGE data source (privacy). |
| Video / visual | The vision-pipeline inputs: mp4/webm/mkv/mov already inspectable; add avi (Bifrost's export), bmp/tiff frame formats. Skip exr, flv, ts. |
| Audio | Already inspectable (wav/flac/ogg/mp3). Skip aiff, cue. |
| Reports | json, csv, md, html, svg, pdf. Skip rst, tex, rmd, geojson. |
| ML models | **No types until an ML stack exists**; hard-refuse pickle-based formats (`.pkl`, `.pickle`, `.pt`, `.h5`) — loading them is arbitrary code execution. If a dataset ever lands: jsonl/csv only. |
| Training plans | Internal versioned JSON schemas in existing stores; `.plan/.flow/.graphml/.profile` are not external formats. |
| Databases | No sqlite/parquet/orc/mdb/pickle — that is a storage migration; the analytics path is csv/tsv/jsonl import. |
| Engine / scripts | **Never open or execute** dll/so/wasm/exe/app/bat/sh/ps1/js/py from the file hub. |
| UI | Source files, not runtime data. No qml/blend. |
| Security | `.sig`/`.hash` bundle verification — yes. `.pem/.key/.cert` — never import or store keys. `.enc/.aes` — no. |
| Networking | Same as pcap — no. |
| Simulation / hitbox | `.hitbox/.hurtbox/.phys/.collider/.sim/.mesh` are not real external formats; measured mechanics records and scenario states are versioned JSON schemas. |

Small additions proposed at the time: avi + bmp/tiff signatures; inspect-and-refuse
families for executables, scripts and pickle containers (recognise by signature,
refuse with a reason); JSONL as a streaming dataset/log kind; bundle hash
verification on import. Everything else enters only when a workflow needs it and
a producer makes it.

## Track A — three-status registry (phases 0–5)

**The design decision that makes a broad list safe: a three-status registry.**
`parse` (opened and staged by a workflow), `inspect` (recognised by signature,
metadata shown, content never opened), `refuse` (recognised and refused with a
stated reason). Executables, scripts, pickle containers and key material are
recognised but never read past the signature; nothing is executed.

- **Phase 0 — type registry refactor.** Turn the hard-coded signature table into
  a data module: per type — id, family, container, magic bytes + mask or text
  sniff, extension hints, status, reason text. Tests pin the invariants: no
  `parse` status without a parser and a named consumer; `refuse` entries can
  never reach a parser; extension is never the deciding factor. Existing
  families covered by migration tests first.
- **Phase 1 — binary container signatures (inspect).** Magic detection for the
  binary list: avi, flv, mpeg-ts, bmp, tiff, exr, ico, ttf, otf, blend, aiff,
  sqlite, parquet, feather, orc, arrow, hdf5, npy/npz, onnx, tfrecord (weak
  heuristic), mcap, pcap/pcapng; PE (exe/dll), ELF (so), wasm, Mach-O; pickle
  protocol headers; PEM (`-----BEGIN`). Types with no magic get text/hex
  heuristics or an honest "unidentified container" — never a guessed label.
- **Phase 2 — text/structured kinds (parse-lite or inspect).** Content-sniffed
  additions on the text path: xml, yaml/yml, toml, ini/cfg, jsonl, tsv, rst,
  tex, rmd, graphml, geojson, svg, html, cue, pem/sig/hash text, script headers.
  Real parsers only where trivial and bounded (JSONL and TSV join csv/json as
  staged imports); the rest inspect-only; script types carry `refuse`.
- **Phase 3 — workflow-backed deep opens.** Only where the pipeline consumes
  the file: avi + mp4/webm/mkv/mov header probe (duration/fps/tracks without
  full decode) for the vision pipeline; png/jpeg/webp/bmp/tiff dimension probe;
  wav/flac/ogg/mp3 header probe. Each a bounded header read, never a full
  decode. SQLite/parquet stay inspect-only.
- **Phase 4 — refusal tier + internal schemas.** Executables/libraries/scripts/
  pickles/keys get an explicit refusal card ("recognised as X — not opened
  because Y"). The "custom" simulation types (.hitbox/.hurtbox/.phys/.collider/
  .mesh/.sim/.plan/.flow/.profile/.heatmap) are registered as **internal JSON
  schemas** with validators — real SAGE artifacts for the mechanics/sim work,
  not magic-byte formats.
- **Phase 5 — UI, docs, gates.** Inspector panel shows family, container,
  status, reason and an extension-mismatch warning; searchable. A documented
  matrix (status per extension) added to the docs; tests, e2e, build and perf
  budget on the owner's host.

Sizing recorded at the time: phases 0–2 are the bulk (registry + ~120 entries +
fixtures); 3–4 are small; 5 is polish. The `.pem/.key/.cert` entries say
"detected, never imported".

## Track B — universal training model (Tekken 8 / SF6-style)

Tekken 8 and SF6 training modes are built around a second set of artifacts:
frame-advantage meters, combo trials in numpad notation, multi-slot dummy
record/playback, block/counter/punish-counter conditions. That is a universal
fighting-game training model to run alongside Track A.

**B0 · Schemas + notation** (versioned JSON schemas under `forge.fg-*.v1`):

- `fg-move-record` — superset of the Brawlhalla mechanics record: startup /
  active / recovery, advantage on hit and on block, hitstop, damage + chip,
  damage scaling, guard type (high/low/mid/overhead), cancel windows,
  invulnerability/armor frames, juggle state, counter/punish-counter flags.
  Brawlhalla's hitbox record is a subset (extra geometry fields), so one model
  serves both games' training vocabularies.
- `fg-frame-meter` — per-frame advantage capture.
- `fg-trial` — combo trials and sample combos: numpad notation steps, start
  state, conditions, success criteria.
- `fg-dummy-script` — dummy behaviour and recording slots (block all / block
  after first hit / random guard, stand/crouch, reversal, delay, counter-hit
  and punish-counter toggles, multi-slot record/playback).
- `fg-input-sequence` + a **numpad notation parser** (`236P`, `623HP`,
  `5LP~2MK>236K`, `66` dash, `>` chain, `~` delay) with property tests.
- `fg-drill-pack` — punish, whiff-punish, anti-air, block-string, hit-confirm,
  reversal-timing drills.
- `fg-opponent-profile` — ghost/tendency profile (Tekken 8 Ghost-style),
  extending the existing opponent-profile store.

**B1 · File hub additions from the FGC ecosystem** (Track A registry):

- `fg-notation` text kind — parsed via the numpad parser.
- Frame-data and trial imports: JSON, CSV, TSV (spreadsheets are how Tekken
  frame data circulates); `.xlsx` stays inspect-only (zip container) with a
  "convert sheet to CSV" note unless a bounded zip+xml reader is approved.
- Inspect-only: TAS/emulator movie formats (`.fm2`, `.bk2`, `.dtm`, `.m64`,
  `.tas`) — other emulators' input logs, recognised and never executed;
  leverless/arcade controller configs (JSON, input-layout metadata).
- Replay share codes (CFN-style text codes) — text kind, no fetch.

**B2 · Trainer feature parity** (the consumers of those files), in build order:

1. Frame meter + advantage on hit/block (needs hitstop + guard types in the sim
   core).
2. Dummy guard behaviours (block all / after first hit / random) and counter /
   punish-counter flags.
3. Multi-slot dummy record/playback.
4. Combo trial runner over `fg-trial` + the notation parser; save states /
   position presets per drill.
5. Input history overlay and replay-with-frame-data in the replay viewer.

**Honesty rule recorded with Track B:** Tekken/SF move values enter only as
user-recorded or community-sourced with provenance chips — there is no official
frame-data feed for those games in the plan either, and the schema prints that.

## Where it stands in the remake

- **Track A** is legacy: the remake has no file hub and no inspector. Its
  registry (`packages/content/data/file-types.json`, 113 types) is policy only —
  `import-export` 1, `export` 3, `viewer` 4, `filename-only` 3, `catalogued` 81,
  `blocked` 21 (ADR 0005). No code path opens a file because it is listed.
- **Track B** has no home in the remake: there is no simulator, no dummy, no
  trial runner. Building it would be a new subsystem (ADR first) and would
  re-open the content-policy question of combo lessons and frame claims.
- The durable ideas worth keeping: registry entries carry a status and a
  reason; extension is never the deciding factor; refused types never reach a
  parser; capability pages are generated from the registry, not written by hand.
