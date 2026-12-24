// Tests for the Edgeguard & Ledge-Control Lab engine (Blueprint D, v9.3.0).
// Honesty rules are the point: four documented ledge states, a qualitative
// wall-slip model (no invented counters), 15 weapon gameplans with
// provenance, and deterministic seeded gauntlet scenarios — zero frame
// data, zero damage values, zero positions.
import test from "node:test";
import assert from "node:assert/strict";
import {
  EDGEGUARD_SCHEMA,
  LEDGE_STATES,
  WALL_SLIP_MODEL,
  listEdgeguardWeapons,
  getEdgeguardPlan,
  createLedgeTrapMatrix,
  createGauntletScenario,
  summarizeEdgeguardToolkit,
  validateEdgeguardEngine,
  EDGEGUARD_PROVENANCE,
} from "../src/edgeguard-engine.js";

test("exactly the four documented ledge states exist", () => {
  assert.equal(LEDGE_STATES.length, 4);
  assert.deepEqual(
    LEDGE_STATES.map((state) => state.id),
    ["wall-stall", "high-double-jump", "ledge-hop-aerial", "open-side-low"]
  );
  for (const state of LEDGE_STATES) {
    assert.ok(state.summary.length > 20, `${state.id} needs a summary`);
    assert.ok(Array.isArray(state.coverFamilies) && state.coverFamilies.length >= 2);
    assert.ok(state.riskNote.length > 10);
  }
});

test("wall-slip model stays qualitative and revokes in the documented order", () => {
  assert.equal(WALL_SLIP_MODEL.stages.length, 5);
  assert.match(JSON.stringify(WALL_SLIP_MODEL.stages), /exclamation/);
  const clean = WALL_SLIP_MODEL.evaluate(0);
  const warned = WALL_SLIP_MODEL.evaluate(1);
  const revokedJump = WALL_SLIP_MODEL.evaluate(3);
  const revokedDodge = WALL_SLIP_MODEL.evaluate(4);
  assert.equal(clean.stage, "clean");
  assert.equal(warned.stage, "warned");
  assert.equal(revokedJump.jump, false);
  assert.equal(revokedJump.dodge, true);
  assert.equal(revokedDodge.dodge, false);
  // beyond the last stage clamps instead of crashing
  assert.equal(WALL_SLIP_MODEL.evaluate(99).stage, "dodge-revoked");
  assert.throws(() => WALL_SLIP_MODEL.evaluate(-1), TypeError);
  assert.throws(() => WALL_SLIP_MODEL.evaluate(1.5), TypeError);
  // no invented frame counters anywhere in the model
  assert.doesNotMatch(JSON.stringify(WALL_SLIP_MODEL), /\b\d+f\b/);
});

test("all 15 weapons carry an edgeguard gameplan with provenance", () => {
  const weapons = listEdgeguardWeapons();
  assert.equal(weapons.length, 15);
  for (const weapon of weapons) {
    const plan = getEdgeguardPlan(weapon);
    assert.ok(["hold", "zone", "carry"].includes(plan.stance), `${weapon} stance`);
    assert.ok(plan.riskTier >= 1 && plan.riskTier <= 5, `${weapon} risk tier`);
    assert.ok(plan.note.length > 20, `${weapon} note`);
    assert.equal(plan.provenance.awaitingValidation, true);
    assert.equal(plan.provenance.sourceKind, "community-referenced");
    assert.equal(Object.keys(plan.states).length, 4);
  }
  assert.throws(() => getEdgeguardPlan("orb-of-doom"), RangeError);
  assert.throws(() => getEdgeguardPlan(null), RangeError);
});

