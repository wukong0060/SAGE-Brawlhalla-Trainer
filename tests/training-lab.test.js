import test from "node:test";
import assert from "node:assert/strict";
import {
  PROGRESS_STORAGE_KEY,
  PROGRESS_SCHEMA_VERSION,
  TRAINING_DRILLS,
  TRAINING_PROGRAMS,
  addScenarioGrade,
  calculateSyntheticTiming,
  completeTrainingDrill,
  describeSyntheticTick,
  getTrainingProgramStats,
  loadProgress,
  linkTrainingDrillAssignment,
  logPracticeSession,
  normalizeProgress,
  recommendNextDrill,
  recommendTrainingProgram,
  saveProgress,
  summarizeProgress
} from "../src/training-lab.js";

function fakeStorage(initial = null) {
  const values = new Map(initial === null ? [] : [[PROGRESS_STORAGE_KEY, initial]]);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
}

test("progress storage round-trips grades, drills and session logs without replay/video files", () => {
  const storage = fakeStorage();
  const initial = loadProgress(storage);
  const graded = addScenarioGrade(initial, { label: "Observe", grade: "Strong", score: 88, habit: "Pause", next: "Review" }, new Date("2026-11-04T10:00:00Z"));
  const completed = completeTrainingDrill(graded, TRAINING_DRILLS[0].id, "I checked the spacing.", new Date("2026-11-04T10:05:00Z"));
  const logged = logPracticeSession(completed, { focus: "Replay observation", minutes: 15, note: "Reviewed one segment" }, new Date("2026-11-04T10:20:00Z"));
  assert.equal(saveProgress(logged, storage), true);
  const restored = loadProgress(storage);
  assert.equal(restored.schemaVersion, PROGRESS_SCHEMA_VERSION);
  assert.equal(restored.grades.length, 1);
  assert.equal(restored.drills[TRAINING_DRILLS[0].id].completedCount, 1);
  assert.equal(restored.drills[TRAINING_DRILLS[0].id].reflection, "I checked the spacing.");
  assert.equal(restored.sessions.length, 1);
  assert.equal(restored.sessions[0].minutes, 15);
  assert.equal("currentReplay" in restored, false);
  assert.equal("video" in restored, false);
});

test("v1 progress migrates forward without losing saved grades or existing modules", () => {
  const legacy = normalizeProgress({
    schemaVersion: 1,
    grades: [{ id: "old", createdAt: "2026-11-03T10:00:00Z", label: "Legacy", grade: "Good", score: 75 }],
    drills: { "observe-first": { completedCount: 2, lastCompletedAt: "2026-11-03T11:00:00Z", reflection: "Legacy note" } }
  });
  assert.equal(legacy.schemaVersion, 3);
  assert.equal(legacy.grades[0].score, 75);
  assert.equal(legacy.drills["observe-first"].completedCount, 2);
  assert.deepEqual(legacy.sessions, []);
});


test("loadProgress reads the legacy v1 storage key when v2 is not present", () => {
  const legacyPayload = JSON.stringify({
    schemaVersion: 1,
    grades: [{ id: "old-store", label: "Old", grade: "Good", score: 81 }],
    drills: { "observe-first": { completedCount: 3 } }
  });
  const storage = {
    getItem: (key) => key === "forge.training-progress.v1" ? legacyPayload : null,
    setItem: () => {}
  };
  const restored = loadProgress(storage);
  assert.equal(restored.schemaVersion, 3);
  assert.equal(restored.grades[0].id, "old-store");
  assert.equal(restored.drills["observe-first"].completedCount, 3);
});

test("invalid and unsupported progress payloads fail closed", () => {
  assert.equal(normalizeProgress({ schemaVersion: 99, grades: [{ score: 100 }] }).grades.length, 0);
  assert.equal(loadProgress({ getItem: () => "not-json" }).grades.length, 0);
  assert.equal(saveProgress({}, { setItem: () => { throw new Error("quota"); } }), false);
});

