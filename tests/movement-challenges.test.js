import test from "node:test";
import assert from "node:assert/strict";
import {
  MOVEMENT_CHALLENGE_STORAGE_KEY, MOVEMENT_CHALLENGES,
  createMovementChallengeAttempt, getMovementChallengeHistorySummary,
  loadMovementChallengeResults, saveMovementChallengeResult,
  updateMovementChallengeAttempt
} from "../src/movement-challenges.js";
import { DEFAULT_MOVEMENT_PHYSICS, createMovementState } from "../src/movement-simulator.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    values
  };
}

function stateFor(challengeId, overrides = {}) {
  const challenge = MOVEMENT_CHALLENGES.find((item) => item.id === challengeId);
  return createMovementState(challenge.scenario, {
    stageId: challenge.stageId,
    legendId: "hattori",
    stanceId: "base",
    ...overrides
  });
}

function withMetrics(state, metrics = {}, extra = {}) {
  return {
    ...state,
    ...extra,
    metrics: { ...state.metrics, ...metrics }
  };
}

test("challenge catalog contains five complete, uniquely identified movement challenges", () => {
  assert.equal(MOVEMENT_CHALLENGES.length, 5);
  assert.equal(new Set(MOVEMENT_CHALLENGES.map((item) => item.id)).size, 5);
  for (const challenge of MOVEMENT_CHALLENGES) {
    assert.ok(challenge.label);
    assert.ok(challenge.goal);
    assert.ok(challenge.hint);
    assert.ok(challenge.stageId);
    assert.ok(challenge.scenario);
  }
});

test("attempt creation captures baseline metrics and selected movement profile", () => {
  const state = stateFor("dash-jump-landing");
  const attempt = createMovementChallengeAttempt("dash-jump-landing", state, {
    physics: DEFAULT_MOVEMENT_PHYSICS,
    startedAt: "2026-11-07T00:00:00.000Z"
  });
  assert.equal(attempt.status, "running");
  assert.equal(attempt.startFrame, 0);
  assert.equal(attempt.legendId, "hattori");
  assert.equal(attempt.stanceId, "base");
  assert.equal(attempt.stageId, "brawlhaven-standard");
  assert.ok(attempt.physicsSignature.includes("gravity:"));
  assert.throws(() => createMovementChallengeAttempt("platform-circuit", null), /valid movement simulator state/);
});

test("platform circuit advances progress and completes only after every ordered checkpoint", () => {
  const start = stateFor("platform-circuit");
  const attempt = createMovementChallengeAttempt("platform-circuit", start, { physics: DEFAULT_MOVEMENT_PHYSICS });
  const partial = withMetrics(start, {}, { circuit: { ...start.circuit, completed: 2, total: 4 } });
  const partialRun = updateMovementChallengeAttempt(attempt, { ...partial, frame: 120 });
  assert.equal(partialRun.progress, 50);
  assert.equal(partialRun.status, "running");
  const finish = withMetrics(start, {}, { circuit: { ...start.circuit, completed: 4, total: 4 } });
  const completed = updateMovementChallengeAttempt(attempt, { ...finish, frame: 240 });
  assert.equal(completed.progress, 100);
  assert.equal(completed.status, "complete");
  assert.equal(completed.executionGrade, "Clean clear");
  assert.equal(completed.elapsedFrames, 240);
});

test("precision landing requires a recorded landing inside the target rather than only jumping", () => {
  const start = stateFor("precision-landing");
  const attempt = createMovementChallengeAttempt("precision-landing", start, { physics: DEFAULT_MOVEMENT_PHYSICS });
  const jumped = withMetrics(start, { jumps: 1 });
  assert.equal(updateMovementChallengeAttempt(attempt, { ...jumped, frame: 60 }).progress, 50);
  const offTarget = withMetrics(start, { jumps: 1, landings: 1, precisionLandings: 0 });
  assert.equal(updateMovementChallengeAttempt(attempt, { ...offTarget, frame: 120 }).status, "running");
  const onTarget = withMetrics(start, { jumps: 1, landings: 1, precisionLandings: 1 });
  const completed = updateMovementChallengeAttempt(attempt, { ...onTarget, frame: 150 });
  assert.equal(completed.status, "complete");
  assert.equal(completed.progress, 100);
});

