# Forge simulator, Lab and training parity

> **Status:** built in `3.0.0-remake.13` under
> [ADR 0008](decisions/0008-forge-simulator-and-training-parity.md).
> The simulator runs on **model placeholder values for Forge's own trainee
> character**. It is not Brawlhalla: no game frame data, hitboxes, physics,
> legends, art or audio are used or reproduced.

## What runs where

| Piece | File | What it does |
| --- | --- | --- |
| Numpad notation + Track B schemas | `packages/core/src/fg.ts` | Parses and formats numpad notation, converts notation to per-frame inputs, validates opponent profiles, dummy scripts, trials, drill packs and frame-meter rows. |
| Mechanics database + change queue | `packages/core/src/mechanics.ts` | `FgMoveRecord` format, the Forge trainee's model moveset, frame-meter rows, and a queue that only accepts measured changes with a written procedure. |
| Simulator | `packages/core/src/sim.ts` | Pure, deterministic 60 Hz step for two fighters on `FORGE_STAGE`. |
| Training layer | `packages/core/src/training.ts` | Seeded RNG, dummy scripts and recorded slots, position presets, save states, trial runner, ghosts, scripted sparring partners. |
| Lab view | `apps/web/src/features/Lab.tsx` | Keyboard-driven arena, setup card, frame meter, trial card and the file reader. |

Tests: `packages/core/test/{fg,mechanics,sim,training}.test.ts`.

## Numpad notation

`parseNumpad` accepts digits `1`–`9` as directions (5 = neutral, 2 = down,
3 = down-right, 6 = right, …), a button token (`P`/`K` → light/heavy;
`LP`/`LK`/`L` → light; `HP`/`HK`/`H` → heavy) and connectors `~` (link) or `>`
(chain) **between** steps only. Whitespace is ignored; lowercase, `0`, leading,
trailing or doubled connectors, unknown buttons and empty strings fail with a
typed `NumpadParseError`. `sequenceToFrames` turns a parsed sequence into one
`FgFrameInput` per frame (the `dodge` field is false — notation has no dodge
token).

This is Forge's own input notation for the Lab and for trials. It is not a
claim about Brawlhalla's input buffer or timing.

## Mechanics database and evidence levels

An `FgMoveRecord` (`forge.fg-move-record.v1`) holds `slot`
(`ground-light`, `ground-heavy`, `air-light`, `air-heavy`), `startup`, `active`,
`recovery`, `advantageOnHit`/`advantageOnBlock` (or `null` when unmeasured),
`hitstop`, `damage`, `chipDamage`, `damageScaling`, `guardType`, cancel
windows, invulnerability/armor frames, juggle state, counter flags, hitbox
boxes, `evidence`, `testProcedure`, `provenance` and `patchScope`.

- **`model`** — `forgeModelMoveset()` returns four records for the
  `forge-trainee` actor: ground light 4/3/8 frames, 6 damage; ground heavy
  9/4/16, 12 damage, 5 hitstop; air light 5/4/10, 7 damage; air heavy 10/5/18,
  13 damage, 5 hitstop; `patchScope: "forge-model-v1"`, provenance *"Forge
  model placeholder values for its own simulator; not Brawlhalla data and not
  measured."* Advantage fields are `null`. These are the only values the Lab
  uses, and the frame meter labels them **Model placeholder**.
- **`training-mode-observed`** — a record may be promoted only through
  `applyMechanicsChange(record, change)`. The change (`forge.fg-mechanics-change.v1`)
  must be `open`, target the record, carry `evidence: "training-mode-observed"`
  and a non-empty `testProcedure`, and produce a record that still validates.
  The queue updates evidence, provenance and procedure on the record.
  `rejectMechanicsChange` closes an entry as `rejected` without touching the
  record. Community-referenced candidates (Bifrost frame logs) can never be
  applied — the queue requires `training-mode-observed`.

### Observation procedure for a real promotion

The procedure recorded on a change should be reproducible by someone else:

1. Name the game patch (Brawlhalla patch scope) and the exact setup: stage,
   position, dummy state and which on-screen training options are on.
2. Frame-step the move once and write down what the screen shows — do not fill
   gaps from memory or community sheets.
3. Repeat at least three runs and note whether the observation was identical
   each time.
4. Write down anything the screen did not show as *not observed*, not as zero.
5. Store the written procedure in `testProcedure`; the queue refuses a change
   without one.

No promotion has been performed in this repository. The Lab still runs on
model placeholder values only.

## Simulator

`stepSim(state, inputs, { catalog?, guard? })` is pure: it takes a `SimState`
and two `FgFrameInput`s and returns the next state without mutating the input.
`SimState` is `{ frame, fighters: [a, b], over, winner, events }`; a fighter is
plain data (position, velocity, facing, ground state, jumps left, action,
move frame, hitstun, hitstop, invulnerability, dodge cooldown, damage, stocks,
dash tap state, guarding).

- **Stage**: one floor `[-320, 320]` at y = 0, two platforms `[-250, -90]` and
  `[90, 250]` at y = 140, blast zones left −640, right 640, bottom −460, top
  560 (`FORGE_STAGE`).
