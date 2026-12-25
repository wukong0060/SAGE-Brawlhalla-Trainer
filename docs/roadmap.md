# SAGE FORGE 3.0 — status and roadmap

This page is the honest ledger: what the remake does today, how it is checked,
and what is still open. "Checked" means covered by automated tests and the
production build in this repository; "unverified here" means the code exists
but could not be run in the authoring environment. Decisions behind the status
are in [`docs/decisions/`](decisions/README.md).

## Shipped (covered by `npm run check`)

| Area | What is there | Checked by |
| --- | --- | --- |
| Local-first core | State schema v3, ordered migrations (v1 → v2 → v3), repair-on-load, blocked screen for newer or unreadable data, checksummed backup/restore, and a **restore preview** — the chosen file is verified and summarised (export date, app version, counts) and nothing is replaced until you confirm. Settings → Data shows the stored size and can clear one section at a time behind a confirming click, keeping profile, settings and every other section. **Export everything** downloads the existing exports one after another (R63) and the repair log lists what repair-on-load fixed this session (R65, memory only). Every `.15` record and setting is additive under schema v3 and travels with backups (ADR 0011). | `storage-backup.test.ts` (`storageBytes`, `clearSection`), `release15.test.ts`, `packages/core` `tsc`, live browser check |
| First use | Onboarding (profile, goal, weekly target, up to three legends, optional preferred legend). | web `tsc`, preview walkthrough |
| Home | Ranked mini-profile with synced Elo, tier banner, next-tier gap from labelled community cutoffs, and an **Elo trend line graph** built from saved syncs — segments are green when Elo rose and red when it dropped since the previous sync, grey on no change, with a "since first sync" summary and a **range selector** (7 days / 30 days / All, default All). Week plan and today's tasks. **Repeat last session** pre-fills the last session for editing (R06); a **weekly digest** (R44), **milestones** (R49), a gentle **rest-week** summary (R50) and the **What's new** card (R92) sit beside them, and a first-three-sessions walkthrough tours the view once (R10). A **Forge calendar** strip shows the active seasonal / holiday window with a practice prompt and days left (authored calendar themes, not a game schedule). Elo **milestone triangles** mark each 100-Elo line crossed by a synced snapshot (R16, no new request). | `brawlhalla.test.ts` (`eloTrend`, `eloMilestones`), `habits.test.ts`, `release15.test.ts`, live browser check with a synthetic 7-sync history |
| Training | 20 authored drills with scoring, timers and a drill log; session logging; **search** by title, summary, step or success criteria (every word must match) plus area and tier filters; **Surprise me** starts a random drill from the filtered matches. **From your review notes**: when a replay note from the last 30 days has a next action or a mistake marker, a matching drill from that area is suggested (up to three, newest note first); nothing opens or is logged until the player presses Open. **Drill variants** (six: three `warm-up`, three `short`, R01), **rotation mode** (R02), **session templates** (R03), an optional one-line drill note (R04), a **difficulty-ramp suggestion** from the last 14 days (R09, suggestion only), the **bot-gate ladder** with first pass dates (R05) and the optional **timer chime** (R07) live here. | `drills.test.ts` (`filterDrills`), `plan.test.ts`, `habits.test.ts` (`practiceSuggestions`, `rampSuggestion`), `bots.test.ts` (`botGatePassDates`), `release15.test.ts`, live browser check |
| Guided assessment & planning | Self-assessment, dimension scores and a generated weekly plan. | `assessment.test.ts`, `plan.test.ts` |
| Lab (Forge simulator) | A practice sandbox that runs **Forge's own** 60 Hz simulator on model placeholder values for its trainee character (not Brawlhalla data): keyboard-driven arena drawn with original shapes, step/play/reset, start presets, dummy guard modes, recorded dummy slots, numpad notation entry, frame meter labelled *Model placeholder*, three built-in trials, and a file reader for user-picked Bifrost exports, a file-signature inspector driven by a data-driven table (40 signatures, 21 text kinds; refusing executables, plugins, pickles, PEM material and shebang scripts by name) and bounded header probes for 13 formats that read dimensions, frame rate, duration or sample rate from the bytes in memory and never payloads. Session-only: nothing is written to `localStorage`. See [FORGE_SIMULATOR.md](FORGE_SIMULATOR.md), [BIFROST_INTEGRATION.md](BIFROST_INTEGRATION.md), [MEASUREMENT_PIPELINE.md](MEASUREMENT_PIPELINE.md), ADR 0008, ADR 0009 and ADR 0010. | `fg.test.ts`, `mechanics.test.ts`, `sim.test.ts`, `training.test.ts`, `bifrost.test.ts`, `fileSignatures.test.ts`, `headerProbes.test.ts`, `content.test.ts`; in-app browser run on 25 Dec 2026 (hidden tab, before the `.14` table expansion): nav entry, render of all six cards, step ×5 (`Frame 5`), arena key held (`d`) recorded in the input history, `99Q` rejected with "Unknown button “Q” at position 2", `236P` stepped 3 frames showing `↓`, `→↓`, `→L`, built-in *Close-range light* trial passed, and the file reader on a synthetic stats JSON, frame log, `.exe` (refused) and AVI header; `localStorage` length unchanged (991 → 991) throughout; 60 fps Play rate and a screenshot not observable in the hidden tab (see below); the `.19` inspector rework was checked in the browser on 25 Dec 2026 (see the release pass) |
| Ranked | Ranked session and set logging, opponent observations, stopping rule. When the newest event debrief wrote a next action, the session start form shows it with a *Use as intention* button that fills the intention field. Also: a **pre-ranked checklist** (R12), an in-app **stopping-rule warning** after two losses in a row or the chosen limit (R13, never blocks play), **opponent style tags** (R14), session start/end and duration (R15), a **season archive** (R17) and the **crew / scrim log** (R19). | `ranked.test.ts` (`lossRunWarning`, `sessionDurationMinutes`, `sanitizeArchetypeTags`), `events.test.ts` (`latestEventFocus`), `release15.test.ts`, live browser check |
| Events & tournaments | Event debriefs (name, date, event type, format, placement, sets won/lost, what held up, what to fix, one next action) with totals and a history list on Ranked. Pure record keeping — no brackets or fetched results. | `events.test.ts`, preview form + saved debrief |
| Goals & targets | Goals the player writes for themselves on Progress: five weekly counts (sessions, minutes, drills, ranked sets, replay notes) that reset every Monday, an area check-in score (1–5 in 0.5 steps) and a ranked rating, each with an optional deadline. Measured from logged data only; Forge never edits the plan because of a goal. | `goals.test.ts`, preview add-goal flow |
| Calendar & reminders | Monday-first weekly calendar on Progress (7 day cells, planned sessions for today and later, logged time, ticks); reminders with date, time and one-off/weekly repeat; today's reminders on Home. **In-app only** — no notification permission, no background run, no system notifications; *Calendar (.ics)* in Settings exports planned days and reminders as a one-way file with no `VALARM`. *Share this week* on the weekly calendar offers a read-only text summary and a `sage-forge-week-plan` v1 JSON file of dates, areas and drill ids only, and a picked shared file gets a read-only preview that never touches saved state. A drill can be **pinned** to a day or Mon/Wed/Fri (R33), a planned drill **skipped or moved** (R35) and a day marked a **rest day** (R38); reminders can link to a **drill** (R36) and chime once while the app is open (R40, off by default); the first open after a week ends shows a short **weekly review** prompt (R37); Progress prints a one-page **practice sheet** for the week (R60). | `calendar.test.ts`, `ics.test.ts`, `planshare.test.ts`, `release15.test.ts`, preview add-reminder flow |
| Review | Replay notes by file name with markers, summary, next action and area tags; each note can be exported as a dated `.forge.json` sidecar and a sidecar can be imported (adds the note, keeps existing notes; format/version checked). *Export all notes* writes one `sage-forge-replay-notes` v2 bundle (up to 2000 notes; v1 still imports); the import field accepts several `.forge.json` files at once — single-note sidecars or a bundle — keeping existing notes, replacing a note with the same id and listing per-file errors. The notes list has **search** (every word matches title, file name, summary, next action or marker text, case-insensitive) plus area and last-edited (7 / 30 days) filters, an "N of M" count, *Clear filters* and a no-match state. Markers take an optional **end time** ("0:42–0:51") and the sidecar and notes bundle are **version 2** — v1 files still import (R21); suggested **tag chips** sit beside the tag field (R22); the *From your notes* drill suggestions can **add a drill to a day's plan** in one press (R23 remainder); a note can be **compared with the previous review** of the same replay file name (R30). | `replays.test.ts` (`filterReplayNotes`, `markerRangeLabel`, `previousNoteForFile`, `compareNotes`), `fixtures.test.ts`, `release15.test.ts`, live browser check |
| My Gameplay | Local video import, validation and playback (ADR 0013/0014, phase 2): import an MP4, WebM, MOV or MKV file up to 4 GB or try the bundled synthetic sample. The validation ladder runs before any player is created — extension hint → magic bytes → header probe (with a tail-window probe for MP4 files whose `moov` box sits after the media data) → size cap — and the bytes decide the container, not the extension (a mismatch is shown as a warning). Verified clip properties (format, container, size, duration, dimensions, codec, frame rate where the header states them) are labelled *Verified data*; the saved clip list keeps only the base name and those facts (additive `mediaClips` list under schema v3, cleared by Settings → Data → Clear one part → My Gameplay clip list), and *Open file again* re-validates the chosen file, which must match the saved base name and byte size. Playback uses the built-in media player on an in-memory object URL with speed 0.25×–2×; the video, its path and its frames are never stored or uploaded. Frame sampling, analysis and coaching are not in this release, and the four video rows stay at `viewer` level. | `media.test.ts` (19 tests), `headerProbes.test.ts` (tail probe), `storage-backup.test.ts`, `release15.test.ts`, `content.test.ts`, live browser check |
| Replays (viewer) | Local video playback (MP4/WebM/MKV/MOV) with speed, ±5 s, ±1 frame step, marker rail, marker add/remove saved to the note, an **A–B loop** (session-only, keys A/B/O), and a bundled **synthetic sample clip** (*Try the sample clip*) so the player can be tried without a recording. One click **loops the selected marker range** (R24, session-only), a **shortcut sheet** opens inside the view (R28) and the **review streak** counts weeks with at least one note (R26). | `player.test.ts` (`loopRange`, `loopRewind`), `reports.test.ts`, `habits.test.ts` (`reviewStreak`), `release15.test.ts`, content tests; in-app browser on 24 Dec 2026 (sample clip and local-file input): decode, play/pause, +1 frame, A–B loop wrap during live playback, −1 frame after pause, marker saved from the playhead — see ADR 0004 |
| Progress | Elo trend graph (same green/red line as Home, with the same 7 days / 30 days / All range selector), rating stats, dimension progress and summary cards. **Patterns in your log**: the player's own logged drills and ranked sets grouped by local time of day (counts and win rate per bucket), and a comparison of ranked sets per week in weeks with logged drills against weeks with ranked sets only — shown only with at least two of each week type in the last eight, and labelled as a hint from the log, not evidence of cause. **Week by week** compares this week with the last (R43, `compareWeeks`); **small multiples** draw one 14-day self-rated quality line per area (R41, `allDimensionTrends`); the rhythm strip and Elo graph have data-table fallbacks (R74); inline `?` links open the matching Help section (R93). | `progress.test.ts`, `habits.test.ts` (`timeOfDayPatterns`, `practiceOutcomeHint`, `compareWeeks`, `allDimensionTrends`), `coach.test.ts`, `ranks.test.ts`, `brawlhalla.test.ts`, `release15.test.ts`, live browser check |
| Library | Provenance-first articles, legend roster with official portrait PNGs and base stats, **legend cards** (open a legend for a game-style card with portrait, weapon icon PNGs and 10-block stat bars; *Save card as PNG* draws a 1000×600 image on a local canvas; compare two legends’ stats and shared weapons; *Roll a legend*, optionally narrowed to one weapon, never repeating the open legend). Roster, weapons and portraits checked against the live API and CMS with `scripts/verify-roster.mjs`. Weapons are roster tags with official glyphs; file-type capability registry. **Search everything** looks across articles, guides, directory links and file types (R53, `searchContent` in content); entry cards carry **provenance badges** (R59). **Community guide directory** (`.16`): 62 public guides, videos, wikis, threads and tournament pages as links only — creator, source, level, topics, an estimated patch-fragility and the date each link was last checked, with topic, level and text filters; Forge hosts, embeds and verifies none of them and opens a link in a new tab only when the player presses it. | `content.test.ts`, `release15.test.ts`, `apps/web/test/assets.test.ts` |
| Tracker | Brawlhalla player lookup by numeric ID on the public v1 API (it has no search by name; ID numbers are shown on the ladders), up to 12 tracked players with manual *Refresh* (ranked 1v1 stats, rating comparison against your own synced rating, top three legends), cached top-100 ladder for 1v1, 2v2, 3v3 or solo 2v2 in a chosen region with region, name and minimum-games filters, CSV export of the filtered table, and power rankings derived from the cached rows (best win rates with 20+ games, regional leaders, main legends of the players you track, where your rating would land among the cached rows). Every request is an explicit button press. | `tracker.test.ts`, `brawlhalla.test.ts` (URL rules, 1v1/2v2/3v3/solo 2v2 parsing, page merge, filters, rankings, CSV, `trackedLegendMains`, `ladderPosition`, `compareTracked`); client and parser run against the live v1 API on 24 Dec 2026 (100 rows per ladder, ID lookup, bad-ID message) |
| About | Reached from *About this build* in the sidebar or Settings: app version, storage key and schema, content version, what is bundled, provenance and the plain-language "What this build does not do" list. | preview |
| Settings | Stats sync, legend refresh, exports (Markdown report including goals, reminders and event debriefs; CSV drill log, ranked sets, event debriefs, reminders and goals; JSON Lines event log; `.ics` calendar, one-way with no alarms), backup/restore with a confirm-first preview that shows the checksum (also named in the export confirmation), **stored size** (UTF-8 bytes of the saved JSON) and **Clear one part** (nine sections, each behind a confirming click), reduce motion, **font size** (Compact / Comfortable / Large, R71), theme picker (Midnight default / Noir / Arena / Blueprint paper / **Contrast**, R72), **plain-language mode** (R78), **larger tap targets** (R80), the **chime** toggle (R07, R40), **calendar event themes** (`settings.eventThemes`, on by default; seasonal and holiday windows tint the dark themes, Paper and Contrast keep their own palette), **keyboard shortcut remapping** with reset to defaults (R90), *Export everything* (R63), the **repair log** (R65) and the *About this build* link. | `reports.test.ts`, `brawlhalla.test.ts`, `storage-backup.test.ts`, `release15.test.ts`; Arena, the Help anchor and the clear flow checked in preview |
| Help | The trainer explained in one place, laid out to read: five-step start, the six-step training loop, what each view does (including Lab, Tracker and About), Replay viewer limits, data & privacy with a table of **every explicit-press network request Forge can make** (R97), a **43-term glossary** (R57), shortcuts including the **global shortcuts and the `?` overlay** (R99), a 16-question FAQ with a note linking to the repository's issue form (R95), "what's planned" with the `.15` entry, and **seven practice guides** (training mode, replay review, screen and controls, session structure, observation procedure, building a warm-up, reviewing a loss — 7, 7, 7, 6, 6, 4 and 5 sections) rendered from typed content; each guide prints (**Print this guide**, R79) and sections with matching drills offer **Try it in Train** buttons (R54). A *Search this page* box filters the page, every guide section and the FAQ on-device (every typed word must match); matches show a snippet and a jump link that opens the section or FAQ answer. First-visit **tours** (R96) and the **`?` shortcut sheet** open over any view, ignoring keys typed into fields. | `content.test.ts`, `release15.test.ts`, preview |
| Offline shell (web) | Production build ships `manifest.webmanifest`, authored shield icons (`public/icons/`, generated by `scripts/gen-app-icon.mjs` plus a hand-written SVG) and a shell-only service worker (`public/sw.js`, registered only in production over http(s)): same-origin GET shell responses are cached with a network-first navigation fallback, older `sage-forge-shell-*` caches are removed on activate, `api.brawlhalla.com` is never intercepted or cached, and there is no push, sync or analytics code (ADR 0010). Not yet exercised in a browser run. | production build; `sw.js` reviewed by hand |
| Content | 26 drills (20 standard plus three `warm-up` and three `short` variants), 5 bot gates, 8 library articles, 7 practice guides (4 `community`, 3 `authored`), 49 legends, 14 weapons, 62 guide-directory links (`community`, links only), 114 file types and a 40-signature inspection table (34 `inspect-header`, 6 `refuse-run`) in 10 families — each with provenance. Content version `3.0.0-remake.21`. | `content.test.ts`, `release15.test.ts` |
| Docs | Sixteen ADRs (ADR 0012–0016 supersede 0003/0004/0005/0009 and establish the AI platform; [AI_PLATFORM.md](AI_PLATFORM.md)), content policy, [content authoring checklist](content-authoring-checklist.md), [Forge simulator notes](FORGE_SIMULATOR.md), [Bifrost integration notes](BIFROST_INTEGRATION.md), [measurement pipeline notes](MEASUREMENT_PIPELINE.md), a [file-type capability page](file-types.md) and a [file-signature inspection page](file-signatures.md) generated from their tables by `scripts/write-file-types-doc.mjs` and `scripts/write-signatures-doc.mjs`, a [generated status page](status.md) rendered from the recommendations register by `scripts/write-status-doc.mjs`, a 100-item [recommendations register](recommendations.md), a [remaining backlog](remaining-backlog.md), a five-layer [inventory triage](inventory-triage.md), five [draft ADR amendment proposals](proposals/README.md) (not adopted — owner review only), a [plans archive](plans/README.md) (6 plans) and a [research archive](research/README.md) (6 notes) with evidence labels, this roadmap, README, [CHANGELOG](../CHANGELOG.md), [`AGENTS.md`](../AGENTS.md), `.editorconfig`, `.gitattributes`. | review; generated pages checked by `content.test.ts`; relative link check run on 25 Dec 2026 (57 Markdown files, 332 relative links, 0 broken) |
| Sidecar contract | Stdlib-only Python stub printing its capability manifest, plus one by-hand measurement-extractor prototype (`extractor.py`, ADR 0009): colour-mask box fitting, centroid tracking and a self-check over synthetic PPM frames, with a stubbed damage-readout OCR step and no dependencies. Never started by the app. Synthetic fixtures for sidecars and roster payloads. | `fixtures.test.ts`; `python services/sidecar-python/extractor.py --selftest` (8 checks, synthetic 64×48 PPM frames) |

