# Changelog

Notable changes to SAGE FORGE. One version string covers the workspace
manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
(`apps/desktop/src-tauri`). What is checked and what is still open is tracked
in [`docs/roadmap.md`](docs/roadmap.md).

## 3.0.0-remake.13 — 2026-12-25

Build-out pass: the plan-archive items that were waiting on an ADR were built in
one batch — a Forge-owned simulator and training-parity layer (ADR 0008) and
user-provided file contracts for Bifrost exports, header probing, file
signatures and an offline extractor prototype (ADR 0009). `.replay` decoding,
video frame decoding, damage OCR and any new dependency stay closed.

### Added

- **ADR 0008 — Forge-owned simulator and Track B training parity**
  (`docs/decisions/0008-forge-simulator-and-training-parity.md`):
  - `packages/core/src/fg.ts` — Track B schemas (`forge.fg-input-sequence.v1`,
    opponent profiles, dummy scripts, `forge.fg-trial.v1`, drill packs, frame
    meter) and a strict numpad parser (`parseNumpad`, `formatNumpad`,
    `sequenceToFrames`, `notationToFrames`).
  - `packages/core/src/mechanics.ts` — versioned move records
    (`forge.fg-move-record.v1`) with evidence `model` | `training-mode-observed`,
    `forgeModelMoveset()` for Forge's own `forge-trainee` actor (four moves,
    provenance marks them as placeholders, not Brawlhalla data),
    `frameMeterFromRecords`, and a change queue (`forge.fg-mechanics-change.v1`,
    `applyMechanicsChange`, `rejectMechanicsChange`) that only applies
    `training-mode-observed` changes with a written procedure.
  - `packages/core/src/sim.ts` — pure, deterministic 60 Hz platform-fighter
    simulator on one authored stage (`FORGE_STAGE`): run, double jump, dash,
    dodge, four trainee moves, hitstun/hitstop, blocking, stocks, blast zones
    and respawn; events; JSON-clonable state.
  - `packages/core/src/training.ts` — seeded RNG (`stepRng`), dummy guard
    behaviours, recorded slots, position presets, save states
    (`forge.fg-lab-snapshot.v1`), trial runner, ghosts and scripted sparring
    partners.
  - **Lab** view (`apps/web/src/features/Lab.tsx`, `IconLab`, nav entry, Help
    row, styles): shape-drawn arena, keyboard and on-screen controls, step /
    play / reset, HUD and input history, start presets, dummy guard and
    playback slots, notation entry, model-labelled frame meter, three built-in
    trials, and a pick-a-file reader card. Session-only — nothing is written to
    `localStorage` and the state schema is unchanged.
  - 59 tests in `packages/core/test/{fg,mechanics,sim,training}.test.ts`.
- **ADR 0009 — user-provided file contracts**
  (`docs/decisions/0009-user-provided-file-contracts.md`, narrowly amending
  ADRs 0004/0005/0006; dated update notes added to those three):
  - `packages/core/src/bifrost.ts` — `parseBifrostStats`,
    `parseBifrostNotesIndex`, `parseBifrostFrameLog` (candidates only, `admitted:
    false`) and `probeAvi` (RIFF/AVI header timing and dimensions, no frames),
    each bounded and provenance-stamped.
  - `packages/core/src/fileSignatures.ts` — `detectFileSignature` (24 signatures;
    six refused by name), `knownSignatures`, `classifyTextHead`, `looksLikeText`.
  - `services/sidecar-python/extractor.py` — stdlib-only, by-hand prototype
    (`0.1.0-prototype`): PPM P6 decode, colour-mask segmentation, box fitting,
    centroid tracking, damage-change self-check, `--selftest` (8 checks on
    synthetic frames) and a stubbed damage-readout OCR.
  - `services/sidecar-python/sidecar.py` manifest now lists the prototype and
    keeps `"status": "stub"`; folder README updated.
  - 16 tests in `packages/core/test/{bifrost,fileSignatures}.test.ts`.
- Docs: `docs/FORGE_SIMULATOR.md`, `docs/BIFROST_INTEGRATION.md`,
  `docs/MEASUREMENT_PIPELINE.md`.

