# 0010 — Signature inspection, local share formats and the offline shell

- **Status:** Accepted
- **Date:** 2026-12-25
- **Code:** `packages/content/data/file-signatures.json`, `packages/content/src/index.ts`, `packages/core/src/fileSignatures.ts`, `packages/core/src/headerProbes.ts`, `packages/core/src/{ics,planshare,replays,reports,backup}.ts`, `apps/web/public/{manifest.webmanifest,sw.js,icons/*}`, `apps/web/src/main.tsx`, `scripts/signatures-doc.mjs`, `scripts/write-signatures-doc.mjs`, tests in `packages/core/test/{fileSignatures,headerProbes,ics,planshare,replays,reports,storage-backup}.test.ts` and `packages/content/test/content.test.ts`
- **Amends:** ADR 0009 (items 3–4: the signature list and the header probe are now data-driven and cover more formats) — only as stated below
- **Builds on:** `docs/plans/file-hub-and-parity.md`, `docs/plans/bifrost-bridge.md`, `docs/roadmap.md`, `docs/recommendations.md` (R25, R34, R39, R67, R68, R87, R94, R100)

## Context

Release `3.0.0-remake.14` finishes the Lab's signature inspection work that
ADR 0009 opened and adds the local formats the recommendations register asked
for: an iCalendar export that never syncs back, a shareable week plan with a
read-only preview, a whole-collection replay-notes bundle with multi-file
import, reminders and goals CSV exports, the backup checksum shown where the
player can compare it, and a web manifest with a shell-only service worker.
Each of these touches a boundary — what gets read from a file, what leaves the
app, what an installed shell may keep — so each is recorded here. No saved
state schema changes; the single `sage-forge.state` key stays at schema v3.

## Decision

1. **The signature table is data, not code.** `packages/content/data/file-signatures.json`
   holds the Forge-authored table (`status: "authored"`, `retrievedAt: null`)
   with **40 signatures in 10 families** and two dispositions:
   - `inspect-header` (34): magic bytes, container framing or a text heuristic
     name the format, and header fields of the bytes already in memory may be
     read. Payloads are never decoded.
   - `refuse-run` (6): `elf`, `macho`, `pe`, `pem`, `pickle`, `wasm`. Named and
     declined — never opened, parsed, executed, loaded or stored.
   - `detectFileSignature` and `inspectLeadingBytes` work from the bytes the
     player picked in the Lab; the file extension is a hint that can raise an
     `extensionMismatch` note and never decides a match. `knownSignatures`
     lists the table; `content.test.ts` pins unique ids, known families,
     non-empty match clauses, a reason on every row and the exact refuse-run
     set. A format without reliable magic bytes (e.g. ONNX protobuf) is not
     guessed.
2. **Text heads are classified, and two kinds are refused.** `TEXT_KINDS` in
   `packages/core/src/fileSignatures.ts` names 21 text kinds (JSON, JSON Lines,
   GeoJSON, numpad notation, CSV, TSV, XML, GraphML, SVG, HTML, YAML, TOML, INI,
   reStructuredText, TeX, R Markdown, CUE, hash lists, plain text) classified by
   `classifyTextHead` from the first lines only. Two kinds are `refuse-run`:
   PEM blocks and shebang scripts (`isRefusedTextKind`). Nothing classified as
   text is imported, evaluated or stored by the inspector.
3. **Header probes read header fields only, for a subset of formats.**
   `packages/core/src/headerProbes.ts` exposes `probeHeader(signatureId, bytes)`
   for 13 signature ids — `avi`, `mp4`, `webm`, `flv`, `png`, `jpeg`, `webp`,
   `bmp`, `tiff`, `wav`, `flac`, `ogg`, `mp3` — and returns dimensions, frame
   rate, duration, sample rate, channels, bits per sample and codec id where
   the header carries them, with `notes` saying what could not be read. It
   reuses `probeAvi` from `bifrost.ts`. It decodes no pixel, audio or video
   payload, extracts no frames, stores nothing and sends nothing; a probe
   result is an on-screen observation, never a saved record. Fields a
   heuristic cannot confirm (e.g. MP3 after an ID3 tag with no frame inside
   the bytes read) come back `null` with a note.
4. **The table and the probes never change the file-type registry.** ADR 0005's
   levels for those extensions stay exactly as listed; matching a signature is
   a Lab-side read and grants no support anywhere else in the app. The
   generated page [`docs/file-signatures.md`](../file-signatures.md) is rendered
   from the JSON table by `scripts/write-signatures-doc.mjs`; `content.test.ts`
   fails when the committed page and the table disagree. ADR 0009 item 3's
   "24 signatures" and item 4's single AVI probe are extended by items 1–3 of
   this ADR; nothing else in ADR 0009 changes.
5. **iCalendar export is one-way and carries no alarms.** `buildCalendarIcs`
   in `packages/core/src/ics.ts` writes `text/calendar` with CRLF line endings
   folded at 75 octets (`foldIcsLine`, never splitting a UTF-8 character),
   escaped TEXT values (`icsEscapeText`), `PRODID`, `VERSION:2.0`,
   `METHOD:PUBLISH` and `CALSCALE:GREGORIAN`. Plan days become all-day,
   `TRANSP:TRANSPARENT` events (`UID:<date>:plan@sage-forge.local`), default 14
   and clamped to 1–60 days; days with no planned drills get no event. Each
   reminder becomes a floating local-time event (`DTSTART`/`DTEND`, 15 minutes
   long), `RRULE:FREQ=WEEKLY` when it repeats weekly, UID `<id>@sage-forge.local`
   with the id sanitised to `[A-Za-z0-9_.@-]` (any other character becomes a
   hyphen); reminders with an invalid date,
   time, blank label or missing id are skipped. **No `VALARM` is written**, the
   file is only ever downloaded by the player, never re-imported, never synced
   and never used to send notifications.
