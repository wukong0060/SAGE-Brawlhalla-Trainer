# File-signature inspection page

> Generated from `packages/content/data/file-signatures.json` by `scripts/write-signatures-doc.mjs`.
> Do not edit this page by hand: change the table and run the script.
> `packages/content/test/content.test.ts` fails when this page and the table disagree.

Forge's Lab file-signature inspector matches the leading bytes of a file **the player picks** against **40 signatures in 10 families**. A signature says what a file claims to be and nothing more: it does not prove the file is well formed, safe or complete, and the file extension is a hint that never decides a match. The table is policy, not a loader — no code path opens a file because it is listed, and matching a signature does not change any level in the [file-type registry](file-types.md). See [ADR 0010](decisions/0010-signature-inspection-and-share-formats.md) and the [content policy](content-policy.md).

## Summary

| Disposition | What Forge does | Count |
| --- | --- | --- |
| Inspect header (`inspect-header`) | The header fields may be read from the bytes already in memory; payloads are never decoded, imported or stored. | 34 |
| Refuse, never run (`refuse-run`) | Named and declined: never opened, parsed, executed, loaded or stored. | 6 |

Refused by name (6): `pem`, `pe`, `elf`, `macho`, `wasm`, `pickle`.

## Policy

| Field | Value |
| --- | --- |
| Origin | Forge-authored file-signature inspection table (ADR 0010) |
| Status | authored (Forge-authored, not retrieved from anywhere) |
| Patch scope | Product policy, patch-independent. Signatures are fixed by the formats themselves, not by any game patch. |
| Evidence | Magic bytes, container framing and text heuristics from the public format specifications for each listed type. Tests pin the invariants of this table (unique ids, known family, non-empty match clauses, a reason on every row). |
| Confidence | high |
| Limitations | A signature says what a file claims to be, from its first bytes or first lines, and nothing more. It does not prove the file is well-formed, safe or complete; extensions are hints and never decide a match; formats without magic bytes (e.g. ONNX protobuf) are not guessed. The Lab reads headers of inspect-header types only and never opens, runs or stores a refused type. |
| Retrieved at | never — authored for Forge |

## By family

### Video

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `avi` | AVI video | RIFF | `RIFF….AVI ` | .avi | `inspect-header` | Header fields may be read (dimensions, frame count, frame rate); frames are never decoded. |
| `mp4` | MP4 / MOV video | ISO-BMFF | `….ftyp` | .mp4, .mov, .m4v, .m4a | `inspect-header` | Header fields (brand, duration, track dimensions) may be read when the movie header is inside the bytes read; frames are never decoded. |
| `webm` | WebM / Matroska video | Matroska / EBML | `1A 45 DF A3` | .webm, .mkv | `inspect-header` | Header fields (duration, track dimensions, codec id) may be read; frames are never decoded. |
| `flv` | FLV video | FLV | `FLV\x01` | .flv | `inspect-header` | Header fields (audio/video flags, dimensions from the first metadata tag) may be read; frames are never decoded. |
| `mpeg-ts` | MPEG transport stream | MPEG-TS | `47 … 47 (188-byte sync)` | .ts, .m2ts, .mts | `inspect-header` | Named by its sync bytes; nothing is decoded, imported or stored. |

### Image

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `webp` | WebP image | RIFF | `RIFF….WEBP` | .webp | `inspect-header` | Header fields (dimensions) may be read; pixel data is never decoded. |
| `png` | PNG image | raw | `89 50 4E 47 0D 0A 1A 0A` | .png | `inspect-header` | Header fields (dimensions, bit depth, colour type) may be read; pixel data is never decoded. |
| `jpeg` | JPEG image | raw | `FF D8 FF` | .jpg, .jpeg, .jpe | `inspect-header` | Header fields (dimensions, components) may be read; pixel data is never decoded. |
| `bmp` | Windows bitmap | raw | `BM` | .bmp, .dib | `inspect-header` | Header fields (dimensions, bits per pixel) may be read; pixel data is never decoded. |
| `tiff` | TIFF image | raw | `II*\0 / MM\0*` | .tif, .tiff | `inspect-header` | Header fields (dimensions) may be read; pixel data is never decoded. |
| `exr` | OpenEXR image | raw | `76 2F 31 01` | .exr | `inspect-header` | Named by its signature; nothing is decoded, imported or stored. |
| `ico` | Windows icon | raw | `00 00 01 00` | .ico | `inspect-header` | Named by its signature; nothing is decoded, imported or stored. |

