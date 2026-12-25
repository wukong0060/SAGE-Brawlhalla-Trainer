# 0005 — File-type capability registry and read-only exports

- **Status:** Superseded by [ADR 0014](0014-capability-based-file-handling.md) (2026-12-25) — kept as history; the export rules and the never-execute rule carry over.
- **Date:** 2026-12-24
- **Code:** `packages/content/data/file-types.json`, `packages/content/src/index.ts`, `packages/core/src/reports.ts`, `apps/web/src/shared/fileTypes.tsx`, `packages/content/test/content.test.ts`

## Context

An earlier feature list named more than a hundred file extensions the trainer
was expected to know about — replays, video, audio, reports, ML artefacts,
curricula, databases, tooling, UI files, keys, network captures and simulation
data. Treating every recognised extension as "supported" would misstate what the
app does and invite it to open files it has no business opening (executables,
scripts, model pickles, private keys).

## Decision

1. **"Recognised" is not "supported".** Each registry entry has exactly one
   support level, listed most-capable first:

   | Level | Count | Meaning |
   | --- | --- | --- |
   | `import-export` | 1 | `.json` — only Forge's own backup envelope is read back (format + checksum verified). |
   | `export` | 3 | `.md`, `.csv`, `.jsonl` — written on-device, never imported. |
   | `viewer` | 4 | `.mp4`, `.webm`, `.mkv`, `.mov` — played on-device in the Replay viewer if the built-in media player supports the codec. |
   | `filename-only` | 3 | `.bhreplay`, `.replay`, `.rpl` — kept as a file name in a replay note (see ADR 0004). |
   | `catalogued` | 81 | Listed for reference only. Never opened, parsed, run, stored or written. |
   | `blocked` | 21 | Refused by design. |

   The 21 blocked extensions are `.aes .app .bat .cert .dll .enc .exe .hash .js
   .key .lua .pcap .pem .pickle .pkl .ps1 .py .sh .sig .so .wasm`.
2. **Coverage of the requested list.** The requested list yields 112 distinct
   extensions once repeats across sections are removed (`.json`, `.xml`, `.md`,
   `.svg`, `.jsonl`, `.pcap` appear in more than one section); the registry holds
   113 entries, the extra one being the generic `.replay` next to `.bhreplay`.
   All twelve sections are represented as categories: replay (12), video (12),
   audio (6), reports (13), ML (16), curriculum (8), database (9), tooling (11),
   UI (9), security (7), network (4), simulation (6).
3. **The registry is policy, not a runtime loader.** No code path opens a file
   because it appears in the registry. The only consumers are the Library
   reference view, `viewerSupportForName()` and `isBlockedFileName()`.
4. **Counts and ids are pinned by tests.** `packages/content/test/content.test.ts`
   asserts the totals above, the per-category counts, that every `viewer` note
   mentions the replay viewer, and that blocked formats stay blocked. Editing the
   JSON without updating the tests fails `npm test`.
5. **Exports are read-only, local and plain text.**
   - **Markdown analysis report** (`buildAnalysisReport`) — summary of profile,
     activity, ranked record, dimensions and notes. Deliberately omits replay
     file paths and escapes table pipes.
   - **CSV drill log** (`buildDrillLogCsv`) and **CSV ranked sets**
     (`buildRankedSetsCsv`) — one row per record.
   - **JSON Lines event log** (`buildEventLogJsonl`) — one JSON object per line.
   - CSV cells are always quoted; text cells beginning with `=`, `+`, `-`, `@`
     or a tab are prefixed with an apostrophe so spreadsheet software cannot
     evaluate notes as formulas; line endings are CRLF.
   - Exports are created in memory and downloaded by the browser; there is no
     server component.

## Consequences

- The Library can show the full requested list without implying support.
- Adding a real capability (e.g. importing a new format) means changing the
  level, the note, the policy text, the counts in tests, and usually a new ADR.
- The registry stays patch-independent: game patches do not change which file
  extensions Forge refuses.

## What this does not claim

- `catalogued` is not a roadmap promise for any listed format.
- `.jsonl` being export-only means event logs are not read back.
- The file-type list is taken as given from the brief; it is not an
  authoritative enumeration of every format those tools produce.

## Update (2026-12-25)

[ADR 0009](0009-user-provided-file-contracts.md) item 3 adds one Lab-side
consumer: `detectFileSignature()` in `packages/core/src/fileSignatures.ts`
classifies the first bytes of a file the player picked in the Lab (24 signatures,
header only; executables, plugins, pickles and PEM files are refused by name).
It does not change any registry level, count or note in
`packages/content/data/file-types.json`, and it does not open, parse, run or
store anything the registry calls `catalogued` or `blocked`. The registry
remains the policy for the Library and Replay viewer.
