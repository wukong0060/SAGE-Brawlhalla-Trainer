# Client plan — hybrid (real game for truth, Forge client for control)

> **Status in the remake: needs an ADR change. Not adopted.** Planning record from
> the 24 Dec 2026 session, written against the v17 application (`legacy/v17-app`).
> The v17 modules named below do not exist in the remake. See
> [README.md](README.md) for the status vocabulary.

## The question

"Can SAGE have its own client — full control over training, frame step, dummy
recording, a sparring opponent — without touching Brawlhalla's process?"

Two things carry the name "client", and the answer differs for each:

- **A. SAGE's own offline training client (the Forge client)** — our runtime, our
  art, moves plugged in as measured data. Nothing touches Brawlhalla's process,
  files or servers. Buildable in the existing React/Vite/Tauri stack with no new
  runtime. **This is the option the plan proceeds on.**
- **B. A patched/modified Brawlhalla client** (brawlgym- or Bifrost-engine-style)
  — the real engine with programmatic control. Refused: it needs a written rule
  change (the "Brawlhalla stays the authoritative runtime" rule), is fragile per
  patch, carries tamper/ban risk on the same install the player plays on, and is
  IP-encumbered. Not started without an explicit owner decision, and advised
  against.

A related analysis of `brawlgym` (patched SWF + injected DLL + raw input masks)
reached the same line: rejected as live-game integration; only its component
separation (observation builder / action parser / reward / state setter /
terminal condition) is worth keeping as a template for an environment over
SAGE's *own* simulator. Slippi-style behaviour-cloning ghosts (see
[external-repos-triage.md](../research/external-repos-triage.md)) are the
reference for the ghost path, and its README also bans bots on ranked ladders.

## The hybrid shape

```
Real Brawlhalla (official client)          SAGE Forge Client (own runtime)
  offline Training Mode / your matches       drills, frame-step, trials, sparring
  hitboxes on, frame step                    frame meter, dummy record/playback
        |  footage + saved .replay                 ^
        |  Bifrost exports                         | measured moves, scenarios,
        v                                           | ghosts of your inputs
  Bridge: replay decoder -> vision extractor -> audit -> mechanics DB
        |                                           |
        +---------- Coach (evidence engine + LLM narrator) ----------+
```

- **Real game = where you play and where truth comes from.** Official client
  only. No modification, no injection.
- **Forge client = where the control lives**, because it is our runtime: frame
  step, save states, hitbox view, dummy record/playback, trials, an AI sparring
  opponent, replaying the player's real inputs through the Forge sim as a ghost
  (labelled as inferred), coach review of sim sessions.
- **Bridge = the local glue**, file and screen only: replay decoder, vision
  extractor on footage, Bifrost export importers, screen-capture cues.

Loop: **play real → measure → update Forge → drill in Forge → coached back to
the real game.**

What "hybrid" **cannot** include: hooks in the offline Brawlhalla client "just
for control" — that is still injection/SWF patching on the install the player
plays on; offline-only does not change the mechanism, the rule or the tamper
risk, and the data would still be modified-runtime.

## Architecture — four layers inside SAGE (v17 plan)

1. **Runtime (60 Hz fixed-step, deterministic):** input sampler with per-frame
   buffer → player state machine (idle, run, dash, jump, air, dodge, attack,
   hitstun, landing) → physics integrator → collision world (stage platforms,
   blast zones) → combat resolver (per-frame hitbox vs hurtbox from measured
   records) → damage/knockback/stun → stocks and match loop. In v17 this grew out
   of `movement-simulator.js`'s `stepMovementFrame` loop and replaced the fake
   hit constants in `training-room.js`.
2. **Data:** `fg-move-record` / `fg-dummy-script` / `fg-trial` schemas
   ([file-hub-and-parity.md](file-hub-and-parity.md)) plus mechanics records from
   the vision pipeline. Every move prints its provenance — `model` until
   measured, `training-mode-observed` once audited.
3. **Training layer (Tekken/SF parity):** frame meter and advantage readout,
   hitbox/hurtbox overlay drawn from the record, frame step/rewind/slow-mo,
   multi-slot dummy record/playback, block-behaviour dummy, counter /
   punish-counter toggles, save states / position presets, input display and
   history, trial runner over numpad notation.
4. **Coach + ghost:** sim sessions emit the same event stream as replays, so the
   coach reviews sim play (labelled *simulator* performance, never real-game);
   ghost = replay of the player's own sim inputs, later a policy.

## Why the simulator is movement-only today (the data problem)

The code is not the hard part — the data is. In v17 the simulator was
movement-only because the mechanics database was deliberately empty: there is no
published source for hitboxes, damage, startup/active/recovery frames, so
`training-room.js` faked hit interaction with tuning constants.

Where real values can come from:

- **Official:** does not exist. Patch notes cover balance changes, not per-move
  hitbox/frame tables.