### Changed

- `docs/decisions/README.md` index (ADRs 0008 and 0009 added, amendment notes);
  `docs/plans/README.md` statuses (client plan, unblock roadmap, file hub and
  parity, Bifrost bridge, AI and coaching); `docs/recommendations.md` note on
  plan-archive items built outside the register; `docs/roadmap.md` (Lab row,
  sidecar row, docs row, test count, open work, out-of-scope wording, pass
  note); `README.md`, `AGENTS.md`, `docs/content-policy.md`; version pins and
  `CONTENT_VERSION` moved to `3.0.0-remake.13` (content data itself unchanged).
- Help FAQ answer on frame data now says the Lab runs on labelled model
  placeholders for Forge's own trainee.

### Verification

- `npm run check` — PASS: core + web typecheck, **368 tests in 28 files**, Vite
  production build.
- `python services/sidecar-python/extractor.py --selftest` — PASS: 8 checks on
  synthetic 64×48 PPM frames; `--manifest` and `sidecar.py --manifest` printed
  valid JSON.
- `node "$TEMP/linkcheck.mjs" .` — PASS: 161 relative links in 38 Markdown
  files, 0 broken; `node scripts/write-file-types-doc.mjs --check` — PASS.
- In-app browser, Lab view (25 Dec 2026, automated tab hidden): nav entry and
  all cards rendered; Step ×5 reached `Frame 5`; a held `d` key produced
  right-arrow input chips; `99Q` was rejected ("Unknown button “Q” at position
  2"); `236P` stepped 3 frames (`↓`, `→↓`, `→L`); the built-in *Close-range
  light* trial passed; Reset returned to `Frame 0`; synthetic stats JSON,
  frame log, `MZ` file (refused) and AVI header (1280×720, 300 frames, 30.00
  fps, 10.0 s) were read correctly; `localStorage` length stayed 991.
  **Not** observed: the 60 fps Play rate (the hidden tab throttled the timer to
  about one frame per second), a screenshot
  (`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`), the native file picker, and any real
  Bifrost export or AVI file.
- `npm run typecheck -w @sage-forge/content` — FAIL as before (pre-existing
  Node-type errors in `packages/content/test/content.test.ts`; not part of
  `npm run check`).

### Not done / waiting on the owner

- Real `.replay` / `.bhreplay` decoding, video frame decoding, damage OCR and
  any vision dependency (`opencv-python` etc.) — closed or unbuilt; each needs
  a decision or approval (ADR 0009).
- A real Bifrost export, real AVI file and a real capture session to confirm
  the importer shapes and exercise the extractor beyond synthetic frames.
- No mechanics record has been promoted to `training-mode-observed`.

## 3.0.0-remake.12 — 2026-12-24

First pass built from the compatible-in-principle items in `docs/plans/`; items
that need an ADR change (replay decoding, frame extraction, a Forge simulator,
Bifrost importers, sidecar work) stay on paper.

### Added

- **Patterns in your log** (Progress, register items R45 and R46) — a new card
  from `packages/core/src/habits.ts`:
  - `timeOfDayPatterns` groups the player's own logged drills and ranked sets
    by local time of day (Morning 05:00–11:59, Afternoon 12:00–16:59, Evening
    17:00–21:59, Night 22:00–04:59) with counts and ranked win rate per bucket.
  - `practiceOutcomeHint` compares ranked sets per week in weeks with logged
    drills against weeks with ranked sets and no drills, over the last eight
    Monday–Sunday weeks; it returns nothing until there are at least two of each
    week type, and the UI words it as a hint from the log, not evidence of cause.
  - Empty state "Nothing to compare yet"; 11 tests in
    `packages/core/test/habits.test.ts`.
- **From your review notes** (Train, register item R23) — `practiceSuggestions`
  in `packages/core/src/habits.ts` reads replay notes edited in the last 30
  days, takes the area from the note's first tag or its markers (`recovery`,
  `neutral`, `decision` → composure), and suggests a matching drill (tier 1,
  then tier 2, then any in the area) from a next action or the first mistake
  marker. Up to three, newest note first, one per drill; Train lists them with
  an *Open* button and nothing opens or is logged until it is pressed.
