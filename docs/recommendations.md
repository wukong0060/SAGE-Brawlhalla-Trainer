# SAGE FORGE — recommendations register (100 items)

This is the working list of what could come next for Forge, ordered by area
rather than by priority. Nothing here is promised: each item is a proposal with
a size estimate and a note about product boundaries. Items that are already
shipped are marked **Shipped** so the register doubles as a checklist.

How to read it:

* **ID** — `R01`–`R100`, stable for referencing in issues or notes.
* **Size** — `S` (an afternoon in the web app), `M` (a feature with core logic
  and tests), `L` (touches content, storage or the desktop shell).
* **Boundary** — the rule from the [content policy](content-policy.md) or an
  ADR that shapes the item, or the workaround where a capability is refused.

The boundaries that apply throughout: no weapon-use instructions, no
legend-specific drill text, no frame data or true-combo claims, `.bhreplay` /
`.replay` files are never decoded, no background or automatic network requests,
no accounts and no telemetry. Reminders stay in-app only unless the whole
notification model is revisited in a new ADR.

---

## 1. Practice & training (R01–R10)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R01 | Drill variants: warm-up, standard and short versions of every drill — **Shipped** (`.15`): six variants in `drills.json` (three `warm-up`, three `short`; 26 drills in total), `Drill.variant`, a *Variant* badge and filter in Train | A 5-minute day and a 30-minute day both have a fitting entry point | M | Authored content only; no legend-specific text |
| R02 | Rotation mode: pick 3–5 drills and rotate on a timer — **Shipped** (`.15`): *Rotation* in Train — pick 3–5 drills and rotate on a timer, session-only | Keeps a session moving without watching the clock | S | — |
| R03 | Session templates ("pre-ranked warm-up", "review day", "recovery day") — **Shipped** (`.15`): session templates stored in `sessionTemplates` (`buildSessionTemplate` in `extras.ts`) | Fewer clicks to start a familiar session | S | User-defined, stored locally |
| R04 | Drill notes: one free-text line attached to a drill log entry — **Shipped** (`.15`): an optional one-line *Note* on the drill runner, saved with the log entry and exported in the existing `note` CSV column | Captures the "felt off today" context that ratings miss | S | Exported in the drill log CSV |
| R05 | Bot-gate progress ladder with pass dates — **Shipped** (`.15`): the bot-gate ladder shows first pass dates (`botGatePassDates` in `bots.ts`) | Shows which gates were passed when, not just a tick | S | Gates stay general difficulty statements, no frame data |
| R06 | "Repeat last session" action on Home — **Shipped** (`.15`): *Repeat last session* on Home, editable before save | Re-logs a familiar session in one tap, with edit before save | S | — |
| R07 | Timer chime using the Web Audio API, off by default — **Shipped** (`.15`): `chime.ts` synthesises a short tone with Web Audio when `settings.chime` is on (off by default, no audio files) | A quiet end-of-block cue without bundling audio files | S | Local synthesis only; respects reduced motion/sound setting |
| R08 | Drill search and tag filter in Train — **Shipped**: search matches every word against title, summary, steps and success criteria (case-insensitive); area and tier filters; *Surprise me* draws from the filtered matches | The 20 drills will grow; find the right one quickly | S | — |
| R09 | Difficulty-ramp suggestions from the last 14 days — **Shipped** (`.15`): `rampSuggestion` in core shows a suggestion from the last 14 days only | Nudges the next session up or down based on logged ratings | M | Suggestion only, never auto-edits the plan |
| R10 | Guided "first three sessions" walkthrough overlay — **Shipped** (`.15`): `FIRST_SESSIONS_TOUR` walkthrough, dismissible, recorded in `toursSeen` | Turns onboarding into the first real week of practice | M | Reuses Help copy; dismissible |

