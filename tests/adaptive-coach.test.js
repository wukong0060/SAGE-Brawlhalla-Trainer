import test from "node:test";
import assert from "node:assert/strict";
import {
  ADAPTIVE_COACH_STORAGE_KEY,
  buildAdaptiveRecommendation,
  completeAdaptiveSession,
  createAdaptiveSession,
  createAdaptiveSessionDraft,
  discardAdaptiveSession,
  getActiveAdaptiveSession,
  loadAdaptiveCoachState,
  normalizeAdaptiveCoachState,
  recordAdaptiveRecommendationFeedback,
  saveAdaptiveCoachState,
  setAdaptiveSessionTask
} from "../src/adaptive-coach.js";

const date = (day = 1) => new Date(`2026-11-${String(day).padStart(2, "0")}T10:00:00.000Z`);
const replaySnapshot = (overrides = {}) => ({
  capturedAt: date(1).toISOString(), fingerprint: "abcdef12", formatVersion: "271",
  durationMs: 180000, inputSampleCount: 120, directionStateChanges: 22,
  medianIntervalMs: 100, p90IntervalMs: 160, dodgeDashActivePercent: 12,
  jumpActivePercent: 15, koEventsAgainstPlayer: 0, hasInputData: true,
  ...overrides
});

function completedCycle(overrides = {}) {
  return {
    id: "cycle-1", status: "completed", planId: "complete-review", focus: "Balanced review",
    followUpClarity: 2, outcome: "needs-more-practice", ...overrides
  };
}

test("Adaptive Coach starts with a modest foundation suggestion when no evidence exists", () => {
  const recommendation = buildAdaptiveRecommendation();
  assert.equal(recommendation.planId, "quick-observation");
  assert.equal(recommendation.evidenceLabel, "foundation");
  assert.match(recommendation.reason, /not yet enough local history/);
});

test("replay data drives a transparent suggestion without making skill claims", () => {
  const ko = buildAdaptiveRecommendation({ replaySnapshot: replaySnapshot({ koEventsAgainstPlayer: 1 }) });
  assert.equal(ko.planId, "complete-review");
  assert.equal(ko.evidenceLabel, "replay");
  assert.doesNotMatch(ko.reason, /skill|bad player|reaction time/i);

  const sparse = buildAdaptiveRecommendation({ replaySnapshot: replaySnapshot({ inputSampleCount: 0, medianIntervalMs: null }) });
  assert.equal(sparse.planId, "quick-observation");

  const rhythm = buildAdaptiveRecommendation({ replaySnapshot: replaySnapshot({ koEventsAgainstPlayer: 0, medianIntervalMs: 80, p90IntervalMs: 220 }) });
  assert.equal(rhythm.planId, "input-rhythm-audit");
});

test("active cycle takes priority so the Adaptive Studio does not distract from an existing goal", () => {
  const recommendation = buildAdaptiveRecommendation({ cycles: [{ status: "active", planId: "movement-audit" }] });
  assert.equal(recommendation.planId, "movement-audit");
  assert.equal(recommendation.source, "active-cycle");
});

test("cycle self-report adjusts the next suggestion without becoming a skill verdict", () => {
  const recommendation = buildAdaptiveRecommendation({ cycles: [completedCycle()] });
  assert.equal(recommendation.planId, "quick-observation");
  assert.match(recommendation.reason, /self-rated clarity/);
  const clearer = buildAdaptiveRecommendation({ cycles: [completedCycle({ followUpClarity: 5, outcome: "clearer" })] });
  assert.equal(clearer.evidenceLabel, "reflection");
  assert.match(clearer.reason, /not a skill certification/);
});

test("two recent too-hard feedback items simplify a future session", () => {
  const feedback = [
    { planId: "movement-audit", value: "too-hard" },
    { planId: "complete-review", value: "too-hard" }
  ];
  const recommendation = buildAdaptiveRecommendation({ feedback });
  assert.equal(recommendation.planId, "quick-observation");
  assert.equal(recommendation.source, "recommendation-feedback");
});

test("two not-useful responses offer a different foundation plan", () => {
  const feedback = [
    { planId: "quick-observation", value: "not-useful" },
    { planId: "quick-observation", value: "not-useful" }
  ];
  const recommendation = buildAdaptiveRecommendation({ feedback });
  assert.notEqual(recommendation.planId, "quick-observation");
  assert.equal(recommendation.source, "recommendation-feedback");
});


test("two too-easy responses suggest a more involved foundation plan", () => {
  const feedback = [
    { planId: "quick-observation", value: "too-easy" },
    { planId: "movement-audit", value: "too-easy" }
  ];
  const recommendation = buildAdaptiveRecommendation({ feedback });
  assert.equal(recommendation.source, "recommendation-feedback");
  assert.equal(recommendation.evidenceLabel, "reflection");
  assert.match(recommendation.reason, /too easy/);
});

test("practice history balances repeated focus without suggesting mastery", () => {
  const progress = { sessions: Array.from({ length: 4 }, (_, index) => ({ focus: "Replay observation", createdAt: date(index + 1).toISOString() })) };
  const recommendation = buildAdaptiveRecommendation({ progress });
  assert.equal(recommendation.evidenceLabel, "history");
  assert.match(recommendation.reason, /does not imply.*mastered/);
});

test("15, 20 and 30 minute plans have exactly four balanced blocks", () => {
  for (const duration of [15, 20, 30]) {
    const draft = createAdaptiveSessionDraft({ planId: "quick-observation", reason: "test", evidenceLabel: "foundation" }, duration, date(1));
    assert.equal(draft.duration, duration);
    assert.equal(draft.blocks.length, 4);
    assert.equal(draft.blocks.reduce((sum, block) => sum + block.minutes, 0), duration);
  }
  assert.throws(() => createAdaptiveSessionDraft({ planId: "quick-observation" }, 10, date(1)), /15, 20 or 30/);
});

