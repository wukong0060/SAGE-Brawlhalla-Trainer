import test from "node:test";
import assert from "node:assert/strict";
import {
  BOT_DIFFICULTIES, TRAINING_MODES, BOT_BEHAVIOURS, BOT_REACTIONS, TRAINING_TOOLS,
  ENVIRONMENT_PRESETS, TRAINING_ENVIRONMENT_STORAGE_KEY,
  normalizeTrainingEnvironment, loadTrainingEnvironment, saveTrainingEnvironment,
  applyEnvironmentPreset, describeTrainingEnvironment
} from "../src/brawlhalla-training-environment.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
}

test("all six named bot difficulty settings are represented with Pushover kept distinct", () => {
  assert.deepEqual(BOT_DIFFICULTIES.map((item) => item.label), ["Pushover", "Easy", "Medium", "Hard", "Extreme", "Chosen"]);
  assert.equal(new Set(BOT_DIFFICULTIES.map((item) => item.id)).size, 6);
  assert.equal(BOT_DIFFICULTIES[0].scope, "Training AI");
  assert.match(BOT_DIFFICULTIES[0].detail, /still reference/);
  assert.equal(BOT_DIFFICULTIES.at(-1).id, "chosen");
});

test("training route catalogue includes Standard Training, queue, bot match and offline learning routes", () => {
  const ids = TRAINING_MODES.map((item) => item.id);
  for (const id of ["standard-training", "training-queue", "bot-match", "custom-bot-lobby", "tutorial", "offline-tournament", "challenges"]) assert.ok(ids.includes(id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(TRAINING_MODES.every((item) => item.path && item.summary && item.use));
});

test("movement behaviours, jump responses and training tools have unique stable keys", () => {
  for (const group of [BOT_BEHAVIOURS, BOT_REACTIONS, TRAINING_TOOLS]) {
    assert.ok(group.length > 0);
    assert.equal(new Set(group.map((item) => item.id)).size, group.length);
    assert.ok(group.every((item) => item.title || (item.label && item.detail)));
  }
  assert.ok(!BOT_REACTIONS.some((item) => /attack|dodge/i.test(item.id + item.label)));
});

test("normalization rejects unknown settings and clamps duration and note length", () => {
  const value = normalizeTrainingEnvironment({
    mode: "unknown", difficulty: "godmode", behaviour: "invalid", jumpReaction: "invalid",
    frameStep: "yes", showForce: 1, sessionMinutes: 999, objective: "x".repeat(101), notes: "n".repeat(600)
  });
  assert.equal(value.mode, "standard-training");
  assert.equal(value.difficulty, "medium");
  assert.equal(value.behaviour, "difficulty-ai");
  assert.equal(value.jumpReaction, "none");
  assert.equal(value.frameStep, false);
  assert.equal(value.showForce, false);
  assert.equal(value.sessionMinutes, 180);
  assert.equal(value.objective, "Movement awareness");
  assert.equal(value.notes.length, 500);
});

test("Pushover is normalized away outside Training modes", () => {
  const queue = normalizeTrainingEnvironment({ mode: "training-queue", difficulty: "pushover", behaviour: "stand", jumpReaction: "jump-random", frameStep: true, showForce: true });
  assert.equal(queue.difficulty, "pushover");
  const value = normalizeTrainingEnvironment({ mode: "bot-match", difficulty: "pushover", behaviour: "stand", jumpReaction: "jump-random", frameStep: true, showForce: true });
  assert.equal(value.difficulty, "medium");
  assert.equal(value.behaviour, "difficulty-ai");
  assert.equal(value.jumpReaction, "none");
  assert.equal(value.frameStep, false);
  assert.equal(value.showForce, false);
});

test("environment settings survive local storage round-trip", () => {
  const storage = memoryStorage();
  const config = normalizeTrainingEnvironment({ mode: "standard-training", difficulty: "hard", behaviour: "evasive", jumpReaction: "jump-random", frameStep: true, showForce: true, sessionMinutes: 15, notes: "Controlled warm-up" });
  assert.equal(saveTrainingEnvironment(config, storage), true);
  assert.ok(storage.getItem(TRAINING_ENVIRONMENT_STORAGE_KEY));
  const loaded = loadTrainingEnvironment(storage);
  assert.equal(loaded.mode, "standard-training");
  assert.equal(loaded.difficulty, "hard");
  assert.equal(loaded.behaviour, "evasive");
  assert.equal(loaded.jumpReaction, "jump-random");
  assert.equal(loaded.frameStep, true);
  assert.equal(loaded.showForce, true);
  assert.equal(loaded.sessionMinutes, 15);
  assert.equal(loaded.notes, "Controlled warm-up");
});

test("corrupt local storage falls back to a valid default setup", () => {
  const storage = { getItem: () => "not-json", setItem: () => {} };
  const loaded = loadTrainingEnvironment(storage);
  assert.equal(loaded.schemaVersion, 2, "v13.1.0 schema is 2");
  assert.equal(loaded.mode, "standard-training");
  assert.equal(loaded.difficulty, "medium");
});

test("schema v2 carries the dodge and attack response ladder", () => {
  const value = normalizeTrainingEnvironment({
    mode: "standard-training", dodgeReaction: "up-out", attackReaction: "random"
  });
  assert.equal(value.schemaVersion, 2);
  assert.equal(value.dodgeReaction, "up-out");
  assert.equal(value.attackReaction, "random");
  const bad = normalizeTrainingEnvironment({ dodgeReaction: "sidestep", attackReaction: "always" });
  assert.equal(bad.dodgeReaction, "none");
  assert.equal(bad.attackReaction, "none");
});

test("v1 stored payloads load untouched and gain the v2 fields", () => {
  const storage = memoryStorage();
  storage.setItem(TRAINING_ENVIRONMENT_STORAGE_KEY, JSON.stringify({
    schemaVersion: 1, mode: "standard-training", difficulty: "hard",
    behaviour: "evasive", jumpReaction: "jump-random", frameStep: true, showForce: false,
    sessionMinutes: 12, objective: "Movement awareness", notes: "legacy setup"
  }));
  const loaded = loadTrainingEnvironment(storage);
  assert.equal(loaded.schemaVersion, 2);
  assert.equal(loaded.difficulty, "hard");
  assert.equal(loaded.jumpReaction, "jump-random");
  assert.equal(loaded.dodgeReaction, "none", "legacy payload maps to the default dodge response");
  assert.equal(loaded.attackReaction, "none");
  assert.equal(loaded.notes, "legacy setup");
});

test("dodge and attack responses normalize away outside Training modes", () => {
  const value = normalizeTrainingEnvironment({
    mode: "bot-match", dodgeReaction: "up-in", attackReaction: "attack"
  });
  assert.equal(value.dodgeReaction, "none");
  assert.equal(value.attackReaction, "none");
});

test("setup summary exposes dodge and attack labels and notes", () => {
  const summary = describeTrainingEnvironment({
    mode: "standard-training", dodgeReaction: "down-out", attackReaction: "attack"
  });
  assert.equal(summary.dodgeReactionLabel, "Down-Out");
  assert.ok(summary.dodgeReactionNote.length > 0);
  assert.equal(summary.attackReactionLabel, "Attack");
  assert.ok(summary.attackReactionNote.length > 0);
});

test("training tools catalogue documents the hitbox/hurtbox/stun display options", () => {
  const ids = TRAINING_TOOLS.map((item) => item.id);
  for (const id of ["frame-step", "show-force", "show-hitboxes", "show-hurtboxes", "show-stun"]) assert.ok(ids.includes(id));
});

test("quick presets are valid, deterministic configurations", () => {
  assert.equal(ENVIRONMENT_PRESETS.length, 5);
  assert.equal(new Set(ENVIRONMENT_PRESETS.map((item) => item.id)).size, 5);
  const base = normalizeTrainingEnvironment({ difficulty: "hard", notes: "retain this" });
  const station = applyEnvironmentPreset(base, "stationary-reference");
  assert.equal(station.behaviour, "stand");
  assert.equal(station.mode, "standard-training");
  assert.equal(station.notes, "retain this");
  const queue = applyEnvironmentPreset(base, "queue-warmup");
  assert.equal(queue.mode, "training-queue");
  assert.equal(queue.difficulty, "medium");
  assert.throws(() => applyEnvironmentPreset(base, "invalid"), /valid training environment preset/);
});

test("setup summary resolves Standard Training labels and in-game paths", () => {
  const summary = describeTrainingEnvironment({ mode: "standard-training", difficulty: "chosen", behaviour: "evasive", jumpReaction: "jump-random", frameStep: true, showForce: true });
  assert.equal(summary.modeLabel, "Standard Training");
  assert.equal(summary.difficultyLabel, "Chosen");
  assert.equal(summary.behaviourLabel, "Evasive");
  assert.equal(summary.jumpReactionLabel, "Random jump");
  assert.match(summary.modePath, /Offline Play/);
  assert.equal(summary.frameStep, true);
  assert.equal(summary.showForce, true);
});

test("non-training formats normalize configurable Training Room-only controls", () => {
  const summary = describeTrainingEnvironment({ mode: "custom-bot-lobby", difficulty: "chosen", behaviour: "evasive", jumpReaction: "jump-random", frameStep: true, showForce: true });
  assert.equal(summary.modeLabel, "Custom Bot Lobby");
  assert.equal(summary.difficultyLabel, "Chosen");
  assert.equal(summary.behaviourLabel, "Selected difficulty AI");
  assert.equal(summary.jumpReactionLabel, "No jump response");
  assert.equal(summary.frameStep, false);
  assert.equal(summary.showForce, false);
  assert.match(summary.modePath, /Custom Game/);
});