### Audio

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `wav` | WAV audio | RIFF | `RIFF….WAVE` | .wav | `inspect-header` | Header fields (channels, sample rate, duration in the header) may be read; samples are never decoded. |
| `aiff` | AIFF audio | IFF | `FORM….AIFF / AIFC` | .aif, .aiff, .aifc | `inspect-header` | Named by its signature; nothing is decoded, imported or stored. |
| `flac` | FLAC audio | raw | `fLaC` | .flac | `inspect-header` | Header fields (sample rate, channels, bit depth, total samples) may be read; samples are never decoded. |
| `ogg` | Ogg audio | Ogg | `OggS` | .ogg, .oga, .opus | `inspect-header` | Header fields (codec, channels, sample rate) may be read from the first page; packets are never decoded. |
| `mp3` | MP3 audio | raw | `ID3 / FF Ex` | .mp3 | `inspect-header` | Header fields (version, layer, bitrate, sample rate, channel mode) may be read; audio frames are never decoded and duration is not estimated. |

### Data

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `sqlite` | SQLite database | SQLite | `SQLite format 3` | .sqlite, .sqlite3, .db | `inspect-header` | Named by its signature; the database is never opened or queried. |
| `parquet` | Apache Parquet | raw | `PAR1` | .parquet | `inspect-header` | Named by its signature; the file is never read as a dataset. |
| `feather` | Apache Feather (Arrow IPC v1) | raw | `FEA1` | .feather | `inspect-header` | Named by its signature; the file is never read as a dataset. |
| `arrow` | Apache Arrow IPC | Arrow IPC | `ARROW1` | .arrow, .arrows | `inspect-header` | Named by its signature; the file is never read as a dataset. |
| `orc` | Apache ORC | raw | `ORC` | .orc | `inspect-header` | Named by its signature; the file is never read as a dataset. |
| `hdf5` | HDF5 data | HDF5 | `89 48 44 46 0D 0A 1A 0A` | .h5, .hdf5, .hdf | `inspect-header` | Named by its signature; the file is never read as a dataset. |
| `npy` | NumPy array | raw | `93 NUMPY` | .npy | `inspect-header` | Named by its signature; the array is never loaded. |
| `mcap` | MCAP log | MCAP | `89 MCAP0` | .mcap | `inspect-header` | Named by its signature; the log is never read. |
| `pcap` | pcap packet capture | pcap | `D4 C3 B2 A1 / A1 B2 C3 D4` | .pcap, .cap | `inspect-header` | Named by its signature; packet captures can hold network traffic and are never parsed, imported or stored. |
| `pcapng` | pcapng packet capture | pcapng | `0A 0D 0D 0A` | .pcapng | `inspect-header` | Named by its signature; packet captures can hold network traffic and are never parsed, imported or stored. |
| `tfrecord` | TFRecord (weak heuristic) | TFRecord | `length + masked CRC32C` | .tfrecord | `inspect-header` | Heuristic only: the first record's length and masked CRC32C agree. It may be a false positive; nothing is read. |
| `blend` | Blender file | raw | `BLENDER` | .blend | `inspect-header` | Named by its signature; nothing is loaded. |

### Font

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `ttf` | TrueType font | sfnt | `00 01 00 00 00` | .ttf | `inspect-header` | Named by its signature; the font is never loaded or installed. |
| `otf` | OpenType font | sfnt | `OTTO` | .otf | `inspect-header` | Named by its signature; the font is never loaded or installed. |

### Document

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `pdf` | PDF document | raw | `%PDF-` | .pdf | `inspect-header` | Named by its signature; nothing is decoded, imported or stored. |

### Archive

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `zip` | ZIP archive | ZIP | `PK\x03\x04` | .zip, .xlsx, .docx, .pptx, .npz, .jar, .apk | `inspect-header` | Named by its signature; the archive is never unpacked, imported or stored. |
| `gzip` | gzip archive | gzip | `1F 8B` | .gz, .tgz | `inspect-header` | Named by its signature; the archive is never unpacked, imported or stored. |

### Key material

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `pem` | PEM key or certificate | PEM | `-----BEGIN ` | .pem, .crt, .cer, .key, .pub, .sig | `refuse-run` | Recognised as key or certificate material — never opened, imported or stored. |

### Executable / code

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
| `pe` | Windows executable or library | PE | `MZ` | .exe, .dll, .sys, .cpl, .scr | `refuse-run` | Recognised as a Windows executable or library — never opened, loaded or run. |
| `elf` | ELF executable or library | ELF | `7F ELF` | .so, .elf, .o | `refuse-run` | Recognised as an ELF executable or library — never opened, loaded or run. |
| `macho` | Mach-O executable | Mach-O | `FE ED FA CE / CF` | .dylib, .bundle, .macho | `refuse-run` | Recognised as a Mach-O executable — never opened, loaded or run. |
| `wasm` | WebAssembly module | wasm | `00 61 73 6D` | .wasm | `refuse-run` | Recognised as a WebAssembly module — never opened, instantiated or run. |
| `pickle` | Python pickle data | pickle | `80 02–05` | .pkl, .pickle | `refuse-run` | Recognised as a Python pickle (protocol 2–5) — pickles can execute code on load, so it is never opened or loaded. |

### Text

| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |
| --- | --- | --- | --- | --- | --- | --- |