test("session lifecycle requires one active plan and records completion", () => {
  let state = createAdaptiveSession(undefined, { planId: "movement-audit", reason: "Movement review", evidenceLabel: "replay" }, 20, date(1));
  const active = getActiveAdaptiveSession(state);
  assert.equal(active.planId, "movement-audit");
  assert.throws(() => createAdaptiveSession(state, { planId: "quick-observation" }, 15, date(2)), /active.*session/);
  assert.throws(() => completeAdaptiveSession(state, active.id, "Not ready", date(2)), /Complete every session task/);
  for (let taskIndex = 0; taskIndex < active.checkedTasks.length; taskIndex++) {
    state = setAdaptiveSessionTask(state, active.id, taskIndex, true, date(2));
  }
  state = completeAdaptiveSession(state, active.id, "I separated the visible movement from input records.", date(3));
  assert.equal(getActiveAdaptiveSession(state), null);
  assert.equal(state.plans[0].status, "completed");
  assert.match(state.plans[0].reflection, /separated/);
});


test("task checklist state persists, validates indexes and is required for completion", () => {
  let state = createAdaptiveSession(undefined, { planId: "quick-observation", reason: "test" }, 15, date(1));
  const planId = state.activePlanId;
  state = setAdaptiveSessionTask(state, planId, 0, true, date(2));
  assert.equal(getActiveAdaptiveSession(state).checkedTasks[0], true);
  assert.throws(() => setAdaptiveSessionTask(state, planId, 999, true, date(2)), /valid task/);
  assert.equal(normalizeAdaptiveCoachState(state).plans[0].checkedTasks[0], true);
});

test("discarding an active session releases the builder", () => {
  let state = createAdaptiveSession(undefined, { planId: "quick-observation", reason: "Start small" }, 15, date(1));
  const id = state.activePlanId;
  state = discardAdaptiveSession(state, id, date(2));
  assert.equal(state.activePlanId, null);
  assert.equal(state.plans[0].status, "discarded");
});

test("feedback is validated, bounded and normalized", () => {
  let state = recordAdaptiveRecommendationFeedback(undefined, { planId: "quick-observation" }, "helpful", "Good match", date(1));
  assert.equal(state.feedback.length, 1);
  assert.equal(state.feedback[0].value, "helpful");
  assert.throws(() => recordAdaptiveRecommendationFeedback(state, { planId: "unknown" }, "helpful", "", date(2)), /valid recommendation/);
  assert.throws(() => recordAdaptiveRecommendationFeedback(state, { planId: "quick-observation" }, "unknown", "", date(2)), /Choose helpful/);
  const normalized = normalizeAdaptiveCoachState({ schemaVersion: 1, feedback: [{ ...state.feedback[0], note: "x".repeat(900) }] });
  assert.equal(normalized.feedback[0].note.length, 240);
});

test("local storage round trips adaptive plans and feedback", () => {
  const map = new Map();
  const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  let state = createAdaptiveSession(undefined, { planId: "quick-observation", reason: "Foundation" }, 15, date(1));
  const activeId = state.activePlanId;
  state = setAdaptiveSessionTask(state, activeId, 0, true, date(2));
  state = recordAdaptiveRecommendationFeedback(state, { planId: "quick-observation" }, "helpful", "", date(2));
  assert.equal(saveAdaptiveCoachState(state, storage), true);
  assert.equal(map.has(ADAPTIVE_COACH_STORAGE_KEY), true);
  const loaded = loadAdaptiveCoachState(storage);
  assert.equal(loaded.activePlanId, state.activePlanId);
  assert.equal(loaded.feedback.length, 1);
  assert.equal(getActiveAdaptiveSession(loaded).checkedTasks[0], true);
});

test("malformed blocks and duplicate active plans are safely normalized", () => {
  const valid = createAdaptiveSessionDraft({ planId: "quick-observation", reason: "Test" }, 15, date(1));
  const malformed = { ...valid, id: "bad", blocks: [{ id: "bad", minutes: 0, steps: [] }] };
  const second = { ...valid, id: "second", createdAt: date(2).toISOString() };
  const clean = normalizeAdaptiveCoachState({ schemaVersion: 1, plans: [valid, second, malformed] });
  assert.equal(clean.plans.length, 2);
  assert.equal(clean.plans.filter((plan) => plan.status === "active").length, 1);
  assert.equal(clean.plans[1].status, "discarded");
});


test("Adaptive Studio session preserves connected Academy, goal and report references", () => {
  const recommendation = {
    planId: "quick-observation", title: "Continue linked objective", reason: "Connected learning history",
    evidenceLabel: "history", academyAssignmentId: "assignment-42", developmentGoalId: "goal-42",
    sourceReportIds: ["report-a", "report-b", "report-a"]
  };
  const created = createAdaptiveSession({}, recommendation, 20, date(5));
  const active = getActiveAdaptiveSession(created);
  assert.equal(active.academyAssignmentId, "assignment-42");
  assert.equal(active.developmentGoalId, "goal-42");
  assert.deepEqual(active.sourceReportIds, ["report-a", "report-b"]);
  const restored = normalizeAdaptiveCoachState(JSON.parse(JSON.stringify(created)));
  assert.equal(getActiveAdaptiveSession(restored).academyAssignmentId, "assignment-42");
  assert.deepEqual(getActiveAdaptiveSession(restored).sourceReportIds, ["report-a", "report-b"]);
});