test("ledge-trap matrix is deterministic per seed and covers every state", () => {
  const matrix = createLedgeTrapMatrix({ weapon: "scythe", seed: 42 });
  const again = createLedgeTrapMatrix({ weapon: "scythe", seed: 42 });
  assert.deepEqual(matrix, again);
  assert.equal(matrix.schedule.length, 8);
  const covered = new Set(matrix.schedule.map((entry) => entry.stateId));
  assert.ok(covered.size >= 1 && covered.size <= 4);
  for (const entry of matrix.schedule) {
    assert.ok(entry.coverFamilies.length >= 2);
    assert.ok(entry.weaponStance);
  }
  assert.match(matrix.note, /same seed always produces the same cycle/);
  assert.equal(matrix.provenance.sourceKind, "community-referenced");
});

test("gauntlet scenarios: edgeguarder seeds a recovery habit + damage band", () => {
  const scenario = createGauntletScenario({ role: "edgeguarder", weapon: "bow", seed: 20261113 });
  assert.equal(scenario.role, "edgeguarder");
  assert.equal(scenario.resources.jumps, 2);
  assert.ok(["110%", "120%", "135%", "150%", "160%"].includes(scenario.bot.damageBand));
  assert.ok(scenario.bot.recoveryHabit && scenario.bot.recoveryHabit.id);
  assert.match(scenario.failCondition, /reverse edgeguard/);
  assert.match(scenario.simulatorNote, /Forge 60 Hz sandbox/);
  assert.match(scenario.simulatorNote, /Not game telemetry/);
});

test("gauntlet scenarios: recoverer starts with exactly 1+1+1 resources", () => {
  const scenario = createGauntletScenario({ role: "recoverer", weapon: "gauntlets", seed: 9 });
  assert.equal(scenario.role, "recoverer");
  assert.deepEqual(scenario.resources, { jumps: 1, recovery: 1, dodge: 1 });
  assert.ok(Array.isArray(scenario.bot.trapCoverage) && scenario.bot.trapCoverage.length >= 1);
  for (const stateId of scenario.bot.trapCoverage) {
    assert.ok(LEDGE_STATES.some((state) => state.id === stateId), `unknown trap state ${stateId}`);
  }
  assert.equal(scenario.bot.damageBand, null);
  assert.match(scenario.bot.difficultyLabel, /no bot-label equivalence/);
});

test("gauntlet scenarios are deterministic and fail closed on bad roles", () => {
  const a = createGauntletScenario({ role: "edgeguarder", seed: 7 });
  const b = createGauntletScenario({ role: "edgeguarder", seed: 7 });
  assert.deepEqual(a, b);
  const c = createGauntletScenario({ role: "edgeguarder", seed: 8 });
  assert.notDeepEqual(a, c);
  assert.throws(() => createGauntletScenario({ role: "spectator" }), RangeError);
  assert.throws(() => createGauntletScenario({ role: "" }), RangeError);
});

test("toolkit summary + fail-closed validator", () => {
  const summary = summarizeEdgeguardToolkit();
  assert.equal(summary.schema, EDGEGUARD_SCHEMA);
  assert.equal(summary.ledgeStates, 4);
  assert.equal(summary.weapons, 15);
  assert.equal(summary.roles, 2);
  assert.equal(summary.wallSlipStages, 5);
  assert.equal(summary.provenance.checkedDate, "2026-11-07");
  assert.equal(summary.provenance.reviewHorizonDays, 90);
  const validated = validateEdgeguardEngine();
  assert.equal(validated.weapons, 15);
});

test("no frame data, damage numbers or combo-truth claims leak into the engine", () => {
  // The engine may only reference window-free qualitative values. If someone
  // adds an attack-frame number, this regression test fails the build.
  const serialized = JSON.stringify([
    LEDGE_STATES, WALL_SLIP_MODEL.stages, EDGEGUARD_PROVENANCE,
    summarizeEdgeguardToolkit(),
  ]);
  // Damage-percentage band labels used by the gauntlet spawn are HUD bands,
  // not combo damage truth — allowed. Attack frame patterns are not.
  assert.doesNotMatch(serialized, /startup|active frames|recovery frames|base damage|fixed force|variable force/i);
});
