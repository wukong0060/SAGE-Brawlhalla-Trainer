// Tests for the Weapon-Throw Mechanics & Unarmed Conversion Lab engine
// (Blueprint D, v9.3.0). The documented trio (1.0× / 0.85× / 1.10×), the
// 2-bounce rule, the 11f pickup window + 10f fadeout and the ~15f follow-up
// window are the ONLY numbers allowed — and every one of them must stay
// provenance-tagged and patch-scoped.
import test from "node:test";
import assert from "node:assert/strict";
import {
  WEAPON_THROW_SCHEMA,
  THROW_SPEED_MODIFIERS,
  THROW_WINDOWS,
  FOLLOWUP_HITSTUN_MODEL,
  classifyWeaponThrowProfile,
  chargeCurve,
  throwArc,
  pickupTimeline,
  rhythmDrillPlan,
  THROW_SETUP_CATALOG,
  THREE_ZONE_SPAWN_RULES,
  summarizeWeaponThrowToolkit,
  validateWeaponThrowEngine,
} from "../src/weapon-throw.js";

test("the three documented modifiers are exactly standard 1.0 / hammer 0.85 / spear 1.10", () => {
  assert.equal(Object.keys(THROW_SPEED_MODIFIERS).length, 3);
  assert.equal(THROW_SPEED_MODIFIERS.standard.multiplier, 1.0);
  assert.equal(THROW_SPEED_MODIFIERS.hammer.multiplier, 0.85);
  assert.equal(THROW_SPEED_MODIFIERS.spear.multiplier, 1.1);
});

test("documented windows stay the 2-bounce / 11f pickup / 10f fadeout trio", () => {
  assert.equal(THROW_WINDOWS.bounceLimit, 2);
  assert.equal(THROW_WINDOWS.selfPickupFrames, 11);
  assert.equal(THROW_WINDOWS.fadeoutFrames, 10);
  assert.equal(THROW_WINDOWS.totalModelFrames, 21);
});

test("weapon classification maps hammer/spear and leaves everything else standard", () => {
  assert.equal(classifyWeaponThrowProfile("hammer").classKey, "hammer");
  assert.equal(classifyWeaponThrowProfile("spear").classKey, "spear");
  assert.equal(classifyWeaponThrowProfile("sword").classKey, "standard");
  assert.equal(classifyWeaponThrowProfile("orb").multiplier, 1.0);
  for (const weapon of ["sword", "orb", "greatsword", "battle-boots", "chakram"]) {
    assert.equal(classifyWeaponThrowProfile(weapon).provenance.awaitingValidation, true);
  }
  assert.throws(() => classifyWeaponThrowProfile("orb-of-doom"), RangeError);
  assert.throws(() => classifyWeaponThrowProfile(null), RangeError);
});

test("charge curve is a labelled direction-only approximation and rejects out-of-range", () => {
  const zero = chargeCurve(0);
  const full = chargeCurve(1);
  assert.equal(zero.speedFactor, 1);
  assert.ok(full.speedFactor > zero.speedFactor);
  assert.match(full.note, /approximation/);
  assert.equal(full.provenance.sourceKind, "community-referenced");
  assert.throws(() => chargeCurve(1.5), RangeError);
  assert.throws(() => chargeCurve(-0.1), RangeError);
  assert.throws(() => chargeCurve("fast"), RangeError);
});

test("trajectory arcs: hammer slower, spear faster, deterministic, labelled study units", () => {
  const standard = throwArc({ classKey: "standard" });
  const heavy = throwArc({ classKey: "hammer" });
  const linear = throwArc({ classKey: "spear" });
  assert.ok(heavy.points[10].x < standard.points[10].x);
  assert.ok(linear.points[10].x > standard.points[10].x);
  const again = throwArc({ classKey: "spear" });
  assert.deepEqual(linear.points, again.points);
  assert.match(standard.units, /not game telemetry/);
  const charged = throwArc({ classKey: "standard", charge: 1 });
  assert.ok(charged.points[10].x > standard.points[10].x);
  assert.throws(() => throwArc({ classKey: "orb" }), RangeError);
  assert.throws(() => throwArc({ frames: 500 }), RangeError);
  assert.throws(() => throwArc({ frames: 1 }), RangeError);
});

