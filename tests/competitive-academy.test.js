import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_ASSESSMENTS, ACADEMY_PRACTICE_BLOCKS, ACADEMY_SCHEMA_VERSION,
  ACADEMY_STORAGE_KEY, ACADEMY_TRACKS, createAcademyAssignment, createAcademyPack, createRankGoal, evaluateRankGoal,
  getAcademySummary, loadAcademyState, mergeAcademyImport, parseAcademyPack, previewAcademyImport,
  recordAcademyPractice, recordAssessment, recordReadinessCheck, removeRankGoal,
  saveAcademyState, setAcademyAssignmentStatus, setRankGoalStatus
} from "../src/competitive-academy.js";

function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), raw: () => values.get(ACADEMY_STORAGE_KEY) };
}

const fixed = () => new Date("2026-11-04T12:00:00.000Z");

test("Competitive Academy exposes six distinct tracks and four-question assessments", () => {
  assert.deepEqual(ACADEMY_TRACKS.map((item) => item.id), ["fundamentals", "game-sense", "spacing-positioning", "movement-recovery", "tournament-iq", "mental-performance"]);
  for (const track of ACADEMY_TRACKS) {
    const questions = ACADEMY_ASSESSMENTS[track.id];
    assert.equal(questions.length, 4);
    for (const question of questions) {
      assert.equal(question.options.length, 4);
      assert.ok(question.correct >= 0 && question.correct < question.options.length);
      assert.ok(question.explanation.length > 20);
    }
  }
});

test("six-track curriculum has three complete practice blocks per track", () => {
  assert.equal(ACADEMY_PRACTICE_BLOCKS.length, 18);
  for (const track of ACADEMY_TRACKS) {
    const blocks = ACADEMY_PRACTICE_BLOCKS.filter((item) => item.track === track.id);
    assert.equal(blocks.length, 3, `${track.id} should have three practice blocks`);
    for (const block of blocks) {
      assert.ok(block.id && block.title && block.objective);
      assert.ok(block.minutes >= 1 && block.minutes <= 180);
      assert.ok(block.steps.length >= 3);
    }
  }
});

test("new Academy track assessments can be saved, restored and used for assignments", () => {
  let state = recordAssessment(loadAcademyState(null), { track: "spacing-positioning", correct: 3, total: 4 }, fixed());
  state = createAcademyAssignment(state, {
    track: "movement-recovery", title: "Review movement and return-to-stage awareness",
    description: "Compare visible movement resources and note evidence limits.", sourceReportIds: ["movement-report"]
  }, fixed());
  const storage = memoryStorage();
  assert.equal(saveAcademyState(storage, state), true);
  const loaded = loadAcademyState(storage);
  assert.equal(loaded.assessments[0].track, "spacing-positioning");
  assert.equal(loaded.assignments[0].track, "movement-recovery");
  const restored = parseAcademyPack(JSON.stringify(createAcademyPack(loaded, fixed().toISOString())));
  assert.equal(restored.assessments[0].track, "spacing-positioning");
  assert.equal(restored.assignments[0].track, "movement-recovery");
});

test("rank goals save a real baseline and evaluate only matching queue/profile snapshots", () => {
  const initial = loadAcademyState(null);
  const next = createRankGoal(initial, { queue: "1v1", targetRating: 1700, baselineRating: 1600, profileId: "1234567" }, fixed());
  assert.equal(next.goals[0].baselineRating, 1600);
  const snapshots = [
    { brawlhallaId: "1234567", queue: "1v1", rating: 1650, capturedAt: "2026-11-05T12:00:00.000Z" },
    { brawlhallaId: "7654321", queue: "1v1", rating: 1900, capturedAt: "2026-11-06T12:00:00.000Z" },
    { brawlhallaId: "1234567", queue: "3v3", rating: 1400, capturedAt: "2026-11-06T12:00:00.000Z" }
  ];
  const result = evaluateRankGoal(next.goals[0], snapshots);
  assert.equal(result.currentRating, 1650);
  assert.equal(result.remaining, 50);
  assert.equal(result.progressPercent, 50);
  assert.equal(result.reached, false);
  assert.match(result.note, /not a prediction/i);
});

test("rank goals can be created before sync without inventing a zero baseline", () => {
  const next = createRankGoal(loadAcademyState(null), { queue: "2v2", targetRating: 1600, partnerId: "7654321" }, fixed());
  assert.equal(next.goals[0].baselineRating, null);
  const result = evaluateRankGoal(next.goals[0], []);
  assert.equal(result.currentRating, null);
  assert.equal(result.progressPercent, null);
  assert.equal(next.goals[0].partnerId, "7654321");
});