test("progress summary calculates averages, logged minutes, weekly activity and streaks", () => {
  let value = addScenarioGrade({}, { score: 70, label: "A", grade: "Developing" }, new Date("2026-11-02T10:00:00Z"));
  value = addScenarioGrade(value, { score: 90, label: "B", grade: "Strong" }, new Date("2026-11-03T10:00:00Z"));
  value = completeTrainingDrill(value, TRAINING_DRILLS[1].id, "", new Date("2026-11-03T10:02:00Z"));
  value = logPracticeSession(value, { focus: "Input rhythm", minutes: 20 }, new Date("2026-11-03T10:05:00Z"));
  value = logPracticeSession(value, { focus: "Stage awareness", minutes: 10 }, new Date("2026-11-04T10:05:00Z"));
  const summary = summarizeProgress(value, new Date("2026-11-04T12:00:00Z"));
  assert.equal(summary.gradeCount, 2);
  assert.equal(summary.averageScore, 80);
  assert.equal(summary.drillCompletions, 1);
  assert.equal(summary.mostRecentGrade.label, "B");
  assert.equal(summary.sessionCount, 2);
  assert.equal(summary.totalMinutes, 30);
  assert.equal(summary.weeklyMinutes, 30);
  assert.equal(summary.activeDays, 2);
  assert.equal(summary.currentStreak, 2);
  assert.equal(summary.bestStreak, 2);
});

test("practice session validation clamps untrusted values by rejecting invalid duration", () => {
  assert.throws(() => logPracticeSession({}, { minutes: 0 }), /1 to 180 minutes/);
  assert.throws(() => logPracticeSession({}, { minutes: 181 }), /1 to 180 minutes/);
  assert.throws(() => logPracticeSession({}, { minutes: 2.5 }), /whole number/);
  const result = logPracticeSession({}, { focus: "not a focus", minutes: 5, note: "x".repeat(500) });
  assert.equal(result.sessions[0].focus, "Balanced review");
  assert.equal(result.sessions[0].note.length, 500);
});

test("recommendation favours an uncompleted curriculum module", () => {
  const recommendation = recommendNextDrill({ schemaVersion: 2, drills: { "observe-first": { completedCount: 1 } } });
  assert.equal(recommendation.drill.id, "space-awareness");
  assert.match(recommendation.reason, /not been completed/);
});

test("synthetic timing model clamps values and computes phase boundaries", () => {
  const model = calculateSyntheticTiming({ startup: 8, active: 3, recovery: 12 });
  assert.equal(model.total, 23);
  assert.equal(model.firstActiveTick, 9);
  assert.equal(model.lastActiveTick, 11);
  assert.equal(model.endTick, 23);
  assert.equal(model.activeSharePercent, 13);
  assert.equal(calculateSyntheticTiming({ startup: 0, active: 500, recovery: -2 }).total, 62);
});

test("synthetic tick explorer labels startup, active and recovery ticks correctly", () => {
  const model = calculateSyntheticTiming({ startup: 8, active: 3, recovery: 12 });
  assert.deepEqual(describeSyntheticTick(model, 1), { tick: 1, phase: "Startup", phaseTick: 1, phaseLength: 8, ticksRemaining: 7 });
  assert.equal(describeSyntheticTick(model, 9).phase, "Active window");
  assert.equal(describeSyntheticTick(model, 23).phase, "Recovery");
  assert.equal(describeSyntheticTick(model, 999).tick, 23);
});

test("all curriculum drills have unique ids and actionable review steps", () => {
  const ids = TRAINING_DRILLS.map((drill) => drill.id);
  assert.equal(TRAINING_DRILLS.length, 12);
  assert.equal(new Set(ids).size, TRAINING_DRILLS.length);
  assert.ok(TRAINING_DRILLS.every((drill) => drill.steps.length >= 3 && drill.reflection));
  assert.throws(() => completeTrainingDrill({}, "not-a-drill"), /Unknown training drill/);
});