## 2. Ranked & competition (R11–R20)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R11 | Tournament / event debriefs (result, what held up, what to fix, next action) — **Shipped** (Ranked → *Events & tournaments*) | Bracket experience becomes a training target | M | User-typed record only; Forge does not run brackets or fetch results |
| R12 | Pre-ranked checklist card ("warm-up done, stopping rule set, water") — **Shipped** (`.15`): a per-day checklist in `preRankedChecklists` | Makes the stopping rule part of the routine | S | — |
| R13 | Stopping-rule tracker: warn after two losses in a row or the chosen limit — **Shipped** (`.15`): `lossRunWarning` in core — an in-app warning only, never blocks play | The rule is visible while it matters | S | In-app only; never blocks play |
| R14 | Opponent archetype tags alongside free-text observations — **Shipped** (`.15`): `RankedSet.archetype` tags and the trailing CSV column `archetype` | Turns notes into something filterable later | M | Player-described tags, not legend-specific advice |
| R15 | Ranked session start/end timestamps and duration — **Shipped** (`.15`): local start/end clock and `sessionDurationMinutes` | Separates "long sessions" from "many sets" | M | Local clock only |
| R16 | Elo milestone markers on the Home graph (first Platinum, etc.) — **Shipped** (`.15`): `eloMilestones` in core and triangle markers on the Home and Progress graphs | Makes progress legible across a season | S | Drawn from synced snapshots only |
| R17 | Season rollover: archive last season's rating and record — **Shipped** (`.15`): `archiveSeason` writes a local `seasonArchives` entry that is part of backups | Keeps history when the ranked season resets | M | Archive is local and included in backups |
| R18 | "Next session focus" carried from the last event debrief to Ranked — **Shipped**: the newest debrief that wrote a next action shows in a banner on the session start form (event name and date) with a *Use as intention* button that fills the intention field; `latestEventFocus` in core | The debrief's next action shows up where the next set is logged | S | — |
| R19 | Crew / scrim log: who you played and the score — **Shipped** (`.15`): `buildScrim` stores player-typed opponent, score and note | Useful for regular practice partners | S | Optional names; stored locally, omitted from Markdown reports unless chosen |
| R20 | Export event debriefs to the Markdown report — **Shipped** (also a dedicated *Event debriefs (.csv)* export and event-log lines; goals and reminders appear in the report too) | One readable summary of a season | S | Export only; never imported back |

## 3. Review & replay study (R21–R30)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R21 | Timestamp range on a marker ("0:42–0:51") — **Shipped** (`.15`): `ReplayMarker.endSec`, sidecar and bundle version 2 (readers accept v1 and v2), `markerRangeLabel` | Describes a whole exchange instead of a single instant | S | — |
| R22 | Replay-note tags (recovery, neutral, edge-guard, mindset) — **Shipped** (`.15`): suggested tag chips beside the note tag field | Lets notes be grouped by theme | S | Theme tags only — no legend- or weapon-specific categories |
| R23 | "One thing to practise" extracted from review notes into the plan — **Shipped**: when a replay note edited in the last 30 days has a next action or a mistake marker, Train suggests a matching drill from that area (up to three, newest note first) under *From your review notes*; nothing opens or is logged until you press Open, and the weekly plan is never edited automatically (`practiceSuggestions` in core); **Shipped** in `.15`: the *From your notes* list on Review adds an *Add to <date>* button that pins a suggested drill to that day’s plan on the player’s press (`addDrillToWeek` in `plan.ts`) | Closes the loop from review to next session | M | — |
| R24 | Replay viewer: loop the current marker range with one click — **Shipped** (`.15`): loop the marker range with `markerLoopRange`, session-only | Study the exchange the marker already describes | S | Session-only, like A–B loop today |
| R25 | Sidecar export of the whole note collection in one `.forge.json` — **Shipped**: *Export all notes (.forge.json)* in Review writes every note as one bundle (`format: "sage-forge-replay-notes"`, version 1, at most 2000 notes; `buildNoteBundle` / `parseNoteBundle` in core); importing a bundle restores every note in it (R67) | Move all notes between machines in one file | M | Same format/version checks as single-note import |
| R26 | Review streak: weeks with at least one review note — **Shipped** (`.15`): `reviewStreak` in core, shown in Replays | Rewards the habit that actually improves play | S | — |
| R27 | Search and filter across replay notes by file name, date and tag — **Shipped**: every query word must match the title, file name, summary, next action or a marker's text (case-insensitive); area and last-edited (7 / 30 days) filters; the list reads "N of M replay notes" while filtering and *Clear filters* resets; `filterReplayNotes` in core | Notes stay usable after 50+ | S | — |
| R28 | Keyboard shortcut sheet inside the Replays view — **Shipped** (`.15`): *Shortcut sheet* in the Replay viewer | The viewer has many keys; discover them in place | S | — |
| R29 | Remember the last folder hint for sidecar save/load dialogs | Fewer navigation clicks per note | S | Where the browser permits directory hints; falls back silently |
| R30 | "Compare with previous review" on the same replay file name — **Shipped** (`.15`): `previousNoteForFile` and `compareNotes` in core, shown in Review | Shows how your read of the same game changed | M | Matching by file name only; never opens the `.bhreplay` |