- **In-game observation** (`training-mode-observed`): Training Mode itself is
  the instrument — Frame Step, Show Hitboxes / Show Hurtboxes / Show Stun, the
  force display and the dummy's damage readout. Frame-stepping a move gives the
  startup frame, active window, hitbox rectangles in body-relative units,
  damage delta at 0 defence, force/launch angle and stun length.
- **Candidates only:** wiki attack tables and Bifrost's frame-data log — useful
  to know *what* to measure, never the admitted value.
- **Excluded by rule:** memory dumpers and modified-client internals.

Sizing recorded at the time: measuring one legend by hand is roughly 100–300
observed values; a day or two per weapon; the whole roster is thousands of
records re-verified per balance patch — community-scale, not a solo sprint.

What the code needs, in order: (1) mechanics dataset + validator + change queue
(a balance patch opens change-queue entries instead of silent edits); (2) combat
core in the simulator (move state machine, hurtboxes per state, per-frame
hitbox-vs-hurtbox intersection, hitlag, damage accumulation with defence, stun
timer, blast zones/stocks, dodge invulnerability, DI); (3) knockback/stun model
calibration fitted from measured dummy trajectories at several damage levels,
printing error bounds — this is what separates "deals the right damage with the
right boxes" from true-combo labels, which still need an in-game dodge test;
(4) everything else stays honest — unmeasured moves show "not measured", and
combat only appears for the measured subset with provenance on every number.

Honest path: **prototype** (one weapon's light attacks measured by hand +
hitbox/damage detection and overlay) → **usable offline lab** (that weapon's
full base moveset + knockback/stun calibration + frame-step/event log) →
**full roster** (thousands of records, re-verified each patch). Even fully
measured it is a reconstruction — accurate for the values recorded, calibrated
approximations for physics, never the authoritative runtime.

## The vision pipeline (replacing manual frame-stepping)

Vision is the right instinct, with two corrections: a vision-language model
looking at screenshots cannot count 60 fps frames or measure pixel rectangles —
that would produce plausible-sounding garbage; what works is classic pixel CV
running locally (OpenCV in the Python sidecar). Training Mode draws hitboxes and
hurtboxes as coloured rectangles, shows a damage number and renders distinct
characters, so colour-mask segmentation, rectangle fitting, OCR and centroid
tracking are well-understood, trainable-free operations. A private client is not
needed for footage: Training Mode is local and offline, and screen capture
gives the video.

Can extract: startup/active/recovery counts (when a box appears, changes,
disappears), box rectangles per frame (scaled via the character's body width or
stage width), damage per hit (OCR of the dummy readout at 0 defence), launch
angle (dummy trajectory), stun/force if those displays are on.

Cannot reliably: anything not rendered (knockback formula, hitlag internals,
dodge invulnerability frames are only inferable from motion), and frame indices
are only as good as the capture (dropped frames drift the count; record at
120–240 fps or use in-engine frame-step playback).

Self-check: a box detected on the dummy at frame N should coincide with a
damage change at frame N+1 — an independent "did the box actually hit" accuracy
test, not just pretty rectangles.

Build order:

1. **Capture recipe** (player side, about ten minutes): fixed stage/resolution,
   hitbox + hurtbox + stun/force display on, dummy standing at 0%, one
   legend/weapon per session, many moves per clip, 60+ fps capture.
2. **Extractor** (Python sidecar): frame extraction → character and overlay
   detection → scale calibration → per-frame box rectangles with tracking → OCR
   of the damage readout → trajectory → per-move JSON with confidence and
   extractor version.
3. **Audit harness** (app feature): random frames per move shown side-by-side
   with detected boxes for accept/reject; a record is admitted only above an
   agreement threshold, and the audit result is stored on the record.
4. **Mechanics DB schema + validator + change queue**; records get
   `training-mode-observed via video extraction`, procedure, error bounds,
   patch scope.
5. **Combat core** in the simulator consumes the records.

