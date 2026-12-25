# SAGE FORGE 3.0 — status and roadmap

This page is the honest ledger: what the remake does today, how it is checked,
and what is still open. "Checked" means covered by automated tests and the
production build in this repository; "unverified here" means the code exists
but could not be run in the authoring environment. Decisions behind the status
are in [`docs/decisions/`](decisions/README.md).

## Shipped (covered by `npm run check`)

| Area | What is there | Checked by |
| --- | --- | --- |
| Local-first core | State schema v3, ordered migrations (v1 → v2 → v3), repair-on-load, blocked screen for newer or unreadable data, checksummed backup/restore, and a **restore preview** — the chosen file is verified and summarised (export date, app version, counts) and nothing is replaced until you confirm. Settings → Data shows the stored size and can clear one section at a time behind a confirming click, keeping profile, settings and every other section. | `storage-backup.test.ts` (`storageBytes`, `clearSection`), `packages/core` `tsc`, live browser check |
| First use | Onboarding (profile, goal, weekly target, up to three legends, optional preferred legend). | web `tsc`, preview walkthrough |
| Home | Ranked mini-profile with synced Elo, tier banner, next-tier gap from labelled community cutoffs, and an **Elo trend line graph** built from saved syncs — segments are green when Elo rose and red when it dropped since the previous sync, grey on no change, with a "since first sync" summary and a **range selector** (7 days / 30 days / All, default All). Week plan and today's tasks. | `brawlhalla.test.ts` (`eloTrend` with and without a range window), live browser check with a synthetic 7-sync history |
| Training | 20 authored drills with scoring, timers and a drill log; session logging; **search** by title, summary, step or success criteria (every word must match) plus area and tier filters; **Surprise me** starts a random drill from the filtered matches. **From your review notes**: when a replay note from the last 30 days has a next action or a mistake marker, a matching drill from that area is suggested (up to three, newest note first); nothing opens or is logged until the player presses Open. | `drills.test.ts` (`filterDrills`), `plan.test.ts`, `habits.test.ts` (`practiceSuggestions`), live browser check |
| Guided assessment & planning | Self-assessment, dimension scores and a generated weekly plan. | `assessment.test.ts`, `plan.test.ts` |
| Lab (Forge simulator) | A practice sandbox that runs **Forge's own** 60 Hz simulator on model placeholder values for its trainee character (not Brawlhalla data): keyboard-driven arena drawn with original shapes, step/play/reset, start presets, dummy guard modes, recorded dummy slots, numpad notation entry, frame meter labelled *Model placeholder*, three built-in trials, and a file reader for user-picked Bifrost exports, a file-signature inspector driven by a data-driven table (40 signatures, 21 text kinds; refusing executables, plugins, pickles, PEM material and shebang scripts by name) and bounded header probes for 13 formats that read dimensions, frame rate, duration or sample rate from the bytes in memory and never payloads. Session-only: nothing is written to `localStorage`. See [FORGE_SIMULATOR.md](FORGE_SIMULATOR.md), [BIFROST_INTEGRATION.md](BIFROST_INTEGRATION.md), [MEASUREMENT_PIPELINE.md](MEASUREMENT_PIPELINE.md), ADR 0008, ADR 0009 and ADR 0010. | `fg.test.ts`, `mechanics.test.ts`, `sim.test.ts`, `training.test.ts`, `bifrost.test.ts`, `fileSignatures.test.ts`, `headerProbes.test.ts`, `content.test.ts`; in-app browser run on 25 Dec 2026 (hidden tab, before the `.14` table expansion): nav entry, render of all six cards, step ×5 (`Frame 5`), arena key held (`d`) recorded in the input history, `99Q` rejected with "Unknown button “Q” at position 2", `236P` stepped 3 frames showing `↓`, `→↓`, `→L`, built-in *Close-range light* trial passed, and the file reader on a synthetic stats JSON, frame log, `.exe` (refused) and AVI header; `localStorage` length unchanged (991 → 991) throughout; 60 fps Play rate and a screenshot not observable in the hidden tab (see below) |
| Ranked | Ranked session and set logging, opponent observations, stopping rule. When the newest event debrief wrote a next action, the session start form shows it with a *Use as intention* button that fills the intention field. | `ranked.test.ts`, `events.test.ts` (`latestEventFocus`), live browser check |
| Events & tournaments | Event debriefs (name, date, event type, format, placement, sets won/lost, what held up, what to fix, one next action) with totals and a history list on Ranked. Pure record keeping — no brackets or fetched results. | `events.test.ts`, preview form + saved debrief |
| Goals & targets | Goals the player writes for themselves on Progress: five weekly counts (sessions, minutes, drills, ranked sets, replay notes) that reset every Monday, an area check-in score (1–5 in 0.5 steps) and a ranked rating, each with an optional deadline. Measured from logged data only; Forge never edits the plan because of a goal. | `goals.test.ts`, preview add-goal flow |
| Calendar & reminders | Monday-first weekly calendar on Progress (7 day cells, planned sessions for today and later, logged time, ticks); reminders with date, time and one-off/weekly repeat; today's reminders on Home. **In-app only** — no notification permission, no background run, no system notifications; *Calendar (.ics)* in Settings exports planned days and reminders as a one-way file with no `VALARM`. *Share this week* on the weekly calendar offers a read-only text summary and a `sage-forge-week-plan` v1 JSON file of dates, areas and drill ids only, and a picked shared file gets a read-only preview that never touches saved state. | `calendar.test.ts`, `ics.test.ts`, `planshare.test.ts`, preview add-reminder flow |
| Review | Replay notes by file name with markers, summary, next action and area tags; each note can be exported as a dated `.forge.json` sidecar and a sidecar can be imported (adds the note, keeps existing notes; format/version checked). *Export all notes* writes one `sage-forge-replay-notes` v1 bundle (up to 2000 notes); the import field accepts several `.forge.json` files at once — single-note sidecars or a bundle — keeping existing notes, replacing a note with the same id and listing per-file errors. The notes list has **search** (every word matches title, file name, summary, next action or marker text, case-insensitive) plus area and last-edited (7 / 30 days) filters, an "N of M" count, *Clear filters* and a no-match state. | `replays.test.ts` (`filterReplayNotes`), `fixtures.test.ts`, live browser check |
| Replays (viewer) | Local video playback (MP4/WebM/MKV/MOV) with speed, ±5 s, ±1 frame step, marker rail, marker add/remove saved to the note, an **A–B loop** (session-only, keys A/B/O), and a bundled **synthetic sample clip** (*Try the sample clip*) so the player can be tried without a recording. | `player.test.ts` (`loopRange`, `loopRewind`), `reports.test.ts`, content tests; in-app browser on 24 Dec 2026 (sample clip and local-file input): decode, play/pause, +1 frame, A–B loop wrap during live playback, −1 frame after pause, marker saved from the playhead — see ADR 0004 |
| Progress | Elo trend graph (same green/red line as Home, with the same 7 days / 30 days / All range selector), rating stats, dimension progress and summary cards. **Patterns in your log**: the player's own logged drills and ranked sets grouped by local time of day (counts and win rate per bucket), and a comparison of ranked sets per week in weeks with logged drills against weeks with ranked sets only — shown only with at least two of each week type in the last eight, and labelled as a hint from the log, not evidence of cause. | `progress.test.ts`, `habits.test.ts` (`timeOfDayPatterns`, `practiceOutcomeHint`), `coach.test.ts`, `ranks.test.ts`, `brawlhalla.test.ts`, live browser check |
| Library | Provenance-first articles, legend roster with official portrait PNGs and base stats, **legend cards** (open a legend for a game-style card with portrait, weapon icon PNGs and 10-block stat bars; *Save card as PNG* draws a 1000×600 image on a local canvas; compare two legends’ stats and shared weapons; *Roll a legend*, optionally narrowed to one weapon, never repeating the open legend). Roster, weapons and portraits checked against the live API and CMS with `scripts/verify-roster.mjs`. Weapons are roster tags with official glyphs; file-type capability registry. | `content.test.ts` |
| Tracker | Brawlhalla player lookup by numeric ID on the public v1 API (it has no search by name; ID numbers are shown on the ladders), up to 12 tracked players with manual *Refresh* (ranked 1v1 stats, rating comparison against your own synced rating, top three legends), cached top-100 ladder for 1v1, 2v2, 3v3 or solo 2v2 in a chosen region with region, name and minimum-games filters, CSV export of the filtered table, and power rankings derived from the cached rows (best win rates with 20+ games, regional leaders, main legends of the players you track, where your rating would land among the cached rows). Every request is an explicit button press. | `tracker.test.ts`, `brawlhalla.test.ts` (URL rules, 1v1/2v2/3v3/solo 2v2 parsing, page merge, filters, rankings, CSV, `trackedLegendMains`, `ladderPosition`, `compareTracked`); client and parser run against the live v1 API on 24 Dec 2026 (100 rows per ladder, ID lookup, bad-ID message) |
| About | Reached from *About this build* in the sidebar or Settings: app version, storage key and schema, content version, what is bundled, provenance and the plain-language "What this build does not do" list. | preview |
| Settings | Stats sync, legend refresh, exports (Markdown report including goals, reminders and event debriefs; CSV drill log, ranked sets, event debriefs, reminders and goals; JSON Lines event log; `.ics` calendar, one-way with no alarms), backup/restore with a confirm-first preview that shows the checksum (also named in the export confirmation), **stored size** (UTF-8 bytes of the saved JSON) and **Clear one part** (nine sections, each behind a confirming click), reduce motion, theme picker (Midnight default / Noir / Arena / Blueprint paper), *About this build* link. | `reports.test.ts`, `brawlhalla.test.ts`, `storage-backup.test.ts`; Arena, the Help anchor and the clear flow checked in preview |
| Help | The trainer explained in one place, laid out to read: five-step start, the six-step training loop, what each view does (including Lab, Tracker and About), Replay viewer limits, data & privacy, a 22-term glossary, shortcuts, a 16-question FAQ, "what's planned", and five practice guides (training mode, replay review, screen and controls, session structure, observation procedure — 7, 7, 7, 6 and 6 sections) rendered from typed content. A *Search this page* box filters the page, every guide section and the FAQ on-device (every typed word must match); matches show a snippet and a jump link that opens the section or FAQ answer. | `content.test.ts`, preview |
| Offline shell (web) | Production build ships `manifest.webmanifest`, authored shield icons (`public/icons/`, generated by `scripts/gen-app-icon.mjs` plus a hand-written SVG) and a shell-only service worker (`public/sw.js`, registered only in production over http(s)): same-origin GET shell responses are cached with a network-first navigation fallback, older `sage-forge-shell-*` caches are removed on activate, `api.brawlhalla.com` is never intercepted or cached, and there is no push, sync or analytics code (ADR 0010). Not yet exercised in a browser run. | production build; `sw.js` reviewed by hand |
| Content | 20 drills, 5 bot gates, 8 library articles, 5 practice guides (3 `community`, 2 `authored`), 49 legends, 14 weapons, 114 file types and a 40-signature inspection table (34 `inspect-header`, 6 `refuse-run`) in 10 families — each with provenance. Content version `3.0.0-remake.14`. | `content.test.ts` |
| Docs | Ten ADRs, content policy, [content authoring checklist](content-authoring-checklist.md), [Forge simulator notes](FORGE_SIMULATOR.md), [Bifrost integration notes](BIFROST_INTEGRATION.md), [measurement pipeline notes](MEASUREMENT_PIPELINE.md), a [file-type capability page](file-types.md) and a [file-signature inspection page](file-signatures.md) generated from their tables by `scripts/write-file-types-doc.mjs` and `scripts/write-signatures-doc.mjs`, a 100-item [recommendations register](recommendations.md), a [remaining backlog](remaining-backlog.md), a [plans archive](plans/README.md) (6 plans) and a [research archive](research/README.md) (6 notes) with evidence labels, this roadmap, README, [CHANGELOG](../CHANGELOG.md), [`AGENTS.md`](../AGENTS.md), `.editorconfig`, `.gitattributes`. | review; generated pages checked by `content.test.ts`; relative link check run on 25 Dec 2026 (42 Markdown files, 208 relative links, 0 broken) |
| Sidecar contract | Stdlib-only Python stub printing its capability manifest, plus one by-hand measurement-extractor prototype (`extractor.py`, ADR 0009): colour-mask box fitting, centroid tracking and a self-check over synthetic PPM frames, with a stubbed damage-readout OCR step and no dependencies. Never started by the app. Synthetic fixtures for sidecars and roster payloads. | `fixtures.test.ts`; `python services/sidecar-python/extractor.py --selftest` (8 checks, synthetic 64×48 PPM frames) |