test("2v2 goals evaluate only the chosen partnership snapshots", () => {
  const state = createRankGoal(loadAcademyState(null), { queue: "2v2", targetRating: 1600, baselineRating: 1400, partnerId: "2222222", profileId: "1234567" }, fixed());
  const snapshots = [
    { brawlhallaId: "1234567", queue: "2v2", partnerId: "2222222", rating: 1500, capturedAt: "2026-11-05T10:00:00.000Z" },
    { brawlhallaId: "1234567", queue: "2v2", partnerId: "3333333", rating: 1900, capturedAt: "2026-11-06T10:00:00.000Z" }
  ];
  const result = evaluateRankGoal(state.goals[0], snapshots);
  assert.equal(result.currentRating, 1500);
  assert.equal(result.remaining, 100);
});

test("rank goals validate queue, rating direction and active-goal limits", () => {
  const initial = loadAcademyState(null);
  assert.throws(() => createRankGoal(initial, { queue: "ranked", targetRating: 1600 }), /queue/i);
  assert.throws(() => createRankGoal(initial, { queue: "1v1", targetRating: 1500, baselineRating: 1600 }), /higher/i);
  let next = initial;
  for (let index = 0; index < 3; index++) next = createRankGoal(next, { queue: "3v3", targetRating: 1500 + index }, new Date(fixed().getTime() + index * 1000));
  assert.throws(() => createRankGoal(next, { queue: "3v3", targetRating: 1800 }), /up to three/i);
});

test("rank goals support pause, resume and removal", () => {
  let state = createRankGoal(loadAcademyState(null), { queue: "1v1", targetRating: 1700 }, fixed());
  const id = state.goals[0].id;
  state = setRankGoalStatus(state, id, "paused");
  assert.equal(state.goals[0].status, "paused");
  state = setRankGoalStatus(state, id, "active");
  assert.equal(state.goals[0].status, "active");
  state = removeRankGoal(state, id);
  assert.equal(state.goals.length, 0);
});

test("assessment records calculate score and preserve confidence separately", () => {
  const state = recordAssessment(loadAcademyState(null), { track: "game-sense", correct: 3, total: 4, confidence: 2, durationSeconds: 90 }, fixed());
  assert.equal(state.assessments[0].score, 75);
  assert.equal(state.assessments[0].confidence, 2);
  assert.equal(state.assessments[0].durationSeconds, 90);
  assert.throws(() => recordAssessment(state, { track: "unknown", correct: 2, total: 4 }), /invalid/i);
});

test("practice records validate exercises and durations", () => {
  const block = ACADEMY_PRACTICE_BLOCKS[0];
  const state = recordAcademyPractice(loadAcademyState(null), { blockId: block.id, minutes: 14, reflection: "Clearer evidence labels." }, fixed());
  assert.equal(state.practices[0].track, block.track);
  assert.equal(state.practices[0].minutes, 14);
  assert.equal(state.practices[0].reflection, "Clearer evidence labels.");
  assert.throws(() => recordAcademyPractice(state, { blockId: "missing", minutes: 5 }), /valid practice block/i);
  assert.throws(() => recordAcademyPractice(state, { blockId: block.id, minutes: 0 }), /valid practice block/i);
});

test("readiness check-ins replace same-day entry and keep only bounded fields", () => {
  let state = recordReadinessCheck(loadAcademyState(null), { focus: "Review one recurring habit", prepared: true }, fixed());
  state = recordReadinessCheck(state, { focus: "Updated focus", prepared: false }, fixed());
  assert.equal(state.readiness.length, 1);
  assert.equal(state.readiness[0].focus, "Updated focus");
  assert.equal(state.readiness[0].prepared, false);
});

test("academy state persists and reloads bounded rank, assessment and practice data", () => {
  let state = createRankGoal(loadAcademyState(null), { queue: "1v1", targetRating: 1700, baselineRating: 1600, profileId: "1234567" }, fixed());
  state = recordAssessment(state, { track: "fundamentals", correct: 4, total: 4, confidence: 5 }, fixed());
  state = recordAcademyPractice(state, { blockId: ACADEMY_PRACTICE_BLOCKS[1].id, minutes: 12 }, fixed());
  const storage = memoryStorage();
  assert.equal(saveAcademyState(storage, state), true);
  const loaded = loadAcademyState(storage);
  assert.equal(loaded.version, ACADEMY_SCHEMA_VERSION);
  assert.equal(loaded.goals[0].profileId, "1234567");
  assert.equal(loaded.assessments[0].score, 100);
  assert.equal(loaded.practices[0].minutes, 12);
  assert.equal(storage.raw().includes("weapon"), false);
});

