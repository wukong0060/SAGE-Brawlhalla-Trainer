# Remaining backlog — every open item, classified

Written on 25 Dec 2026, after `3.0.0-remake.15` and re-checked for
`3.0.0-remake.16` and `3.0.0-remake.17` (no count changed). It answers one question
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
| Register items shipped in full | 87 | [register](recommendations.md) |
| Register items shipped in part (remainder owner-gated) | 1 (R81) | section B below |
| Register items open | 12 | section C |
| — buildable now in the web app | 0 | section A is empty |
| — owner-gated | 12 | section C |
| Closed by rule or needing a new ADR first | 12 topics | section D below |

## A. Buildable now in the web app (0 register items)

Empty as of `3.0.0-remake.15`. The whole former section A — 56 register items
plus the remainders of `R23`, `R41`, `R52` and `R93` — shipped in that release
under [ADR 0011](decisions/0011-accessibility-onboarding-and-additive-records.md),
with no boundary moved: state changes are additive under schema v3 with
migration tests and backup compatibility as ADR 0001 requires. Shipped there:

- Practice & training: `R01`–`R07`, `R09`, `R10`
- Ranked & competition: `R12`–`R17`, `R19`
- Replays & review: `R21`, `R22`, `R24`, `R26`, `R28`, `R30`, and the `R23` remainder
- Planning, calendar & habits: `R33`, `R35`–`R38`, `R40`, `R43`, `R44`, `R49`, `R50`
- Progress, data & backup: `R56`, `R63`, `R65`, the `R41` and `R52` remainders
- Content & Library: `R53`, `R54`, `R57`, `R59`
- Print: `R60`, `R79`
- Accessibility, themes & controls: `R71`–`R78`, `R80`
- Navigation, help & workflow: `R90`, `R92`, `R95`–`R97`, `R99`, and the `R93` remainder

`3.0.0-remake.16` added nothing to this section and changed no row: it shipped
the community guide directory (links only, `community`), the generated register
status page [`status.md`](status.md), the exhaustive
[inventory triage](inventory-triage.md) and five draft ADR amendment
[proposals](proposals/README.md) that put the owner decisions in sections C and
D into question form. Drafts are not approvals; every line below stays as
classified.

Nothing new is buildable in the web app without an owner decision or a new ADR;
see sections C and D.

## B. Shipped in part — what remains (1 register item)

| ID | Shipped | Remainder |
| --- | --- | --- |
| R81 | `cargo check` passes in CI | Building an installer and running the window — owner-gated, see section C. |

`R23`, `R41`, `R52` and `R93`, listed here as partly shipped after
`3.0.0-remake.14`, are complete as of `3.0.0-remake.15` and now sit in the
register as **Shipped**.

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

Draft proposals answering several lines below are in
[`docs/proposals/`](proposals/README.md) — none is adopted and each names the
ADR it would have to replace or narrow: capture/OCR (`observation-pipeline.md`),
desktop plugins (`desktop-capabilities.md`), the patch-notes source (R55,
`patch-versioned-knowledge.md`), shared formats and a real sidecar
(`shared-formats-and-file-hub.md`) and an explicit-press tournament feed
(`external-feeds.md`).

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
