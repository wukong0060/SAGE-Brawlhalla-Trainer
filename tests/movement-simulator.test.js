import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_MOVEMENT_PHYSICS, MOVEMENT_PRESETS, MOVEMENT_SCENARIOS, MOVEMENT_SIMULATOR_STORAGE_KEY,
  createMovementState, getMovementSummary, loadMovementPhysics, normalizeMovementPhysics, WORLD,
  resetMovementState, saveMovementPhysics, stepMovementFrame
} from "../src/movement-simulator.js";

function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

function frame(state, input = {}, physics = DEFAULT_MOVEMENT_PHYSICS) {
  return stepMovementFrame(state, input, physics);
}

test("movement simulator starts with a grounded avatar and a clean 60 Hz timeline", () => {
  const state = createMovementState();
  assert.equal(state.frame, 0);
  assert.equal(state.player.grounded, true);
  assert.equal(state.player.airJumpsRemaining, 2);
  assert.equal(state.metrics.falls, 0);
  const next = frame(state, { right: true });
  assert.equal(next.frame, 1);
  assert.ok(next.player.vx > 0);
});

test("horizontal acceleration is capped at the configured run speed", () => {
  let state = createMovementState();
  for (let i = 0; i < 120; i++) state = frame(state, { right: true });
  assert.ok(state.player.vx <= DEFAULT_MOVEMENT_PHYSICS.maxRunSpeed + 1e-9);
  assert.equal(state.player.facing, 1);
});

test("ground jump and two aerial jumps are individually counted", () => {
  let state = createMovementState();
  state = frame(state, { jump: true });
  assert.equal(state.lastEvent, "Ground jump");
  assert.equal(state.metrics.jumps, 1);
  state = frame(state, {});
  state = frame(state, { jump: true });
  assert.equal(state.lastEvent, "Aerial jump");
  assert.equal(state.metrics.airJumps, 1);
  state = frame(state, {});
  state = frame(state, { jump: true });
  assert.equal(state.metrics.airJumps, 2);
  state = frame(state, {});
  state = frame(state, { jump: true });
  assert.equal(state.metrics.jumps, 3);
});


test("ground dash applies a burst and opens the documented nine-frame dash-jump window", () => {
  let state = createMovementState();
  state = frame(state, { right: true, dash: true });
  assert.equal(state.metrics.dashes, 1);
  assert.equal(state.lastEvent, "Forward dash");
  assert.ok(state.player.vx > DEFAULT_MOVEMENT_PHYSICS.maxRunSpeed);
  assert.equal(state.player.dashJumpWindowFrames, 9);
  state = frame(state, { right: true, jump: true });
  assert.equal(state.metrics.dashJumps, 1);
  assert.equal(state.lastEvent, "Dash jump");
  assert.ok(state.player.vx > DEFAULT_MOVEMENT_PHYSICS.maxRunSpeed);
  assert.equal(state.player.dashCarryFrames, DEFAULT_MOVEMENT_PHYSICS.dashJumpCarryFrames - 1);
});

test("dash-jump window expires after nine frames and does not trigger later", () => {
  let state = createMovementState();
  state = frame(state, { right: true, dash: true });
  for (let i = 0; i < 9; i++) state = frame(state, { right: true });
  assert.equal(state.player.dashJumpWindowFrames, 0);
  state = frame(state, { right: true, jump: true });
  assert.equal(state.metrics.dashJumps, 0);
  assert.equal(state.lastEvent, "Ground jump");
});

test("fast-fall input increases downward acceleration after the configured delay", () => {
  let normal = createMovementState();
  let fast = createMovementState();
  normal = frame(normal, { jump: true });
  fast = frame(fast, { jump: true });
  normal = frame(normal, {});
  fast = frame(fast, {});
  for (let i = 0; i < 26; i++) {
    normal = frame(normal, {});
    fast = frame(fast, { down: true });
  }
  assert.ok(fast.player.vy > normal.player.vy);
});

test("descending avatar lands on an elevated platform and restores aerial jumps", () => {
  let state = createMovementState();
  state.player.x = 280;
  state.player.y = 336 - 44 - 2;
  state.player.vy = 3;
  state.player.grounded = false;
  state.player.airJumpsRemaining = 0;
  state = frame(state, {});
  assert.equal(state.player.grounded, true);
  assert.equal(state.player.y + state.player.height, 336);
  assert.equal(state.player.airJumpsRemaining, 2);
  assert.equal(state.metrics.landings, 1);
});