- **Fifth practice guide** in Help (register item R52, unblock roadmap phase
  P2): *Checking a move yourself: a Training Mode observation procedure*
  (`authored`, `packages/content/data/guides.json`) — why measure it yourself,
  a repeatable setup, stepping through one run with frame step, repeating three
  runs, where to record the result, and what the procedure cannot tell you.
  Patch-independent method; bundles no frame numbers, damage values or
  true-combo claims.
- **Generated file-type capability page** (`docs/file-types.md`, plans archive
  item 9): rendered from `packages/content/data/file-types.json` by
  `scripts/file-types-doc.mjs` and `scripts/write-file-types-doc.mjs`
  (`--check` exits 1 when stale). Lists all 113 extensions in 12 categories with
  support level, counts and meaning.

### Changed

- Content tests: guides test now expects at least five guides, asserts the
  observation guide's `authored` status and that it carries no numeric frame
  claims; a new test runs `renderFileTypesDoc` and fails if `docs/file-types.md`,
  the support labels or the registry disagree.
- Help copy: guides intro and "Recently added" list the fifth guide, the
  Patterns card and the Train suggestions; Train and Progress entries in "what
  each view does" describe them; "Next up" no longer promises guided review
  templates.
- `CONTENT_VERSION`, `CONTENT_PATCH_SCOPE`, `docs/content-policy.md` (bundle
  table, registry page link), `docs/roadmap.md`, `docs/recommendations.md`
  (R23, R45, R46, R52), `docs/decisions/0007` (dated update note),
  `docs/plans/README.md` (index statuses), `README.md` and `AGENTS.md` (293
  tests in 22 files).
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.12`. Schema v3 and state format unchanged.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 293 Vitest tests in 22 files,
  production Vite build.
- `node scripts/write-file-types-doc.mjs --check` — PASS: "docs/file-types.md
  matches the registry." (113 types in 12 categories).
- In-app browser against `npm run dev` — PASS with a synthetic log: Progress
  showed *Patterns in your log* with Morning 2 drills / 1 set / 100%, Afternoon
  1 / 1 / 100%, Evening 1 / 5 / 80%, Night 0 / 0 / — and the hint "Across 4
  Monday–Sunday weeks ... averaged 1.0 ranked sets ... 2.5 (2 weeks against 2
  weeks)"; with an empty log it showed "Nothing to compare yet". Train listed
  two suggestions under *From your review notes* (next action in "Ranked loss
  vs aggressive opener", mistake marker in "Neutral reset note") and pressing
  *Open* opened the *Plan before you drift* drill runner; with an empty log the
  block was absent. Help rendered "5 guides · 33 sections", five guide articles
  and the observation guide with its Forge-authored badge and six sections;
  About showed Version `3.0.0-remake.12`. Screenshot NOT RUN (tab hidden; the
  screenshot call failed).
- Relative links — PASS: one-off script, 123 relative links in 33 Markdown
  files, 0 broken.
- `git diff --check` — PASS.
- `npm run typecheck -w @sage-forge/content` — FAIL on pre-existing Node-type
  errors in `packages/content/test/content.test.ts` (`node:fs`, `node:url`,
  `URL`, `import.meta.url`; the package tsconfig has no Node types); the added
  test produced no error. Not part of `npm run check`.
- Desktop shell runtime — NOT RUN locally (no Rust toolchain); CI runs
  `cargo check` only.

## 3.0.0-remake.11 — 2026-12-24

### Added

- **Two more practice guides in Help** (register item R52), in the same typed
  format in `packages/content/data/guides.json`:
  - *Screen and controls: set up your practice space* (`community`) — the five
    camera modes and the community pick, visibility settings, default control
    presets, gameplay toggles, display/launch options worth testing, and a
    composite starting point. Built from the Brawlhalla Wiki Settings and
    Controls pages (read 24 Dec 2026) and community posts; says "check your
    current menu", states that no measured pro-pick data exists, and lists no
    launch option that disables anti-cheat.
  - *Session structure: how long to practise and how to progress* (`authored`) —
    session lengths for about 20 / 35 / 60 minutes, the deliberate-practice
    cycle (define, isolate, execute, measure, adjust, transfer), four
    progression gates, five training targets and a worked 35-minute example.
    Forge's own words, method-level only: no numeric balance or design values
    from the Wukong manual, no legend- or weapon-specific text.

### Changed

- Guide tests in `packages/content/test/content.test.ts` now accept `authored` or
  `community` for a guide (never `verified`), assert the setup guide's source,
  menu caveat and "no measured data" limitation, and keep the weapon/legend
  example ban.
- Help copy: the guides intro reads badges per guide instead of calling all of
  them community; the balance-patch FAQ separates patch-independent content from
  the menu-based setup guide; "Recently added" lists the two guides. About
  shows the guide count from content.
- `CONTENT_PATCH_SCOPE` and the content-policy bundle table now list practice
  guides; `docs/roadmap.md`, `docs/recommendations.md` (R52 in part),
  `docs/decisions/0007` (dated update note) and `README.md` updated.
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.11`. Schema v3 unchanged.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 281 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` — PASS: Help rendered 4 guide articles
  and 27 sections ("4 guides · 27 sections"); the new cards showed badges
  "Community knowledge" (Screen and controls, 7 sections, 4 tables) and
  "Forge-authored" (Session structure, 6 sections, 2 tables); section anchor
  targets, the updated patch FAQ answer and the "Recently added" entries were
  present; About showed "4 Guides". Screenshot NOT RUN (tab hidden, no visible
  surface). The 8-column presets table scrolls horizontally inside its wrapper
  (617 px content in a 606 px box, `overflow-x: auto`).
- Relative links — PASS: one-off script, 113 relative links in 32 Markdown
  files, 0 broken.
- `git diff --check` — PASS.
- Desktop shell runtime — NOT RUN locally (no Rust toolchain); CI runs
  `cargo check` only.

## 3.0.0-remake.10 — 2026-12-24

### Added

- **Plans archive** (`docs/plans/`): a README index and six reference documents
  written from earlier planning — `client-plan.md` (hybrid real-game/Forge
  client, vision pipeline, safe Bifrost feature map), `unblock-roadmap.md`
  (v17 limitation triage, phases P0–P5), `file-hub-and-parity.md` (Track A
  registry, Track B `fg-*` schemas), `bifrost-bridge.md` (user-provided exports
  as inputs), `ai-and-coaching.md` (what an AI can and cannot do from a
  recording) and `ranked-next-steps.md` (11 ranked items). Every document
  carries a status — compatible in principle, needs an ADR change, legacy only
  or closed by rule — and nothing in it is adopted or promised.
- **Research archive** (`docs/research/`): a README index with the evidence
  labels and six notes — `guides-catalogue.md` (Steam guide sweep and what a
  catalogue would store), `pro-settings-and-controls.md`,
  `patch-11-02-meta.md` (official changes direction-only, plus the 14–15 Dec
  hotfix and the tier-list landscape), `camera-research.md`,
  `wukong-manual-notes.md` (owner-supplied manual, not in the repository) and
  `external-repos-triage.md` (14-repo first pass and second scan). Numeric
  balance and design values were deliberately not copied; nothing in the
  archive is bundled content.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.10`. Content data, schema v3 and UI code are unchanged.
