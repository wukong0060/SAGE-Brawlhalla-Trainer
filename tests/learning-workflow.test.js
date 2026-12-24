import test from "node:test";
import assert from "node:assert/strict";
import { buildLearningWorkflowSnapshot, ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS } from "../src/learning-workflow.js";
import { createAcademyAssignment, linkAcademyAssignment, loadAcademyState } from "../src/competitive-academy.js";
import { createDevelopmentGoal, createEmptyPlayerDevelopmentStore, linkDevelopmentGoal, recordDevelopmentSession } from "../src/player-development.js";
import { createPracticeReplaySnapshot, startPracticeCycle, logPracticeCycleSession, linkPracticeCycleEntry, normalizePracticeCycleState } from "../src/practice-cycles.js";

const stamp = (second = 0) => new Date(`2026-11-05T10:00:${String(second).padStart(2, "0")}.000Z`);
const replay = {
  source: { rawFormatVersion: 271 }, metadata: { lengthMs: 12000 },
  players: [{ entityId: 1 }], inputs: { "1": [{ timestampMs: 100, inputState: 1 }, { timestampMs: 200, inputState: 2 }] }, deaths: []
};

function seedWorkflow() {
  let academyStore = createAcademyAssignment(loadAcademyState(null), {
    track: "game-sense", title: "Review a repeatable pattern", description: "Compare examples and counterexamples.", sourceReportIds: ["report-a", "report-b"]
  }, stamp());
  const assignment = academyStore.assignments[0];
  let developmentStore = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: assignment.title, focusArea: ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS[assignment.track], targetSessions: 3,
    academyAssignmentId: assignment.id, sourceReportIds: assignment.sourceReportIds
  }, stamp());
  const goal = developmentStore.goals[0];
  const snapshot = createPracticeReplaySnapshot(replay, 1, stamp());
  let cycleStore = startPracticeCycle(undefined, {
    title: "Linked review cycle", planId: "quick-observation", target: "Separate observations from assumptions.",
    baselineClarity: 2, baselineSnapshot: snapshot, academyAssignmentId: assignment.id,
    developmentGoalId: goal.id, sourceReportIds: assignment.sourceReportIds
  }, stamp(1));
  const cycleId = cycleStore.activeCycleId;
  developmentStore = linkDevelopmentGoal(developmentStore, goal.id, { practiceCycleIds: [cycleId], sourceReportIds: ["report-a"] }, stamp(2));
  academyStore = linkAcademyAssignment(academyStore, assignment.id, { developmentGoalId: goal.id, practiceCycleIds: [cycleId] });
  developmentStore = recordDevelopmentSession(developmentStore, {
    sessionType: "training", focusArea: "attention", plannedMinutes: 10, actualMinutes: 10,
    beforeFocus: 3, afterFocus: 3, intention: "Review a sample", reflection: "Two observations recorded.",
    goalId: goal.id, academyAssignmentId: assignment.id, practiceCycleId: cycleId, sourceReportIds: ["report-a", "report-b"]
  }, stamp(3));
  const entry = developmentStore.entries[0];
  cycleStore = logPracticeCycleSession(cycleStore, cycleId, { minutes: 10, clarity: 3, note: "Two observations recorded.", developmentEntryId: entry.id }, stamp(3));
  cycleStore = linkPracticeCycleEntry(cycleStore, cycleId, entry.id, stamp(3));
  academyStore = linkAcademyAssignment(academyStore, assignment.id, { sourceEntryIds: [entry.id] });
  return { academyStore, developmentStore, cycleStore, entry, assignment, goal, cycleId };
}

test("connected workflow joins replay-derived assignment, personal goal, cycle and journal entry", () => {
  const seeded = seedWorkflow();
  const snapshot = buildLearningWorkflowSnapshot({
    academyStore: seeded.academyStore,
    playerDevelopmentStore: seeded.developmentStore,
    practiceCycleStore: seeded.cycleStore,
    matchReports: [{ id: "report-a" }, { id: "report-b" }]
  });
  assert.equal(snapshot.workflows.length, 1);
  const workflow = snapshot.workflows[0];
  assert.equal(workflow.developmentGoal.id, seeded.goal.id);
  assert.equal(workflow.practiceCycles.length, 1);
  assert.equal(workflow.journalEntries.length, 1);
  assert.deepEqual(workflow.missingReportIds, []);
  assert.equal(snapshot.summary.activeAssignments, 1);
  assert.equal(snapshot.summary.linkedGoals, 1);
  assert.equal(snapshot.summary.linkedCycles, 1);
  assert.equal(snapshot.summary.linkedReflections, 1);
  assert.equal(snapshot.summary.orphanedReferences, 0);
});

test("workflow reports missing source files and orphaned references without inventing evidence", () => {
  const seeded = seedWorkflow();
  const snapshot = buildLearningWorkflowSnapshot({
    academyStore: seeded.academyStore,
    playerDevelopmentStore: seeded.developmentStore,
    practiceCycleStore: seeded.cycleStore,
    matchReports: [{ id: "report-a" }]
  });
  assert.deepEqual(snapshot.workflows[0].missingReportIds, ["report-b"]);
  const corrupted = buildLearningWorkflowSnapshot({
    academyStore: { assignments: seeded.academyStore.assignments },
    playerDevelopmentStore: { goals: [{ id: "goal-orphan", academyAssignmentId: "missing-assignment" }], entries: [{ id: "entry-orphan", academyAssignmentId: "missing-assignment", practiceCycleId: "missing-cycle", goalId: "missing-goal" }] },
    practiceCycleStore: { cycles: [{ id: "cycle-orphan", status: "active", academyAssignmentId: "missing-assignment", developmentGoalId: "missing-goal" }] },
    matchReports: []
  });
  assert.equal(corrupted.summary.orphanedReferences, 3);
  assert.equal(corrupted.integrity.orphanedEntryLinks.length, 1);
});

test("legacy stores remain readable and new workflow links are de-duplicated", () => {
  const legacy = normalizePracticeCycleState({ schemaVersion: 1, cycles: [] });
  assert.deepEqual(legacy.cycles, []);
  const seeded = seedWorkflow();
  const assignment = linkAcademyAssignment(seeded.academyStore, seeded.assignment.id, {
    practiceCycleIds: [seeded.cycleId, seeded.cycleId], sourceEntryIds: [seeded.entry.id, seeded.entry.id]
  }).assignments[0];
  assert.equal(assignment.practiceCycleIds.length, 1);
  assert.equal(assignment.sourceEntryIds.length, 1);
});


test("source report integrity counts unique IDs across assignments, cycles and reflections", () => {
  const seeded = seedWorkflow();
  const snapshot = buildLearningWorkflowSnapshot({
    academyStore: seeded.academyStore,
    playerDevelopmentStore: seeded.developmentStore,
    practiceCycleStore: seeded.cycleStore,
    matchReports: [{ id: "report-a" }]
  });
  assert.equal(snapshot.summary.linkedSourceReports, 2);
  assert.equal(snapshot.summary.unresolvedReportReferences, 1);
  assert.deepEqual(snapshot.integrity.missingReportIds, ["report-b"]);
});


test("new Competitive Academy tracks map into existing personal-development focus areas", () => {
  assert.equal(ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS["spacing-positioning"], "attention");
  assert.equal(ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS["movement-recovery"], "preparation");
});
