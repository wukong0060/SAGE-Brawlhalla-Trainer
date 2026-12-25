# File-type capability page

> Generated from `packages/content/data/file-types.json` by `scripts/write-file-types-doc.mjs`.
> Do not edit this page by hand: change the registry and run the script.
> `packages/content/test/content.test.ts` fails when this page and the registry disagree.

Forge's file-type registry lists **114 extensions in 12 categories**. Listing is not support: each row states what this build actually does with that format. The registry is policy, not a loader — no code path opens a file because it is listed. See [ADR 0005](decisions/0005-file-type-registry-and-exports.md) and the [content policy](content-policy.md).

## Summary

| Support | What Forge does | Count |
| --- | --- | --- |
| Import & export (`import-export`) | Forge reads and writes it (only Forge’s own JSON backup format). | 1 |
| Export only (`export`) | Forge writes it as a download; it is never imported back. | 4 |
| Plays in viewer (`viewer`) | Played on-device in the Replay viewer and My Gameplay by the built-in media player when the codec is supported; My Gameplay validates the file bytes first. | 4 |
| Name only (`filename-only`) | Stored in a replay note by file name; the file is never opened. | 3 |
| Catalogued (`catalogued`) | Reference only; never opened, parsed, run, stored or written. | 81 |
| Blocked (`blocked`) | Refused by design. | 21 |

## By category

### Replay & gameplay data

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.bin` | Binary blob | Catalogued | Opaque binary; Forge does not parse it. |
| `.bhreplay` | Brawlhalla replay | Name only | You can type the file name into a replay note to find it later; Forge never opens or decodes it. |
| `.replay` | Replay file | Name only | Name only, like .bhreplay: replay notes reference the file, Forge never opens or decodes it. |
| `.rpl` | Replay file (other games) | Name only | Name only: kept as a reference in replay notes, never opened. |
| `.protobuf` | Protocol Buffers message | Catalogued | Not decoded; no schema is bundled. |
| `.msgpack` | MessagePack data | Catalogued | Not decoded. |
| `.xml` | XML document | Catalogued | Forge does not import or export XML. |
| `.log` | Plain-text log | Catalogued | Not imported; notes are typed by you. |
| `.cap` | Captured input stream | Catalogued | Input capture; Forge records no inputs and never reads one. |
| `.trace` | Event trace | Catalogued | Not imported or exported. |
| `.dat` | Generic binary data | Catalogued | Opaque binary; not parsed. |
| `.mcap` | Multi-capture container | Catalogued | Not parsed. |

### Video & frame capture

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.mp4` | MP4 video | Plays in viewer | Plays on-device in the Replay viewer and My Gameplay with the built-in media player; My Gameplay validates the bytes first and saves only the base name and header facts. H.264/AAC is the safest codec choice. The file is never uploaded or stored. |
| `.webm` | WebM video | Plays in viewer | Plays on-device in the Replay viewer and My Gameplay (VP8/VP9/AV1 with Vorbis or Opus); My Gameplay validates the bytes first and saves only the base name and header facts. The file is never uploaded or stored. |
| `.mkv` | Matroska video | Plays in viewer | Plays in the Replay viewer and My Gameplay only when the built-in media player supports the Matroska codec (often VP9/Opus); H.264 in MKV usually fails, and the player then says so. |
| `.mov` | QuickTime video | Plays in viewer | Plays in the Replay viewer and My Gameplay only when the built-in media player supports the QuickTime codec (often H.264/AAC on one platform and not another). |
| `.avi` | AVI video | Catalogued | Forge does not open videos or extract frames. |
| `.flv` | Flash video | Catalogued | Not opened; no scrubbing or frame extraction. |
| `.ts` | MPEG transport stream | Catalogued | Not opened or parsed. |
| `.bmp` | Bitmap image | Catalogued | Forge does not import images or frames. |
| `.tiff` | TIFF image | Catalogued | Not imported. |
| `.exr` | OpenEXR HDR frame | Catalogued | Not imported; no HDR frame pipeline. |
| `.apng` | Animated PNG | Catalogued | Not opened; Forge exports no highlights. |
| `.heatmap` | Heatmap data | Catalogued | Forge records no positional data and draws no heatmaps. |

