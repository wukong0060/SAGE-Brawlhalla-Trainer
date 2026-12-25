# Remaining backlog — every open item, classified

Written on 25 Dec 2026, after `3.0.0-remake.14`. It answers one question
honestly: **what is left, and what does it wait on?** The source list is the
100-item [recommendations register](recommendations.md) plus the ideas still
sitting in the [plans archive](plans/README.md) and
[research archive](research/README.md). Nothing here is new scope: every line
either already has an ID or is a boundary recorded in an ADR.

How to read the classes:

- **Buildable now** — no ADR change, no owner decision, no new dependency, no
  credential or machine this workspace does not have. It still needs scoping,
  tests and a version entry like any other change.
- **Owner-gated** — needs something only the owner can give: an approval, a
  credential, a signed artefact, a real file, or a machine with Rust and a
  display. The gate is named on each line.
- **Closed by rule** — refused by an accepted ADR or the content policy. Not a
  todo; listed so the question is not re-argued from scratch. Re-opening one
  needs a new ADR that names the clause it replaces.

Register rows marked **Shipped** in the register are not repeated here. Two
tools keep this page honest: `npm run check` and the relative link check both
cover it, and the counts below match the register on the date above.

## At a glance

| Class | Count | Where |
| --- | --- | --- |
| Register items shipped | 27 | [register](recommendations.md) |
| Register items shipped in part (remainder listed in B) | 5 | section B below |
| Register items open | 68 | sections A, C |
| — buildable now in the web app | 56 | section A |
| — owner-gated | 12 | section C |
| Closed by rule or needing a new ADR first | 12 topics | section D below |

## A. Buildable now in the web app (56 register items)

Sections A and B together name 59 rows: 56 open items plus the three partly-shipped rows (`R41`, `R52`, `R93`) whose remainder is buildable. No boundary moves; state changes, where needed, are additive under schema v3
with migration tests and backup compatibility as ADR 0001 requires.

### Practice & training (9): R01, R02, R03, R04, R05, R06, R07, R09, R10

- `R01` Drill variants (warm-up, standard, short) — authored content: new drill
  rows in `drills.json`, provenance and the authoring checklist apply.
- `R02` Rotation mode — pick 3–5 drills and rotate on a timer.
- `R03` Session templates — user-defined, stored locally (additive state).
- `R04` Drill notes — one free-text line on a drill log entry; also needs a
  drill-log CSV column (shared export format: version note and tests).
- `R05` Bot-gate progress ladder with pass dates — additive to bot-gate
  attempts.
- `R06` Repeat last session on Home — pre-filled, edit before save.
- `R07` Timer chime with Web Audio (synthesised, off by default, no audio
  files); respects reduced motion/sound preference.
- `R09` Difficulty-ramp suggestions from the last 14 days — suggestion only,
  never edits the plan.
- `R10` Guided "first three sessions" walkthrough overlay — reuses Help copy,
  dismissible.

### Ranked & competition (7): R12, R13, R14, R15, R16, R17, R19

- `R12` Pre-ranked checklist card (warm-up done, stopping rule set, water).
- `R13` Stopping-rule tracker — in-app warning after two losses in a row or the
  chosen limit; never blocks play.
- `R14` Opponent archetype tags — player-described tags beside free-text
  observations.
- `R15` Ranked session start/end timestamps and duration — local clock only.
- `R16` Elo milestone markers on the Home graph — drawn from synced snapshots
  only, no new network call.
- `R17` Season rollover archive — local, included in backups.
- `R19` Crew / scrim log — who you played and the score; user-typed only.

### Replays & review (6): R21, R22, R24, R26, R28, R30

- `R21` Marker timestamp range ("0:42–0:51") — additive to the note's markers;
  sidecar format version bump and tests on both sides.
- `R22` Suggested replay-note tag chips (recovery, neutral, edge-guard,
  mindset) beside the existing free-text tag field; tags are already stored.