- **Actions**: idle, run, dash (double-tap, 8 frames), jump and double jump,
  air, dodge (ground and air, 12 invulnerable frames, cooldown), attack,
  hitstun.
- **Hits**: an attack becomes active on `[startup, startup + active)` of the
  move; one hit per attack (`moveHit`); damage adds with a growth factor from
  the victim's damage; knockback is clamped; hitstun and hitstop are applied to
  both fighters; a held guard blocks when the move's `guardType` allows it,
  with chip damage and reduced pushback. KO past a blast zone costs a stock and
  respawns at `{±80, 260}` with 90 invulnerable frames; the last stock ends the
  match.
- **Events**: `attack-start`, `hit`, `block`, `ko`, `respawn`, `jump`, `dash`,
  `land`, `dodge` — each with frame, actor and, where relevant, move id,
  damage and position. The list is capped at 4000 entries.
- **Determinism**: the only randomness is the seeded mulberry32 step in
  `training.ts`; the same config, inputs and seed produce the same state.
  `cloneSimState` and snapshots go through JSON.

## Training layer

- **Dummy guard** (`DUMMY_GUARD_LABELS`): Stand still, Block everything, Block
  after first hit (blocks once the dummy has taken damage), Block at random
  (seeded roll against `randomGuardChance`).
- **Dummy playback**: up to `MAX_DUMMY_SLOTS` (4) recorded slots; turning
  playback on loops the selected slot instead of guarding. `replaceDummySlot`
  is immutable and bounds-checked.
- **Record your own dummy run**: step the arena with the keyboard, then *Save
  last 60 inputs* writes your last 60 inputs into the selected slot and turns
  playback on.
- **Position presets**: Neutral (−80 / 80), Close (−36 / 36), Platforms
  (−170, 140 / 170, 140).
- **Save states**: `takeSnapshot(lab, config, label)` → `forge.fg-lab-snapshot.v1`
  (`sim`, `history`, `rng`, `dummy` config, label); `validateSnapshot` and
  `restoreSnapshot` exist in core and are tested, but the Lab does not yet
  expose snapshot buttons and nothing is written to storage.
- **Trials**: `runTrial(trial, { preset, dummy, catalog })` feeds the trial's
  notation from frame 0 for `windowFrames` and evaluates the condition — `hit`
  (a `hit` event by the player inside the window), `no-whiff` (no hit landed on
  the player) or `any` (the notation was entered). `evaluateTrial` works on a
  recorded history and event list; `findSequence` looks for the contiguous
  notation inside the window.
- **Ghosts**: `ghostProfileFromRecording` stores a looping recording of your
  own inputs; `ghostInput(profile, frame)` replays it; `labStepVsGhost` drives
  the dummy with it.
- **Scripted sparring partners**: `scriptedProfile` weights approach, retreat,
  jump, attack and dodge; `scriptedOpponentInput` picks one with the seeded
  RNG. An attack weight only fires within `SCRIPTED_RANGE` (90 units);
  otherwise it folds into approach. `labStepVsProfile` drives the dummy with
  it. Both helpers are in core and tested; the Lab does not yet expose ghost
  recording or scripted-partner buttons.

## The Lab view

- **Arena** (focus it with Tab or a click): A/D or ←/→ move, W/↑ jump, S/↓
  down, J light, K heavy, L or Shift dodge. Buttons below repeat the same
  controls for touch and keyboard-only use. Play/Pause runs at 60 fps, *Step 1
  frame* advances a single frame, *Reset* restores the start positions.
- **Drawing**: original shapes only — rectangles for fighters and hurtboxes,
  red rectangles for an active hitbox, labels and guard/hitstun text, platform
  lines and a dashed blast-zone outline. No Brawlhalla art, sprites or audio.
- **HUD**: frame number, each fighter's damage and stocks, current action; the
  last 18 inputs as chips.
- **Setup card**: start preset, dummy guard, random block chance, playback
  slot, *Save last 60 inputs*, *Clear slot*, and a notation entry box that
  steps the parsed frames with the dummy set to stand still.
- **Frame meter**: rows from `frameMeterFromRecords(config.catalog)` with an
  evidence pill (*Model placeholder* / *Measured*) and a "Measured rows:
  yes/no" line.
- **Trial card**: three built-in trials (*Close-range light* `5LP`, condition
  hit, close preset; *Quarter-circle light* `236P`, condition any, close preset;
  *Neutral-range check* `5LP`, condition no-whiff, neutral preset), editable notation,
  window and condition, then *Run trial* with a pass/fail banner or the
  validation error.

## Session-only by design

The Lab keeps everything in component state: no `localStorage` write, no
change to `sage-forge.state`, no new stored key and no backup change. Leaving
the Lab resets the arena, slots, ghosts and trial results. Persisting any of
it would be a new ADR and a schema change with migration tests (ADR 0008).

## Limits the Lab states

Model placeholder values only; not Brawlhalla physics or frame data; no game
frame numbers or true-combo claims; no game replay decoding, frame extraction
from video, hitbox overlays over footage, audio analysis, input injection or
anything that touches the running game.