test("pickup timeline prints the documented window structure at every frame", () => {
  const timeline = pickupTimeline();
  assert.equal(timeline.strip.length, 21);
  const byFrame = (frame) => timeline.strip.find((entry) => entry.frame === frame).phase;
  assert.equal(byFrame(1), "active");
  assert.equal(byFrame(11), "pickup-closing");
  assert.equal(byFrame(12), "fadeout");
  assert.equal(byFrame(21), "fadeout"); // frame 21 is the last fadeout frame
  assert.equal(timeline.strip.filter((entry) => entry.phase === "despawned").length, 0);
  const phases = Object.fromEntries(timeline.phases.map((entry) => [entry.phase, entry]));
  assert.match(phases.active.meaning, /self-pick up/);
  assert.match(phases.despawned.meaning, /Despawned once the fadeout ends/);
  assert.equal(timeline.provenance.awaitingValidation, true);
});

test("rhythm drill treats the follow-up window as qualitative and prints bands", () => {
  const drill = rhythmDrillPlan();
  assert.equal(drill.windowFrames, "~15");
  assert.equal(drill.qualitative, true);
  assert.deepEqual(drill.bands.map((band) => band.band), ["early", "on-time", "late"]);
  assert.match(drill.note, /approximate hitstun/);
  const custom = rhythmDrillPlan({ followupWindowFrames: 20 });
  assert.equal(custom.steps.length, 4);
  assert.throws(() => rhythmDrillPlan({ followupWindowFrames: 3 }), RangeError);
  assert.throws(() => rhythmDrillPlan({ followupWindowFrames: 100 }), RangeError);
});

test("setup catalog holds the four documented families with verification procedures", () => {
  assert.equal(THROW_SETUP_CATALOG.length, 4);
  const ids = THROW_SETUP_CATALOG.map((entry) => entry.id);
  assert.deepEqual(ids, [
    "up-throw-recovery-cover",
    "down-throw-confirms",
    "slow-throw-ledge-wall",
    "platform-bounce",
  ]);
  for (const entry of THROW_SETUP_CATALOG) {
    assert.match(entry.verify, /Verify in Training Mode/);
    assert.equal(entry.provenance.sourceKind, "community-referenced");
    assert.ok(entry.intent.length > 40);
  }
});

test("three-zone spawn rules stay official-notes-sourced and patch-scoped", () => {
  assert.equal(THREE_ZONE_SPAWN_RULES.sourceKind, "official-notes");
  assert.equal(THREE_ZONE_SPAWN_RULES.zones.length, 3);
  assert.match(THREE_ZONE_SPAWN_RULES.note, /qualitative study rendering/);
  assert.equal(THREE_ZONE_SPAWN_RULES.reviewHorizonDays, 30);
});

test("toolkit summary + fail-closed validator", () => {
  const summary = summarizeWeaponThrowToolkit();
  assert.equal(summary.schema, WEAPON_THROW_SCHEMA);
  assert.equal(summary.patchScope, "11.00");
  assert.equal(summary.setups, 4);
  assert.equal(summary.zones, 3);
  const validated = validateWeaponThrowEngine();
  assert.equal(validated.modifiers, 3);
});

test("the engine serializes without attack frame data or damage claims", () => {
  const serialized = JSON.stringify([
    THROW_SPEED_MODIFIERS, THROW_WINDOWS, FOLLOWUP_HITSTUN_MODEL,
    THROW_SETUP_CATALOG, THREE_ZONE_SPAWN_RULES, summarizeWeaponThrowToolkit(),
  ]);
  assert.doesNotMatch(serialized, /startup|base damage|fixed force|variable force|combo-truth/i);
  assert.match(serialized, /Verify in Training Mode/);
});