test("Training Dojo drill can retain a linked Academy objective across local storage", () => {
  const linked = linkTrainingDrillAssignment({}, TRAINING_DRILLS[0].id, "assignment-training-1");
  assert.equal(linked.drills[TRAINING_DRILLS[0].id].academyAssignmentId, "assignment-training-1");
  const completed = completeTrainingDrill(linked, TRAINING_DRILLS[0].id, "Reflection retained", new Date("2026-11-05T10:00:00Z"));
  assert.equal(completed.drills[TRAINING_DRILLS[0].id].academyAssignmentId, "assignment-training-1");
  assert.equal(completed.drills[TRAINING_DRILLS[0].id].completedCount, 1);
  const storage = fakeStorage();
  assert.equal(saveProgress(completed, storage), true);
  const restored = loadProgress(storage);
  assert.equal(restored.drills[TRAINING_DRILLS[0].id].academyAssignmentId, "assignment-training-1");
  assert.throws(() => linkTrainingDrillAssignment(linked, "unknown-drill", "assignment-1"), /Unknown training drill/);
  assert.throws(() => linkTrainingDrillAssignment(linked, TRAINING_DRILLS[0].id, ""), /valid Academy assignment/);
});


test("six Training Dojo programmes each provide a complete three-block practice path", () => {
  assert.equal(TRAINING_PROGRAMS.length, 6);
  assert.equal(new Set(TRAINING_PROGRAMS.map((program) => program.id)).size, 6);
  assert.ok(TRAINING_PROGRAMS.every((program) => program.blocks.length === 3 && program.objective && program.reflection && program.environment));
});

test("guided programme sessions require every block and retain self-ratings as personal metadata", () => {
  const program = TRAINING_PROGRAMS.find((item) => item.id === "movement-control");
  assert.throws(() => logPracticeSession({}, { focus: program.focus, minutes: 12, programId: program.id, completedBlocks: 2, totalBlocks: 3 }), /Complete every programme block/);
  assert.throws(() => logPracticeSession({}, { minutes: 10, programId: "unknown-program", completedBlocks: 0, totalBlocks: 0 }), /valid Training Dojo programme/);
  const logged = logPracticeSession({}, {
    focus: program.focus, minutes: 12, note: "Direction changes felt more deliberate.",
    programId: program.id, completedBlocks: 3, totalBlocks: 3, focusBefore: 2, focusAfter: 4
  }, new Date("2026-11-06T10:00:00Z"));
  assert.equal(logged.sessions[0].programId, program.id);
  assert.equal(logged.sessions[0].completedBlocks, 3);
  assert.equal(logged.sessions[0].focusBefore, 2);
  assert.equal(logged.sessions[0].focusAfter, 4);
  assert.equal(getTrainingProgramStats(logged, program.id).sessionCount, 1);
  assert.equal(getTrainingProgramStats(logged, program.id).totalMinutes, 12);
  assert.equal(getTrainingProgramStats(logged, program.id).averageFocusShift, 2);
  const summary = summarizeProgress(logged, new Date("2026-11-06T10:30:00Z"));
  assert.equal(summary.programSessionCount, 1);
  assert.equal(summary.programMinutes, 12);
  assert.equal(summary.averageFocusShift, 2);
});

test("programme recommender selects least-practised content and breaks ties deterministically", () => {
  const first = recommendTrainingProgram({});
  assert.equal(first.program.id, TRAINING_PROGRAMS[0].id);
  assert.match(first.reason, /not been logged/);
  const next = logPracticeSession({}, {
    focus: TRAINING_PROGRAMS[0].focus, minutes: 10,
    programId: TRAINING_PROGRAMS[0].id, completedBlocks: 3, totalBlocks: 3
  }, new Date("2026-11-06T10:00:00Z"));
  assert.equal(recommendTrainingProgram(next).program.id, TRAINING_PROGRAMS[1].id);
  assert.throws(() => getTrainingProgramStats({}, "invalid"), /Unknown Training Dojo programme/);
});

test("v2 progress sessions migrate forward while preserving legacy session content", () => {
  const migrated = normalizeProgress({
    schemaVersion: 2,
    sessions: [{ id: "legacy-session", createdAt: "2026-11-05T12:00:00Z", focus: "Movement awareness", minutes: 14, note: "Old note" }]
  });
  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.sessions[0].id, "legacy-session");
  assert.equal(migrated.sessions[0].note, "Old note");
  assert.equal(migrated.sessions[0].programId, "");
  assert.equal(migrated.sessions[0].focusBefore, null);
});