Honest sizing at the time: steps 1–4 for a fixed training setup were the first
buildable chunk ("a few weeks of focused work with OpenCV, mostly calibration
and audit UI, no ML stack required"). The dataset grows per session and must be
re-audited on each balance patch.

## Safe Bifrost — feature map

"Safe Bifrost" = Bifrost's feature list reimplemented without hooking the real
game. The real client supplies truth (footage, replays, exports); SAGE's own
client supplies the interactive tools.

| Bifrost feature | Safe SAGE version | Depends on |
| --- | --- | --- |
| Saved states | Save states + position presets in the Forge client | Combat core + state serialisation |
| Dummy recording | Multi-slot dummy record/playback (`fg-dummy-script`) | Combat core + input layer |
| Frame-data overlay | Frame meter + advantage readout from `fg-move-record` | Measured mechanics DB + combat core |
| Hitbox trail | Hitbox/hurtbox overlay + trail rendered from records | Measured mechanics DB + renderer |
| Bot DI / bot recovery | Dummy DI and recovery reactions with configurable tendencies | Combat core + knockback/stun calibration |
| Training in game modes | Not in the real game (needs hooks) — drills/scenarios in the Forge client instead | — |
| Ascended bot / move editor | Sparring AI (scripted → policy) + move-data editor for Forge moves | Combat core + mechanics DB |
| Replays page: KO timeline, notes, tags | Exists in v17; add offline share-code (text export/import, no upload) | Small feature |
| Match stats for any match/replay | Bifrost stats importer for real replays + SAGE's own input-derived and measured stats | Bifrost JSON adapter; vision pipeline for measured stats |
| Video export | Forge-client canvas recording (own footage, labelled); ingest Bifrost's AVI in the pipeline | Renderer; AVI signature |
| Input display / multi-keyboard | Input display/history overlay; two local input devices in the Forge client | Input layer |
| Content mods (`.bmod`) | Forge mods: original art/move packs via the move editor — never Brawlhalla assets | Move editor |

Explicitly **not** in the safe version: SWF patching, DLL injection, memory
reads, scripted input into the real client, an in-game overlay or bot inside
Brawlhalla, and anything using Brawlhalla's assets.

## Order of work

1. **Groundwork (no client):** type registry + schemas (`fg-move-record`,
   `fg-dummy-script`, `fg-trial`, `fg-input-sequence`), numpad notation parser,
   `.avi` signature + Bifrost importers, extractor skeleton in the Python
   sidecar, audit harness. All testable without touching any game.
2. **Measurement:** capture protocol + first clips → one weapon measured
   end-to-end with the audit passing. This seeds everything else.
3. **Forge client core:** 60 Hz loop, input sampler, state machine, hit
   detection against measured records, damage/stun/knockback (calibrated),
   stocks and blast zones, hitbox-view rendering. First playable: one legend,
   one weapon, model data where unmeasured.
4. **Training tools:** frame step/rewind, save states, dummy record/playback +
   block/DI/recovery behaviours, hitbox overlay/trail, frame meter, input
   display, two-player local inputs.
5. **Trials and ghosts:** notation runner + combo trials, punish/anti-air drill
   packs, ghost replay of the player's own real inputs through the sim, sparring
   AI.
6. **Scale:** weapon-by-weapon measurement and re-audit per patch; share codes;
   move editor.

### Phased form as agreed for the hybrid

- **H1 — the bridge (start here):** capture protocol, `.avi` + Bifrost
  importers, vision extractor + audit, first measured weapon. Nothing in the
  game is touched.
- **H2 — the Forge client on measured data:** combat core consuming the
  mechanics DB, then training tools, then trials/notation runner, then ghost
  replay of real inputs.
- **H3 — the smart layer:** sparring opponent in Forge (scripted → policy
  trained from the player's habits), coach integration over sim sessions, and
  optionally a vision-lite live overlay during real play (positions/stocks read
  from screen, labelled approximate).

The finer-grained version of the client-core sequence was **C0** spec + scope
(one legend, one weapon slice; 2D canvas with original art — no Brawlhalla
sprites; data schemas; ADR), **C1** combat core (first with clearly labelled
placeholder moves), **C2** playable loop (keyboard input, dummy, match flow,
hitbox-view look first), **C3** training tools, **C4** trials + drills,
**C5** ghost sparring + coach integration, then data scale-up per weapon.

## Prerequisites recorded at the time

- One real capture or Bifrost export session from the player.
- Approval for `opencv-python` (a dependency proposal under `AGENTS.md`) and a
  labelled recording session.
- Original art, or hitbox-style rendering first.

## What it takes to start this in the remake

- A new ADR for a Forge-owned training simulator subsystem (the remake has none;
  its screens are notes, drills and logs).
- An amendment to [ADR 0004](../decisions/0004-replay-boundary-and-viewer.md)
  before any step that extracts video frames, and before any replay-decoder
  import (the remake never decodes `.replay`).
- An amendment to [ADR 0005](../decisions/0005-file-type-registry-and-exports.md)
  before any new file type is opened or imported, and
  [ADR 0006](../decisions/0006-desktop-shell-artwork-and-sidecar.md) before the
  sidecar stops being a stub.
- A content-policy check for every move record: values would be
  `training-mode-observed` measurements, never community claims, and combo
  lessons stay out of bundled drills.
- Per `AGENTS.md`: no new framework, dependency or architecture without a
  written proposal and approval.

Compatible in principle with the current ADRs (nothing forbids them, all would
be new remade features with their own tests): habit detection from the player's
own logs, mistake → drill suggestions, timeline annotation by the player,
research-as-content, and a Forge-owned simulator built on clearly labelled
model data.
