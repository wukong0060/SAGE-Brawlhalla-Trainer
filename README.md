# SAGE FORGE

[![CI](https://github.com/wukong0060/SAGE-Brawlhalla-Trainer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/wukong0060/SAGE-Brawlhalla-Trainer/actions/workflows/ci.yml)

A local-first Brawlhalla player-development workspace: plan drills, log ranked
sets, review replays **by note**, and track progress. No account, no cloud, no
analytics. Everything lives on your device.

## Run it

Requires Node 20+.

```sh
npm install
npm run dev        # http://127.0.0.1:5173
npm run check      # typecheck + tests + production build
```

Build output: `apps/web/dist` (static site with `manifest.webmanifest`, icons
and a shell-only service worker; open `index.html` or serve the folder). `wrangler.jsonc` serves that same folder as a static-asset Worker
(`npx wrangler dev` locally, `npx wrangler deploy` from your own Cloudflare
account). Desktop shell: see [`apps/desktop/README.md`](apps/desktop/README.md)
(Tauri 2 sources; `cargo check` passes in CI — see the checks below; the desktop
window itself has not been launched yet).

## What is in the box

| Path | What it is |
| --- | --- |
| `packages/core` | Pure TypeScript domain logic: state + schema migrations, drills, planning, ranked logging, coach insights, progress math, Brawlhalla API parsing, rank tiers, backup/restore, the Forge-owned simulator and training schemas, Bifrost export readers, AVI header probe and file-signature inspector. No DOM, no network. |
| `packages/content` | Versioned content with provenance on every entry: drills, bot gates, library articles, practice guides, legend roster, weapons. |
| `apps/web` | React + Vite UI (Home, Train, Lab, Ranked, Tracker, Review, Replays, Progress, Library, Help, Settings, About). |
| `apps/desktop` | Tauri 2 shell around the same web build (status in [`apps/desktop/README.md`](apps/desktop/README.md)). |
| `services/sidecar-python` | Design stub of the optional Python sidecar (prints a JSON capability manifest) plus one by-hand prototype, `extractor.py`, that fits boxes and tracks them over synthetic PPM frames. No dependencies, never started by the app. |
| `tests/fixtures` | Synthetic fixtures (sidecar notes, a static-legends reply, a `.bhreplay` name placeholder) used by `packages/core/test/fixtures.test.ts`. |
| `docs` | [Architecture decisions](docs/decisions/README.md) (ADRs 0001–0011), [content policy](docs/content-policy.md), [content authoring checklist](docs/content-authoring-checklist.md), [Forge simulator notes](docs/FORGE_SIMULATOR.md), [Bifrost integration notes](docs/BIFROST_INTEGRATION.md), [measurement pipeline notes](docs/MEASUREMENT_PIPELINE.md), [file-type capability page](docs/file-types.md) and [file-signature inspection page](docs/file-signatures.md) (both generated from their tables), [status and roadmap](docs/roadmap.md), [recommendations register](docs/recommendations.md) (100 items), [remaining backlog](docs/remaining-backlog.md), [plans archive](docs/plans/README.md) and [research archive](docs/research/README.md) (background only — not adopted, not bundled content). |
| `CHANGELOG.md`, `AGENTS.md` | Version history, and the rules contributors and agents follow (privacy, boundaries, checks). |
| `apps/web/public/samples` | `forge-sample-clip.webm` — a synthetic 8-second test pattern (burned-in frame number and timecode) that the Replay viewer loads with *Try the sample clip*. Not gameplay. |
| `scripts/gen-app-icon.mjs` | Generates the desktop app icon PNG and the PWA icons under `apps/web/public/icons/` (no dependencies). |
| `scripts/verify-roster.mjs` | Developer check (needs network, `node scripts/verify-roster.mjs`): compares the bundled legend roster, weapon pairs and base stats with the live Brawlhalla API and checks every portrait PNG against the official CMS artwork. Last run 24 Dec 2026: 49/49 legends matched and 49/49 portraits were byte-identical. |
| `scripts/gen-sample-clip.sh` | Regenerates the sample clip with `ffmpeg` (VP9 + Opus). |

## Checks

| Command | What it runs |
| --- | --- |
| `npm run check` | TypeScript checks for core and web, 480 Vitest tests in 32 files, and the production Vite build. |
| `npm run test:watch` | Vitest in watch mode. |
| `node scripts/verify-roster.mjs` | Compares the bundled roster, weapon pairs, base stats and portraits with the live Brawlhalla API and CMS (needs network). |
| `python3 services/sidecar-python/sidecar.py --manifest` | Prints the sidecar stub's JSON capability manifest (stdlib only). |
| `python3 services/sidecar-python/extractor.py --selftest` | Runs the extractor prototype's 8 checks on synthetic 64×48 PPM frames built in memory (stdlib only, never started by the app). |
| GitHub Actions `CI` | `.github/workflows/ci.yml`: the web check on Node 20 (job `web`) and `cargo check` for the Tauri shell on Ubuntu (job `desktop`). First run, 2026-12-24: both jobs passed ([run 51596359394](https://github.com/wukong0060/SAGE-Brawlhalla-Trainer/actions/runs/51596359394)). |

## Documentation

| Document | What it answers |
| --- | --- |
| [`CHANGELOG.md`](CHANGELOG.md) | What changed in each version. |
| [`AGENTS.md`](AGENTS.md) | The rules for contributors and agents: privacy, local-first storage, content provenance, boundaries, checks. |
| [`docs/roadmap.md`](docs/roadmap.md) | Honest status ledger: shipped and how it is checked, built-but-unverified, open work, deliberately out of scope. |
| [`docs/decisions/`](docs/decisions/README.md) | ADRs 0001–0011 — the binding design decisions and what they do not promise. |
| [`docs/FORGE_SIMULATOR.md`](docs/FORGE_SIMULATOR.md) | The Forge-owned simulator, Lab view, numpad notation, mechanics records and change queue, dummy slots, trials, ghosts and scripted partners (ADR 0008). |
| [`docs/BIFROST_INTEGRATION.md`](docs/BIFROST_INTEGRATION.md) | What Forge reads from a user-picked Bifrost export (stats JSON, notes, frame-data log, AVI header), the provenance labels and what it never does (ADR 0009). |
| [`docs/MEASUREMENT_PIPELINE.md`](docs/MEASUREMENT_PIPELINE.md) | Signature table (40 signatures), text kinds, header probes for 13 formats, the offline extractor prototype over synthetic PPM frames, the OCR stub and what stays closed (ADR 0009, ADR 0010). |
| [`docs/file-signatures.md`](docs/file-signatures.md) | Inspection page generated from the signature table by `scripts/write-signatures-doc.mjs`; `content.test.ts` fails if it drifts. Do not edit by hand. |
| [`docs/content-authoring-checklist.md`](docs/content-authoring-checklist.md) | Tick-box routine for adding or changing bundled content within the content policy. |
| [`docs/remaining-backlog.md`](docs/remaining-backlog.md) | Every open register item and plan idea, classified as owner-gated or closed by rule (the buildable-now list is empty after `3.0.0-remake.15`). |
| [`docs/content-policy.md`](docs/content-policy.md) | Evidence vocabulary (`authored` / `community` / `verified`), provenance rules, what content may and may not claim, plus the file-type registry and signature table policy. |
| [`docs/file-types.md`](docs/file-types.md) | Capability page generated from the file-type registry by `scripts/write-file-types-doc.mjs`; `content.test.ts` fails if it drifts. Do not edit by hand. |
| [`docs/recommendations.md`](docs/recommendations.md) | 100 candidate additions with size estimates and boundary notes; shipped items are marked. |
| [`docs/plans/`](docs/plans/README.md) | Archive of earlier plans (client plan, unblock roadmap, file hub, Bifrost bridge, AI and coaching, ranked next steps) with a status per document. Reference only — nothing there is adopted or promised. |
| [`docs/research/`](docs/research/README.md) | Archive of research notes (guide catalogue, pro settings, Patch 11.02 meta, camera, Wukong manual notes, external repos triage) with evidence labels. Reference only — not bundled content. |
| [`apps/desktop/README.md`](apps/desktop/README.md) | Desktop shell status, how CI checks it, first-run checklist. |
| [`services/sidecar-python/README.md`](services/sidecar-python/README.md) | The optional Python sidecar stub, the offline extractor prototype and the contract a real helper would have to meet. |
| [`tests/fixtures/README.md`](tests/fixtures/README.md) | Synthetic fixtures and the `.forge.json` sidecar note contract. |
| [`apps/web/public/samples/README.md`](apps/web/public/samples/README.md) | The synthetic sample clip the Replay viewer can load. |

Design: dark by default, with five selectable themes in **Settings → Appearance**
(and in backups):

* **Midnight** (default) — dark navy surfaces, cobalt accent, sans display.
* **Noir** — warm charcoal, copper accent, serif headings.
* **Arena** — the game-like theme: obsidian panels, ember-orange accent and glow,
  sharp corners, uppercase headings, edge-lit cards and a faint tactical grid.
* **Blueprint paper** — the light theme: cool paper, navy ink, cobalt accent, ink-navy chrome.
* **Contrast** — the high-contrast theme (`.15`, R72): pure black and white with
  strong borders for bright rooms and low vision.

Appearance also offers a **font size** (Compact / Comfortable / Large), and the
motion card adds **plain-language mode**, **larger tap targets** and the
off-by-default synthesised **chime**; keyboard shortcuts can be remapped in
Settings → Shortcuts.

All colours, radii and fonts live in `apps/web/src/styles/tokens.css` (one
`[data-theme='…']` block per theme; `:root` is Midnight). Arena adds a small
scoped block at the end of `app.css` for its uppercase headings, edge-lit cards
and notched brand tile. The Replay viewer always keeps its dark stage.

## Brawlhalla data

* **Stats sync** (Settings → *Brawlhalla stats sync*): the only way your rating,
  tier and per-legend record enter the app. Explicit, user-triggered, public
  API, no key. Snapshots are stored locally (up to 200) and power the Home
  ranked profile and the Progress trend. The Elo trend graph on Home and
  Progress has **7 days / 30 days / All** range buttons (default All); a 7- or
  30-day view keeps the latest earlier sync as its starting point, and changing
  the range never fetches anything.
* **Legend roster refresh** (Library or Settings → *Refresh legends*): fetches
  `https://api.brawlhalla.com/v1/static/legends` and stores it as
  `rosterCache` in your saved state. Names, weapon pairs and base stats
  (Strength / Dexterity / Defense / Speed, 0–10) therefore follow balance
  patches without a new build, and newly added legends appear automatically.
  Bundled legends missing from the API answer are kept, never dropped.
* **Portraits** are official artwork from `cms.brawlhalla.com/legends`
  (retrieved 24 Dec 2026), bundled in `apps/web/public/legends`. The API has no
  image fields, so portraits do not refresh live. Check Brawlhalla's terms
  before redistributing.
* **Rank cutoffs** shown on Home (Bronze 910, Silver 1130, Gold 1390, Platinum
  1680, Diamond 2000) are community-maintained values, labelled as such in the
  UI. Valhallan is a regional leaderboard position, not an Elo cutoff.
* **Rank banners** in `apps/web/public/ranks` are the real in-game ranked
  banners (Tin, Bronze, Silver, Gold, Platinum, Diamond, Valhallan, Unranked),
  taken from the Brawlhalla Wiki (Fandom) on 24 Dec 2026 via the original-PNG
  URL (`&format=png`). Each has its own tall aspect ratio; the Home rank card
  sizes them by height. The API has no image fields, so they are bundled.
* **Weapon icons** in `apps/web/public/weapons` are the official in-game
  glyphs for the 12 weapons the API roster uses (96×96 PNGs from the same wiki,
  same date). Each weapon's `iconSource` in `packages/content/data/weapons.json`
  records its file URL. The two unconfirmed authored tags (Battle Boots,
  Chakram) deliberately ship no icon and fall back to a letter tile.
* **Artwork licence:** legend portraits, weapon icons and rank banners are
  Brawlhalla game art, © Blue Mammoth Games. They are bundled for identification
  only, are not open-licensed, and are shown with a provenance note in the UI.
  Check Brawlhalla's terms before redistributing the app or its assets.

* **Tracker** (the *Tracker* view, between Ranked and Review): look up a
  Brawlhalla player by numeric ID (`GET /v1/player/stats?brawlhalla_id=<id>&mode=ranked_1v1`
  and `mode=all`; the v1 API has no search by name, so ID numbers are shown on
  the ladders), keep up to 12 tracked players with a manual *Refresh* per
  player (ranked 1v1 stats via `/v1/player/stats`), and cache the top 100 of
  the 1v1, 2v2, 3v3 or solo 2v2 ladder for a chosen region
  (`GET /v1/leaderboard/ranked?game_mode=…&region=…&page=1|2&max_results=50`).
  From the cached ladder Forge derives power rankings — best win rates (20+
  games), regional leaders, the main legends of the players you track, and
  where your own synced rating would land among the cached rows (explicitly
  labelled as not your real ladder place). The filtered table exports as CSV
  (`Export table as CSV`). Leaderboard filters, the ladder snapshot per
  bracket (`leaderboardSnapshots`, with the chosen `region`) and tracked
  players (`trackedPlayers`) are stored locally. Endpoints and parsing were
  verified against the live API on 24 Dec 2026 by bundling the app's own
  client in a Linux job; the unit tests use synthetic fixtures.

* **Legend cards** (Library → *Legends*): every legend can be opened as a
  game-style card — official portrait PNG, weapon icon PNGs and the four base
  stats as 10-block bars. **Save card as PNG** draws a 1000×600 card on a local
  canvas (no library, no network) and downloads `sage-forge-legend-<id>.png`.
  The same panel compares two legends' base stats and shared weapons, and
  **Roll a legend** (optionally narrowed to one weapon) picks a random legend
  for a session, never repeating the one already open.

No network request happens on its own: only when you press **Sync**,
**Refresh legends**, **Look up player**, **Track & load stats**, **Refresh** or
**Fetch leaderboard**. Nothing else leaves the device.

## File types: what Forge actually reads, writes and plays

Forge ships a file-type capability registry (`packages/content/data/file-types.json`,
shown in Library → *File types*) covering 114 distinct extensions. The same list is
published as [`docs/file-types.md`](docs/file-types.md), generated from the registry by
`node scripts/write-file-types-doc.mjs` and checked by `content.test.ts`. A format is only
called supported if Forge really reads, writes or plays it:

| Level | Count | What it means |
| --- | --- | --- |
| Import & export | 1 | `.json` — only Forge's own `sage-forge-backup-*.json` envelope (checksum verified) is restored. Any other JSON is rejected. |
| Export only | 4 | `.md` analysis report (includes goals, reminders and event debriefs), `.csv` drill log, ranked sets, event debriefs, reminders and goals, `.jsonl` event log, `.ics` calendar (Settings → Data). Created on-device; never imported back. |
| Plays in viewer | 4 | `.mp4`, `.webm`, `.mkv`, `.mov` — opened on-device in the Replay viewer with the app's built-in media player. MP4 (H.264/AAC) and WebM are the safest choices; MOV and MKV play only when that player supports their codec, and the viewer says so plainly when it cannot decode a file. |
| Name only | 3 | `.bhreplay`, `.replay`, `.rpl` — game replays are referenced by name in a replay note; Forge never opens or decodes them. |
| Catalogued | 81 | Recognised in the reference only — never opened, parsed, run, stored or written. |
| Blocked | 21 | `.exe .dll .so .wasm .app .bat .sh .ps1 .py .js .lua .pkl .pickle .pem .key .cert .sig .hash .enc .aes .pcap` — refused by design: executables, scripts, model pickles, key material, encrypted blobs and raw packet captures. |

Exports are plain reads of your local logs: CSV text is quoted and formula-leading
characters (`= + - @ tab`) are prefixed with an apostrophe so notes cannot execute
in a spreadsheet; the Markdown report deliberately omits replay file paths. The
`.ics` calendar holds plan days as all-day events and reminders as floating
local-time events (weekly repeat as `RRULE`); it contains **no alarm** and is
never synced back — reminders stay in-app (ADR 0007, ADR 0010).

The Lab's file-signature inspector is a separate table from the registry: 40
signatures (34 `inspect-header`, 6 `refuse-run`: ELF, Mach-O, PE, PEM, pickle,
WASM) and 21 text kinds with PEM and shebang scripts refused. Header probes
read dimensions, frame rate, duration or sample rate for 13 formats from the
bytes already in memory, never payloads. See
[`docs/file-signatures.md`](docs/file-signatures.md), generated from
`packages/content/data/file-signatures.json` by
`node scripts/write-signatures-doc.mjs` (ADR 0010).

## Where limits are explained

The trainer's limits (no screen watching, no game-replay decoding, roster-tag
weapons only, no background notifications, network only when you start a sync,
legend refresh or tracker lookup) are written in calm language in **Help**:
"Start here" summarises them and the *Replays & sample clip*, *Data & privacy*
and glossary sections spell each one out. The **About** page (sidebar →
*About this build*, or Settings) repeats the build block as the user asked — the
storage key and schema, the content version, and a "What this build does not
do" list. Working screens stay positive and link to Help where it helps
(Settings → *Where your data lives*, Replays → *Replay viewer in Help*), and
those links open Help scrolled to the matching section.

## Replay viewer

**Review → Replays** opens one video file from your device and plays it in the
built-in media player — nothing is uploaded and the video is never copied into
Forge's storage. It offers play/pause, ±5 s skips, 0.25×–2× speed and ±1 frame
stepping (measured from the file when the webview reports frame timings,
otherwise 1/60 s).

Replay-note markers are drawn on a timeline rail: click a marker (or press P/N)
to jump to it, the marker under the playhead is highlighted and captioned while
the video plays, and you can add or remove markers here — they are the same
markers shown in Review and kept in your backup. Keyboard: Space/K play, ←/→
frame, Shift+←/→ 5 s, J/L 5 s, P/N previous/next marker, A/B set loop points,
O turns the loop on or off.

**Try the sample clip.** No recording handy? The placeholder has a *Try the
sample clip* button that loads `samples/forge-sample-clip.webm`, a synthetic
8-second test pattern (moving block, burned-in frame numbers and timecode, a
quiet 330 Hz tone) that ships inside Forge. It is served from the app's own
files — nothing is downloaded or uploaded — and goes through the same support
check and playback path as a video you pick. It is not Brawlhalla footage.

**A–B loop.** Set A and B at the playhead (buttons or keys), then *Loop A–B* to
repeat one exchange or recovery while you study it. Points are ordered and
clamped to the file, need at least 0.2 s between them, and are kept for the
current viewing session only — they are not saved to the note or to your data.
A marker with an end time **loops its own range** with one click (also
session-only), and a *Shortcut sheet* inside the view lists every key.

The viewer is **not** a game-replay decoder: `.bhreplay` and `.replay` files are
refused with an explanation, as are catalogued containers (AVI, FLV, TS), audio
files, unknown extensions and every blocked format. It does not extract frames,
overlay hitboxes or analyse audio.

## Help, guides, goals, calendar and events

* **Help** (sidebar or the top-bar *Help* button) is the single place that
  explains the trainer, laid out to read rather than skim: a five-step start,
  the six-step training loop (check in → plan → practise → compete → review →
  measure), what each view does, what the Replay viewer can and cannot do,
  where data lives, a plain-language glossary of every term the app uses (43
  terms), keyboard shortcuts including the global `?` overlay, a 16-question
  FAQ, a short "what's planned" list, a table of every explicit-press network
  request Forge can make, and seven practice guides. First-visit tours explain
  each view once, the `?` key opens a shortcut sheet anywhere, and a "What's
  new" card on Home points to the latest changes.
* **Goals & targets** (Progress → *Goals & targets*): write your own targets —
  practice sessions, practice minutes, logged drills, ranked sets or replay
  notes in the current Monday–Sunday week, a check-in score in one area (1–5),
  or a ranked rating — each with an optional deadline. Forge only measures
  them from what you already log; it never edits your plan because of a goal,
  and a missed deadline marks the goal rather than deleting it.
* **Practice guides** live in Help and ship as typed content
  (`packages/content/data/guides.json`), not as UI copy — seven guides, each with
  its own provenance badge: *Training mode: how to practise with purpose* and
  *Replay review: turn a match into a next action* (generalised from Brawl
  Academy community texts), *Screen and controls: set up your practice space*
  (`community`; menu facts from the Brawlhalla Wiki read 24 Dec 2026 plus
  community posts, with "check your current menu" and no measured pro-pick
  statistics claimed), *Session structure: how long to practise and how to
  progress*, *Checking a move yourself: a Training Mode observation procedure*,
  *Building a warm-up* and *Reviewing a loss* (`authored`; Forge's own
  session-length, deliberate-practice, progression-gate and observation method
  — the observation procedure bundles no frame numbers or damage values).
  Legend-specific examples, weapon combos and frame numbers were deliberately
  left out. Guides print through the browser's print dialog (*Print this
  guide*), and sections with matching drills offer a *Try it in Train* button;
  Library has a *Search everything* box across articles, guides and file types,
  and article cards carry provenance badges.
* **Patterns in your log** (Progress): your own logged drills and ranked sets
  grouped by local time of day, with counts and ranked win rate per bucket, and
  a comparison of ranked sets per week between weeks with logged drills and
  weeks with ranked sets only — shown only with at least two of each week type
  in the last eight weeks, and worded as a hint from your log, not evidence of
  cause.
* **From your review notes** (Train): when a replay note edited in the last 30
  days has a next action or a mistake marker, Train suggests a matching drill
  from that area (up to three, newest note first). Nothing opens or is logged
  until you press *Open*.
* **Weekly calendar & reminders** (Progress → *Weekly calendar*, plus today's
  reminders on Home): Monday-first week, planned sessions for today and later,
  logged time, and reminders with a date, a time and optional weekly repeat.
  Reminders are **in-app only** — Forge never asks for notification permission,
  never runs in the background and never sends system or e-mail notifications.
  Ticking a reminder counts for that day; weekly reminders return next week.
* **Event debriefs** (Ranked → *Events & tournaments*): after a tournament,
  crew battle or community event, write down the result, what held up, what to
  fix and one next action. The newest debrief that wrote a next action appears
  on the session start form in a banner (event name and date) with a *Use as
  intention* button that fills the intention field. Forge keeps the record and
  totals; it does not run brackets, fetch results or rate placements.
* **Review search and filters** (Review → *Your notes*): search by any word in
  the title, replay file name, summary, next action or marker text, and filter
  by area tag or last edited (last 7 or 30 days). While a filter is active the
  title reads "N of M replay notes"; *Clear filters* resets all three, and a
  search with no matches says so instead of showing an empty list.
* **Stored size and per-section clear** (Settings → *Data*): the card shows how
  much space the saved state takes — the UTF-8 bytes of the JSON saved on this
  device — and *Clear one part* empties one of nine sections (training,
  check-ins, ranked sessions & sets, replay notes, bot-gate attempts, reminders,
  event debriefs, goals, tracked players & ladder cache) after a second
  confirming click. The player card, settings and every other section are kept.
* **Share this week** (Progress → *Weekly calendar*): a read-only plain-text
  summary of the week's areas, drills and planned minutes with a *Copy text*
  button, and a small `sage-forge-week-plan` v1 JSON file (dates, weekday, area
  and drill ids only — no profile, stats, notes or account). Choosing a shared
  JSON file shows a read-only preview: week bounds, days, drill titles, unknown
  drill ids and dropped days; it never changes your plan or saved data.
* **Whole-notes bundle and bulk import** (Review): *Export all notes* writes one
  `sage-forge-replay-notes` v2 `.forge.json` (up to 2000 notes; v1 files still
  import); the import field accepts several `.forge.json` files at once —
  single-note sidecars or a bundle — keeping existing notes, replacing a note
  with the same id and listing per-file errors. Markers can carry an optional
  end time ("0:42–0:51"), and the sidecar and bundle both move to version 2
  for it.
* **Help search**: a *Search this page* box filters the Help page, every guide
  section and the FAQ on-device (every typed word must match); matches show a
  snippet and a jump link.
* **Installable, offline shell**: the production web build ships a
  `manifest.webmanifest`, authored shield icons and a shell-only service worker
  (`apps/web/public/sw.js`). It caches same-origin GET responses of the app's own
  shell only; `api.brawlhalla.com` requests are never intercepted or cached, and
  there is no push, sync or analytics code (ADR 0010).
* **Practice & training** (`.15`, ADR 0011): six drill **variants** (three
  warm-up, three short) with a variant badge and filter; **rotation mode**
  (pick 3–5 drills, rotate on a timer); **session templates**; an optional
  one-line **drill note**; a **difficulty-ramp suggestion** from the last 14
  days (suggestion only); the **bot-gate ladder** with pass dates; **repeat
  last session** on Home; an optional synthesised **timer chime** (off by
  default, no audio files); and a first-three-sessions walkthrough.
* **Plan & ranked** (`.15`): pin a drill to a day or Mon/Wed/Fri, **skip or
  move** a planned drill, mark **rest days**, link a reminder to a **drill**,
  answer a **weekly review prompt**; on Ranked a **pre-ranked checklist**, an
  in-app **stopping-rule warning**, **opponent style tags**, session duration,
  a **season archive** and a **crew / scrim log**. A weekly **practice sheet**
  prints from Progress.
* **Comfort & access** (`.15`): font size (Compact / Comfortable / Large),
  the high-contrast **Contrast** theme, **plain-language mode**, **larger tap
  targets**, keyboard shortcut remapping, focus-visible rings and data-table
  fallbacks under the charts, reduced-motion coverage and ▲ / ▼ glyphs beside
  the Elo colours. Settings → Data gains **Export everything** (backup, CSVs,
  report and calendar one after another) and a session-only **repair log**.
* `reminders`, `events` and `goals` are additive fields in the existing schema
  v3 state (missing → empty list without a repair notice) and travel with
  backups; the same holds for the `.15` fields (plan pins and skips, rest days,
  templates, scrims, season archives, checklists, tours, seen-What's-new and
  the new settings).

## Lab (Forge simulator)

The Lab is Forge's own practice sandbox — **not Brawlhalla**. It runs a
deterministic 60 Hz simulator for an original trainee character whose four moves
carry clearly-labelled *model placeholder* values; no Brawlhalla frame data,
hitboxes, physics, legends, art or audio are used. Draw with original shapes
only, step one frame at a time or play, switch the dummy's guard, record and
loop a slot of your own inputs, type numpad notation (`236P`), read the frame
meter (labelled *Model placeholder* / *Measured*), and run the three built-in
trials. The same view reads a file you pick: a Bifrost stats JSON, notes,
frame-data log (candidates only, never admitted) or AVI header (timing and
dimensions only), and names or refuses other file types by their signature.
Everything in the Lab is session-only — nothing is written to `localStorage`,
and nothing is sent to or read from the game. Details:
[`docs/FORGE_SIMULATOR.md`](docs/FORGE_SIMULATOR.md),
[`docs/BIFROST_INTEGRATION.md`](docs/BIFROST_INTEGRATION.md),
[`docs/MEASUREMENT_PIPELINE.md`](docs/MEASUREMENT_PIPELINE.md).

## Content boundaries

* Drills, bot gates and coaching text are authored training design or clearly
  labelled community knowledge; each says what is *not* verified.
* Weapons appear only as roster tags — no weapon-use instructions.
* `.bhreplay` and `.replay` game replay files are never read or decoded; replay
  notes reference a file by name and store your own notes and timestamps. The
  Replay viewer plays ordinary video files you supply, on this device only.
* The Python sidecar under [`services/sidecar-python`](services/sidecar-python/README.md)
  is a design stub plus one by-hand PPM-frame prototype; neither is started by
  the app. The Lab runs Forge's own simulator on labelled model placeholders —
  it is not Brawlhalla, and it neither reads from nor sends anything to the
  game.
* What counts as authored, community or verified content, and the rules for
  adding it, are in [`docs/content-policy.md`](docs/content-policy.md). What is
  done, checked and still open is in [`docs/roadmap.md`](docs/roadmap.md).
* Architecture decisions are recorded in [`docs/decisions/`](docs/decisions/README.md).

## Saved data

One localStorage key, `sage-forge.state` (schema v3). Migrations run on load
(v1 → v2 stats sync, v2 → v3 legend roster cache); damaged fields are repaired
and reported. Backups are a single JSON file with a checksum (Settings → Data).
Before anything is replaced, *Restore from file* shows a preview of the chosen
backup — export date, app version, checksum and counts — and restores only after
you confirm; an older-schema file says it will be migrated. The same checksum
appears in the *Export backup* confirmation so the two can be compared by hand. The same card shows the
stored size and can clear one section at a time behind a confirming click.
Reminders, event
debriefs and goals are stored in the same envelope; they were added without a
schema bump (missing → `[]` silently, non-array → repaired).

## Versioning

One version string covers the workspace manifests, `APP_VERSION` (shown on the
About page and Help footer, and written into backups and Markdown reports),
`CONTENT_VERSION` (shown in Library, Help and About) and the Tauri package
(`apps/desktop/src-tauri/{Cargo.toml,tauri.conf.json}`). It currently reads
`3.0.0-remake.15`. The state schema (`SCHEMA_VERSION = 3`) and the backup and
sidecar format versions move only with a migration or format change that has
tests on both sides. Per-version changes are recorded in
[`CHANGELOG.md`](CHANGELOG.md).

## Contributing

The rules that keep this project honest — privacy, local-first storage, content
provenance, the replay and file-type boundaries — are in [`AGENTS.md`](AGENTS.md)
and the [ADRs](docs/decisions/README.md). Run `npm run check` before opening a
pull request; CI runs the same checks plus `cargo check`.
