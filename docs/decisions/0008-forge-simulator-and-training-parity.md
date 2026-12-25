# 0008 — Forge-owned simulator and Track B training-parity schemas

- **Status:** Accepted
- **Date:** 2026-12-25
- **Code:** `packages/core/src/fg.ts`, `packages/core/src/mechanics.ts`, `packages/core/src/sim.ts`, `packages/core/src/training.ts`, `apps/web/src/features/Lab.tsx`, `packages/core/test/{fg,mechanics,sim,training}.test.ts`
- **Builds on:** `docs/plans/client-plan.md` (Track B), `docs/plans/file-hub-and-parity.md`

## Context

The plans archive described a training-parity track: numpad notation, trial and
drill-pack schemas, a frame meter, a mechanics database with a change queue, a
practice Lab with dummy scripts, save states, ghosts and scripted sparring
partners, and eventually a simulator. Nothing in Brawlhalla is documented enough
to copy real frame data or hitboxes into the repo, and the content policy bans
true-combo claims. Building the track therefore needs a boundary that lets Forge
run a practice simulator while keeping every number honestly labelled and
separate from the game.

## Decision

1. **Forge runs its own simulator on its own character.** `sim.ts` is a
   deterministic 60 Hz platform-fighter step (gravity, run, double jump, dash,
   dodge, attacks, hitstun, hitstop, knockback, stocks, blast zones, respawn) on
   a single authored stage (`FORGE_STAGE`) with two fighters. Recorded inputs
   come from the player's keyboard or from Forge's own dummy, ghost or scripted
   logic. Nothing in it reads, drives or observes Brawlhalla: no process memory,
   input injection, overlays or anti-cheat interaction.
2. **Every mechanics number carries its evidence level.** `mechanics.ts` defines
   `FgMoveRecord` (`format: "forge.fg-move-record.v1"`) with
   `evidence: "model" | "training-mode-observed"`. The shipped moveset
   (`forgeModelMoveset()`) is four records for the `forge-trainee` actor — a
   Forge-owned character that is not a Brawlhalla legend — with evidence `model`,
   `patchScope: "forge-model-v1"` and the provenance string
   *"Forge model placeholder values for its own simulator; not Brawlhalla data
   and not measured."* They are not Brawlhalla frame data and must never be
   presented as such. Advantage numbers are `null` until measured.
3. **Measured records need a written procedure.** A record may only be promoted
   to `training-mode-observed` through `applyMechanicsChange()`, which requires
   an open queued change, evidence `training-mode-observed`, a non-empty
   `testProcedure` and a record that still validates. Community-referenced
   candidates can never be applied by the change queue. `rejectMechanicsChange()`
   closes an entry without touching the record.
4. **Track B formats are versioned core schemas.** Numpad input sequences
   (`forge.fg-input-sequence.v1`), opponent profiles, dummy scripts, trials
   (`forge.fg-trial.v1`), drill packs, frame-meter rows and Lab snapshots
   (`forge.fg-lab-snapshot.v1`) are validated in `fg.ts` / `training.ts`. The
   numpad parser is strict: digits 1–9, buttons `P/K/LP/LK/L/HP/HK/H`, connectors
   `~` and `>` between steps only; anything else fails with a typed error.
5. **The Lab is original and session-only.** `Lab.tsx` draws the Forge stage,
   platforms, fighters and hitboxes as plain shapes (rectangles and circles; no
   Brawlhalla art, sprites or audio). It runs while its view is open. Lab state,
   save states, ghosts, recorded slots and trial results live in component memory
   only: nothing is written to `localStorage`, `sage-forge.state` is unchanged,
   and no new persisted format is introduced. The existing single key, schema
   v3, additive-state rules and backup envelope are untouched.
6. **Determinism is a testable property.** Randomness comes only from the
   serialisable mulberry32 seed (`stepRng`), so the same config, inputs and seed
   reproduce the same simulation; snapshots round-trip through JSON and continue
   identically. Tests cover this.
7. **What the Lab must say about itself.** The view and Help state that the
   simulator uses model placeholders for Forge's own trainee, that no game frame
   numbers or true-combo claims are stored, and that the Lab does not read
   Brawlhalla, record inputs from it or send anything anywhere.

## Consequences

- Forge gains a practice sandbox, a reproducible trial runner, ghosts and
  scripted partners without depending on Brawlhalla internals or on unverified
  game data.
- Promoted mechanics records will need a real training-mode observation session
  following the procedure recorded on the change; until then every shipped row
  reads *Model placeholder*.
- A future product decision to persist Lab state, add real game data or change
  `forge-model-v1` needs a new ADR and, if it touches saved data, a schema
  change with migration tests on both sides.

## What this does not claim

- The simulator is **not** a reproduction of Brawlhalla physics, frame data,
  hitboxes or roster behaviour; model values are authored placeholders for
  Forge's trainee only.
- No mechanic value has been verified in training mode by this change.
- Trials and frame meters describe Forge's own simulator, not the game.