test("standing on a platform does not count repeated landings", () => {
  let state = createMovementState();
  for (let i = 0; i < 30; i++) state = frame(state, {});
  assert.equal(state.player.grounded, true);
  assert.equal(state.metrics.landings, 0);

  state.player.x = 280;
  state.player.y = 336 - 44 - 2;
  state.player.vy = 3;
  state.player.grounded = false;
  state = frame(state, {});
  assert.equal(state.metrics.landings, 1);
  for (let i = 0; i < 30; i++) state = frame(state, {});
  assert.equal(state.metrics.landings, 1);
});

test("stage reset does not add the spawn teleport to travelled distance", () => {
  let state = createMovementState();
  state.player.x = 900;
  state.player.y = 600;
  state.player.grounded = false;
  state.player.vy = 8;
  state = frame(state, {});
  assert.equal(state.metrics.falls, 1);
  assert.equal(state.player.x, 540);
  assert.equal(state.metrics.distance, 0);
});

test("wall jump pushes away from a side boundary and refreshes aerial jumps", () => {
  let state = createMovementState("wall-return");
  assert.equal(state.player.x, WORLD.left - 42);
  assert.equal(state.player.grounded, false);
  state.player.airJumpsRemaining = 0;
  state = frame(state, { jump: true });
  assert.equal(state.metrics.wallJumps, 1);
  assert.equal(state.lastEvent, "Wall jump from left side");
  assert.ok(state.player.vx > 0);
  assert.ok(state.player.vy < 0);
  assert.equal(state.player.airJumpsRemaining, 2);
});

test("right-side wall jump moves left and is counted", () => {
  let state = createMovementState();
  state.player.x = WORLD.right - state.player.width + 42;
  state.player.y = 292;
  state.player.grounded = false;
  state = frame(state, { jump: true });
  assert.equal(state.metrics.wallJumps, 1);
  assert.equal(state.lastEvent, "Wall jump from right side");
  assert.ok(state.player.vx < 0);
});

test("walking beyond platform support transitions the avatar to airborne", () => {
  let state = createMovementState();
  state.player.x = WORLD.right - 14;
  for (let i = 0; i < 12; i++) state = frame(state, { right: true });
  assert.equal(state.player.grounded, false);
  assert.ok(state.player.vy > 0);
});

test("down plus jump drops through an elevated one-way platform", () => {
  let state = createMovementState();
  state.player.x = 280;
  state.player.y = 336 - 44;
  state.player.grounded = true;
  state = frame(state, { down: true, jump: true });
  assert.equal(state.player.grounded, false);
  assert.equal(state.lastEvent, "Dropped through platform");
  assert.ok(state.player.y + state.player.height > 336);
});

test("stage return scenario begins outside the main platform and can record a fall", () => {
  let state = createMovementState("recovery-route");
  assert.equal(state.player.grounded, false);
  for (let i = 0; i < 120; i++) state = frame(state, {});
  assert.ok(state.metrics.falls >= 1 || state.player.x < 76);
});

test("scenario catalogue and presets are stable and fully keyed", () => {
  assert.deepEqual(MOVEMENT_SCENARIOS.map((item) => item.id), ["free", "platform-tour", "precision-landing", "recovery-route", "wall-return"]);
  assert.equal(new Set(MOVEMENT_PRESETS.map((item) => item.id)).size, MOVEMENT_PRESETS.length);
  assert.ok(MOVEMENT_PRESETS.every((item) => item.physics && item.description));
});

test("physics normalization bounds invalid calibration inputs", () => {
  const value = normalizeMovementPhysics({ groundAcceleration: 999, gravity: -2, aerialJumps: 10, maxRunSpeed: "NaN" });
  assert.equal(value.groundAcceleration, 1.5);
  assert.equal(value.gravity, 0.1);
  assert.equal(value.aerialJumps, 2);
  assert.equal(value.maxRunSpeed, DEFAULT_MOVEMENT_PHYSICS.maxRunSpeed);
});