- `README.md`, `AGENTS.md` and `docs/roadmap.md` index the two archives and say
  they are background reference, not rules or content.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 281 Vitest tests in 21 files,
  production Vite build.
- Relative links — PASS: one-off script, 113 relative links in 32 Markdown
  files, 0 broken.
- `git diff --check` — PASS.
- In-app browser — NOT RUN (documentation-only change; no UI or content data
  touched).
- Desktop shell runtime — NOT RUN locally (no Rust toolchain); CI runs
  `cargo check` only.

## 3.0.0-remake.9 — 2026-12-24

### Added

- **Replay-note search and filters** (register item R27) — Review's notes list
  now has a search box plus area and last-edited filters. Every word of the
  query must match the title, replay file name, summary, next action or a
  marker's text (case-insensitive); the area filter keeps notes tagged with that
  area, and *Last 7 days* / *Last 30 days* filter on when the note was last
  edited. The card title reads "N of M replay notes" while a filter is active,
  *Clear filters* resets all three, and a search with no matches shows a plain
  empty state. Area tags now appear as pills on each note. `filterReplayNotes`
  is pure core logic with unit tests; Help copy for Review updated.
- **Next-session focus from the last event debrief** (register item R18) — when
  the newest event debrief wrote a next action, Ranked's session start form
  shows it in a banner naming the event and its date, with a *Use as intention*
  button that fills the intention field (trimmed to the 160-character limit).
  `latestEventFocus` in core picks the newest debrief that wrote one, with unit
  tests.