## 4. Planning, calendar & habits (R31–R40)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R31 | Weekly calendar with today and upcoming planned sessions — **Shipped** (Progress → *Weekly calendar*) | The week is visible in one glance | M | Plan drawn for today and later only |
| R32 | Reminders with date, time and optional weekly repeat — **Shipped** (calendar + Home) | A nudge that lives where the practice is logged | M | **In-app only**: no system notifications, no background run |
| R33 | Multi-day plans: "start this drill on Tuesday", "rotate daily Mon/Wed/Fri" — **Shipped** (`.15`): `PlanPin` for a chosen day or Mon/Wed/Fri (`pinOccursOn`, `addDrillToWeek` in `plan.ts`) | Plans stop being the same seven days | M | Stored as plan variants; pure core scheduling |
| R34 | ICS calendar export of planned sessions and reminders — **Shipped**: *Calendar (.ics)* in Settings writes plan days (all-day, transparent, 14 by default, clamped 1–60) and reminders (floating local time, weekly repeat as `RRULE`) as `text/calendar` folded at 75 octets, with no `VALARM` and no sync back (`buildCalendarIcs` in core); export only, never re-imported | The user's own calendar app can show the sessions | S | Export only, no two-way sync |
| R35 | Skip / move a planned session to another day — **Shipped** (`.15`): `PlanSkip` — `skipPlanDrill` skips or moves a planned drill | Life happens; the week should adapt | S | — |
| R36 | Session reminders tied to a specific drill rather than free text — **Shipped** (`.15`): `Reminder.drillId`, and the trailing CSV column `drill_id` | Opening the reminder opens the drill | S | — |
| R37 | Weekly review prompt: "last week: 2 of 3 sessions — what is next week's target?" — **Shipped** (`.15`): weekly review prompt, dismissed per week in `weeklyReviewSeen` | A two-minute weekly ritual | S | — |
| R38 | Holiday / rest-day markers — **Shipped** (`.15`): `restDays` markers; the generated plan is empty on those days | A planned rest is not a missed day | S | — |
| R39 | Plan sharing as a small JSON file of drill IDs and days — **Shipped**: Progress → Weekly calendar → *Share this week* offers a `sage-forge-week-plan` v1 JSON file (dates, weekday, area and drill ids only — no profile, stats, notes or account) and a read-only preview that validates a picked file, lists unknown drill ids and dropped days and changes nothing (`buildPlanShare` / `parsePlanShare` in core) | Share a week's structure without sharing personal data | M | Drill IDs only; validated on import, unknown IDs skipped |
| R40 | Optional sound for due reminders while the app is open — **Shipped** (`.15`): optional chime (`settings.chime`, off by default) while the app is open; the `.ics` export still has no `VALARM` | A gentle in-app tone | S | Only while a tab is open and visible; still no system notifications |