Current automated check: **520 tests in 36 files** (518 before `3.0.0-remake.21`,
plus a sample-clip guard in `apps/web/test/sampleClip.test.ts` (the bundled clip’s header states 24 s, 1280×720, VP9 and Opus audio), and three bundled-asset guards in `apps/web/test/assets.test.ts` that require a real
PNG portrait for every legend, a real PNG icon for every roster weapon a legend uses,
and provenance for each bundled weapon icon), TypeScript checks for core and web, and
a production Vite build. GitHub Actions `CI`
(`.github/workflows/ci.yml`) runs the same check on Node 20 (job `web`) and
`cargo check` for the Tauri shell on Ubuntu (job `desktop`); first green run
2026-12-24, run 51596359394. Roster data and portraits were checked against the
live API and CMS with `scripts/verify-roster.mjs` (49/49 legends matched on
name, weapon pair and base stats; 49/49 portraits byte-identical). Workspace,
app, content and Tauri versions all read `3.0.0-remake.21`; changes are listed
in [`CHANGELOG.md`](../CHANGELOG.md).

Five themes ship: Midnight (default), Noir, Arena (the game-like skin: sharp
corners, uppercase headings, ember accent, edge-lit cards), Blueprint paper
(light) and Contrast (high-contrast, R72). Font size (Compact / Comfortable /
Large, R71), plain-language mode (R78), larger tap targets (R80) and the
synthesised chime (R07/R40, off by default) are settings in the same local
state, stored as additive fields and carried by backups. Calendar event themes
(`settings.eventThemes`, on by default: the Forge calendar’s seven authored
windows shift accent tokens through `data-event` on `<html>` for the dark
themes, Paper and Contrast keep their palette; a missing value defaults to on
and a wrong value is repaired and reported) live in the same local state. Theme choice is stored as `settings.theme` inside the same local state
(no schema bump, no migration for the new name): data saved before themes
existed takes the dark Midnight default
without being marked as repaired, an unknown theme name is repaired to the
default, and the choice travels with backups. The Elo graph only draws what was
actually synced — with fewer than two rated syncs for the connected player it
shows a "sync again after more sets" note instead of a line.