- **Stored size and per-section clear in Settings** (register items R64, R66) —
  the Data card now shows how much space the saved state takes ("Stored size:
  2.2 KB (the JSON saved on this device)") and adds *Clear one part*: pick one of
  nine sections (training, check-ins, ranked sessions & sets, replay notes,
  bot-gate attempts, reminders, event debriefs, goals, tracked players & ladder
  cache) and confirm with a second click. Only that section is emptied; the
  player card, settings and every other section stay. `storageBytes` and
  `clearSection` are pure core helpers with unit tests, and `formatBytes` has
  web unit tests.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.9`. Content data and schema v3 are unchanged.
- `docs/roadmap.md`, `docs/recommendations.md` (R18, R27, R64, R66 shipped),
  `README.md`, `AGENTS.md` and the Help copy describe the new controls; test
  counts updated and the Help FAQ now has 16 questions.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 281 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` with a synthetic state (3 replay notes,
  1 event with a next action, 1 tracked player, 1 ranked session) — PASS:
  Review search `spacing` → 1 of 3, multi-word `gap EDGE` (marker text +
  summary) → 1 of 3, `zzz` → 0 with "No notes match these filters", *Clear
  filters* restored 3; area Neutral → 2, Recovery + 7 days → 0 with the empty
  state, Recovery + 30 days → 1. Ranked showed "From your last event debrief
  (Friday Night Brawl #12, 22 Dec)" and *Use as intention* filled the intention
  field (button then disabled as "Set as your intention"); starting the session
  carried it as the active intention and ending it logged it in Recent
  sessions. Settings showed "Stored size: 2.2 KB"; clearing Replay notes armed
  as "Clear replay notes? Click again", and confirming emptied the notes while
  the event, ranked session, tracked player, player card and settings stayed
  (size 1.2 KB). Clearing Event debriefs removed the Ranked banner and kept the
  rest. The 4-second auto-disarm itself was not waited out; arm and confirm
  were clicked in one script.
- Desktop shell runtime — NOT RUN locally (no Rust toolchain).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.8 — 2026-12-24

### Added

- **Elo graph range selector** (register item R42) — Home's ranked profile card
  and Progress's Elo block now have *7 days* / *30 days* / *All* buttons for the
  Elo trend. `eloTrend` in core takes an optional `{ now, range }` window and
  keeps the latest earlier sync as the starting baseline so the window's first
  move still reads as a gain or drop; gains, drops and the summary line follow
  the selected range. Default is All; changing the range is view-only (nothing
  is re-fetched or saved), and a range with fewer than two rated syncs shows a
  note pointing back to All. Covered by new core tests; Help FAQ, README and
  roadmap updated.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.8`. Content data and schema v3 are unchanged.
- `docs/roadmap.md`, `docs/recommendations.md` (R42 shipped), `README.md` and
  the Help FAQ describe the range selector; test counts updated.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 273 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` with a synthetic 7-sync history for a
  fixture player (60, 40, 20, 10, 3, 1 days ago and just now; 1500 → 1630) —
  PASS on Home and Progress: All drew 7 points (+130, 5 gains, 1 drop), 30 days
  drew 6 (+110, 4 gains, 1 drop, baseline 1520), 7 days drew 4 (+90, 3 gains,
  0 drops, baseline 1540); `aria-pressed` followed the active button, and the
  summary and chart aria-label named the range. With only the two 40–60-day-old
  syncs left, 7 days showed the "Fewer than two rated syncs…" note and no line,
  while All still drew both points (+20).
- Desktop shell runtime — NOT RUN locally (no Rust toolchain).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.7 — 2026-12-24

### Added

- **Backup preview before restore** (register item R62) — choosing a backup
  under Settings → Data → *Restore from file* first verifies it and shows a
  preview: file name, export date, app version and counts of training sessions,
  drill results, check-ins, ranked sessions, ranked sets, replay notes, bot
  attempts, reminders, event debriefs, goals, tracked players and stats syncs.
  Older-schema files say they will be migrated; damaged, tampered or
  newer-version files show the same error a restore would raise and no preview.
  Nothing is replaced until *Restore this backup* is pressed; *Cancel* leaves
  the stored data untouched. `previewBackup` in core shares its parsing with
  `restoreFromText` and is covered by unit tests.
- **History on the restore card** — the Settings player-card form now re-syncs
  when a restore changes the stored profile, so the old draft cannot overwrite
  restored values.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.7`. Content data and schema v3 are unchanged.
- `docs/roadmap.md`, `docs/recommendations.md` (R62 shipped), `README.md`,
  Help FAQ and the Settings copy describe the preview flow; `README.md` and
  `AGENTS.md` test counts updated.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 272 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` (Settings → Data, synthetic backup built
  from the stored state) — PASS for: valid backup shows export date, version and
  counts while stored data is unchanged; *Cancel* closes the preview with data
  untouched; *Restore this backup* replaces the state, shows the restored notice
  and updates the player-card tag; a tampered file and a schema-99 file fail
  with their error and no preview; a schema-v1 file shows the migration note
  with zero counts. The native OS file picker itself was not driven (the file
  was assigned programmatically to the input).
- Desktop shell runtime — NOT RUN locally (no Rust toolchain).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.6 — 2026-12-24

### Added

- **Train drill picker search and filters** (register item R08) — search the 20
  drills by title, summary, step or success criteria (every word must match,
  case-insensitive), narrow by area and tier, and *Surprise me* draws a random
  drill from the matching set. No match shows a plain empty state and disables
  *Surprise me*; *Clear filters* resets to all drills. `filterDrills` is pure
  core logic with unit tests; Help copy for Train updated.
- **Replay viewer browser verification** — second verification record in ADR
  0004: A–B loop wrap during live playback, −1 frame step after a pause, a
  marker added from the playhead and saved to the replay note, and a local file
  opened through the file input, all on the bundled sample clip in the in-app
  browser against `npm run dev`. The desktop webview CSP path is still NOT RUN
  (no Rust toolchain here); the earlier preview record is unchanged.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.6`. Content data is unchanged (version bumped with the
  release; schema stays v3).
- `docs/roadmap.md` reflects the finished replay viewer check and the new Train
  picker; `docs/recommendations.md` R08 marked shipped; `README.md` and
  `AGENTS.md` test counts updated.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 268 Vitest tests in 21 files,
  production Vite build.
- In-app browser, Replay viewer on the sample clip — PASS for: A–B loop wraps
  during playback (A = 1.0 s, B = 1.6 s; e.g. 1.748 → 1.036 s, never paused),
  −1 frame after pausing (−0.0167 s, the 1/60 s fallback because the automated
  tab was hidden and `requestVideoFrameCallback` gave no samples), marker at
  2.0 s saved to the note, local file input opened the sample (8.008 s,
  640×360). Native OS picker dialog and the measured rvfc interval in the
  hidden tab NOT RUN.
- In-app browser, Train — PASS: 20 drills; `dash` → 5 matches; `dash` + Tier 2
  → 2; `zzz` → 0 with empty state and *Surprise me* disabled; *Clear filters*
  → 20; *Surprise me* under `dash` picked Whiff watch then Soft landings and
  opened each.
- Desktop shell runtime (window, installer, localStorage under
  `forge.sage.desktop`) — NOT RUN locally (no `cargo`/`rustc` on this machine).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.5 — 2026-12-24

First recorded entry; the earlier `3.0.0-remake.1`–`.4` iterations were not
logged here.

### Added

- **Local-first core** — one `localStorage` key (`sage-forge.state`, schema v3)
  with ordered v1 → v2 → v3 migrations, repair-on-load, a blocked screen for
  newer or unreadable data, and checksummed backup/restore.
- **Views** — Home (ranked mini-profile, tier banner, Elo trend line), Train
  (20 authored drills, scoring, timers, drill log, *Surprise me*), Ranked
  (session and set logging, opponent observations, stopping rule, event
  debriefs), Tracker (Brawlhalla v1 API lookup by player ID, up to 12 tracked
  players, cached 1v1/2v2/3v3/solo 2v2 ladders, filters, CSV export, power
  rankings), Review (replay notes with `.forge.json` sidecar export/import),
  Replays (local video playback, frame step, marker rail, session-only A–B
  loop, bundled synthetic sample clip), Progress (Elo graph, rating stats,
  dimensions, goals, Monday-first calendar, in-app reminders), Library
  (provenance-first articles, legend roster with official portraits, legend
  cards with PNG export, compare and roll), Help (six-step loop, 22-term
  glossary, shortcuts, 15-question FAQ, two community practice guides),
  Settings (stats sync, legend refresh, exports, backup/restore, reduce
  motion, four themes), About.
- **Content** — 20 drills, 5 bot gates, 8 library articles, 2 practice guides,
  49 legends, 14 weapons (12 API-confirmed, 2 community tags), 113 file types,
  each with provenance. Content version `3.0.0-remake.5`.
- **Desktop shell** — Tauri 2 wrapper in `apps/desktop` (no custom commands,
  `core:default` only, CSP restricted to `https://api.brawlhalla.com` plus the
  app's own assets). `cargo check` passes in CI; the window has not been
  launched yet.
- **Sidecar contract** — stdlib-only Python stub in `services/sidecar-python`
  printing a JSON capability manifest (`--manifest`); not started by the app.
- **Repo plumbing** — GitHub Actions `CI` (`.github/workflows/ci.yml`: web
  check on Node 20 and Tauri `cargo check`), `AGENTS.md`, `CHANGELOG.md`,
  `.editorconfig`, `.gitattributes` (LF text, binary media), `docs/recommendations.md`,
  `scripts/verify-roster.mjs`.

### Changed

- The v3 remake lives at the repository root; the earlier PowerShell/FastAPI
  v17 application is kept on the `legacy/v17-app` branch.
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.5` (previously `.1` in the manifests, `.3` for
  `APP_VERSION`, `.5` for content, `3.0.0` for Tauri).
- Documentation corrected to match the code: content version in
  `docs/content-policy.md`, ADR 0006 status with a dated update note, the
  live-API note in `docs/roadmap.md`, and register rows R81, R88, R89 and R98.
  The README gained a documentation index and a versioning section.
- The initials unit test (`apps/web/src/shared/format.test.ts`) uses neutral
  sample names instead of a player tag.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 263 Vitest tests in 21 files,
  production Vite build.
- `node scripts/verify-roster.mjs` — PASS against the live API and CMS: 49/49
  legends matched on name, weapon pair and base stats; 49/49 portraits
  byte-identical.
- GitHub Actions CI — first run 51596359394 and run 51597260139 passed both
  jobs (`web`, `desktop`).
- Preview browser smoke — PASS: 11 views rendered in the preview browser (Home,
  Train, Ranked, Tracker, Review, Replays, Progress, Library, Help, Settings,
  About) and the Replay viewer decoded and played the bundled sample clip. The
  desktop window and browser-side live API calls were NOT RUN; see
  [`docs/roadmap.md`](docs/roadmap.md) for the unverified parts.
- Relative links in Markdown — PASS: one-off script, 60 links in 18 files,
  0 broken.
