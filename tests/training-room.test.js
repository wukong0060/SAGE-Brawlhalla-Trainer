/**
 * Training Room engine tests (v13.1.0).
 *
 * Contract under test:
 *  - normalization is total (any input yields a valid config; unknown ids fall back);
 *  - the Dodge Reaction ladder is the documented eleven-option set, in order;
 *  - seeded runs are deterministic: the same seed + same inputs produce the
 *    same dummy trajectory;
 *  - reactions respect difficulty delay windows and cooldowns (no double
 *    reactions inside one cooldown);
 *  - player swings resolve at most once, honour spot-dodge invulnerability,
 *    and produce damage + stun + knockback with the honest boundary attached;
 *  - Position Reset and Damage Reset have exact, separate semantics;
 *  - spacing/habit summaries are percentages that sum to <= 100 and carry the
 *    boundary line, never a rank or game-accuracy claim.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  ATTACK_REACTIONS, DIFFICULTY_PROFILES, DODGE_REACTIONS, DUMMY_BEHAVIOURS,
  TRAINING_ROOM_BOUNDARY_LINE, TRAINING_ROOM_TUNING,
  applyDamageReset, applyPositionReset, createRoomRng, createTrainingDummy,
  describeTrainingRoom, getDifficultyProfile, loadTrainingRoomConfig,
  normalizeTrainingRoomConfig, resolvePlayerSwing, saveTrainingRoomConfig,
  spacingBandFor, stepTrainingDummy, summarizeTrainingRoom
} from "../src/training-room.js";
import { createMovementState, stepMovementFrame } from "../src/movement-simulator.js";

function playerNear(dummy, overrides = {}) {
  const base = createMovementState("free");
  base.player.x = dummy.x - 90;
  base.player.y = dummy.y;
  base.player.facing = 1;
  base.player.swingFrames = 10;
  base.player.swingResolved = false;
  return Object.assign(base.player, overrides);
}

test("dodge reaction ladder matches the documented eleven-option menu order", () => {
  assert.deepEqual(DODGE_REACTIONS.map((item) => item.id), [
    "none", "random", "neutral-spot", "in", "out", "up", "down",
    "up-in", "up-out", "down-in", "down-out"
  ]);
});

test("difficulty ladder exposes all six named settings with delay windows", () => {
  assert.deepEqual(DIFFICULTY_PROFILES.map((item) => item.id), [
    "pushover", "easy", "medium", "hard", "extreme", "chosen"
  ]);
  for (const profile of DIFFICULTY_PROFILES) {
    assert.equal(profile.reactionDelay.length, 2);
    assert.ok(profile.reactionDelay[0] <= profile.reactionDelay[1]);
    assert.ok(profile.aggression >= 0 && profile.aggression <= 1);
  }
  // Chosen reacts no slower than Pushover at every bound.
  assert.ok(DIFFICULTY_PROFILES[5].reactionDelay[1] <= DIFFICULTY_PROFILES[0].reactionDelay[0]);
});

test("attack reactions and behaviours expose documented option sets", () => {
  assert.deepEqual(ATTACK_REACTIONS.map((item) => item.id), ["none", "attack", "random"]);
  assert.deepEqual(DUMMY_BEHAVIOURS.map((item) => item.id), ["stand", "jump", "evasive", "bot-ai"]);
});

test("normalization is total: garbage in yields a valid medium bot-ai config", () => {
  const config = normalizeTrainingRoomConfig({
    difficulty: "nightmare", behaviour: "teleport", dodgeReaction: "sidestep",
    attackReaction: "always", startDamage: "NaN", overlays: { hitbox: "yes" }
  });
  assert.equal(config.difficulty, "medium");
  assert.equal(config.behaviour, "bot-ai");
  assert.equal(config.dodgeReaction, "none");
  assert.equal(config.attackReaction, "none");
  assert.equal(config.startDamage, 0);
  assert.equal(config.overlays.hitbox, false);
  assert.equal(config.dummyEnabled, true);
  assert.equal(config.schemaVersion, 1);
});

test("normalization clamps start damage to the 0-300 band and keeps valid ids", () => {
  const config = normalizeTrainingRoomConfig({
    difficulty: "chosen", behaviour: "evasive", dodgeReaction: "up-out",
    attackReaction: "random", startDamage: 900, overlays: { hurtbox: true, stun: true }
  });
  assert.equal(config.startDamage, 300);
  assert.equal(config.overlays.hurtbox, true);
  assert.equal(config.overlays.stun, true);
});

test("createTrainingDummy spawns on the main platform with normalized profile", () => {
  const dummy = createTrainingDummy({ difficulty: "hard", dodgeReaction: "out" }, { seed: 42 });
  assert.equal(dummy.y + dummy.height, 440);
  assert.equal(dummy.difficulty, "hard");
  assert.deepEqual(dummy.profile.reactionDelay, [11, 20]);
  assert.equal(dummy.damage, 0);
  assert.equal(dummy.stunFrames, 0);
  assert.equal(dummy.grounded, true);
});

test("same seed produces byte-identical trajectories", () => {
  const config = normalizeTrainingRoomConfig({ difficulty: "chosen", behaviour: "evasive", dodgeReaction: "random", attackReaction: "random" });
  const run = () => {
    let dummy = createTrainingDummy(config, { seed: 7 });
    let sim = createMovementState("free");
    const trace = [];
    for (let frame = 0; frame < 240; frame++) {
      const input = { right: true, jump: frame % 40 === 0, attack: frame % 60 < 14 };
      sim = stepMovementFrame(sim, input);
      const result = stepTrainingDummy(dummy, sim.player, config, frame);
      dummy = result.dummy;
      trace.push(Math.round(dummy.x * 100) / 100, Math.round(dummy.y * 100) / 100, dummy.habits.dodgesTotal, dummy.habits.attacks);
    }
    return trace;
  };
  assert.deepEqual(run(), run());
});

test("different seeds diverge under random reactions", () => {
  const config = normalizeTrainingRoomConfig({ dodgeReaction: "random", behaviour: "stand" });
  const run = (seed) => {
    let dummy = createTrainingDummy(config, { seed });
    let sim = createMovementState("free");
    const trace = [];
    for (let frame = 0; frame < 200; frame++) {
      sim = stepMovementFrame(sim, { right: true, attack: frame % 90 < 14 });
      const result = stepTrainingDummy(dummy, sim.player, config, frame);
      dummy = result.dummy;
      trace.push(dummy.habits.dodgesTotal, JSON.stringify(dummy.habits.dodges));
    }
    return trace;
  };
  assert.notDeepEqual(run(1), run(99));
});

test("stand dummy stays put until reactions trigger; evasive keeps distance", () => {
  const standConfig = normalizeTrainingRoomConfig({ behaviour: "stand" });
  let dummy = createTrainingDummy(standConfig, { seed: 3 });
  let sim = createMovementState("free");
  for (let frame = 0; frame < 90; frame++) {
    sim = stepMovementFrame(sim, {});
    dummy = stepTrainingDummy(dummy, sim.player, standConfig, frame).dummy;
  }
  assert.equal(dummy.x, dummy.spawn.x, "stand dummy must not drift without a trigger");

  const evasiveConfig = normalizeTrainingRoomConfig({ behaviour: "evasive", difficulty: "hard" });
  dummy = createTrainingDummy(evasiveConfig, { seed: 4 });
  sim = createMovementState("free");
  // Approach for 70 frames, then hold position just inside threat range.
  for (let frame = 0; frame < 70; frame++) {
    sim = stepMovementFrame(sim, { right: true });
    dummy = stepTrainingDummy(dummy, sim.player, evasiveConfig, frame).dummy;
  }
  const stoppedDistance = Math.abs(dummy.x - sim.player.x);
  let openedUp = false;
  for (let frame = 0; frame < 160; frame++) {
    sim = stepMovementFrame(sim, {});
    dummy = stepTrainingDummy(dummy, sim.player, evasiveConfig, frame).dummy;
    if (Math.abs(dummy.x - sim.player.x) > stoppedDistance + 60) openedUp = true;
  }
  assert.ok(openedUp, "evasive dummy should open distance once the player stops pressing in");
});

test("reactions wait out the difficulty delay before executing", () => {
  const config = normalizeTrainingRoomConfig({ dodgeReaction: "out", behaviour: "stand", difficulty: "medium" });
  let dummy = createTrainingDummy(config, { seed: 11, spawnX: 660 });
  let sim = createMovementState("free");
  // The player stands still next to the dummy and swings from frame 0, so the
  // only trigger is the swing itself and the execution time is pure delay.
  let executedAt = null;
  for (let frame = 0; frame < 120; frame++) {
    const input = { attack: frame >= 0 && frame < 14 };
    sim = stepMovementFrame(sim, input);
    sim.player.x = dummy.spawn.x - 90;
    sim.player.y = dummy.y;
    const result = stepTrainingDummy(dummy, sim.player, config, frame);
    dummy = result.dummy;
    if (executedAt === null && result.events.some((event) => event.startsWith("Dummy dodged"))) {
      executedAt = frame;
    }
  }
  const [minDelay, maxDelay] = getDifficultyProfile("medium").reactionDelay;
  assert.ok(executedAt !== null, "an out-dodge should have been executed");
  assert.ok(executedAt >= minDelay - 1 && executedAt <= maxDelay + 1,
    `dodge executed at frame ${executedAt}, outside the medium window [${minDelay},${maxDelay}]`);
});

test("dodge cooldown prevents chain reactions", () => {
  const config = normalizeTrainingRoomConfig({ dodgeReaction: "neutral-spot", behaviour: "stand", difficulty: "chosen" });
  let dummy = createTrainingDummy(config, { seed: 21 });
  let sim = createMovementState("free");
  let dodgeExecutions = 0;
  for (let frame = 0; frame < 240; frame++) {
    const input = { right: true, attack: frame % 40 < 14 };
    sim = stepMovementFrame(sim, input);
    const result = stepTrainingDummy(dummy, sim.player, config, frame);
    dummy = result.dummy;
    dodgeExecutions += result.events.filter((event) => event === "Dummy spot dodged").length;
  }
  // 240 frames of pressure cannot produce more dodges than the cooldown allows.
  assert.ok(dodgeExecutions <= Math.floor(240 / TRAINING_ROOM_TUNING.dodgeCooldownFrames) + 2,
    `too many chain dodges: ${dodgeExecutions}`);
  assert.ok(dodgeExecutions >= 1, "at least one spot dodge expected under repeated swings");
});

test("player swing resolves at most once and applies damage, stun and knockback", () => {
  const config = normalizeTrainingRoomConfig({ behaviour: "stand", attackReaction: "none" });
  let dummy = createTrainingDummy(config, { seed: 5, spawnX: 640 });
  const sim = createMovementState("free");
  sim.player.x = 560;
  sim.player.y = dummy.y;
  sim.player.facing = 1;
  sim.player.swingFrames = 10;
  sim.player.swingResolved = false;
  const first = resolvePlayerSwing(dummy, sim.player);
  assert.ok(first && first.startsWith("Hit confirmed"), "first active swing must connect");
  assert.equal(dummy.damage, TRAINING_ROOM_TUNING.baseDamage);
  assert.ok(dummy.stunFrames > 0);
  assert.ok(dummy.vx > 0, "knockback pushes away from a right-facing player");
  assert.equal(dummy.habits.hitsTaken, 1);
  const second = resolvePlayerSwing(dummy, sim.player);
  assert.equal(second, null, "the same swing must not resolve twice");
  assert.equal(dummy.damage, TRAINING_ROOM_TUNING.baseDamage);
});

test("spot-dodge invulnerability blocks the swing", () => {
  const config = normalizeTrainingRoomConfig({ behaviour: "stand" });
  const dummy = createTrainingDummy(config, { seed: 6, spawnX: 640 });
  dummy.invulnerableFrames = 8;
  const sim = createMovementState("free");
  sim.player.x = 560;
  sim.player.y = dummy.y;
  sim.player.swingFrames = 10;
  const result = resolvePlayerSwing(dummy, sim.player);
  assert.equal(result, null);
  assert.equal(dummy.damage, 0);
});

test("position reset restores spawn and states but keeps damage", () => {
  const config = normalizeTrainingRoomConfig({ startDamage: 55 });
  let dummy = createTrainingDummy(config, { seed: 8 });
  dummy.x = 200; dummy.y = 100; dummy.vx = 4; dummy.vy = -3;
  dummy.damage = 77; dummy.stunFrames = 9;
  const reset = applyPositionReset(dummy);
  assert.equal(reset.x, dummy.spawn.x);
  assert.equal(reset.y, dummy.spawn.y);
  assert.equal(reset.vx, 0);
  assert.equal(reset.vy, 0);
  assert.equal(reset.grounded, true);
  assert.equal(reset.stunFrames, 0);
  assert.equal(reset.damage, 77, "position reset must not touch damage");
});

test("damage reset zeroes damage only", () => {
  let dummy = createTrainingDummy({ startDamage: 90 }, { seed: 9 });
  dummy.x = 300;
  const reset = applyDamageReset(dummy);
  assert.equal(reset.damage, 0);
  assert.equal(reset.x, 300, "damage reset must not move the dummy");
});

test("attack reaction fires inside attack range after the delay", () => {
  const config = normalizeTrainingRoomConfig({ behaviour: "stand", attackReaction: "attack", difficulty: "chosen" });
  let dummy = createTrainingDummy(config, { seed: 12, spawnX: 660 });
  let sim = createMovementState("free");
  let attackSeen = false;
  for (let frame = 0; frame < 180; frame++) {
    sim = stepMovementFrame(sim, { right: frame < 60 });
    const result = stepTrainingDummy(dummy, sim.player, config, frame);
    dummy = result.dummy;
    if (result.events.includes("Dummy attacked")) attackSeen = true;
  }
  assert.ok(attackSeen, "chosen dummy with Attack reaction must swing once the player stands in range");
});

test("summarize reports spacing bands, habits and the boundary line", () => {
  const samples = [
    { distance: 60 }, { distance: 90 }, { distance: 140 },
    { distance: 240 }, { distance: 400 }, { distance: 100 }
  ];
  const summary = summarizeTrainingRoom(
    samples,
    { jumps: 12, dashes: 9, attacks: 5, attackHits: 2, dodges: 3, gravityCancels: 1, chaseDodges: 2, ledgeCancels: 0, minutes: 2 },
    { dodges: { out: 2, up: 1 }, dodgesTotal: 3, attacks: 1, jumps: 2, hitsTaken: 2, hitsLanded: 0 }
  );
  assert.equal(summary.sampledFrames, 6);
  assert.equal(summary.spacing.bands.close, 3);
  assert.equal(summary.spacing.bands.mid, 2);
  assert.equal(summary.spacing.bands.far, 1);
  assert.equal(summary.spacing.closePercent, 50);
  assert.equal(summary.spacing.averageDistance, Math.round((60 + 90 + 140 + 240 + 400 + 100) / 6));
  assert.equal(summary.playerHabits.attacks, 5);
  assert.equal(summary.playerHabits.gravityCancels, 1);
  assert.equal(summary.dummyHabits.dodgesTotal, 3);
  assert.equal(summary.boundary, TRAINING_ROOM_BOUNDARY_LINE);
});

test("empty sample set stays honest: nulls instead of invented numbers", () => {
  const summary = summarizeTrainingRoom([], {}, null);
  assert.equal(summary.sampledFrames, 0);
  assert.equal(summary.spacing.averageDistance, null);
  assert.equal(summary.spacing.closestDistance, null);
  assert.equal(summary.playerHabits.jumpsPerMinute, null);
  assert.equal(summary.dummyHabits, null);
});

test("spacing band thresholds match the documented ranges", () => {
  assert.equal(spacingBandFor(0), "close");
  assert.equal(spacingBandFor(118), "close");
  assert.equal(spacingBandFor(119), "mid");
  assert.equal(spacingBandFor(260), "mid");
  assert.equal(spacingBandFor(261), "far");
});

test("describeTrainingRoom exposes labels plus the boundary sentence", () => {
  const described = describeTrainingRoom({ difficulty: "extreme", dodgeReaction: "down-in", attackReaction: "attack", behaviour: "evasive" });
  assert.equal(described.difficultyLabel, "Extreme");
  assert.equal(described.dodgeLabel, "Down-In");
  assert.equal(described.attackLabel, "Attack");
  assert.equal(described.behaviourLabel, "Evasive");
  assert.ok(described.boundaryLine.includes("not extracted game data"));
});

test("config round-trips through storage without changing the key", () => {
  const backing = new Map();
  const storage = {
    getItem: (key) => backing.get(key) ?? null,
    setItem: (key, value) => backing.set(key, value)
  };
  const saved = saveTrainingRoomConfig({ difficulty: "hard", dodgeReaction: "up-in", overlays: { hitbox: true } }, storage);
  assert.equal(saved, true);
  const loaded = loadTrainingRoomConfig(storage);
  assert.equal(loaded.difficulty, "hard");
  assert.equal(loaded.dodgeReaction, "up-in");
  assert.equal(loaded.overlays.hitbox, true);
  assert.equal(loaded.schemaVersion, 1);
});

test("corrupt storage falls back to defaults instead of throwing", () => {
  const storage = { getItem: () => "{not json" };
  const loaded = loadTrainingRoomConfig(storage);
  assert.equal(loaded.difficulty, "medium");
});

test("seeded rng is deterministic and bounded", () => {
  const a = createRoomRng(123);
  const b = createRoomRng(123);
  for (let i = 0; i < 50; i++) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
});

test("dummy physics land back on the main platform after an up dodge", () => {
  const config = normalizeTrainingRoomConfig({ dodgeReaction: "up", behaviour: "stand", difficulty: "chosen" });
  let dummy = createTrainingDummy(config, { seed: 31 });
  let sim = createMovementState("free");
  sim.player.x = dummy.x - 80;
  sim.player.swingFrames = 12;
  let airborneSeen = false;
  let landedBackSeen = false;
  let maxHeight = 0;
  for (let frame = 0; frame < 400; frame++) {
    const result = stepTrainingDummy(dummy, sim.player, config, frame);
    dummy = result.dummy;
    if (!dummy.grounded) airborneSeen = true;
    else if (airborneSeen) landedBackSeen = true;
    maxHeight = Math.max(maxHeight, 440 - (dummy.y + dummy.height));
  }
  assert.ok(airborneSeen, "up dodge should leave the ground");
  assert.ok(landedBackSeen, "the dummy must land back on the main platform");
  assert.ok(dummy.y + dummy.height <= 440.0001, "the dummy never sinks below the platform top");
  assert.ok(maxHeight < 160, `jump apex reached ${maxHeight}px — outside the tuned jump arc`);
});