test("summary reports learning records and weekly practice separately", () => {
  let state = recordAssessment(loadAcademyState(null), { track: "tournament-iq", correct: 2, total: 4, confidence: 3 }, fixed());
  state = recordAcademyPractice(state, { blockId: "set-prep", minutes: 12 }, fixed());
  const summary = getAcademySummary(state, fixed());
  assert.equal(summary.assessments, 1);
  assert.equal(summary.averageAssessmentScore, 50);
  assert.equal(summary.practiceCount, 1);
  assert.equal(summary.practiceMinutes, 12);
  assert.equal(summary.weeklyMinutes, 12);
  assert.equal(summary.weeklyAssessments, 1);
});


test("Academy backup exports a bounded portable pack and validates its schema on import", () => {
  let state = createRankGoal(loadAcademyState(null), { queue: "1v1", targetRating: 1750, baselineRating: 1600, profileId: "1234567" }, fixed());
  state = recordAssessment(state, { track: "fundamentals", correct: 3, total: 4 }, fixed());
  const pack = createAcademyPack(state, fixed().toISOString());
  assert.equal(pack.format, "forge-competitive-academy");
  assert.equal(pack.version, 1);
  assert.equal(parseAcademyPack(JSON.stringify(pack)).assessments.length, 1);
  assert.throws(() => parseAcademyPack("not json"), /valid JSON/i);
  assert.throws(() => parseAcademyPack(JSON.stringify({ format: "other", version: 1, data: {} })), /not a supported/i);
  assert.throws(() => parseAcademyPack("x".repeat(513 * 1024)), /512 KB/i);
});

test("Academy import preview detects existing and within-pack conflicts before merge", () => {
  const existing = createRankGoal(loadAcademyState(null), { queue: "1v1", targetRating: 1800, baselineRating: 1600 }, fixed());
  const same = existing.goals[0];
  const incoming = {
    version: 1,
    goals: [same, { ...same, targetRating: 1850 }, { id: "new-goal", queue: "2v2", targetRating: 1600, baselineRating: null, profileId: "", title: "New goal", createdAt: fixed().toISOString(), status: "active" }],
    assessments: [], practices: [], readiness: []
  };
  const preview = previewAcademyImport(existing, incoming);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.conflictCount, 1);
  assert.equal(preview.additionCount, 1);
  assert.throws(() => mergeAcademyImport(existing, preview), /conflicting/i);
});

test("Academy merge adds only validated, non-conflicting records", () => {
  let current = loadAcademyState(null);
  const other = recordAssessment(loadAcademyState(null), { track: "game-sense", correct: 2, total: 4 }, fixed());
  const preview = previewAcademyImport(current, other);
  current = mergeAcademyImport(current, preview);
  assert.equal(current.assessments.length, 1);
  assert.equal(current.assessments[0].track, "game-sense");
});


test("replay-derived Academy assignments can be created, completed and reopened", () => {
  let state = loadAcademyState(null);
  state = createAcademyAssignment(state, {
    track: "game-sense",
    title: "Review input-state variation",
    description: "Review representative match clips and note mode context and counterexamples.",
    sourceReportIds: ["match-a", "match-b", "match-c", "match-a"]
  }, fixed());
  const assignment = state.assignments[0];
  assert.equal(assignment.sourceReportIds.length, 3);
  state = setAcademyAssignmentStatus(state, assignment.id, "completed");
  assert.equal(state.assignments[0].status, "completed");
  state = setAcademyAssignmentStatus(state, assignment.id, "active");
  assert.equal(state.assignments[0].status, "active");
  assert.throws(() => createAcademyAssignment(state, {
    track: "game-sense", title: assignment.title, description: assignment.description
  }, fixed()), /already exists/i);
});

test("Academy assignments survive backup export/import and conflicting ids block overwrite", () => {
  const original = createAcademyAssignment(loadAcademyState(null), {
    track: "tournament-iq", title: "Tournament set reflection",
    description: "Review one saved set and record one focused adjustment.", sourceReportIds: ["set-1", "set-2", "set-3"]
  }, fixed());
  const pack = createAcademyPack(original, fixed().toISOString());
  const restored = parseAcademyPack(JSON.stringify(pack));
  assert.equal(restored.assignments.length, 1);
  assert.deepEqual(restored.assignments[0].sourceReportIds, ["set-1", "set-2", "set-3"]);
  const conflict = { ...restored, assignments: [{ ...restored.assignments[0], description: "Changed without reconciling" }] };
  const preview = previewAcademyImport(restored, conflict);
  assert.equal(preview.conflictCount, 1);
  assert.throws(() => mergeAcademyImport(restored, preview), /conflicting/i);
});