- `R24` Loop the current marker range in the Replay viewer with one click.
- `R26` Review streak — weeks with at least one review note, from local logs.
- `R28` Keyboard shortcut sheet inside the Replays view.
- `R30` Compare with previous review for the same replay file name — local
  notes only, matched by file name.

### Planning, calendar & habits (10): R33, R35, R36, R37, R38, R40, R43, R44, R49, R50

- `R33` Multi-day plans — start a drill on a chosen day or rotate Mon/Wed/Fri.
- `R35` Skip / move a planned session to another day.
- `R36` Reminders tied to a specific drill (opening the reminder opens the
  drill).
- `R37` Weekly review prompt on the first open after a week ends.
- `R38` Holiday / rest-day markers.
- `R40` Optional synthesised chime when a reminder falls due **while the app is
  open** — in-app only, consistent with ADR 0007; the `.ics` export carries no
  alarm.
- `R43` Compare two weeks side by side on Progress.
- `R44` Weekly digest card on Home (minutes, sessions, active days, trend
  arrows) from local logs.
- `R49` Milestones card (first 7-day streak, first 10 reviews, first event).
- `R50` "Rest week" gentle summary when 7 days have no activity.

### Progress, data & backup (3 + 2 remainders): R56, R63, R65, R41, R52

- `R56` Roster refresh diff notice — compare the previous and new
  `rosterCache` locally after a refresh (no new request).
- `R63` "Export everything" — trigger the existing exports one after another
  (backup JSON + CSVs + report); the browser may ask for one download
  permission, nothing else is needed.
- `R65` Data repair log viewer — show what repair-on-load fixed on the last
  load (session-only report; nothing new is stored).
- `R41` (remainder) Small-multiples trend lines per area; the +/− chips and
  14-day averages already shipped.
- `R52` (remainder) More practice guides in the same typed format (e.g. a
  "Building a warm-up" or "Reviewing a loss" guide) — content work under the
  [authoring checklist](content-authoring-checklist.md); guides stay `authored`
  or `community`, never `verified`.

### Content & Library (4): R53, R54, R57, R59

- `R53` Library search across articles, guides and file types.
- `R54` "Try it in Train" links from guides to a matching drill.
- `R57` Glossary of training terms — extend the existing Help glossary where
  terms are missing rather than duplicating it.
- `R59` Content provenance badges shown in Train and Library cards.

### Print (2): R60, R79

- `R60` Printable one-page practice sheet — print stylesheet on the weekly
  plan.
- `R79` Print stylesheet for a single guide article.

### Accessibility, themes & controls (9): R71, R72, R73, R74, R75, R76, R77, R78, R80

- `R71` Font-size control (Compact / Comfortable / Large) — stored in
  `settings`, additive.
- `R72` High-contrast theme alongside the four shipping themes.
- `R73` Full keyboard navigation pass with visible focus rings (charts,
  calendar cells, tabs).
- `R74` Screen-reader labels for the Elo graph and rhythm heatmap as data
  tables.
- `R75` Reduced-motion coverage for line draw-in and page transitions on the
  newer cards.
- `R76` Colour-blind-safe Elo up/down cues — add ▲ / ▼ glyphs beside colour
  everywhere the green/red colouring is used.
- `R77` Focus-visible outline on calendar day cells and reminder checkboxes.
- `R78` Plain-language mode for technical labels.
- `R80` Optional larger click targets on the phone tab bar.

### Navigation, help & workflow (6 + 1 remainder): R90, R92, R93, R95, R96, R97, R99

- `R90` Optional keyboard shortcut remapping — additive `settings`; defaults
  unchanged. (Tauri global shortcuts stay gated under C.)
- `R92` "What's new" card after an update, linking into Help.
- `R93` (remainder) Inline `?` links from the remaining complex controls —
  Settings → Data and Replays already have them.
