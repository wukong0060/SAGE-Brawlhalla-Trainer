# Inventory triage — the five-layer backlog against the remake

Written on 25 Dec 2026, after `3.0.0-remake.16`. It answers one question:
**where does every item in the pasted five-layer inventory stand in this
repository today?** The inventory was written against the older v17 app and
mixed shipped work, stale "open" claims and pre-remake plans. This page maps
each named item to what the remake actually holds, row by row, so nothing is
re-argued from memory and nothing is built from a stale claim.

Sources of truth remain the [recommendations register](recommendations.md), the
[remaining backlog](remaining-backlog.md), the [generated status page](status.md)
and the [ADRs](decisions/README.md). This page adds no scope; it classifies.

**Update, `3.0.0-remake.17` (25 Dec 2026):** ADRs 0012–0016 supersede ADR 0003,
ADR 0004 item 8, ADR 0005 and ADR 0009. Lines below marked "closed by rule"
that relied only on those old ADRs (video frame decoding, broader named
providers) are now scheduled by phase in
[`docs/AI_PLATFORM.md`](AI_PLATFORM.md); the classifications otherwise stand
and no register count changed.

## Tags used below

| Tag | Meaning |
| --- | --- |
| **Shipped** | Built and covered by `npm run check` (release in brackets). |
| **Built, unverified** | Code ships; the runtime, browser or real-file check is recorded as outstanding in the [roadmap](roadmap.md). |
| **Register — shipped** | A register row tracks it and the row is marked **Shipped**. |
| **Owner-gated** | Open register row in [backlog](remaining-backlog.md) section C: needs an owner decision, credential or machine. |
| **Closed by rule** | Refused by an accepted ADR or the content policy. Not a todo. |
| **Proposal** | Conflicts with an ADR clause or needs a written format: the draft is in [`docs/proposals/`](proposals/README.md) and stays on paper until the owner approves it. |
| **On paper** | Compatible with the current rules, not built, not in the register; needs a scope before any code. |

## Summary by layer

| Layer | What it is | Where it stands after `3.0.0-remake.16` |
| --- | --- | --- |
| A | Recommendations register, 100 rows in 10 areas | **87 shipped**, **1 shipped in part** (R81), **12 open** (all owner-gated). Nothing "buildable now" is left. |
| B | Roadmap items outside the register | 6 verification gaps (built, unverified), 3 open-work lines: desktop runtime (R81/R89), patch-versioned knowledge (R55 + proposal), Python sidecar stub (proposal). |
| C | Legacy v17 archive (~460 rows) | Refused ideas are closed by ADR 0004/0005/0008 and the content policy. Five portable ideas shipped (`.12`–`.16`); the rest are on paper or belong in a proposal — one row each below. |
| D | Pre-remake chat plans | Track B and most of the simulator side shipped in `.13` (ADR 0008/0009); the file-hub parse tier, vision pipeline, Bifrost bridge H1 remainder and the client plan need [proposals](proposals/README.md) first. Research-as-content, mistake→drill, habit detection, ghost sparring and generated status docs are done. |
| E | Research corpus (chat only) | Archived under [`docs/research/`](research/README.md) with evidence labels; the guide directory built in `.16` is the first content taken from it. Numeric `[DESIGN]` values stay out by rule. |

What `3.0.0-remake.16` built from this inventory: the **community guide
directory** (research-as-content: 62 link-only entries in the Library, searchable
from *Search everything*), the **generated status page** (`docs/status.md` from
the register, checked by `content.test.ts`), this **triage page** and five
**draft ADR amendment proposals** in [`docs/proposals/`](proposals/README.md).
No ADR boundary moved.

## Layer A — the recommendations register

The register is the source; [`docs/status.md`](status.md) is now generated from
it, so the counts cannot drift.

| Area | Shipped | Open | Open ids |
| --- | --- | --- | --- |
| 1. Practice & training | 10 | 0 | — |
| 2. Ranked & competition | 10 | 0 | — |
| 3. Review & replay study | 9 | 1 | R29 (owner-gated: last-folder hint) |
| 4. Planning, calendar & habits | 10 | 0 | — |
| 5. Progress & insight | 10 | 0 | — |
| 6. Content & library | 9 | 1 | R55 (owner-gated: patch notes source) |
| 7. Data, privacy & portability | 7 | 3 | R61, R69, R70 |
| 8. Accessibility, comfort & themes | 10 | 0 | — |
| 9. Desktop app & platform | 2 shipped + 1 in part (R81) | 7 | R82, R83, R84, R85, R86, R88, R89 |
| 10. Onboarding, help & community | 10 | 0 | — |