test("calibration profile saves and loads locally without changing the key", () => {
  const storage = memoryStorage();
  const profile = normalizeMovementPhysics({ ...DEFAULT_MOVEMENT_PHYSICS, gravity: 0.51, maxRunSpeed: 7.1 });
  assert.equal(saveMovementPhysics(profile, storage), true);
  assert.ok(storage.getItem(MOVEMENT_SIMULATOR_STORAGE_KEY));
  const restored = loadMovementPhysics(storage);
  assert.equal(restored.gravity, 0.51);
  assert.equal(restored.maxRunSpeed, 7.1);
});

test("movement summary is labelled with simulator metrics and does not infer a rank", () => {
  let state = createMovementState();
  for (let i = 0; i < 60; i++) state = frame(state, { right: true });
  const summary = getMovementSummary(state);
  assert.equal(summary.simulatedSeconds, 1);
  assert.ok(summary.distance > 0);
  assert.equal(summary.scenario, "free");
  assert.equal("rank" in summary, false);
});

test("state reset returns to the selected scenario rather than the default route", () => {
  const state = createMovementState("platform-tour");
  const reset = resetMovementState(state);
  assert.equal(reset.scenario, "platform-tour");
  assert.equal(reset.circuit.completed, 0);
});

test("Legend movement reference data is separated from adjustable sandbox physics", async () => {
  const { MOVEMENT_LEGENDS, MOVEMENT_STANCES, getLegendMovementReference } = await import("../src/movement-simulator.js");
  assert.deepEqual(MOVEMENT_LEGENDS.map((legend) => [legend.id, legend.stances.base.strength, legend.stances.base.dexterity, legend.stances.base.defense, legend.stances.base.speed]), [
    ["hattori", 4, 6, 4, 8], ["yumiko", 4, 7, 4, 7], ["petra", 8, 4, 4, 6]
  ]);
  assert.deepEqual(MOVEMENT_STANCES.map((stance) => stance.id), ["base", "strength", "dexterity", "defense", "speed", "super-strength", "super-dexterity", "super-defense", "super-speed", "challenge"]);
  assert.equal(MOVEMENT_STANCES.length, 10);
  assert.deepEqual(getLegendMovementReference("hattori", "speed"), {
    id: "hattori", name: "Hattori", stanceId: "speed", stanceLabel: "Speed stance",
    stanceCategory: "Standard", stanceDescription: "The Legend-specific standard Speed trade-off.", unlockLevel: 8,
    strength: 4, dexterity: 5, defense: 4, speed: 9, calibrationKey: "hattori:speed"
  });
  assert.equal(getLegendMovementReference("hattori", "strength").defense, 3);
  assert.equal(getLegendMovementReference("hattori", "defense").speed, 7);
  assert.equal(getLegendMovementReference("yumiko", "dexterity").speed, 6);
  assert.equal(getLegendMovementReference("yumiko", "defense").strength, 3);
  assert.equal(getLegendMovementReference("petra", "dexterity").strength, 7);
  assert.equal(getLegendMovementReference("petra", "defense").speed, 5);
  assert.equal(getLegendMovementReference("petra", "speed").dexterity, 3);
  assert.deepEqual(getLegendMovementReference("hattori", "super-speed"), {
    id: "hattori", name: "Hattori", stanceId: "super-speed", stanceLabel: "Super Speed",
    stanceCategory: "Super Stance", stanceDescription: "Official Legend-specific Super Speed configuration (+2 Speed).", unlockLevel: 17,
    strength: 3, dexterity: 5, defense: 4, speed: 10, calibrationKey: "hattori:super-speed"
  });
  assert.deepEqual(getLegendMovementReference("yumiko", "challenge").strength, 2);
  assert.equal(getLegendMovementReference("yumiko", "challenge").unlockLevel, 40);
  assert.deepEqual(getLegendMovementReference("yumiko", "super-speed"), {
    id: "yumiko", name: "Yumiko", stanceId: "super-speed", stanceLabel: "Super Speed",
    stanceCategory: "Super Stance", stanceDescription: "Official Legend-specific Super Speed configuration (+2 Speed).", unlockLevel: 15,
    strength: 3, dexterity: 7, defense: 3, speed: 9, calibrationKey: "yumiko:super-speed"
  });
  for (const legend of MOVEMENT_LEGENDS) {
    assert.deepEqual(
      ["super-strength", "super-dexterity", "super-defense", "super-speed"].map((id) => legend.stanceUnlocks[id]).sort((a, b) => a - b),
      [11, 13, 15, 17], `${legend.id} Super Stance unlock levels`
    );
    for (const stance of MOVEMENT_STANCES) {
      const reference = getLegendMovementReference(legend.id, stance.id);
      const total = reference.strength + reference.dexterity + reference.defense + reference.speed;
      assert.equal(total, stance.id === "challenge" ? 14 : 22, `${legend.id} ${stance.id} stat total`);
      assert.ok(reference.unlockLevel >= 0 && reference.unlockLevel <= 40);
    }
  }
  assert.deepEqual(getLegendMovementReference("petra", "super-dexterity"), {
    id: "petra", name: "Petra", stanceId: "super-dexterity", stanceLabel: "Super Dexterity",
    stanceCategory: "Super Stance", stanceDescription: "Official Legend-specific Super Dexterity configuration (+2 Dexterity).", unlockLevel: 11,
    strength: 6, dexterity: 6, defense: 4, speed: 6, calibrationKey: "petra:super-dexterity"
  });
});