- `R95` FAQ "ask a question" note linking to the repository's issue form (a
  static link the player presses; no request runs on its own).
- `R96` Guided tour of each view (3–5 dismissible callouts on first visit).
- `R97` Per-feature network table in the Help privacy section — a table of the
  explicit-press requests that already exist; no behaviour change.
- `R99` Keyboard-shortcut cheat sheet as a toggleable overlay (`?`) anywhere,
  disabled while typing in inputs.

## B. Shipped in part — what remains (5 register items)

| ID | Shipped | Remainder |
| --- | --- | --- |
| R23 | Review notes suggest up to three matching drills in Train | A one-click "add to this week's plan" action that edits the plan with the player's press; the plan is never edited on its own. |
| R41 | +/− change chips and 14-day averages per area | Multi-line small-multiples chart per area (also listed as buildable under A). |
| R52 | Five practice guides in typed content | More guides in the same format, e.g. "Building a warm-up" or "Reviewing a loss" (also listed under A). |
| R81 | `cargo check` passes in CI | Building an installer and running the window — owner-gated, see section C. |
| R93 | Inline `?` links from Settings and Replays | Inline `?` links on the remaining complex controls (also listed under A). |

## C. Register items blocked on an owner decision, credential or machine (12)

| ID | Item | What it waits on |
| --- | --- | --- |
| R29 | Remember the last folder hint for sidecar save/load dialogs | Browsers do not expose the last folder without a persistent file-system handle or the desktop dialog. Needs a decision between a Chromium-only File System Access handle and the Tauri dialog (R83). |
| R55 | Patch notes digest (one line per patch for roster changes) | Needs an owner-chosen official source and the network-endpoint decision that goes with it — every new request needs an ADR 0003 review before it can exist. |
| R61 | Rolling backup file (keep last 3 in a chosen folder) | Needs filesystem access the plain web app does not have: the desktop shell keeps `core:default` only (ADR 0006), and File System Access API is Chromium-only. Owner decision: desktop plugin or Chromium-only. |
| R69 | Optional passphrase-based encryption of backups | Needs a written format proposal and owner approval first: a new envelope version, key-derivation choice, tests on both sides and a recovery story for forgotten passphrases. |
| R70 | Desktop-only: scheduled backup to an app-chosen folder | Needs a Tauri filesystem/fs plugin and a scheduling design, which ADR 0006 currently forbids (`core:default` only); also needs the desktop runtime verified (R81). |
| R82 | Desktop single-instance focus | Needs a Tauri plugin and an ADR 0006 capability change; verify on a Rust machine. |
| R83 | Native "open video" dialog in the Replay viewer | Needs the Tauri dialog plugin (ADR 0006 lists it as not allowed today); owner approval and a desktop run. |
| R84 | Desktop auto-update channel with signed bundles | Needs signing keys, an update endpoint and an ADR 0006 review (the shell is offline by design today); strictly owner-gated. |
| R85 | Tray icon with an in-app reminder badge while the app is open | Needs a Tauri tray plugin and an ADR 0006 amendment; verify on a Rust machine. Reminders stay in-app only (ADR 0007). |
| R86 | Open Forge at login (opt-in, off by default) | Needs a Tauri autostart plugin and an ADR 0006 amendment; verify on a Rust machine. |
| R88 | Platform builds in CI (Windows, macOS universal, Linux AppImage) | Needs platform runners, signing/notarisation credentials and a release policy — owner decision; also needs the window verified first. |
| R89 | Desktop storage adapter check (persistence under the Tauri origin) | Needs a machine with Rust and a display to run `tauri dev` and check `localStorage`, CSP and backup/restore under `forge.sage.desktop` (ADR 0006 first-run checklist). |

## D. Closed by rule, or needing a new ADR before any work (12 topics)

Not todos. Each line names the rule that refuses it and what would have to
exist before it could be discussed.