Stale claims in the inventory, corrected:

- The inventory listed "~75 open of 100" and marked R22, R57, R41, R48 and R93
  as unmarked or partly shipped. That was true before `3.0.0-remake.15`. All
  five rows are now marked **Shipped** in the register; `R22` and `R57` shipped
  in `.15`, `R41` and `R48` closed their remainders in `.15` (R48's reminders
  CSV landed in `.14`, the goals CSV remainder in `.15`), and `R93`'s remainder
  (`?` links on the remaining screens) shipped in `.15`. `docs/status.md` and
  the consistency test keep the three documents in step from now on.
- The inventory's "Section A open" lists are empty; every former section-A item
  shipped in `3.0.0-remake.15` under ADR 0011 (see the CHANGELOG entry for the
  full list).

## Layer B — roadmap items outside the register

### Built, but not verified (needs a run, not new code)

| Inventory item | Status | Where it is recorded |
| --- | --- | --- |
| Desktop shell runtime: installer, window, `localStorage` under `forge.sage.desktop`, CSP | Built, unverified — owner-gated (R81 in part, R89) | [`roadmap.md`](roadmap.md) "Built, but not verified"; `apps/desktop/README.md` first-run checklist; `cargo check` green in CI |
| Replay viewer: measured `requestVideoFrameCallback` interval | Built, unverified | ADR 0004 verification records (hidden-tab run fell back to 1/60 s; earlier visible run measured 1/30 s) |
| Replay viewer: native OS picker dialog | Owner-gated (R83: needs the Tauri dialog plugin; `docs/proposals/desktop-capabilities.md`) | Web build uses the file input; native dialog waits on ADR 0006 |
| Replay viewer: desktop webview `media-src 'self' blob:` CSP rule | Built, unverified — waits on the desktop runtime | ADR 0006 / `tauri.conf.json` |
| MOV/MKV codec coverage | Built (viewer lists them), unverified — depends on the webview's media element; no transcoding | Roadmap; `viewerSupportForName` says "codec permitting" |
| Downloaded export files never opened in a spreadsheet / calendar | Built, unverified | Builders tested in core (`reports.test.ts`, `ics.test.ts`, `planshare.test.ts`); the downloads not opened in an external app |
| Tracker buttons never driven against the live API from a browser | Built, unverified | Endpoints and parsers run live from the workspace on 24 Dec 2026; browser run against the live API not observed (preview has no outbound network) |

### Open work named on the roadmap

| Inventory item | Status | Note |
| --- | --- | --- |
| Patch-versioned knowledge | Owner-gated source (R55) + draft [`patch-versioned-knowledge.md`](proposals/patch-versioned-knowledge.md) | Drills, bot gates and library entries stay deliberately patch-independent; the roster and base stats follow patches through the legend refresh (API). Automatic patch feeds need the R55 source decision and an ADR 0003 review. |
| Python sidecar is a stub only | Closed by rule for anything more (ADR 0002/0006/0009) — draft [`shared-formats-and-file-hub.md`](proposals/shared-formats-and-file-hub.md) | `sidecar.py` prints its manifest; `extractor.py` is a by-hand prototype over synthetic PPM frames. A running helper, OCR or a new dependency needs owner approval. |
| Work through the register | Done to the boundary | 87 shipped, 1 in part, 12 owner-gated; see Layer A. |

## Layer C — the legacy v17 archive (~460 rows)

### Refused by the remake's rules (closed by rule; not todos)

| v17 idea | Rule that refuses it | What would have to exist to discuss it |
| --- | --- | --- |
| `.replay` decoding | ADR 0004 item 2; `.bhreplay`/`.replay`/`.rpl` stay `filename-only` | A new ADR replacing ADR 0004 item 2 (see [`observation-pipeline.md`](proposals/observation-pipeline.md), which deliberately does not propose it) |
| Replay Cinema render, Replay Mentor | ADR 0004 (replay decoding) | Closed with the row above |
| Combo / timing lab on measured frames, frame-advantage calculator from footage | ADR 0004 / ADR 0008 (no true-combo claims; Lab runs only on `forge-trainee` model placeholders) | A model-based frame meter already ships in the Lab; measured values would need a written `testProcedure` through the change queue |
| Hattori-style AI coach / LLM analyst | Backlog section D item 11 (plans archive `ai-and-coaching.md`: no dependency, no network call, no model weights); ADR 0003 | A written proposal, owner decision and an ADR. Coaching from the player's own logs is the honest stand-in and shipped in `.12`. |
| Live screen-capture companion, overlays during real play | ADR 0004, ADR 0008; AGENTS.md (no capture of the game runtime) | Closed |
| Automation-adjacent bridge, input injection | ADR 0008, AGENTS.md (no input injection, no anti-cheat bypass, no ranked automation) | Permanently closed |
| Game-side tournament tooling | AGENTS.md (Brawlhalla stays the authoritative game runtime) | Closed. Offline helpers that never touch the game are "on paper" below. |