### Audio & timing

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.wav` | WAV audio | Catalogued | Forge does not open audio or detect hit sounds. |
| `.flac` | FLAC audio | Catalogued | Not opened or analysed. |
| `.mp3` | MP3 audio | Catalogued | Not opened or analysed. |
| `.ogg` | Ogg audio | Catalogued | Not opened or analysed. |
| `.aiff` | AIFF audio | Catalogued | Not opened or analysed. |
| `.cue` | Cue / timing markers | Catalogued | Not imported; replay markers are stored as seconds inside your saved state. |

### Reports & analysis

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.json` | JSON data | Import & export | Forge's own JSON files only: the backup (sage-forge-backup-*.json) and the replay-note sidecar and notes bundle (.forge.json) from Review. Any other JSON is rejected on import. |
| `.csv` | CSV table | Export only | Forge exports the drill log, ranked sets, event debriefs, reminders, goals and filtered tracker tables as CSV. CSV is not imported. |
| `.md` | Markdown document | Export only | Forge exports an analysis report as Markdown. Markdown is not imported. |
| `.jsonl` | JSON Lines log | Export only | Forge exports every log record as one JSON object per line. Not imported. |
| `.ics` | iCalendar file | Export only | Forge exports planned days and reminders as an .ics calendar file (no alarms). Export only; nothing is imported or synced back. |
| `.yaml` | YAML document | Catalogued | Not imported or exported; content bundles are compiled into the app. |
| `.xlsx` | Excel workbook | Catalogued | Not read or written. Use the CSV exports instead. |
| `.pdf` | PDF document | Catalogued | Forge does not generate PDFs; print the Markdown report from another app if needed. |
| `.html` | HTML document | Catalogued | Forge does not export or render HTML files. |
| `.rst` | reStructuredText | Catalogued | Not exported. |
| `.tex` | LaTeX source | Catalogued | Not exported. |
| `.rmd` | R Markdown | Catalogued | Not exported. |
| `.svg` | SVG vector diagram | Catalogued | Forge does not export SVG diagrams. |
| `.geojson` | GeoJSON spatial data | Catalogued | Forge records no spatial or movement-path data. |

### Ghost AI & ML

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.pt` | PyTorch checkpoint | Catalogued | No ML runtime is bundled; ghost AI does not exist in this build. |
| `.onnx` | ONNX model | Catalogued | No model runtime is bundled; never loaded. |
| `.h5` | HDF5 data | Catalogued | No HDF5 reader is bundled; never loaded. |
| `.hdf5` | HDF5 data | Catalogued | No HDF5 reader is bundled; never loaded. |
| `.pkl` | Python pickle | Blocked | Pickle files can run arbitrary code when loaded. Forge never opens them. |
| `.pickle` | Python pickle | Blocked | Pickle files can run arbitrary code when loaded. Forge never opens them. |
| `.npy` | NumPy array | Catalogued | No array runtime is bundled; never loaded. |
| `.npz` | NumPy archive | Catalogued | No array runtime is bundled; never loaded. |
| `.tfrecord` | TensorFlow record | Catalogued | No TensorFlow runtime is bundled; never loaded. |
| `.ckpt` | Model checkpoint | Catalogued | No ML runtime is bundled; never loaded. |
| `.weights` | Raw model weights | Catalogued | No ML runtime is bundled; never loaded. |
| `.model` | Generic model container | Catalogued | No ML runtime is bundled; never loaded. |
| `.binproto` | Binary protobuf (ML) | Catalogued | Not decoded. |
| `.arff` | ARFF dataset | Catalogued | Not imported; Forge trains no models. |
| `.svm` | SVM data | Catalogued | Not imported; Forge trains no models. |
| `.pbtxt` | Text protobuf | Catalogued | Not imported or exported. |

### Plans & curriculum

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.toml` | TOML config | Catalogued | Not imported; plans and drills are compiled into the app. |
| `.ini` | INI config | Catalogued | Not imported. |
| `.txt` | Plain text | Catalogued | Not imported; notes are typed into Forge directly. |
| `.cfg` | Config file | Catalogued | Not imported. |
| `.profile` | Player skill profile | Catalogued | Name only: your player card lives in saved state and the JSON backup, not in a .profile file. |
| `.plan` | Training plan | Catalogued | Name only: Forge has no .plan file format; plans are generated from your check-in and saved state. |
| `.flow` | Drill flowchart | Catalogued | Name only: no flowchart files are read or written. |
| `.graphml` | Dependency graph | Catalogued | Not imported or exported. |