## AI gameplay-intelligence platform (ADR 0012–0016)

Phase 1 of the expansion brief is adopted in `3.0.0-remake.17` (the rule changes
and the architecture), and Phase 2 ships in `3.0.0-remake.18`: **My Gameplay**
imports, validates and plays local video and keeps only clip metadata. **No
frame sampling, analysis, YouTube, pro-database or coaching code ships yet.**
The full architecture, evidence model, privacy table and section mapping are in
[`docs/AI_PLATFORM.md`](AI_PLATFORM.md); the binding rules are ADR 0012–0016.

| Old rule | Superseded by | Standing rule |
| --- | --- | --- |
| ADR 0003 (one host) | [ADR 0012](decisions/0012-network-external-services-and-consent.md) | Explicit-press requests only; named providers join by phase (Brawlhalla API, official YouTube embed loaded on press, YouTube Data API v3 with the player's key, per-request-consented cloud AI); keys local; CSP gains only narrow directives per phase; no telemetry/accounts/background calls; service worker stays same-origin. |
| ADR 0004 item 8 (no frame extraction) | [ADR 0013](decisions/0013-authorized-media-analysis.md) | Authorised local recordings may be decoded and frame-sampled in pipeline phases; every derived value is a `visual-estimate` (method + confidence); `.bhreplay`/`.replay` stay `filename-only`; no audio, no game hooks; note-taking viewer stands. |
| ADR 0005 (catalogued = never opened) | [ADR 0014](decisions/0014-capability-based-file-handling.md) | Validation ladder before any open; new levels `media-analyze` and `import-data` rise only in the phase that ships code and tests; never execute/unpack; exports unchanged. |
| ADR 0009 (synthetic PPM only) | [ADR 0015](decisions/0015-analysis-pipeline-and-evidence.md) | Modular pipeline (validation → decode → sampling → detection → tracking → event estimation → pattern analysis → coaching → dashboard); four evidence labels (`verified-data`, `visual-estimate`, `ai-interpretation`, `unknown`); missing detector means `unavailable`; no fabricated results; no bundled model or dependency without a proposal; sidecar stays a stub. |
| — | [ADR 0016](decisions/0016-pro-database-comparison-and-platform-state.md) | Local pro database (public info + source/date), facts separate from interpretations, comparability gates for Player vs Pro, section mapping, additive schema-v3 state. |

| Phase | Deliverable | Status in `3.0.0-remake.18` |
| --- | --- | --- |
| 1 | ADRs 0012–0016, architecture page, rule and doc updates | **Adopted** |
| 2 | Local video import, validation, metadata and playback in a new *My Gameplay* section (video rows stay `viewer`; `media-analyze` unused until phase 4) | **Shipped** |
| 3 | YouTube Study: click-to-load official embed, search with local key, bookmarks, study sessions, CSP update | Planned (next) |
| 4 | Analysis pipeline and *Match Analysis* report (frame sampling, detector/tracker interfaces, estimates) | Planned |
| 5 | Local pro database and tendency records | Planned |
| 6 | *Player vs Pro* comparison with comparability gates and side-by-side | Planned |
| 7 | *AI Coach* (local evidence engine; optional consented cloud) and drill/plan suggestions | Planned |
| 8 | Personalised training plans and progress tracking over time | Planned |
| 9 | Performance and reliability of the pipeline | Planned |

## Built, but not verified in the authoring environment

- **Desktop shell (`apps/desktop`).** Tauri 2 sources, capability file and CSP
  are written, and `cargo check` passes in CI (`.github/workflows/ci.yml`, job
  `desktop`; first green run 2026-12-24, run 51596359394). Building an installer
  and running the window have not been exercised yet — localStorage persistence
  under `forge.sage.desktop`, CSP behaviour and `tauri dev`/`tauri build` wait
  for a machine with Rust; see `apps/desktop/README.md` for the first-run
  checklist.
- **Parts of the Replay viewer outside what the browser checks reached.**
  Verified in the in-app browser on the bundled sample clip: loading through
  *Try the sample clip*, opening the same file through the file input
  (assigned programmatically), decoding, play/pause, +1 frame stepping, −1 frame
  after a paused playback, A–B loop wrapping during live playback, and adding a
  marker from the playhead (ADR 0004 carries both verification records).
  **Not** verified: the measured frame interval from
  `requestVideoFrameCallback` in the second run (the automated tab was hidden,
  so the 1/60 s fallback applied; the earlier visible preview run measured
  1/30 s), the native OS picker dialog itself, and the desktop webview's
  `media-src 'self' blob:` CSP rule.
- **Codec coverage.** MOV and MKV play only when the webview's media element can
  decode them. There is no transcoding and no bundled codec.
- **Parts of the Lab outside what the hidden browser tab could show.** Checked
  in the in-app browser on 25 Dec 2026: the Lab nav entry and render, stepping
  frames, arena key handling (a held `d` appeared as right-arrow input chips),
  notation rejection and entry, the *Close-range light* trial passing, Reset,
  Play/Pause advancing (throttled to about one frame per second because the
  automated tab was hidden), and the file reader on synthetic inputs (stats
  JSON, frame log, a refused `MZ` file, an AVI header). **Not** verified: the
  60 fps Play rate in a visible browser, a screenshot of the canvas drawing
  (`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE` for a hidden tab), the native file
  picker dialog, and any real Bifrost export or real AVI file — the readers
  were exercised with synthetic bytes only. The `.14` expansion — the 40-signature
   table, 21 text kinds and 13 header probes — is covered by tests on synthetic
   bytes and was not re-run in a browser.
- **Installed shell and offline behaviour (R87).** The manifest, icons and
   service worker ship in the production build and the worker was reviewed by
   hand, but installing the PWA, going offline and the navigation fallback were
   not exercised in a browser run.
- **Downloaded export contents.** Export buttons and their notices are checked
  in the preview; the bytes of the downloaded files are checked through the
  pure builders in `reports.test.ts`, not by opening the downloads in a
  spreadsheet or importing the `.ics` file into a calendar app. The same applies
  to the Review tab's *Export sidecar*, *Export all notes* and multi-file
  import field, and to the week-plan share prefill and preview: the builders and
  parsers are tested (`reports.test.ts`, `ics.test.ts`, `planshare.test.ts`,
  `replays.test.ts`), the buttons and preview were not exercised in a browser
  in this release.
- **Tracker UI against the live API from a browser.** The v1 endpoints, request
  URLs and response parsers were exercised against the live public API from
  this workspace on 24 Dec 2026 (player ID lookup, bad-ID message and the
  1v1/2v2/3v3/solo 2v2 ladders, 100 rows each), which is how the endpoints were
  corrected; the automated tests use synthetic payloads of the same shapes. Not
  observed: the Tracker buttons completing those calls from a browser session.
  The preview browser has no outbound network, so there the buttons show the
  readable network-error notice — the only Tracker network path checked in the
  UI.

- **New `.15` interface paths (R01–R99).** The `.15` additions — rotation and
templates, plan pins and skips, the ranked checklist and scrim log, ranged
markers, tours, the `?` sheet and shortcut capture, the Settings toggles, the
print dialog, the contrast theme and the chime — are covered by typecheck, the
production build and the pure core tests. Checked in the in-app browser against
`npm run dev` on 25 Dec 2026 with a synthetic state (automated tab hidden):
every view rendered; the What's new card and first-visit tours were recorded in
`state.seenWhatsNew` / `state.toursSeen`; `?` opened the shortcut sheet, Esc
closed it and digit keys switched views; Settings applied the Contrast theme
and Large font, the plain-language, larger-targets, reduce-motion and chime
toggles, a shortcut remap to `q` (the sheet then opened on `q` and not on `?`)
and *Reset to defaults*, and all of it persisted in `state.settings`; *Export
everything* announced 10 files; Progress drew the small multiples and the week
comparison table, and the calendar showed a pin added from Review, a skipped
block and a removed pin; a ranked session logged two losses, fired the
stopping-rule warning and ended on the loss rule ("Rule fired at set 2"), and
the checklist, scrim log and season archive saved; a ranged replay note
(1:30–1:45) saved, and after an area tag was added Review suggested *Plan
before you drift* with *Add to 26 Dec*, which pinned it; Library *Search
everything* found 3 guide hits for "warm-up"; a guide's *Try it in Train*
opened the `Dash lines — warm-up` variant in Train; a rotation template saved;
Help showed 43 glossary terms, 7 *Print this guide* buttons and the network
table; a corrupted saved state raised the boot banner and put 7 repairs in the
Settings repair log while keeping the profile. Console errors/warnings were 0
after a reload and `fetch`/`xhr` requests 0 across the run; the only app
storage key was `sage-forge.state` (schema 3). Because the tab was hidden,
pointer clicks did not land and screenshots returned
`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`: interactions were scripted DOM clicks
and synthetic key events. **Not** exercised in a browser: the chime's audio
output, the print dialog, video playback and the Replay viewer, file pickers
(backup restore, sidecar import), the Lab readers and the signature inspector,
and any visual or pointer check.

## Open work

Ordered roughly by value for a player.

1. **Verify the desktop shell at runtime** on a machine with Rust (build,
   bundle, window, `localStorage` persistence under `forge.sage.desktop`, CSP
   behaviour). `cargo check` already passes in CI (`.github/workflows/ci.yml`,
   job `desktop`); `npx @tauri-apps/cli dev` in `apps/desktop/` is the remaining
   manual step. Record the outcome in `apps/desktop/README.md`.
2. **Patch-versioned knowledge.** The roster and base stats can follow patches
   through the legend roster refresh; drills, bot gates and library entries are
   deliberately patch-independent and have no patch-tagged variants yet. Needs
   the owner's source decision (R55) — drafted in
   [`docs/proposals/patch-versioned-knowledge.md`](proposals/patch-versioned-knowledge.md).
3. **AI platform phases 2–9.** The expansion is adopted on paper (ADR
   0012–0016, [`docs/AI_PLATFORM.md`](AI_PLATFORM.md)); each phase ships its own
   stage, validation and tests. The Python sidecar stays a stub manifest plus
   the synthetic `extractor.py` prototype (ADR 0009; ADR 0015 item 4); browser
   decoding is the pipeline default, and any vision package, OCR engine, model
   weights or real sidecar still needs a written proposal first. Logic stays in
   core (ADR 0002).
4. **Work through the [recommendations register](recommendations.md) and the
   [remaining backlog](remaining-backlog.md).** The register holds 100 candidate
   additions in ten areas; the backlog classifies every open one as owner-gated
   (12) or closed by rule (the buildable-now list is empty after
   `3.0.0-remake.15`), and lists what the owner needs
   to provide (real Bifrost and AVI files, a capture decision, a dependency
   decision, a Rust machine). Pick by value, not by order. The
   [generated status page](status.md) shows the counts at a glance,
   [`docs/inventory-triage.md`](inventory-triage.md) maps the five-layer backlog
   row by row, and [`docs/proposals/`](proposals/README.md) holds the draft ADR
   amendments for everything that is closed or owner-gated today (none adopted).

Done since the last revision of this page: the weekly calendar and in-app
reminders, the tournament/event debriefs, the Help view with two community
practice guides (ADR 0007), the recommendations register, the goals &
targets system (register item R47), the Arena theme (game-like skin), anchored
Help links that open the matching Help section, goals/reminders/event debriefs
in the exports plus an Events CSV (R20, R48 in part), a pass that moved the
repeated per-screen "what Forge does not do" notes into Help alone, the Tracker
view (player ID lookup, tracked players, 1v1/2v2/3v3/solo 2v2 ladder cache, power
rankings — its endpoints were rewritten to the real public v1 API after a live
check on 24 Dec 2026, and the 49-legend roster plus the 12 weapon icons were
confirmed to be everything the API currently exposes; schema v3 adds
`trackedPlayers` and `leaderboardSnapshots` additively), the
About page that now carries the build block and the limits list, game-style
legend cards with PNG export, legend compare and the legend roll in the
Library, and a "Surprise me" drill picker in Train. The bundled roster was
re-verified against the live Brawlhalla API (49 legends: name, weapon pair and
base stats all equal) and the CMS artwork (49 portraits byte-identical).

Documentation pass (24 Dec 2026): stale claims fixed (content version
`3.0.0-remake.5`, ADR 0006 status and a dated update note, roadmap live-API
bullet), workspace/app/content/Tauri versions unified on `3.0.0-remake.5`,
`CHANGELOG.md` and `.editorconfig` added, a documentation index and versioning
section added to the README, and the register rows for R81, R88, R89 and R98
updated.

Feature and verification pass (24 Dec 2026, `3.0.0-remake.6`): the Train drill
picker gained search plus area and tier filters with *Surprise me* drawing from
the matches (register item R08; `filterDrills` in core), and the Replay viewer
browser check was finished in the in-app browser — A–B loop wrap during live
playback, −1 frame step after a pause, a marker saved from the playhead, and a
local file-input open (ADR 0004 second verification record).

Data-safety pass (24 Dec 2026, `3.0.0-remake.7`): restore now previews a backup
before anything is replaced (register item R62; new `previewBackup` in core and
a confirm step in Settings → Data), and the Settings player-card form re-syncs
when a restore changes the stored profile. In the in-app browser: valid backup
previewed with export date, app version and counts, Cancel kept data, confirm
replaced it, a v1 backup showed a migration note, tampered and newer-schema
files were rejected without a preview, and the player card updated to the
restored tag.

Graph pass (24 Dec 2026, `3.0.0-remake.8`): the Elo trend graph on Home and
Progress has 7 days / 30 days / All range buttons (register item R42; `eloTrend`
in core takes an optional `{ now, range }` window, keeping the latest earlier
sync as the baseline so the window's first move still shows). Default is All,
nothing is re-fetched, and a range with fewer than two rated syncs shows a
note pointing back to All. In the in-app browser with a synthetic 7-sync
history: All drew 7 points (+130, 5 gains, 1 drop), 30 days drew 6 (+110,
4 gains, 1 drop), 7 days drew 4 (+90, 3 gains, 0 drops) on both Home and
Progress; with only two 40–60-day-old syncs, 7 days showed the note and All
still drew the 2-point line.

Session pass (24 Dec 2026, `3.0.0-remake.9`): Review gained search and area /
last-edited filters for replay notes (register item R27; `filterReplayNotes` in
core), Ranked's session start form now offers the newest event debrief's next
action as the session intention (R18; `latestEventFocus`), and Settings → Data
shows the stored size (R64; `storageBytes`) and can clear one of nine sections
behind a confirming click (R66; `clearSection`). In the in-app browser with a
synthetic state: search, multi-word marker + summary match, area and 7/30-day
filters, no-match state and *Clear filters* behaved as described; *Use as
intention* filled the intention and the started session carried it; clearing
replay notes dropped the stored size from 2.2 KB to 1.2 KB while the event,
ranked session, tracked player and player card stayed, and clearing event
debriefs removed the Ranked banner and kept the rest.

Archive pass (24 Dec 2026, `3.0.0-remake.10`): the plan and research material
from earlier planning was written into the repository as reference-only
archives — [`docs/plans/`](plans/README.md) (client plan, unblock roadmap,
file-hub and parity, Bifrost bridge, AI and coaching, ranked next steps) and
[`docs/research/`](research/README.md) (guide catalogue, pro settings and
controls, Patch 11.02 meta, camera, Wukong manual notes, external-repos triage).
Each plan carries a status (compatible in principle / needs an ADR change /
legacy only / closed by rule); each research note carries evidence labels.
Numeric balance and design values were left in their official or owner-supplied
sources and recorded as direction only. No code, tests, content data, state
schema or UI changed. `AGENTS.md` and the README docs index now point at the
archive and say it is not adopted content.

Content pass (24 Dec 2026, `3.0.0-remake.11`): the first content taken from the
research archive (register item R52). Help gained two practice guides in the
same typed format: *Screen and controls: set up your practice space*
(`community` — camera, visibility, default presets, gameplay toggles, display
options and a composite starting point, built from the wiki read on 24 Dec 2026
and community posts, with "check your current menu" and no measured pro-pick
statistics claimed) and *Session structure: how long to practise and how to
progress* (`authored` — session lengths, the deliberate-practice cycle,
progression gates and a worked example, written in Forge's own words from
method-level ideas only). The guide tests now accept `authored` or `community`
(never `verified`), assert the setup guide's menu caveat and ban weapon/legend
examples as before. Numeric balance and design values from the research were
not used, and the Wukong manual's `[DESIGN]` Spear sheet stays out. Content
data changed, so `CONTENT_VERSION` moved with the release version.

Plan pass (24 Dec 2026, `3.0.0-remake.12`): the compatible-in-principle items
from [`docs/plans/`](plans/README.md) were built without touching any ADR
boundary. Habits from the player's own logs (register items R45 and R46):
`timeOfDayPatterns` and `practiceOutcomeHint` in `packages/core/src/habits.ts`
power a *Patterns in your log* card on Progress — counts and win rate per local
time-of-day bucket, and a comparison of ranked sets per week between weeks with
logged drills and weeks without, shown only with at least two of each week type
in the last eight weeks and worded as a hint from the log, never as cause.
Practice suggestions from review notes (R23): `practiceSuggestions` reads
replay notes edited in the last 30 days, takes the note's area from its first
tag or its markers, and suggests a drill matching a next action or mistake
marker; Train lists up to three under *From your review notes* and opens one
only when the player presses Open. A fifth practice guide, *Checking a move
yourself: a Training Mode observation procedure* (`authored`, R52, unblock
roadmap phase P2), explains how to fix a setup, frame-step one move, repeat
three runs and record the patch and anything the screen did not show, with no
frame numbers, damage values or true-combo claims. The file-type capability
page [`docs/file-types.md`](file-types.md) is now generated from
`packages/content/data/file-types.json` by `scripts/write-file-types-doc.mjs`
(plans archive item 9: capability pages generated, not hand-written), and
`content.test.ts` fails if the page, the support labels or the registry
disagree. Plans that need an ADR change — replay decoding, frame extraction,
a Forge-owned simulator, Bifrost importers, sidecar work — stay on paper until
an ADR permits them. No state-schema change. Content data changed, so
`CONTENT_VERSION` moved with the release version.

Build-out pass (25 Dec 2026, `3.0.0-remake.13`): the plan-archive items that
had been waiting on an ADR were built under two new decisions.
[ADR 0008](decisions/0008-forge-simulator-and-training-parity.md) permits a
Forge-owned simulator and the Track B training schemas:
`packages/core/src/fg.ts` (numpad parser, opponent profiles, dummy scripts,
trials, drill packs, frame meter), `mechanics.ts` (versioned move records,
`forgeModelMoveset()` for Forge's own `forge-trainee` actor with evidence
`model`, and a change queue that only accepts `training-mode-observed` changes
with a written procedure), `sim.ts` (pure deterministic 60 Hz platform-fighter
step on one authored stage) and `training.ts` (seeded RNG, dummy guard modes,
recorded slots, position presets, JSON save states, trial runner, ghosts,
scripted sparring partners). The new **Lab** view
(`apps/web/src/features/Lab.tsx`, `IconLab`, nav entry, Help row) runs that
simulator with original shapes only, keyboard and on-screen controls, a
model-labelled frame meter, three built-in trials and a file reader; everything
in it is session-only (`localStorage` untouched).
[ADR 0009](decisions/0009-user-provided-file-contracts.md) narrows ADRs
0004/0005/0006 for user-picked files only: `bifrost.ts` adapters for a Bifrost
stats JSON, notes (+ optional index), frame-data log (candidates only, never
admitted) and an AVI header probe (timing and dimensions, no frames);
`fileSignatures.ts` (24 magic-byte signatures, six refused by name, text-head
classification); and `services/sidecar-python/extractor.py`, a by-hand,
standard-library-only prototype that fits boxes, tracks the largest box and
runs the box-then-damage-change self-check over synthetic PPM frames, with
damage-readout OCR left as a stub and no dependency added. `sidecar.py` stays a
stub and its manifest now lists the prototype. `.replay` decoding, video frame
decoding, overlays and audio stay closed. No state-schema change; content data
unchanged (the version string moved with the release). Verification: `npm run
check` green with 368 tests in 28 files; `extractor.py --selftest` 8/8;
`extractor.py --manifest` and `sidecar.py --manifest` printed; link check 161
links in 38 files; in-app browser run of the Lab in a hidden tab (see the Lab
row and the unverified list above); `npm run typecheck -w @sage-forge/content`
still fails on its pre-existing Node-type errors in `content.test.ts` and is
not part of `npm run check`.

Release pass (25 Dec 2026, `3.0.0-remake.14`): the follow-through batch under
[ADR 0010](decisions/0010-signature-inspection-and-share-formats.md) closed the
register items that had been waiting on the `.13` contracts. The signature
inspector became data: `packages/content/data/file-signatures.json` holds 40
signatures in 10 families (34 `inspect-header`, 6 `refuse-run`), text heads are
classified into 21 kinds (PEM and shebang scripts refused) and
`packages/core/src/headerProbes.ts` probes headers for 13 formats (AVI, MP4,
WebM, FLV, PNG, JPEG, WebP, BMP, TIFF, WAV, FLAC, Ogg, MP3) without decoding
payloads; [`docs/file-signatures.md`](file-signatures.md) is generated from the
table by `scripts/write-signatures-doc.mjs` and checked by `content.test.ts`.
`packages/core/src/ics.ts` builds a one-way `text/calendar` export of plan days
and reminders (floating local times, weekly `RRULE`, folded at 75 octets, **no
`VALARM`**) — R34. `packages/core/src/planshare.ts` builds and validates the
`sage-forge-week-plan` v1 JSON file and its plain-text summary — R39, R100 —
shown on Progress → *Weekly calendar* with a read-only preview. `replays.ts`
gained the `sage-forge-replay-notes` v1 bundle (`buildNoteBundle`,
`parseNoteBundle`, 2000-note cap, duplicate ids refused) and the Review tab
exports all notes and imports several sidecars or bundles at once — R25, R67.
`reports.ts` gained reminders and goals CSV exports — R48 — and the backup
checksum (`BackupSummary.checksum`) is shown in the export confirmation and the
restore preview — R68. Help gained on-device search over the page, guides and
FAQ — R94. The web build now ships `manifest.webmanifest`, authored shield icons
and a shell-only service worker (`apps/web/public/sw.js`, same-origin GET only,
never `api.brawlhalla.com`, no push or sync) — R87. The file-type registry
gained `.ics` as export-only (114 types, 4 export) and
[`docs/file-types.md`](file-types.md) was regenerated. New docs: the
[content authoring checklist](content-authoring-checklist.md) (R58), ADR 0010 and
the [remaining backlog](remaining-backlog.md). No state-schema change. Content
data changed (signature table, registry), so `CONTENT_VERSION` moved with the
release. Verification: `npm run check` green with 436 tests in 31 files;
generated-page checks pass; `extractor.py --selftest` 8/8; link check
(42 Markdown files, 208 relative links, 0 broken); in-app browser run NOT RUN because the browser tool was
not connected in this session — the new UI is covered by typecheck, build and
the pure core tests only.

Release pass (25 Dec 2026, `3.0.0-remake.15`): the whole buildable-now list
from section A of the [remaining backlog](remaining-backlog.md) shipped under
[ADR 0011](decisions/0011-accessibility-onboarding-and-additive-records.md) —
56 register items plus the `R23`, `R41`, `R52` and `R93` remainders, with no
state-schema change (additive fields under schema v3). Core gained
`appmeta.ts` (`WHATS_NEW`, `SHORTCUT_DEFS`, `resolveShortcuts`,
`shortcutForPressed`), `print.ts` (`buildPracticeSheet`, `buildGuidePrintText`),
`exportAll.ts` (`buildAllExports`), `extras.ts` (session templates, scrims,
pre-ranked checklist, season archive, tour/What's-new flags) and new helpers in
`plan.ts` (plan pins, skips, rest days), `calendar.ts` (drill-linked
reminders), `habits.ts` (`rampSuggestion`, `reviewStreak`, `weeklyDigest`,
`restWeekSummary`, `compareWeeks`, `allDimensionTrends`), `progress.ts`
(`trendGlyph`), `ranked.ts` (`lossRunWarning`, `sessionDurationMinutes`,
`sanitizeArchetypeTags`, `eloMilestones`), `bots.ts` (`botGatePassDates`),
`brawlhalla.ts` (`diffRoster`) and `replays.ts` (`markerRangeLabel`,
`markerLoopRange`, `previousNoteForFile`, `compareNotes`). The replay-note
sidecar and `sage-forge-replay-notes` bundle moved to version 2 for optional
marker end times (v1 still imports); ranked-set CSV gained trailing
`archetype` and reminders CSV trailing `drill_id`. Content: six drill variants
(26 drills), two authored guides (*Building a warm-up*, *Reviewing a loss*;
seven guides in total) with section `drillIds`, and a 43-term glossary. The web
app gained the `.15` settings (font size, high-contrast theme, plain language,
larger targets, off-by-default synthesised chime, shortcut remapping), first-visit
tours, the `?` overlay, the What's new card, print blocks, Library search,
provenance badges, `?` links, reduced-motion and focus-visible passes and
data-table fallbacks. Updated docs: CHANGELOG, recommendations register
(every former section-A row marked **Shipped**), remaining backlog, README,
AGENTS.md, content policy and ADR 0011 with the decisions index. Verification:
`npm run check` green with 480 tests in 32 files; generated-page checks pass;
`extractor.py --selftest` 8/8; `sidecar.py --manifest` prints; link check
43 Markdown files, 212 relative links, 0 broken; `git diff --check` clean;
in-app browser run against `npm run dev` on 25 Dec 2026 in a hidden tab
(scripted DOM clicks and synthetic key events; pointer clicks and screenshots
not available) — PASS for the `.15` paths listed under "Built, but not
verified" above, with 0 console errors after reload and 0 `fetch`/`xhr`
requests; the chime audio, print dialog, video playback and file pickers were
NOT RUN there.

Release pass (25 Dec 2026, `3.0.0-remake.16`): the planning backlog from the
five-layer inventory, acted on where it fits the remake's rules. No ADR boundary
moved and no register row changed (still 87 shipped, 1 in part, 12 open).
Shipped: the **community guide directory** — 62 public guides, videos, wikis,
threads and tournament pages in `packages/content/data/guide-directory.json`
(`community`, links only) with creator, source, level, topics, patch-fragility
and last-checked date; a Library card (`GuideDirectoryCard`) with topic, level
and text filters, fragility pills and external links that open in a new tab only
on a press; and `searchContent` support (kind `directory`). `ContentBundle`
gained `guideDirectory`; `CONTENT_VERSION` moved with the content. The
**generated status page**: [`docs/status.md`](status.md) is rendered from
`docs/recommendations.md` by `scripts/write-status-doc.mjs` (`--check` exits 1
when stale) and `content.test.ts` fails when the page, the register rows or the
counts and section tables in `docs/remaining-backlog.md` and the roadmap
disagree. Written from the inventory: [`docs/inventory-triage.md`](inventory-triage.md)
(classifies every named item in layers A–E against the repo) and five draft ADR
amendment proposals in [`docs/proposals/`](proposals/README.md) — observation
pipeline, desktop capabilities, patch-versioned knowledge, shared formats and
file hub, external feeds — marked not adopted, owner review only. Docs updated:
CHANGELOG, README, AGENTS.md, content policy, authoring checklist, research and
plans READMEs, backlog, roadmap. Verification: `npm run check` green with 487
tests in 32 files; the three generated-page checks pass; `extractor.py --selftest`
8/8; `sidecar.py --manifest` prints; link check 51 Markdown files,
282 relative links, 0 broken; `git diff --check` clean; in-app browser run on the production preview (hidden tab, DOM-driven): first-run gate completed with a synthetic profile; Library showed the directory card with 62 links; topic and level filters narrowed it (movement 7, beginner 22, movement + beginner 5, back to all 62); *Search everything* returned directory entries and its button scrolled to the card; links are `https:` with `target="_blank"` and `rel="noopener noreferrer"`; no external resource requests and no console errors. Pointer clicks, opening a native new tab and screenshots were NOT RUN.

Release pass (25 Dec 2026, `3.0.0-remake.17`): Phase 1 of the AI
gameplay-intelligence expansion. **Adopted ADR 0012–0016** (superseding ADR
0003, 0004 item 8, 0005 and 0009; old records kept as history with status
lines), wrote [`docs/AI_PLATFORM.md`](AI_PLATFORM.md) (pipeline stages,
evidence model, provider/consent table, section mapping, phases 1–9) and
rewrote the matching rules in `AGENTS.md`, `docs/content-policy.md` and this
page. No runtime behaviour changed in this phase: no network provider added,
no CSP change, no decoder, no new state field, no new dependency; every
existing test and boundary still holds. Verification: `npm run check` green
with 487 tests in 32 files; the three generated-page checks pass;
`extractor.py --selftest` 8/8; `sidecar.py --manifest` prints; link check
57 Markdown files, 332 relative links, 0 broken; `git diff --check` clean;
in-app browser run on the production preview (pre-loaded synthetic profile,
DOM-driven): Home showed the `3.0.0-remake.17` What's-new card with its three
points, and Help showed version `3.0.0-remake.17` with the new release bullet
naming `docs/AI_PLATFORM.md`; no console errors or warnings and no
cross-origin requests. Pointer clicks and screenshots were NOT RUN.

Release pass (25 Dec 2026, `3.0.0-remake.18`): Phase 2 of the AI
gameplay-intelligence expansion — **My Gameplay** (local video import,
validation, metadata and playback). Added `packages/core/src/media.ts` (the
ADR 0014 validation ladder, clip metadata, `sanitizeMediaClip(s)`),
`probeMp4Tail` in `headerProbes.ts` for MP4 files whose `moov` box follows the
media data, the additive `mediaClips` state list (schema v3, repair-on-load,
backup counts, Clear one part → My Gameplay clip list), a shortcut (`m`), the
new view with its tour and icon, and 20 tests (19 in `media.test.ts`, one
storage-repair test). Video rows keep `viewer` level (their notes now name My
Gameplay); `media-analyze` rises only when frame sampling ships. Content data
changed (file-type notes, `CONTENT_PATCH_SCOPE`), so `CONTENT_VERSION` and the
generated `docs/file-types.md` moved with it. **No frame sampling, detection,
YouTube, pro-database, comparison or coaching code ships.** Verification:
`npm run check` green with 507 tests in 33 files; the three generated-page
checks pass; `extractor.py --selftest` 8/8; `sidecar.py --manifest` prints;
link check __LINKCHECK__; `git diff --check` clean;
in-app browser run on the production preview (hidden tab, DOM-driven, synthetic
profile): Home showed the `.18` What's-new card; My Gameplay opened with the
empty state (no video, 0 clips), the sample clip loaded through *Try the sample
clip* (validated, *Sample loaded*, 640 × 360, 0:08.0, codec V_VP9, video
readyState 4, playback advanced to 0.51 s, speed 1.5× applied to the video
element, nothing saved), a fetched copy named `browser-check.webm` imported
through the hidden file input was validated and saved as one clip (base name,
208,968 bytes, Matroska/EBML, 640 × 360, 8.008 s, V_VP9, no path field, video
never stored), and a synthetic PNG named `fake.mp4` was refused with “The bytes
identify this as PNG image, not a video. Nothing was saved.” while the clip
list stayed unchanged; after a reload the saved clip row was still listed with
no video loaded; Help showed version `3.0.0-remake.18` with the `.18` release
bullet, the new FAQ question and the updated network note; no console errors or
warnings and no cross-origin requests. Pointer clicks, the native file picker,
a real screen recording and screenshots were NOT RUN. (The browser run caught a
picker bug — loading the sample left the picker target set to `sample`, so the
next picked file was not saved — fixed in `MyGameplay.tsx` before the final
build and re-run.)

Release pass (25 Dec 2026, `3.0.0-remake.19`): a design refresh blending the
current layout and five themes with darker surfaces, a new emblem, grouped
navigation, a reorganised Lab and rebuilt file pickers. Added
`apps/web/src/shared/brand.tsx` (the shield-and-diamond emblem from the app
icon, inline SVG coloured by theme tokens), `NAV_GROUPS` and a grouped sidebar
with a group label and an icon-only brand button (no visible "SAGE FORGE" or
tagline; the topbar keeps only the page title), the `FileDrop` control (hidden
input + one styled drop-or-browse button) used by the Lab inspector, Review
import and the weekly-calendar shared-plan preview, the two-column Lab
inspector with a structured result card (refused files show a red *Refused*
result), a collapsible signature reference with filter and scroll wrappers, the
Home hero lattice SVG, warn tokens in all five themes and refreshed Midnight
tokens. The "Lab · Forge simulator" disclaimer card, "A practice arena Forge
owns" title and "Forge trainee vs training dummy" heading were removed; a
compact note under the arena keeps the model-only disclosure. Added
`apps/web/test/assets.test.ts` (3 tests) requiring a real PNG portrait for
every legend, a real PNG icon for every roster weapon a legend uses and
provenance for each bundled weapon icon; `vitest.config.ts` includes
`apps/web/test/**/*.test.ts`. Content data, state schema, exports, network
rules and Lab boundaries are unchanged; `CONTENT_VERSION` (data unchanged, so
`CONTENT_PATCH_SCOPE` is unchanged), `APP_VERSION`, the manifests,
`package-lock.json`, the service-worker cache, the Tauri package and
`WHAT'S_NEW` move to `.19`. Verification: `npm run check` green with 510 tests
in 34 files; the three generated-page checks pass; `extractor.py --selftest`
8/8; `sidecar.py --manifest` prints; link check 57 Markdown files, 332
relative links, 0 broken; `git diff --check` clean; in-app browser run on the
Vite dev server (`127.0.0.1:5173`, hidden tab, 509 × 545 viewport, pre-seeded
synthetic profile): the sidebar brand renders the 38 px emblem with no visible
brand text and the topbar shows only the page title; the Home hero lattice is
present; Lab shows none of the removed headings, keeps the model-only note and
renders its cards in a grid (single column at this width); a legend PNG dropped
on the inspector showed *Inspected* with the PNG signature and 260 × 257, a
plain-text file named `.js` showed a heads-up, and synthetic `MZ` bytes showed
the red *Refused* pill; all 49 legend cards and 147 images (49 portraits + 98
weapon icons) decoded (`naturalWidth > 0`) once forced eager in the hidden
tab, and the showcase opened with the real portrait and icons; Review and
Progress showed the new drop controls; no console errors or warnings and no
cross-origin requests; a second pass at 973 px desktop width confirmed the four
labelled sidebar groups, the hero lattice, the two-column inspector, and (after
the version bump) the `3.0.0-REMAKE.19` What's-new card and the `.19` Help
bullet. Screenshots were captured for Home at 973 px in Contrast (grouped
sidebar and hero lattice), Home at 509 px in Midnight, Arena and Paper
(2 × 6 tab bar), Lab and both inspector results. A Library visual screenshot
(its images are lazy and do not load while the tab is hidden) and the native
file-picker dialog were NOT RUN; drag-and-drop was exercised with a synthetic
drop event, not a pointer drag.

Release pass (25 Dec 2026, `3.0.0-remake.20`): a calmer default layout and a
Forge calendar. Removed the repeated visible page-title header (`.topbar-title`;
non-Home views keep an `sr-only` h1), added collapsible sidebar groups (the
active view's group reopens, a group closed by hand stays closed during the
visit) and `FoldCard` / `FoldGroup` (`apps/web/src/shared/ui.tsx`, title button
with `aria-expanded` / `aria-controls`, body unmounted while closed); secondary
cards start collapsed on Home, Train, Lab, Ranked, Tracker, Review, Replays,
Progress, Library, My Gameplay, About and Settings while main-task and
unsaved-draft cards stay visible. Added `packages/core/src/seasonal.ts`
(exported from core): seven authored calendar windows — New Year (30 Dec–5 Jan,
wrapping), Valentine’s Day (7–15 Feb), spring (1 Mar–31 May), summer
(1 Jun–31 Aug), autumn (1 Sep–30 Nov), Halloween (25 Oct–2 Nov) and winter
(1–29 Dec) — with local-day resolution, shorter-window overlap priority,
`SEASONAL_NOTE` / `SEASONAL_LIMITATIONS` (“not a game schedule”) and no
network use. Event palettes in `tokens.css` apply through `data-event` on
`<html>` for the dark themes only (Paper and Contrast keep their palette; six
palettes, Halloween and autumn share one). Home gains a Forge calendar strip
and Settings → Appearance a “Calendar event themes” switch (`settings.eventThemes`,
default on; missing value defaults silently, a wrong value is repaired and
reported, round-trips through backup). State schema remains v3; content data,
exports, network rules and Lab boundaries are unchanged; `CONTENT_VERSION`,
`APP_VERSION`, the manifests, `package-lock.json`, the service-worker cache,
the Tauri package and `WHAT'S_NEW` move to `.20`. Tests: new
`packages/core/test/seasonal.test.ts` (7 tests), `eventThemes` migration and
round-trip test in `storage-backup.test.ts`, new `Settings` literals in
`reports.test.ts` and `release15.test.ts`. Verification: `npm run check` green
with 518 tests in 35 files; the three generated-page checks pass; link check
57 Markdown files, 332 relative links, 0 broken; `git diff --check` clean (one
CRLF notice); `sidecar.py --manifest` prints; `extractor.py --selftest` 8/8;
in-app browser run on the Vite dev server (`127.0.0.1:5173`, hidden tab,
1320 × 728 after `activate()`): on 25 Dec 2026 `data-event="winter"`, the Home
strip and the `3.0.0-REMAKE.20` What's-new card rendered, every view had no
visible topbar h1 (non-Home views an `sr-only` h1), sidebar groups collapsed
and the active group reopened via the shortcut handler, every fold started as
listed and mounted a matching `.fold-body` on open, the Library filter switched
the article group to open with matches, the Tracker group opened to its empty
card; Midnight + winter gave accent `#5bb8f0`, the switch off removed
`data-event` and restored `#4a6cf0`, Paper stayed `#2445cf` and Contrast
`#ffd400` with `data-event` present; Help listed the `.20` bullet and About
read `3.0.0-remake.20`; no console errors or warnings, one `data:` request, no
cross-origin or non-GET requests. Screenshots were NOT RUN (hidden tab;
`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`); layout was checked by DOM geometry.
The automation `pressKey` did not deliver shortcut keys, so the shortcut handler
was exercised with a synthetic `keydown` on `window`.

Release pass (25 Dec 2026, `3.0.0-remake.21`): a richer synthetic sample clip
and a quieter topbar. `apps/web/public/samples/forge-sample-clip.webm` is
replaced by a 24 s, 1280×720, 30 fps (720-frame) abstract demo — two plain
markers (amber A, cyan B), chapters on a progress bar (START, 1 · APPROACH,
2 · EXCHANGES, 3 · RESET, END), three scripted clash points (10.5 s, 12.0 s,
13.5 s), a burned-in frame number (`frame 000`–`frame 719`) and timecode, a
watermark, and a quiet 330 Hz tone with a short soft blip at each clash — VP9
`V_VP9` + Opus (48 kHz mono), 2,551,289 bytes; it is still synthetic (not
gameplay, not Brawlhalla footage, no game art, audio or inputs). It is
generated by `scripts/gen-sample-clip.html` (WebCodecs VP9 + Opus and an
in-page WebM muxer; no ffmpeg, no new dependency), which replaces the deleted
`scripts/gen-sample-clip.sh`. The topbar player-tag pill is removed on every
view (only the Help button remains; the tag stays in the sidebar player chip)
along with its CSS rule `.topbar > .pill`. Sample-clip copy in My Gameplay,
the Replay viewer, Help, `apps/web/public/samples/README.md` and ADR 0004 item
10 describes the new clip and keeps the “not gameplay” disclosure; `AGENTS.md`
records the rule. State schema, content data, exports, network rules and Lab
boundaries are unchanged; `APP_VERSION`, `CONTENT_VERSION`, the manifests,
`package-lock.json`, the service-worker cache and the Tauri package move to
`.21`. Tests: new `apps/web/test/sampleClip.test.ts` (2 tests — WebM magic and
size cap; the header probe states 1280×720, `V_VP9`, 24 s, 1 channel at
48000 Hz, 2 tracks, doc type `webm`). Verification: `npm run check` green with
520 tests in 36 files; the three generated-page checks pass; link check
57 Markdown files / 332 relative links / 0 broken; `git diff --check` clean
(one CRLF notice for `apps/web/public/samples/README.md`);
`sidecar.py --manifest` prints; `extractor.py --selftest` 8/8; in-app
browser run on the Vite dev server (`127.0.0.1:5173`): every view's topbar read “Help” with 0 `.pill`
elements and the sidebar player chip kept the tag; the Home What's-new card
read `3.0.0-REMAKE.21`; in My Gameplay and the Replay viewer *Try the sample
clip* loaded the clip from the app's own files (`readyState` 4, 24 s,
1280×720; the My Gameplay facts listed WebM/Matroska, 2.4 MB, 0:24.0,
1280×720, `V_VP9`, “Bundled synthetic sample (not gameplay)”, and the header
fields Timecode scale 1000000 ns / EBML doc type `webm` / Tracks found in the
header 2); at 12.0 s the picture read `frame 360` / `00:12.000` and at 10.5 s
`frame 315` / `00:10.500`; Play advanced the clock (My Gameplay 0.0 → 0.96 s,
Replays 2.0 → 3.95 s); “+1 frame” from 9.0 s moved `currentTime` in ~1/60 s
steps (hidden tab: no frame callbacks, the documented fallback); Help listed
the `.21` bullet and About read `3.0.0-remake.21`; no console errors or
warnings; 56 GET requests, all same-origin (2 fetches of
`/samples/forge-sample-clip.webm`, 200 `video/webm`), none cross-origin.
Screenshots during the hidden phase were NOT RUN; after the tab became visible
(509 × 545) real screenshots of Home, About, My Gameplay and Replays were
captured and viewed. The native file picker was NOT RUN, and the buttons were
activated through the DOM rather than by pointer.

## Deliberately out of scope

These are not "todo" items; they are boundaries the product and its UI state.
ADR 0012–0016 superseded ADR 0003, ADR 0004 item 8, ADR 0005 and ADR 0009 on
25 Dec 2026; the list below is the boundary that stands after that change
(see [`docs/AI_PLATFORM.md`](AI_PLATFORM.md)).

- **Decoding `.bhreplay` / `.replay` game replays**, extracting inputs, or
  claiming frame/hitbox events from them ([ADR 0004](decisions/0004-replay-boundary-and-viewer.md)
  items 1–2, reaffirmed by [ADR 0013](decisions/0013-authorized-media-analysis.md)
  item 5). They stay `filename-only`.
- **Audio analysis, game hooks, screen capture, input injection, process
  memory, anti-cheat bypass and ranked automation** ([ADR 0013](decisions/0013-authorized-media-analysis.md),
  [AGENTS.md](../AGENTS.md)). Video frame decoding for authorised local
  recordings is no longer refused in principle: ADR 0013 and ADR 0015 permit
  it in pipeline phases, always as `visual-estimate` output (method +
  confidence), never as exact game state, hitbox, frame-data or damage facts.
  No frame decoding or sampling code exists yet in `3.0.0-remake.18`; My
  Gameplay validates and plays local video with the built-in player only.
- **Downloading, proxying, recording or bypassing YouTube media, ads or access
  restrictions** ([ADR 0012](decisions/0012-network-external-services-and-consent.md)).
  Only the official embed loaded on press and the Data API with the player's
  own key are allowed.
- **Executing, unpacking, unpickling or loading imported files; opening
  `.bhreplay` / `.replay`; running catalogued or blocked formats**
  ([ADR 0014](decisions/0014-capability-based-file-handling.md)). Capability
  levels rise only with shipped code and tests; executables, scripts, pickles
  and key material stay refused.
- **Weapon-use instructions, legend-specific drill text, frame data or
  true-combo claims** ([content policy](content-policy.md)); **invented or
  unlabelled analysis** ([ADR 0015](decisions/0015-analysis-pipeline-and-evidence.md)).
- **Accounts, cloud sync, telemetry or any background network request**
  ([ADR 0012](decisions/0012-network-external-services-and-consent.md)).
  Cloud AI only with per-request consent.