test("movement stage layouts expose documented abstract shapes and a moving Mammoth platform", async () => {
  const { MOVEMENT_STAGES, getStagePlatforms } = await import("../src/movement-simulator.js");
  assert.equal(MOVEMENT_STAGES.length, 6);
  assert.equal(getStagePlatforms("brawlhaven-small").length, 1);
  assert.equal(getStagePlatforms("brawlhaven-standard").length, 4);
  assert.equal(getStagePlatforms("great-hall-small").filter((item) => item.kind === "soft").length, 3);
  assert.equal(getStagePlatforms("great-hall-standard").find((item) => item.id === "center").width, 400);
  const start = getStagePlatforms("mammoth-fortress-small", 0).find((item) => item.id === "moving");
  const nextWaypoint = getStagePlatforms("mammoth-fortress-small", 22 * 60).find((item) => item.id === "moving");
  assert.equal(start.x, -34);
  assert.equal(nextWaypoint.x, 446);
  assert.equal(start.moving, true);
});

test("movement state retains its selected Legend, stance and stage across frames and reset", () => {
  let state = createMovementState("free", { legendId: "yumiko", stanceId: "speed", stageId: "great-hall-small" });
  assert.equal(state.legend.id, "yumiko");
  assert.equal(state.legend.speed, 8);
  assert.equal(state.stageId, "great-hall-small");
  state = frame(state, { right: true });
  assert.equal(state.stageId, "great-hall-small");
  const reset = resetMovementState(state);
  assert.equal(reset.legend.id, "yumiko");
  assert.equal(reset.legend.stanceId, "speed");
  assert.equal(reset.legend.strength, 4);
  assert.equal(reset.legend.dexterity, 6);
  assert.equal(reset.legend.defense, 4);
  assert.equal(reset.legend.speed, 8);
  assert.equal(reset.stageId, "great-hall-small");
});


test("moving-platform carry does not inflate player movement distance", async () => {
  const { getStagePlatforms } = await import("../src/movement-simulator.js");
  const frameNumber = 21 * 60 + 30;
  let state = createMovementState("free", { stageId: "mammoth-fortress-small" });
  state.frame = frameNumber;
  const platform = getStagePlatforms("mammoth-fortress-small", frameNumber).find((item) => item.id === "moving");
  state.player.x = platform.x + 50;
  state.player.y = platform.y - state.player.height;
  state.player.grounded = true;
  const beforeX = state.player.x;
  state = frame(state, {});
  assert.ok(state.player.x > beforeX, "the moving platform should carry the avatar horizontally");
  assert.equal(state.metrics.distance, 0, "platform carry is not player-authored movement");
  assert.equal(state.player.grounded, true);
});

test("precision-landing scenario starts outside the target and records target accuracy", () => {
  let state = createMovementState("precision-landing", { stageId: "brawlhaven-small" });
  assert.equal(state.player.x, 330);
  assert.equal(state.metrics.precisionLandings, 0);
  assert.equal(state.lastLandingPlatformId, null);
  state.player.x = 546;
  state.player.y = WORLD.groundY - state.player.height - 2;
  state.player.vy = 3;
  state.player.grounded = false;
  state = frame(state, {});
  assert.equal(state.lastLandingPlatformId, "main");
  assert.equal(state.metrics.precisionLandings, 1);
  assert.equal(state.metrics.lastPrecisionError, 0);
});