6. **A shared week plan holds structure only, and the preview is read-only.**
   `packages/core/src/planshare.ts`: the file is JSON with `format:
   "sage-forge-week-plan"`, `version: 1`, `weekStart`, `weekEnd` and `days`
   (`date`, `weekday`, `focus`, `drillIds`). It carries no profile, tag,
   region, stats, notes or logs — `buildPlanShare` reads only the drill plan of
   the anchor's Monday–Sunday week (or another start day on request). A future
   version is refused with a message to update the app. `parsePlanShare`
   validates shape, date format, weekday agreement, focus area, the 31-day cap
   and at most 20 drill ids of at most 80 characters per day; unknown drill ids
   are skipped and reported, a day left empty is dropped, a duplicate date is
   skipped with a warning, and the input object is never mutated. The preview
   in the Plan tab shows the parsed week and unknown ids and changes nothing.
   `planShareText` renders the same structure as plain text; the UI
   shows it in a read-only box with a copy button.
7. **The replay-notes bundle is Forge's own JSON, capped and validated per
   note.** `packages/core/src/replays.ts`: `buildNoteBundle` wraps a note
   collection as `format: "sage-forge-replay-notes"`, `version: 1`,
   `exportedAt`, `notes` (deep-cloned so later edits do not leak in).
   `parseNoteBundle` caps the collection at 2000 notes before validating each
   note with the same validator as the `.forge.json` sidecar, refuses a
   duplicate note id and gives the index of the first bad note. Unknown future
   versions are refused. In the Review tab the player can export all notes as
   `sage-forge-replay-notes-<date>.forge.json` and import one or more files —
   single-note sidecars or one bundle — with existing notes kept and a note of
   the same id replaced; per-file errors are listed and nothing is partially
   imported from a rejected file. Sidecar rules are unchanged: file names are
   stored, replay files are never opened and paths are not part of the bundle.
8. **Reminder and goal CSV exports are new column sets on the same rules.**
   `buildRemindersCsv` writes `date,time,label,repeat,done,done_at`;
   `buildGoalsCsv` writes `goal,metric,metric_label,target,current,progress,
   status,has_data,deadline,created_at` with status `met`, `missed` or
   `in progress` measured at export time (minute goals need the drill minutes
   passed in). Both use the existing `csvCell` quoting and spreadsheet-formula
   prefix from ADR 0005, are export-only, and are never imported back.
9. **The backup checksum is shown where it is compared.** `stateChecksum`
   already sat in the backup envelope; `BackupSummary.checksum` in
   `previewBackup` now surfaces it. The Settings tab includes the checksum in
   the export confirmation line and the restore preview shows the value from
   the file so the player can compare the two before restoring. The envelope
   format and version are unchanged; the field is additive and `null` for a
   backup without one.
10. **The web build ships an installable shell that stays local.** A static
    `manifest.webmanifest` (name, standalone display, `#05080f` colours,
    authored shield icons under `public/icons/` generated by
    `scripts/gen-app-icon.mjs` plus a hand-written SVG — no game artwork) and a
    service worker `public/sw.js` registered only in production builds over
    http(s). The worker caches same-origin GET responses only: install caches
    the shell list, navigations are network-first with a cached `index.html`
    fallback, other same-origin GETs are cache-first with a runtime fill, the
    cache name carries the app version and activate deletes older
    `sage-forge-shell-*` caches. Cross-origin requests — including every
    `api.brawlhalla.com` call the player starts — are not intercepted and
    never cached. There is no push, background sync, periodic sync, analytics
    or message handler.

## Consequences

- The Lab can name 40 binary formats and 21 text kinds from a player-picked
  file, read header fields for 13 of them, and refuse executables, plugins,
  pickles, PEM material and shebang scripts by name — with the table checked by
  tests and a generated page that cannot drift.
- The player can take a week plan to another person as text or JSON, put plan
  days and reminders into a calendar as a one-way file, move a whole notes
  collection between devices, export reminders and goals as CSV and compare a
  backup checksum before restoring.
- The web build installs as a standalone app and reopens its own shell without
  a network; saved data and the API stay exactly as local-first as before.
- A future format or probe is an edit to the JSON table, the core module and
  the generated page; a change to any shared format version above (ICS
  behaviour, plan share, bundle, CSV columns) needs a new ADR and tests on both
  sides as ADR 0005 requires.

## What this does not claim

- A signature match or header field is not proof the file is valid, safe or
  playable; frame and pixel decoding, OCR and audio analysis remain closed
  (ADR 0004, ADR 0009).
- The `.ics` file does not notify anyone: calendars that show reminders do so
  on their own; Forge writes no alarm and sends nothing.
- A shared week plan is a plan, not an import into the player's own daily
  plan: the preview is read-only and no shared file changes saved state.
- The replay viewer still plays ordinary local video files; `.bhreplay` and
  `.replay` files are never decoded (ADR 0004).
- The service worker was checked by typecheck and build only in this release;
  offline behaviour was not exercised in a browser run.

## Update (2026-12-25)

[ADR 0012](0012-network-external-services-and-consent.md) item 7 reaffirms the
service-worker rule above: same-origin shell only, never intercepting
`api.brawlhalla.com` or any later external provider. [ADR 0013](0013-authorized-media-analysis.md)
and [ADR 0015](0015-analysis-pipeline-and-evidence.md) supersede the "frame and
pixel decoding, OCR and audio analysis remain closed" sentence for authorised
local recordings as the pipeline phases ship; audio and the signature rule
itself stay closed, and in `3.0.0-remake.17` no decoding code exists yet.
