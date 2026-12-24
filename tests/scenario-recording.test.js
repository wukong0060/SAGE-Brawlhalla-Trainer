import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createAttemptRecording,
  recordStep,
  finalizeAttempt,
  buildAttemptReplay,
  serializeAttemptRecording,
  parseAttemptRecording,
  loadScenarioAttempts,
  saveScenarioAttempts,
  appendScenarioAttempt,
  summarizeScenarioAttempts,
  MAX_STEPS_PER_ATTEMPT,
} from "../src/scenario-recording.js";

function sampleRecording() {
  const recording = createAttemptRecording({ scenarioId: "sc-1", scenarioTitle: "Neutral check", startedAt: "2026-11-08T10:00:00Z" });
  recordStep(recording, {
    questionId: "q1",
    prompt: "Opponent resets to centre. What do you log first?",
    choiceId: "c2",
    choiceLabel: "Hold centre and watch",
    evaluation: "Reasonable — observations before conclusions.",
    outcome: "hit",
    recordedAt: "2026-11-08T10:00:05Z",
  });
  recordStep(recording, {
    questionId: "q2",
    prompt: "Where does your evidence end?",
    choiceId: null,
    customText: "I cannot see position from inputs alone.",
    evaluation: "Correct boundary awareness.",
    outcome: "hit",
    recordedAt: "2026-11-08T10:00:20Z",
  });
  return finalizeAttempt(recording, { score: 87, finishedAt: "2026-11-08T10:00:25Z" });
}

test("attempt recording captures an ordered, replayable step list", () => {
  const recording = sampleRecording();
  assert.equal(recording.steps.length, 2);
  const replay = buildAttemptReplay(recording);
  assert.equal(replay[0].replayIndex, 1);
  assert.equal(replay[0].offsetSeconds, 5);
  assert.equal(replay[1].offsetSeconds, 20);
  assert.equal(recording.score, 87);
});

test("recordStep clamps long input and caps steps", () => {
  const recording = createAttemptRecording({ scenarioId: "s" });
  recordStep(recording, { prompt: "x".repeat(999), customText: "y".repeat(999) });
  assert.ok(recording.steps[0].prompt.length <= 400);
  assert.ok(recording.steps[0].customText.length <= 600);
  for (let i = 0; i < MAX_STEPS_PER_ATTEMPT + 5; i += 1) recordStep(recording, {});
  assert.equal(recording.steps.length, MAX_STEPS_PER_ATTEMPT);
});

test("parse is fail-closed: junk in, null out; valid data is clamped", () => {
  assert.equal(parseAttemptRecording("nope"), null);
  assert.equal(parseAttemptRecording({ schema: "other" }), null);
  const parsed = parseAttemptRecording(JSON.stringify(sampleRecording()));
  assert.equal(parsed.steps.length, 2);
  assert.equal(parsed.scenarioTitle, "Neutral check");
  const forged = parseAttemptRecording(JSON.stringify({ ...sampleRecording(), id: "x".repeat(500), steps: "nope" }));
  assert.ok(forged.id.length <= 80);
  assert.deepEqual(forged.steps, []);
});

test("storage round-trip keeps the most recent 100 attempts", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  let attempts = [];
  for (let i = 0; i < 105; i += 1) {
    attempts = appendScenarioAttempt(attempts, sampleRecording());
  }
  assert.equal(saveScenarioAttempts(attempts, storage), true);
  const loaded = loadScenarioAttempts(storage);
  assert.equal(loaded.length, 100);
  store.set("forge.scenario-attempts.v1", "{{{");
  assert.deepEqual(loadScenarioAttempts(storage), []);
});

test("summaries only count finished attempts", () => {
  const attempts = [sampleRecording(), createAttemptRecording({ scenarioId: "sc-1" })];
  const summary = summarizeScenarioAttempts(attempts, "sc-1");
  assert.equal(summary.total, 1);
  assert.equal(summary.averageScore, 87);
  assert.equal(summary.bestScore, 87);
  assert.equal(summarizeScenarioAttempts(attempts, "other").total, 0);
});

test("serialize is JSON-safe", () => {
  const recording = sampleRecording();
  const copy = parseAttemptRecording(JSON.stringify(serializeAttemptRecording(recording)));
  assert.equal(copy.id, recording.id);
  assert.equal(copy.steps.length, recording.steps.length);
});