### Portable ideas (one row each)

| v17 idea | Status | Where it stands |
| --- | --- | --- |
| Curriculum engine (12 domains / 46 subskills / 74 items, six assessment types, progress bands) | On paper — partially covered | Five `DIMENSIONS`, 26 drills, 5 bot gates, self-ratings, error tags and the 8 library articles exist; there is no 74-item curriculum or human-graded assessment. Compatible with core-only logic; needs a content-policy pass for any new drill text. |
| Offline companion: provenance-tagged knowledge library (126 entries, 4 honesty tiers) | Partly shipped, rest on paper | The four statuses replace "honesty tiers": 8 library articles, 7 practice guides, 62 directory links, 43 glossary terms. The 126-entry v17 library is not imported. |
| Offline companion: local memory notes | Shipped | Replay notes with markers and tags, drill notes, event debriefs. |
| Offline companion: reminder / timer phrasing | Shipped | Drill-linked reminders (`.14`/`.15`), drill notes, timer (`.15`). Fixed plain copy: no persona voices. |
| Offline companion: persona voices, mascot art | Closed by rule / not pursued | Copy stays plain (AGENTS.md copy rule); no mascot or added art (no invented artwork). |
| Offline companion: trust meter | Shipped in another form | Provenance badges (R59), confidence in every `Provenance`, the *Not verified* banner on articles. |
| Daily Dojo adaptive warm-up | Partly shipped | Three `warm-up` drill variants, rotation mode, repeat-last-session and `rampSuggestion` (`.15`). No adaptive algorithm; ordering stays a suggestion. |
| Workout Builder / drill packs | Shipped | Session templates (`.15`), `fg-drill-pack` schema and drill-pack loading in the Lab (`.13`). |
| VOD study bookmarks (SRT/VTT/CSV importers) | On paper | `.srt`/`.vtt` are not in the registry at all today; adding them needs an importer built first, plus a content-policy check (subtitles carry third-party text). Proposed in [`shared-formats-and-file-hub.md`](proposals/shared-formats-and-file-hub.md). |
| Universal File Hub | Partly shipped — parse tier proposed | The policy registry (114 types), signature table (40 signatures), text kinds (21) and header probes (13) ship under ADR 0005/0009/0010. Opening or parsing catalogued formats is refused by ADR 0005; the proposal would need to replace that clause. |
| `.forgepack` container | Proposal | [`shared-formats-and-file-hub.md`](proposals/shared-formats-and-file-hub.md) (a versioned container needs a format spec, both-sides tests and an ADR 0005 amendment). |
| Knowledge graph | On paper | The data needed (guides, drills, library, directory topics) exists; no graph view is planned or scoped. |
| Research & patch-intelligence hub (sourced records + staleness flags) | Partly shipped | [`docs/research/`](research/README.md) holds the sourced records; the `.16` guide directory shows last-checked dates and patch-fragility tags. Patch records are owner-gated (R55). |
| Technique library | Partly shipped | Directory topics (movement, neutral, defence, advantage, …) and the two community practice guides; no per-technique catalogue with claims. |
| Legend Atlas extras | Partly shipped | Legend cards, stat bars, compare and roll shipped (`.15`); glossary shipped (R57, 43 terms). A stance calculator, patch timeline and esports records are on paper / R55: stances and esports results are game facts and would need a named, verified source first. |
| 71-legend roster vs today's 49 | Closed by rule unless the API returns them | The roster is the Brawlhalla Developer API static legend list (49 rows on 2026-12-24). Hand-adding rows the API does not return would break the `verified` status (content policy). |
| Weapon interaction matrix (self-report) | On paper | A player self-report record inside `sage-forge.state` would be additive under schema v3; no weapon-use advice in the text. Not scoped. |
| Stage striking | On paper | Offline helper is compatible; stage names and legality are game facts and need a named source. |
| 2v2 synergy tracker | Partly shipped | Crew / scrim log and opponent tags (`.15`); per-teammate synergy stats are on paper. |
| Tournament simulation centre | On paper | An offline bracket simulator runs no game and touches no network; not scoped. It must not present model results as game facts. |
| Glicko-2 practice league | On paper | Pure maths belongs in `packages/core`; no rating system ships today beyond Elo milestones for the player's own synced rating. |
| Ghost study | Shipped as far as ADR 0008 allows | Ghost from the last 60 inputs and a ghost arena opponent in the Lab (`3.0.0-remake.13`), model placeholders only, session-only. |
| Global command-palette search | Partly shipped — rest on paper | Library *Search everything* (R53, now including directory links), global shortcuts and the `?` overlay (R99), Help search (R94). A full command palette over every action is on paper. |
| Dashboard placements | On paper | No register row; the Home bento is fixed. Would be a settings addition (additive state). |
| Local notifications | Closed by rule (ADR 0007) | Reminders stay in-app with the optional synthesised chime (`3.0.0-remake.15`). |
| PWA install | Shipped (R87), built, unverified | Manifest, icons and shell-only service worker from `3.0.0-remake.14`; install/offline run not exercised in a browser. |
| Launcher scripts | On paper | Not needed for the web build; the Tauri CLI is the desktop launcher (R81). |
| e2e browser automation harness | On paper — needs a dependency decision | Tests are Vitest; browser checks were run by hand through the in-app browser. Playwright or similar would be a new dependency (owner decision). |
| Perf budget + instrumentation | On paper | No perf budget or telemetry exists; instrumentation must stay on-device (ADR 0003) and no analytics code may ship (ADR 0007/0010). |
| Feature flags | On paper | No feature-flag system; settings toggles are user preferences, not flags. |