// ---------------------------------------------------------------------------
// v9.1.0 — stance-derived study physics: a documented linear mapping from the
// published stance stat table to the sandbox's own constants. Honesty
// contracts are test-enforced: deterministic, baseline-6 = zero delta,
// Strength never mapped, output normalized, mapping printed.
// ---------------------------------------------------------------------------
import { deriveStancePhysics, STANCE_DERIVATION_BASELINE_STAT, MOVEMENT_LEGENDS, getLegendMovementReference } from "../src/movement-simulator.js";

test("stance-derived physics are deterministic and baseline-6 stats change nothing", () => {
  const flat = { strength: 6, dexterity: 6, defense: 6, speed: 6 };
  const derived = deriveStancePhysics(flat);
  assert.deepEqual(derived.physics, normalizeMovementPhysics({ ...derived.physics }), "output is normalized");
  const again = deriveStancePhysics(flat);
  assert.deepEqual(derived.physics, again.physics, "same stats → same physics");
  // A 6-everything reference is the zero-delta point: identical to the default sandbox.
  const defaults = normalizeMovementPhysics({});
  for (const key of Object.keys(defaults)) {
    assert.equal(derived.physics[key], defaults[key], `${key} unchanged at baseline`);
  }
  assert.equal(STANCE_DERIVATION_BASELINE_STAT, 6);
});

test("speed and defense move their documented constants monotonically", () => {
  const low = deriveStancePhysics({ strength: 6, dexterity: 6, defense: 6, speed: 3 });
  const high = deriveStancePhysics({ strength: 6, dexterity: 6, defense: 6, speed: 10 });
  assert.ok(high.physics.maxRunSpeed > low.physics.maxRunSpeed, "higher speed stat → higher maxRunSpeed");
  assert.ok(high.physics.airAcceleration > low.physics.airAcceleration);
  const heavy = deriveStancePhysics({ strength: 6, dexterity: 6, defense: 10, speed: 6 });
  const light = deriveStancePhysics({ strength: 6, dexterity: 6, defense: 2, speed: 6 });
  assert.ok(heavy.physics.gravity < light.physics.gravity, "higher defense (heavier feel) → lower gravity");
  assert.ok(heavy.physics.maxFallSpeed < light.physics.maxFallSpeed);
});

test("strength is deliberately NOT mapped — no invented movement coupling", () => {
  const weak = deriveStancePhysics({ strength: 2, dexterity: 6, defense: 6, speed: 6 });
  const strong = deriveStancePhysics({ strength: 10, dexterity: 6, defense: 6, speed: 6 });
  assert.deepEqual(weak.physics, strong.physics, "strength never changes any sandbox constant");
  assert.match(weak.mapping[3], /not mapped/);
  assert.match(weak.mapping[3], /damage, not movement/);
});