## 5. Progress & insight (R41–R50)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R41 | Dimension trend lines over time (small multiples) — **Shipped**: each area on Progress shows a +/− change chip against the previous 14 days and the prior average, from `dimensionTrend`; **Shipped** in `.15`: `SmallMultiples` draws one 14-day line per area (`dimensionTrendSeries`, `allDimensionTrends` in `habits.ts`) | Shows whether "movement" is really improving or just being logged | M | Built from self-ratings, labelled as self-rated |
| R42 | Elo graph range selector (7 days, 30 days, all) — **Shipped**: `eloTrend` in core takes an optional `{ now, range }` window (the latest earlier sync is kept as the baseline so the window's first move still shows); Home and Progress each have 7 days / 30 days / All buttons, default All, with range-aware summary and empty-state copy | A busy season needs zooming | S | — |
| R43 | Compare two weeks side by side — **Shipped** (`.15`): `compareWeeks` in core and *This week compared with last week* on Progress | Makes the rhythm card actionable | S | — |
| R44 | Weekly digest card on Home: minutes, sessions, active days, trend arrows — **Shipped** (`.15`): `weeklyDigest` and the weekly digest card on Home | A single honest summary | S | Computed locally, no e-mail or push |
| R45 | Time-of-day pattern: when your logged sets and drills happen — **Shipped**: *Patterns in your log* on Progress groups your own logged drills and ranked sets by local time of day, with counts and ranked win rate per bucket (`timeOfDayPatterns` in core) | Some players are better in the morning; let the data say | M | Self-logged times only |
| R46 | Drill-to-outcome correlation hint ("weeks with warm-ups had more ranked sets") — **Shipped**: *Patterns in your log* compares ranked sets per week in weeks with logged drills against weeks with ranked sets only; shown only with at least two of each week type in the last eight weeks, and worded as a hint from your log, not evidence of cause (`practiceOutcomeHint` in core) | A plain-language hint, not a claim of causation | M | Wording must say "hint", never "proves" |
| R47 | Goals & targets in Progress: weekly counts (sessions, minutes, drills, ranked sets, replay notes), an area check-in score or a ranked rating, each with an optional deadline — **Shipped** | Onboarding asks for a goal; this makes it something you can measure | M | Forge only measures — it never edits the plan because of a goal; rating goals compare the latest sync only |
| R48 | CSV export that includes reminders and event debriefs — **Shipped**: *Event debriefs (.csv)*, *Reminders (.csv)* and *Goals (.csv)* are separate exports in Settings (goals carry progress as measured at export time and a `met` / `missed` / `in progress` status); reminders and goals also stay in the Markdown report and the JSON Lines event log | Complete data portability | S | Export only |
| R49 | Milestones card: first 7-day streak, first 10 reviews, first event — **Shipped** (`.15`): `milestones` in core and the Milestones card on Home | Small recognitions without gamified pressure | S | No points, no badges-as-a-service |
| R50 | "Rest week" insight: when 7 days have no activity, show a gentle summary — **Shipped** (`.15`): `restWeekSummary` and the Rest week card on Home | Coming back after a break is easier without a guilt screen | S | Tone: informative, never nagging |

## 6. Content & library (R51–R60)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R51 | Two general practice guides in Help (training mode, replay review) — **Shipped** | Community methodology is readable inside the app | M | Marked `community`; legends, weapon examples and frame numbers generalised out |
| R52 | More practice guides in the same format (e.g. "Building a warm-up", "Reviewing a loss") — **Shipped**: two more guides in Help — *Screen and controls: set up your practice space* (`community`, built from the research survey of in-game menus and community advice, with "check your current menu") and *Session structure: how long to practise and how to progress* (`authored` method: session lengths, deliberate-practice cycle, progression gates); a third Forge-authored guide — *Checking a move yourself: a Training Mode observation procedure* (fix a setup, frame-step one move, repeat three runs, record the patch and anything the screen did not show; bundles no frame numbers, damage values or true-combo claims, R52 / unblock phase P2); **Shipped** in `.15`: two more authored guides (*Building a warm-up*, *Reviewing a loss*) bring Help to seven guides (four `community`, three `authored`) | The guide library grows without new code | M | Same content-policy checks; provenance on every guide; guide tests now accept `authored` or `community`, never `verified` |
| R53 | Library search across articles, guides and file types — **Shipped** (`.15`): `searchContent` in content and *Search everything* in Library | Finding a concept beats scrolling | S | — |
| R54 | "Try it in Train" links from guides to a matching drill — **Shipped** (`.15`): `GuideSection.drillIds` and *Try it in Train* buttons on guide sections | A guide ends in a session, not a closed tab | S | — |
| R55 | Patch notes digest: one line per patch for roster changes that affect base stats | Stat changes are visible when they happen | M | Manual, dated entries with a source link; no scraped pages |
| R56 | Roster refresh diff notice: which legends changed stats after a refresh — **Shipped** (`.15`): `diffRoster` in core; the refresh notice lists added, removed and changed legends | Tells the user what actually changed | S | Compares cached roster only |
| R57 | Glossary of training terms used across the app (neutral, advantage, conditioning, …) — **Shipped** (`.15`): the Help glossary extended by 20 training terms (43 in total) | Plain language for newer players | S | Definitions only; no combo or frame-data claims |
| R58 | Authoring checklist in docs for adding a drill or guide — **Shipped**: [`docs/content-authoring-checklist.md`](content-authoring-checklist.md) turns the content policy into tick-box steps for drills, guides, Library articles, bot tiers, file types, signatures and roster rows, plus the version and check routine | Keeps new content inside the policy | S | Docs only |
| R59 | Content provenance badges shown in Train and Library cards — **Shipped** (`.15`): `ProvenanceBadge` on Library entry cards | Trust that each item says where it comes from | S | — |
| R60 | Printable one-page practice sheet (print stylesheet on the weekly plan) — **Shipped** (`.15`): `buildPracticeSheet` and a print-only block on Progress | Some players tape a plan to the desk | S | Pure CSS print styles; no PDF library |

## 7. Data, privacy & portability (R61–R70)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R61 | Automatic rolling backup file on export (keeps last 3 in the chosen folder) | Protects against clearing site data | M | Only where the File System Access API is available; otherwise manual |
| R62 | Backup preview before restore: counts of drills, sets, notes, reminders, events — **Shipped**: `previewBackup` in core verifies and migrates the file without applying it; Settings shows export date, app version and counts (plus a migration note for older schemas) and restores only after *Restore this backup* is pressed | Restoring is less blind | S | Uses existing checksum envelope |
| R63 | "Export everything as a folder" (backup JSON + CSVs + report) — **Shipped** (`.15`): `buildAllExports` returns the existing exports; *Export everything* in Settings downloads them one after another | One archive to take away | M | Export only |
| R64 | Storage usage indicator in Settings — **Shipped**: the Data card shows the stored size in bytes/KB (UTF-8 bytes of the JSON `saveState` writes; `storageBytes` in core) and it updates as data changes | Shows how much of the localStorage quota is used | S | — |
| R65 | Data repair log viewer (what was repaired on last load) — **Shipped** (`.15`): repair log in Settings → Data from the session-only `bootRepairs` | Transparency when repair-on-load fires | S | — |
| R66 | Per-section clear ("Clear replay notes", "Clear reminders") behind confirmation — **Shipped**: Settings → Data → *Clear one part* empties one of nine sections (training, check-ins, ranked, replay notes, bot attempts, reminders, events, goals, tracked players & ladder cache) after a second confirming click; the player card, settings and every other section are kept; `clearSection` in core | Users can tidy one part without starting over | S | Confirmation required; never deletes without it |
| R67 | Import sidecars in bulk from a multi-file selection — **Shipped**: the Review import field accepts several `.forge.json` files at once (single-note sidecars or whole-notes bundles); each file is validated on its own, existing notes are kept, a note with the same id is replaced and per-file errors are listed | Review notes from several sessions at once | M | Same format checks; existing notes kept |
| R68 | Checksum shown in backup filename or summary for manual matching — **Shipped**: *Export backup* names the checksum in its confirmation and the restore preview shows the checksum read from the file, so the two can be compared before restoring (`BackupSummary.checksum` in core) | Sanity check that the file is the one you think | S | — |
| R69 | Optional passphrase-based encryption of backups | Backups sometimes live in cloud folders | L | Pure-TS AES-GCM via WebCrypto; clearly labelled as backup-only, not account security |
| R70 | Desktop-only: backup on a schedule to an app-chosen folder | The reliable version of R61 for desktop users | M | Desktop shell only; off by default |

## 8. Accessibility, comfort & themes (R71–R80)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R71 | Font-size control (Compact / Comfortable / Large) — **Shipped** (`.15`): `settings.fontSize` (Compact / Comfortable / Large, `data-font-size`) | Reading-heavy Help and guides benefit most | S | Scales type tokens, not layout width |
| R72 | High-contrast theme alongside Midnight, Noir, Arena and Blueprint paper — **Shipped** (`.15`): a fifth theme, `contrast` | Low-vision and bright-room use | S | New `[data-theme]` token block only |
| R73 | Full keyboard navigation pass with visible focus rings on every control — **Shipped** (`.15`): focus-visible rings, focusable calendar cells with `aria-current`, tab order | Charts, calendar cells and tabs included | M | — |
| R74 | Screen-reader labels for the Elo graph and rhythm heatmap as data tables — **Shipped** (`.15`): `<details>` data tables under the Elo graph and rhythm strip with screen-reader captions | Graphs get an equivalent text form | S | Uses existing summary builders |
| R75 | Reduced-motion coverage for the Elo line draw-in and page transitions — **Shipped** (`.15`): reduced-motion rules for line draw-in and view transitions | Already partly present; extend to new cards | S | Respects `settings.reduceMotion` and OS setting |
| R76 | Colour-blind-safe Elo up/down cues: add ▲ / ▼ glyphs beside colour — **Shipped** (`.15`): `trendGlyph` and ▲ / ▼ glyphs beside the Elo colours | Green/red alone excludes some readers | S | Colour stays, glyph added |
| R77 | Focus-visible outline on calendar day cells and reminder checkboxes — **Shipped** (`.15`): focus-visible outlines on calendar cells and reminder checkboxes | Keyboard use of the new calendar | S | — |
| R78 | Plain-language mode for technical labels ("stats sync" → "update my rank") — **Shipped** (`.15`): `settings.plainLanguage` and `pickPlain` | Lowers jargon for new players | M | Labels in one map for consistency |
| R79 | Print stylesheet for a single guide article — **Shipped** (`.15`): `buildGuidePrintText` and *Print this guide* in Help | Guides can be read as paper too | S | — |
| R80 | Optional larger click targets on the phone tab bar — **Shipped** (`.15`): `settings.largeTargets` and `data-large-targets` | Nine tabs need comfortable hit areas | S | — |

## 9. Desktop app & platform (R81–R90)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R81 | Compile and verify the Tauri shell — **Shipped (in part)**: `cargo check` passes in CI (`.github/workflows/ci.yml`, run 51596359394); building an installer and running the window remain open | The desktop build is the main unverified piece | L | Needs a Rust toolchain machine for `tauri dev` / `tauri build`; see `apps/desktop/README.md` |
| R82 | Desktop single-instance focus | Avoids two copies fighting over the same storage | S | Tauri plugin; unverified until R81 |
| R83 | Native "open video" only in the Replay viewer via Tauri dialog | Better file picking than the webview fallback | M | Still only the four supported video formats |
| R84 | Desktop auto-update channel with signed bundles | Keeps a local-first app current | L | Explicit check only; no telemetry |
| R85 | Tray icon with an in-app reminder badge — **while the app is open** | A visible cue that does not require system notifications | M | No background daemon, no OS notification permission |
| R86 | Open Forge at login (opt-in, off by default) | Routine without a system service | S | Desktop setting only |
| R87 | PWA manifest + installable web build — **Shipped**: `manifest.webmanifest`, authored shield icons and a shell-only service worker (`public/sw.js`, registered in production builds over http(s) only) cache same-origin GET responses and never intercept or cache `api.brawlhalla.com`; it has no push, sync or analytics code (ADR 0010). Installing and offline use were not exercised in a browser run in this release | Try on a phone/tablet without a store | M | Service worker caches the shell only; no background sync |
| R88 | Platform builds in CI (Windows, macOS universal, Linux AppImage) | Users get a binary per platform | L | CI workflow exists and is green (checks only: web check + `cargo check`); bundling installers per platform is still open — **in part** |
| R89 | Desktop storage adapter check: persistence under the Tauri origin | Confirms backups and autosave behave the same as web | S | Depends on a first `tauri dev` / window run (R81; `cargo check` already passes in CI) |
| R90 | Optional keyboard shortcut remapping — **Shipped** (`.15`): Settings → Shortcuts; `SHORTCUT_DEFS` / `resolveShortcuts` in core, local and in-app only | Players have strong muscle memory | M | Stored locally; reset to defaults |

## 10. Onboarding, help & community (R91–R100)

| ID | Recommendation | Why it helps | Size | Boundary / note |
| --- | --- | --- | --- | --- |
| R91 | Help section holding all trainer info, views, privacy, shortcuts and FAQ — **Shipped**; extended with the six-step training loop and a 22-term plain-language glossary | One place answers "how does this work?" | M | Static copy, version-stamped |
| R92 | "What's new" card after an update, linking to Help — **Shipped** (`.15`): `WHATS_NEW` / `whatsNewFor` and the What’s new card on Home | Returning users see changes without a changelog hunt | S | Local `APP_VERSION` compare; dismiss stored locally |
| R93 | Inline help links: a small "?" beside complex controls that opens the matching Help section — **Shipped**: `go('help', 'help-data')` from Settings and `go('help', 'help-replays')` from Replays scroll straight to that Help section; **Shipped** in `.15`: `HelpLink` inline `?` links on Progress (rhythm chart, Elo data), Settings → Data and the Library | Contextual answers | S | Anchors already exist in Help (`#help-…`) |
| R94 | Help search box across help, guides and FAQ — **Shipped**: a *Search this page* box filters the Help page, every guide section and the FAQ on-device — every typed word must appear in the title, body or a table row; matches show the section, a snippet and a jump link (opening a matching FAQ answer), and Clear restores the full page (`HELP_INDEX` in Help) | Help is now long enough to need it | S | Client-side only |
| R95 | FAQ "ask a question" note that opens a prefilled issue template — **Shipped** (`.15`): an FAQ note linking to the repository’s issue form | Users with problems know where to go | S | No in-app form posting; opens a link only on click |
| R96 | Guided tour of each view (3–5 callouts, dismissible) on first visit — **Shipped** (`.15`): `TOURS` and `GuidedTour`, recorded in `toursSeen` | New users find the review → plan loop faster | M | Local flags per view; no telemetry |
| R97 | Plain-English privacy page in Help (already partly in "Data & privacy") with a per-feature network table — **Shipped** (`.15`): *Every network request Forge can make* table in Help → Data & privacy | Builds trust in "local-first" | S | Table generated from the same list of network actions |
| R98 | Changelog in the repo and a short version line in Help — **Shipped**: [`CHANGELOG.md`](../CHANGELOG.md) at the root; Help footer shows `Version` and `content`, About shows the build block | Users and contributors see what changed | S | Markdown file at the repo root |
| R99 | Keyboard-shortcut cheat sheet as a toggleable overlay (`?`) anywhere — **Shipped** (`.15`): the `?` shortcut overlay (`shortcutForPressed`), ignored while typing in inputs | Discoverable, interruptible | S | Disabled while typing in inputs |
| R100 | Optional "share a plan" card with a screenshot-free text summary — **Shipped**: *Share this week* on Progress → Weekly calendar shows a read-only plain-text week summary with drill titles, minutes and totals and a *Copy text* button; nothing is uploaded (`planShareText` in core) | Players can compare training weeks in a chat without sharing data | S | Text copy only, user-initiated |

---

## Where these came from

* Gaps named in [`docs/roadmap.md`](roadmap.md) (desktop verification, patch
  versioning, sidecar, replay-viewer browser checks).
* The two Brawl Academy practice guides now in Help (replay review and training
  mode) — many items make their routines easier to keep.
* The boundary documents in [`docs/decisions/`](decisions/README.md) and
  [`content-policy.md`](content-policy.md): any item that would cross a boundary
  either carries a workaround or is not listed.

## Built from the plans archive (not register rows)

`3.0.0-remake.13` built the plan-archive items that had been waiting on an ADR
(ADR 0008, ADR 0009): the Forge-owned simulator and Lab view with Track B
schemas, numpad notation, dummy scripts, trials, frame meter, save states,
ghosts and scripted partners ([FORGE_SIMULATOR.md](FORGE_SIMULATOR.md)); Bifrost
export importers, the AVI header probe, the file-signature inspector and the
offline extractor prototype ([BIFROST_INTEGRATION.md](BIFROST_INTEGRATION.md),
[MEASUREMENT_PIPELINE.md](MEASUREMENT_PIPELINE.md)). None of these was a
register item, so no row above changed.

`3.0.0-remake.14` (ADR 0010) closed the register items that followed from them:
the signature inspector is now a data-driven table of 40 signatures in 10
families with 21 text kinds and header probes for 13 formats
([`docs/file-signatures.md`](file-signatures.md), generated from the table);
ICS calendar export (R34), week-plan sharing with a read-only preview (R39,
R100), the whole-notes bundle (R25) with multi-file import (R67), reminders and
goals CSV (R48), the backup checksum shown at export and in the restore preview
(R68), the authoring checklist (R58), Help search (R94) and the PWA manifest
with a shell-only service worker (R87) shipped in the same batch.

`3.0.0-remake.15` (ADR 0011) shipped the whole buildable-now list from
[`docs/remaining-backlog.md`](remaining-backlog.md) section A — 56 register items
plus the remainders of R23, R41, R52 and R93, marked **Shipped** above: drill
variants, rotation mode, session templates, drill notes, the bot-gate ladder,
repeat last session, the synthesised chime, ramp suggestions, the first-sessions
walkthrough, the pre-ranked checklist, stopping-rule warning, opponent archetype
tags, session duration, Elo milestones, season archives, the scrim log, ranged
markers and the marker loop, suggested note tags, review streak, the Replays
shortcut sheet, previous-review comparison, multi-day plan pins, skip/move, rest
days, drill-linked reminders, the weekly review prompt, reminder chime, week
comparison, weekly digest, milestones, the rest-week card, the roster diff
notice, *Export everything*, the repair log, small multiples, two more guides,
Library search, *Try it in Train*, glossary terms, provenance badges, print
sheets, font size, the high-contrast theme, keyboard and focus passes, data
tables, reduced motion, ▲ / ▼ glyphs, plain-language mode, larger targets,
shortcut remapping, the What’s new card, the remaining `?` links, the FAQ issue
link, first-visit tours, the network table and the `?` overlay.

Still open: platform installer builds (R88, in part), the desktop storage check
(R89) and the owner-gated desktop plugins (R70, R82–R86) — the full classified
list of every remaining item is in
[`docs/remaining-backlog.md`](remaining-backlog.md).

`3.0.0-remake.16` was a documentation-and-content pass with **no register row
changed**: the 62 links of the community guide directory shipped in the Library
(links only, `community`), [`docs/status.md`](status.md) is now generated from
this register by `scripts/write-status-doc.mjs` and checked against the backlog,
[`docs/inventory-triage.md`](inventory-triage.md) classifies every line of the
planning inventory, and five draft ADR amendments sit in
[`docs/proposals/`](proposals/README.md) (not adopted; nothing there may be
built until an ADR exists). Counts stay at 87 shipped, 1 in part and 12 open.

`3.0.0-remake.17` adopted ADRs 0012–0016 in answer to the owner's AI
gameplay-intelligence expansion brief: ADR 0003, ADR 0004 item 8, ADR 0005 and
ADR 0009 are superseded without changing any register row. What the old
"closed by rule" lines used to refuse is now scheduled by phase in
[`docs/AI_PLATFORM.md`](AI_PLATFORM.md) (authorised local video analysis,
official YouTube study, local pro database, gated comparisons, evidence-linked
coaching); replay decoding, audio analysis, hooks and YouTube downloading stay
closed. Counts remain 87 shipped, 1 in part and 12 open.