## Layer D — pre-remake chat plans

| Plan / item | Status | Where it lives now |
| --- | --- | --- |
| Unblock roadmap P0 — install toolchain | Web done; Rust open — owner-gated | Node toolchain runs `npm run check`; Rust waits for a machine with Rust (R81, R89, R88). |
| Unblock roadmap P1 — replay ingest T-202 / alignment T-203 | Closed by rule (ADR 0004) | Video/`.replay` ingest is refused; see [`observation-pipeline.md`](proposals/observation-pipeline.md). |
| Unblock roadmap P2 — `TRAINING_MODE_OBSERVATION_PROCEDURE.md` | Shipped | The authored *Observation procedure* guide (`3.0.0-remake.12`), part of R52 (R52 remainder closed in `.15`). |
| Unblock roadmap P3a — in-app timeline annotation by the player | Shipped | Replay notes, markers with timestamp ranges and looping (`3.0.0-remake.15`, R21/R24). |
| Unblock roadmap P3b — OpenCV pixel-CV on own recordings | Proposal + dependency decision | [`observation-pipeline.md`](proposals/observation-pipeline.md): frame decoding, OCR and any dependency need owner approval and a new ADR replacing ADR 0004/0009 clauses. |
| Unblock roadmap P4 — simulator-native ghost / sparring | Shipped (R23-adjacent; `3.0.0-remake.13`, ADR 0008) | Lab ghost and scripted partners on `forge-trainee` model placeholders, session-only. Recorded input timelines are never labelled as measured game data. |
| Unblock roadmap P5 — OBS handoff | On paper | Belongs with capture in [`observation-pipeline.md`](proposals/observation-pipeline.md); the player can already record with OBS outside Forge. |
| Unblock roadmap P5 — PresentMon device intelligence | Closed by rule | Device/process introspection of the game runtime is refused (AGENTS.md, ADR 0008). |
| Unblock roadmap P5 — Tauri build | Owner-gated (R81, R88, R89) | Desktop runtime checklist; [`desktop-capabilities.md`](proposals/desktop-capabilities.md) for what follows it. |
| Unblock roadmap P5 — live tournament feeds (start.gg) | Proposal | Needs an explicit-press-only endpoint decision and owner approval: [`external-feeds.md`](proposals/external-feeds.md). Today start.gg is only a directory link. |
| Track A — file-hub registry phases 0–3 (three-status registry, binary signatures, text kinds, bounded probes, refusal cards) | Shipped | ADR 0005 policy registry (114 types), ADR 0010 signature table (40 signatures, 10 families), 21 text kinds, 13 header probes, refusal cards (`3.0.0-remake.13`/`.14`). The policy is not a loader. |
| Track A — phase 4 (parse tier, `.hitbox` and other internal schemas) | Proposal | [`shared-formats-and-file-hub.md`](proposals/shared-formats-and-file-hub.md) — needs an ADR 0005 amendment. |
| Track B — B0 `forge.fg-*` schemas and numpad parser | Shipped | `packages/core/src/fg.ts` (`fg-move-record`, `fg-frame-meter`, `fg-trial`, `fg-dummy-script`, `fg-input-sequence`, `fg-drill-pack`, `fg-opponent-profile`), `3.0.0-remake.13`, ADR 0008. |
| Track B — B1 File Hub additions (notation, frame-data/trial imports, TAS movie inspect-only) | Mostly shipped — TAS formats on paper | Trial, drill-pack, dummy-script, opponent-profile and snapshot files load through the Lab inspector. TAS movie formats are not in the signature table; adding them is inspect-only reference in [`shared-formats-and-file-hub.md`](proposals/shared-formats-and-file-hub.md). |
| Track B — B2 trainer parity (frame meter + advantage, dummy guard behaviours, multi-slot dummy record/playback, trial runner, input history, save states, position presets) | Shipped (simulator) | Lab (`3.0.0-remake.13`): frame meter and `advantageOnHit`, guard behaviours (`stand`, `block-all`, `block-after-first-hit`, `random-guard`), dummy slots, trial runner, input chips, four save states. All on model placeholders. |
| Bifrost bridge H1 — importers (`replay-stats`, notes, index, AVI header, FrameData candidates) | Shipped | `packages/core/src/bifrost.ts`, ADR 0009, `docs/BIFROST_INTEGRATION.md`. Real-export run waits for owner-provided files. |
| Bifrost bridge H1 — extractor + audit harness | Prototype shipped; real footage proposed | `extractor.py` fits boxes in synthetic PPM frames (`--selftest` 8/8); the OCR step is a stub. Audit harness over real footage: [`observation-pipeline.md`](proposals/observation-pipeline.md). |
| Bifrost bridge H2 — Forge combat core on measured data | Simulator shipped on model placeholders; measured data proposed | ADR 0008 keeps the simulator on Forge's own model until observations pass the change queue with a written `testProcedure`. |
| Bifrost bridge H3 — sparring AI, coach over sim sessions, vision-lite overlay | Scripted sparring shipped; rest closed / proposed | Scripted partners and ghosts ship (`.13`). A learned policy or coach needs the AI rule revisited (backlog D item 11); a live overlay stays refused by ADR 0004/0008. |
| "Safe Bifrost" feature map | Mixed | Shipped: saved states, dummy recording, drills/scenarios, input display, scripted sparring. On paper / proposed: move editor, share codes for `fg-*` packs, match stats, video export. Closed: hitbox trail and overlays over real play, learned sparring AI outside Forge's sim, Forge mods that touch the game. |
| Client plan (hybrid: real Brawlhalla is truth, Forge client is control, local bridge) | Proposal | Option B (patched client, DLL injection, `.pyd`, cloning Bifrost) stays rejected. Option A's bridge needs [`observation-pipeline.md`](proposals/observation-pipeline.md) and, for files and feeds, [`shared-formats-and-file-hub.md`](proposals/shared-formats-and-file-hub.md) / [`external-feeds.md`](proposals/external-feeds.md). |
| Vision pipeline (capture recipe → sidecar extractor → audit → mechanics DB → combat core) | Proposal | [`observation-pipeline.md`](proposals/observation-pipeline.md). Steps 4 (mechanics DB, change queue) and the ingestion contract already exist; steps 1–3 need owner approval, labelled data and a dependency decision. |
| Ranked list #1 — file-type registry + generated page | Shipped | Registry `.12`/`.14`; [`docs/file-types.md`](file-types.md) generated from the table, checked by `content.test.ts`. |
| Ranked list #2 — Bifrost importers | Shipped | `3.0.0-remake.13`, ADR 0009. |
| Ranked list #3 — vision extractor + audit harness | Prototype shipped; proposed | See Bifrost H1 above. |
| Ranked list #4 — Track B schemas | Shipped | See Track B B0 above. |
| Ranked list #5 — habit detection from existing data | Shipped | `3.0.0-remake.12` (R45/R46), extended in `.15`. |
| Ranked list #6 — ghost sparring in Forge's simulator | Shipped | `3.0.0-remake.13`, ADR 0008 (model placeholders, session-only). |
| Ranked list #7 — rival dossiers from parsed replays | Closed by rule | Replay decoding refused (ADR 0004). Opponent tags, typed notes and the crew / scrim log cover the manual part. |
| Ranked list #8 — mistake → drill auto-compiler | Shipped | `3.0.0-remake.12` (R23) plus `.15` remainder. |
| Ranked list #9 — generated status docs | Shipped | `3.0.0-remake.16`: [`docs/status.md`](status.md) rendered from the register by `scripts/write-status-doc.mjs`; `content.test.ts` fails when the page, the register or the backlog counts disagree. |
| Ranked list #10 — start.gg tournament feeds | Proposal | [`external-feeds.md`](proposals/external-feeds.md). The directory lists the start.gg league page as a link only. |
| Ranked list #11 — Forge-session recorder | Partly shipped | Session templates, drill notes, repeat-last-session (`.15`); Lab records the last 60 inputs for ghosts (`.13`). A persistent input recorder is on paper (storage growth, privacy). |
| AI Mode transcript review | Analysis only | Kept in the plans archive reasoning: AI on decoded inputs is closed with replay decoding; a vision model "watching footage" can only be a hypothesis; an AI opponent is possible only in Forge's own simulator and needs the AI rule revisited. |
| File-types page audit | Shipped | The capability page is generated from the registry (`.12`, `.14`) so it cannot contradict the code again. |
| Research-as-content (`docs/plans/` compatible items) | Shipped | The guide directory (`3.0.0-remake.16`) and the practice guides; settings/menu facts stay in the *Screen and controls* guide marked `community`. |