test("the real stance table derives distinct physics per stance and prints the mapping", () => {
  for (const legend of MOVEMENT_LEGENDS) {
    const base = deriveStancePhysics(getLegendMovementReference(legend.id, "base"));
    const challenge = deriveStancePhysics(getLegendMovementReference(legend.id, "challenge"));
    assert.notDeepEqual(base.physics, challenge.physics, `${legend.id}: challenge stance feels different from base`);
    assert.equal(base.mapping.length, 4);
    assert.match(base.mapping.join(" "), /speed \d+ \(Δ/);
    assert.match(base.note, /approximation/);
  }
  const hattoriSpeed = deriveStancePhysics(getLegendMovementReference("hattori", "speed"));
  const hattoriBase = deriveStancePhysics(getLegendMovementReference("hattori", "base"));
  assert.ok(hattoriSpeed.physics.maxRunSpeed > hattoriBase.physics.maxRunSpeed, "Hattori Speed stance (+1 SPD) runs faster than base");
});

// ---- v13.1.0 Training Room movement tech ----

test("attack input starts a bounded swing window and cannot chain within cooldown", () => {
  let state = createMovementState("free");
  state = stepMovementFrame(state, { attack: true });
  assert.equal(state.metrics.attacks, 1);
  assert.ok(state.player.swingFrames > 0);
  for (let i = 0; i < 10; i++) {
    state = stepMovementFrame(state, { attack: i % 2 === 0 });
    assert.equal(state.metrics.attacks, 1, "cooldown must block an immediate re-swing");
  }
  // After the 24-frame cooldown a fresh press swings again.
  for (let i = 0; i < 24; i++) state = stepMovementFrame(state, { attack: false });
  state = stepMovementFrame(state, { attack: true });
  assert.equal(state.metrics.attacks, 2);
});

test("spot dodge opens a bounded window and blocks a second dodge until it ends", () => {
  let state = createMovementState("free");
  state = stepMovementFrame(state, { dodge: true });
  assert.equal(state.metrics.dodges, 1);
  assert.equal(state.player.spotDodgeFrames > 0, true);
  const immediate = stepMovementFrame(state, { dodge: true });
  assert.equal(immediate.metrics.dodges, 1, "active dodge cannot retrigger");
});

test("gravity cancel: jump pressed inside the dodge window cancels into a jump", () => {
  let state = createMovementState("free");
  state = stepMovementFrame(state, { dodge: true });
  assert.equal(state.player.grounded, true);
  const cancelled = stepMovementFrame(state, { dodge: false, jump: true });
  assert.equal(cancelled.metrics.gravityCancels, 1, "jump out of a grounded dodge is a gravity cancel");
  assert.equal(cancelled.player.grounded, false);
  assert.equal(cancelled.player.vy < 0, true);
  // A jump outside any dodge window must not count as a gravity cancel.
  let plain = createMovementState("free");
  plain = stepMovementFrame(plain, { jump: true });
  assert.equal(plain.metrics.gravityCancels, 0);
});

test("chase dodge: dodging inside the dash window counts once, later dodge does not", () => {
  let state = createMovementState("free");
  state = stepMovementFrame(state, { right: true, dash: true });
  assert.equal(state.metrics.dashes, 1);
  assert.ok(state.player.dashJumpWindowFrames > 0);
  const chase = stepMovementFrame(state, { right: true, dash: false, dodge: true });
  assert.equal(chase.metrics.chaseDodges, 1, "dodge inside the dash window is a chase dodge");
  assert.equal(chase.metrics.dodges, 1);
  // A dodge after the dash window expired is a plain spot dodge.
  let plain = createMovementState("free");
  for (let i = 0; i < 15; i++) plain = stepMovementFrame(plain, { right: true });
  const afterWindow = stepMovementFrame(plain, { dodge: true });
  assert.equal(afterWindow.metrics.chaseDodges, 0);
  assert.equal(afterWindow.metrics.dodges, 1);
});

test("ledge-cancel drill: fast landing at the stage edge counts, centre landings do not", () => {
  let state = createMovementState("free");
  state.player.x = 100; // within 46 px of the left main-platform edge (x=76)
  state.player.y = 440 - 44 - 8; // short drop, so horizontal drift cannot leave the zone
  state.player.grounded = false;
  state.player.vy = 2;
  state.player.vx = 4;
  let counted = 0;
  for (let i = 0; i < 20; i++) {
    state = stepMovementFrame(state, {});
    if (state.metrics.ledgeCancels > counted) counted = state.metrics.ledgeCancels;
  }
  assert.equal(counted, 1, "edge landing at speed records the ledge-cancel drill");

  let centre = createMovementState("free");
  centre.player.x = 540;
  centre.player.y = 440 - 44 - 8;
  centre.player.grounded = false;
  centre.player.vy = 2;
  centre.player.vx = 4;
  for (let i = 0; i < 20; i++) centre = stepMovementFrame(centre, {});
  assert.equal(centre.metrics.ledgeCancels, 0, "centre landing is not a ledge-cancel drill");
});

test("movement summary carries the training-room counters without inventing ranks", () => {
  let state = createMovementState("free");
  state = stepMovementFrame(state, { attack: true, dodge: true });
  const summary = getMovementSummary(state);
  for (const key of ["dodges", "gravityCancels", "chaseDodges", "ledgeCancels", "attacks", "attackHits"]) {
    assert.ok(key in summary);
  }
  assert.equal(summary.dodges, 1);
  assert.equal(summary.attacks, 1);
  assert.equal(summary.attackHits, 0);
});