1. **Decoding `.bhreplay` / `.replay` game replays** (ADR 0004) — extracting
   inputs or events is refused; replays stay `filename-only`. A new ADR must
   replace ADR 0004 item 2 first.
2. **Video frame decoding** (ADR 0004, ADR 0009 item 5) — reading PPM frames
   from disk is not decoding a container; MP4/WebM/MOV/MKV frame extraction
   needs a new ADR with capture procedure, labelled data, fixture and
   dependency plans.
3. **Damage-readout OCR on real footage** (ADR 0009 item 5) — `read_damage_stub`
   returns nothing; needs an owner-approved labelled clip set (and a dependency
   decision if OCR is automated).
4. **Hitbox overlays over game footage** (ADR 0004) — refused; the only
   exception is the synthetic-PPM prototype, which is offline and by hand.
5. **Audio analysis of clips** (ADR 0004) — refused; the Lab reads a WAV/FLAC/
   Ogg/MP3 header only and decodes no samples.
6. **Any new Python dependency** (`opencv-python`, Pillow, numpy, …) (ADR 0009
   item 5) — the sidecar stays standard-library only; a dependency needs a
   written proposal and owner approval first.
7. **A real running sidecar / local helper service** (ADR 0002, ADR 0006,
   ADR 0009) — `sidecar.py` stays a stub manifest and is never started by the
   app; making it real needs an ADR replacing ADR 0006 item 7 and moving logic
   decisions through ADR 0002.
8. **Auto-capture, screen recording, game hooks, process memory, input
   injection, anti-cheat bypass or ranked automation** (AGENTS.md, ADR 0003,
   ADR 0008) — permanently closed; Brawlhalla stays the only game runtime.
9. **System notifications, push, e-mail reminders or background runs**
   (ADR 0007) — reminders stay in-app; the `.ics` file is a one-way export with
   no `VALARM`. Any change needs a new ADR that revisits the notification
   model.
10. **Accounts, cloud sync, telemetry, analytics, background network requests**
    (ADR 0003) — closed; only explicit button presses reach the network, and
    only `api.brawlhalla.com`. The service worker never intercepts or caches
    those calls.
11. **AI / LLM coaching, a local model runtime or any bundled model weights**
    (plans archive `ai-and-coaching.md` — "later / never") — no dependency, no
    network call and no model can ship without a written proposal, an owner
    decision and an ADR; the Lab's scripted partners and ghosts are the honest
    stand-in.
12. **Patch-versioned mechanics, frame data, hitboxes or numeric balance
    content** (content policy, ADR 0008) — never invented; the Wukong manual's
    `[DESIGN]` values and community frame claims stay out of code, content and
    docs. A mechanics record becomes `training-mode-observed` only through the
    change queue with a written `testProcedure`.

## E. What the owner needs to provide to unlock section C and D

1. **Real, owner-provided files** to re-run the Lab readers against: a Bifrost
   stats export, notes JSON, frame log and a real AVI from a capture. Every
   test today uses synthetic bytes.
2. **A capture and observation decision**: how frames would be produced, who
   records a real Training Mode observation (which produces the first
   `training-mode-observed` change with a written procedure), and whether any
   video frame extraction or OCR is authorised.
3. **A dependency decision** if OCR or a vision pipeline is wanted; otherwise
   the OCR stub and the by-hand observation procedure stay as they are.
4. **A Rust machine with a display** (or a CI runner agreed for it) to run
   `tauri dev`, complete the desktop first-run checklist (R81, R89) and then
   decide on the desktop-only plugins (R70, R82–R86) and platform installers
   (R88), each of which needs an ADR 0006 amendment.
5. **A source decision for patch notes** (R55) and a choice for the
   last-folder / rolling-backup items (R29, R61) between a Chromium-only
   browser feature and a desktop plugin after ADR 0006 is revisited.
6. **An encryption proposal** (R69) if passphrase-protected backups are wanted:
   format version, key derivation, tests on both sides and recovery wording.