### Databases & analytics

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.sqlite` | SQLite database | Catalogued | Forge keeps state in local storage, not SQLite, and never opens database files. |
| `.sql` | SQL script | Catalogued | SQL text is never executed. |
| `.db` | Database file | Catalogued | Never opened. |
| `.parquet` | Parquet table | Catalogued | No Parquet reader or writer is bundled. |
| `.feather` | Feather table | Catalogued | No Feather reader or writer is bundled. |
| `.orc` | ORC table | Catalogued | Not read or written. |
| `.mdb` | Access database | Catalogued | Never opened. |
| `.tsv` | Tab-separated table | Catalogued | Not exported; use the CSV exports. |
| `.arrow` | Apache Arrow | Catalogued | Not read or written. |

### Engines, tools & scripting

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.exe` | Windows executable | Blocked | Forge never runs executables or loads native plugins. |
| `.dll` | Windows library | Blocked | Plugins and native libraries are never loaded. |
| `.so` | Shared library | Blocked | Plugins and native libraries are never loaded. |
| `.wasm` | WebAssembly module | Blocked | Forge loads no WebAssembly plugins or replay tools. |
| `.app` | macOS application | Blocked | Forge never launches application bundles. |
| `.bat` | Batch script | Blocked | Scripts are never run by Forge. |
| `.sh` | Shell script | Blocked | Scripts are never run by Forge. |
| `.ps1` | PowerShell script | Blocked | Scripts are never run by Forge. |
| `.py` | Python script | Blocked | Forge embeds no Python interpreter; the optional sidecar is a design stub and is not started by the app. |
| `.js` | JavaScript file | Blocked | Forge never loads user scripts into its interface. |
| `.lua` | Lua script | Blocked | No Lua interpreter is bundled; custom drill scripts are not run. |

### UI & overlays

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.css` | Stylesheet | Catalogued | Styles are compiled into the app; custom stylesheets are not loaded. |
| `.scss` | Sass stylesheet | Catalogued | Not loaded; themes are not user-editable files. |
| `.ttf` | TrueType font | Catalogued | Forge uses its bundled fonts and loads no custom fonts. |
| `.otf` | OpenType font | Catalogued | Forge uses its bundled fonts and loads no custom fonts. |
| `.ico` | Icon file | Catalogued | Forge does not import icons; artwork ships with the build. |
| `.png` | PNG image | Catalogued | Forge does not import images; bundled artwork ships with the build. |
| `.qml` | Qt Quick markup | Catalogued | Not loaded; the interface is React, not QML. |
| `.glsl` | Shader source | Catalogued | Not loaded; no shader pipeline. |
| `.blend` | Blender scene | Catalogued | Not loaded; no 3D or hitbox visualiser. |

### Security & keys

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.pem` | PEM key or certificate | Blocked | Keys are never imported or stored. Forge backups use a plain checksum, not encryption. |
| `.key` | Encryption key | Blocked | Forge never asks for, imports or stores keys. |
| `.cert` | Certificate | Blocked | Never imported; Forge adds no certificate authorities. |
| `.sig` | Signature file | Blocked | Never imported; backup integrity is a checksum, not a signature. |
| `.hash` | Hash / checksum file | Blocked | Never imported; checksums are computed inside backups. |
| `.enc` | Encrypted data | Blocked | Never imported; Forge cannot decrypt files and does not encrypt your notes. |
| `.aes` | AES-encrypted data | Blocked | Never imported; Forge does not encrypt your notes. |

### Networking & match data

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.pcap` | Packet capture | Blocked | Refused: online match captures contain other players' traffic and raise privacy and terms-of-service problems. Forge never opens packet captures. |
| `.netlog` | Network log | Catalogued | Forge does not capture or analyse network traffic. |
| `.rtc` | Real-time communication log | Catalogued | Not captured or analysed. |
| `.latency` | Latency profile | Catalogued | Forge does not measure lag, rollback or latency. |

### Simulation & hitboxes

| Extension | Label | Support | What Forge does |
| --- | --- | --- | --- |
| `.hitbox` | Hitbox data | Catalogued | No hitbox data is stored; Forge makes no frame or hitbox claims. |
| `.hurtbox` | Hurtbox map | Catalogued | No hurtbox data is stored. |
| `.sim` | Simulation state | Catalogued | No simulation engine is bundled. |
| `.phys` | Physics data | Catalogued | Not read or written. |
| `.mesh` | 3D mesh | Catalogued | Not loaded. |
| `.collider` | Collision data | Catalogued | Not read or written. |