Current automated check: **436 tests in 31 files** (368 before `3.0.0-remake.14`
plus `ics.test.ts`, `planshare.test.ts` and `headerProbes.test.ts`), TypeScript
checks for core and web, and a production Vite build. GitHub Actions `CI`
(`.github/workflows/ci.yml`) runs the same check on Node 20 (job `web`) and
`cargo check` for the Tauri shell on Ubuntu (job `desktop`); first green run
2026-12-24, run 51596359394. Roster data and portraits were checked against the
live API and CMS with `scripts/verify-roster.mjs` (49/49 legends matched on
name, weapon pair and base stats; 49/49 portraits byte-identical). Workspace,
app, content and Tauri versions all read `3.0.0-remake.14`; changes are listed
in [`CHANGELOG.md`](../CHANGELOG.md).

Four themes ship: Midnight (default), Noir, Arena (the game-like skin: sharp
corners, uppercase headings, ember accent, edge-lit cards) and Blueprint paper
(light). Theme choice is stored as `settings.theme` inside the same local state
(no schema bump, no migration for the new name): data saved before themes
existed takes the dark Midnight default
without being marked as repaired, an unknown theme name is repaired to the
default, and the choice travels with backups. The Elo graph only draws what was
actually synced — with fewer than two rated syncs for the connected player it
shows a "sync again after more sets" note instead of a line.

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