test("stage return requires a grounded main-platform landing after the attempt starts", () => {
  const start = stateFor("stage-return");
  const attempt = createMovementChallengeAttempt("stage-return", start);
  const airborne = withMetrics(start, { landings: 1 }, { lastLandingPlatformId: "main", player: { ...start.player, grounded: false } });
  assert.equal(updateMovementChallengeAttempt(attempt, { ...airborne, frame: 90 }).status, "running");
  const landed = withMetrics(start, { landings: 1 }, { lastLandingPlatformId: "main", player: { ...start.player, grounded: true } });
  assert.equal(updateMovementChallengeAttempt(attempt, { ...landed, frame: 120 }).status, "complete");
});

test("wall and dash-jump challenges require the specified movement before landing", () => {
  const wallStart = stateFor("wall-return");
  const wallAttempt = createMovementChallengeAttempt("wall-return", wallStart);
  const plainLanding = withMetrics(wallStart, { landings: 1 }, { lastLandingPlatformId: "main", player: { ...wallStart.player, grounded: true } });
  assert.equal(updateMovementChallengeAttempt(wallAttempt, { ...plainLanding, frame: 100 }).status, "running");
  const wallLanding = withMetrics(wallStart, { landings: 1, wallJumps: 1 }, { lastLandingPlatformId: "main", player: { ...wallStart.player, grounded: true } });
  assert.equal(updateMovementChallengeAttempt(wallAttempt, { ...wallLanding, frame: 130 }).status, "complete");

  const dashStart = stateFor("dash-jump-landing");
  const dashAttempt = createMovementChallengeAttempt("dash-jump-landing", dashStart);
  const dashOnly = withMetrics(dashStart, { dashJumps: 1 });
  assert.equal(updateMovementChallengeAttempt(dashAttempt, { ...dashOnly, frame: 30 }).status, "running");
  const dashLanding = withMetrics(dashStart, { dashJumps: 1, landings: 1 }, { player: { ...dashStart.player, grounded: true } });
  assert.equal(updateMovementChallengeAttempt(dashAttempt, { ...dashLanding, frame: 90 }).status, "complete");
});

test("execution grades distinguish clean clears, one-reset recovery and repeated resets", () => {
  const start = stateFor("stage-return");
  const attempt = createMovementChallengeAttempt("stage-return", start);
  const finish = (falls, missed) => updateMovementChallengeAttempt(attempt, withMetrics(start, { falls, landings: 1 }, {
    frame: 300,
    lastLandingPlatformId: "main",
    circuit: { ...start.circuit, missed },
    player: { ...start.player, grounded: true, x: 500 }
  }));
  assert.equal(finish(0, 0).executionGrade, "Clean clear");
  assert.equal(finish(1, 0).executionGrade, "Recovered clear");
  assert.equal(finish(3, 2).executionGrade, "Completed with resets");
});

test("challenge result storage compares only the same Legend, stance, stage and physics profile", () => {
  const storage = memoryStorage();
  const baseState = stateFor("stage-return");
  const attempt = createMovementChallengeAttempt("stage-return", baseState, { physics: DEFAULT_MOVEMENT_PHYSICS });
  const completed = updateMovementChallengeAttempt(attempt, withMetrics(baseState, { landings: 1 }, {
    frame: 300, lastLandingPlatformId: "main", player: { ...baseState.player, grounded: true }
  }));
  const first = saveMovementChallengeResult(completed, storage);
  assert.equal(first.saved, true);
  assert.equal(first.record.personalBestLabel, "First completion");

  const faster = saveMovementChallengeResult({ ...completed, elapsedFrames: 250, id: "faster" }, storage);
  assert.equal(faster.record.personalBestLabel, "New personal best");
  const differentProfile = saveMovementChallengeResult({ ...completed, elapsedFrames: 200, id: "different", stanceId: "speed" }, storage);
  assert.equal(differentProfile.record.personalBestLabel, "First completion");
  assert.equal(loadMovementChallengeResults(storage).length, 3);
  assert.ok(storage.getItem(MOVEMENT_CHALLENGE_STORAGE_KEY));
  assert.equal(getMovementChallengeHistorySummary(loadMovementChallengeResults(storage), "stage-return").bestFrames, 200);
});

test("challenge result storage rejects incomplete attempts", () => {
  const result = saveMovementChallengeResult({ challengeId: "stage-return", status: "running", elapsedFrames: 120 }, memoryStorage());
  assert.equal(result.saved, false);
  assert.match(result.reason, /Only completed/);
});