## Layer E — the research corpus

None of this was in the repo when the inventory was written; it is now archived
under [`docs/research/`](research/README.md) as reference with evidence labels,
and the first content taken from it is the `.16` guide directory.

| Research item | Where it landed | Status |
| --- | --- | --- |
| Guide sweeps: wiki.gg, Fandom, Liquipedia, Reddit, YouTube, Steam (1,532 English guides, 27 pages), follow-up IDs | [`guides-catalogue.md`](research/guides-catalogue.md); curated into [`packages/content/data/guide-directory.json`](../packages/content/data/guide-directory.json) | Archived; 62 entries shipped as links only in `.16`. Cheat, boost, tier-list, combo, paid-coaching, short-form and self-labelled-outdated guides stay excluded. |
| Pro settings & controls survey | [`pro-settings-and-controls.md`](research/pro-settings-and-controls.md); the menu facts inform the *Screen and controls* guide (`community`, "check your current menu") | Archived; not bundled as verified values (no prosettings-style dataset exists). |
| Post-11.02 meta report | [`patch-11-02-meta.md`](research/patch-11-02-meta.md) | Archived; qualitative only. Patch baselines and numbers stay out of content (patch-independent by design; R55 owner-gated). |
| Camera / visibility research | [`camera-research.md`](research/camera-research.md) | Archived; no camera settings are bundled as facts. |
| Wukong Mega Training Manual PDF analysis | [`wukong-manual-notes.md`](research/wukong-manual-notes.md) | Archived as notes only. The 11.02 Spear test sheet is `[DESIGN]`; its numeric values must not enter code, content or docs. |
| 14-repo external triage and Bifrost AS3 analysis | [`external-repos-triage.md`](research/external-repos-triage.md) | Archived; the file contract informed the Bifrost importers and `docs/BIFROST_INTEGRATION.md`. |
| User-pasted 120+ file-type list | Not archived; triaged into [`file-types.json`](../packages/content/data/file-types.json) | Shipped as the 114-type registry (`3.0.0-remake.14`). `.srt`/`.vtt` are still not in it. |
| Patch 11.02 implementation on `legacy/v17-app` | Legacy branch only | Not ported; the remake is patch-independent. |

## What would unlock the rest

1. **Owner decisions on the proposals** in [`docs/proposals/`](proposals/README.md):
   observation pipeline (frames/OCR/vision), desktop capabilities (Tauri
   plugins), patch-versioned knowledge (R55 source + patch tags), shared formats
   and file hub (parse tier, `.forgepack`, VOD notes), external feeds (start.gg
   and similar).
2. **A machine with Rust and a display** for the desktop first-run checklist
   (R81, R89) and then R88.
3. **Owner-provided real files**: a Bifrost stats export, notes JSON, frame log
   and a real AVI from a capture.
4. **An owner-chosen official source** for patch notes (R55) and a choice for
   the last-folder / rolling-backup items (R29, R61) once ADR 0006 is revisited.