## Open work

Ordered roughly by value for a player.

1. **Verify the desktop shell at runtime** on a machine with Rust (build,
   bundle, window, `localStorage` persistence under `forge.sage.desktop`, CSP
   behaviour). `cargo check` already passes in CI (`.github/workflows/ci.yml`,
   job `desktop`); `npx @tauri-apps/cli dev` in `apps/desktop/` is the remaining
   manual step. Record the outcome in `apps/desktop/README.md`.
2. **Patch-versioned knowledge.** The roster and base stats can follow patches
   through the legend roster refresh; drills, bot gates and library entries are
   deliberately patch-independent and have no patch-tagged variants yet.
3. **Optional local helper (Python sidecar).** `sidecar.py` is still a stub
   manifest; `extractor.py` is a by-hand prototype over synthetic PPM frames
   (ADR 0009). Not started by the app, no dependencies. Anything more — a vision
   package, damage OCR, video frame decoding — needs a written proposal first.
   Logic stays in core (ADR 0002).
4. **Work through the [recommendations register](recommendations.md) and the
   [remaining backlog](remaining-backlog.md).** The register holds 100 candidate
   additions in ten areas; the backlog classifies every open one as buildable
   now (56), owner-gated (12) or closed by rule, and lists what the owner needs
   to provide (real Bifrost and AVI files, a capture decision, a dependency
   decision, a Rust machine). Pick by value, not by order.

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

## Deliberately out of scope

These are not "todo" items; they are boundaries the product states in its UI.

- **Decoding `.bhreplay` / `.replay` game replays**, extracting inputs, or
  claiming frame/hitbox events from them ([ADR 0004](decisions/0004-replay-boundary-and-viewer.md)).
- **Frame extraction, hitbox overlays or audio analysis** from video. The only
  exception is [ADR 0009](decisions/0009-user-provided-file-contracts.md): a
  by-hand Python prototype fits boxes in **synthetic PPM frames** passed on the
  command line, and the core reads an AVI header (timing and dimensions) without
  decoding frames. Video frame decoding, OCR of real footage, overlays over game
  footage and audio stay refused.
- **Opening, running or converting catalogued or blocked file types**
  ([ADR 0005](decisions/0005-file-type-registry-and-exports.md)).
- **Weapon-use instructions, legend-specific drill text, frame data or
  true-combo claims** ([content policy](content-policy.md)).
- **Accounts, cloud sync, telemetry or any background network request**
  ([ADR 0003](decisions/0003-explicit-only-network.md)).
