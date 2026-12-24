import test from "node:test";
import assert from "node:assert/strict";
import {
  PLAYER_DEVELOPMENT_MAX_ENTRIES, PLAYER_DEVELOPMENT_STORAGE_KEY,
  createDevelopmentGoal, createEmptyPlayerDevelopmentStore,
  createPlayerDevelopmentBackup, deleteDevelopmentGoal, deleteDevelopmentSession,
  getPlayerDevelopmentSummary, loadPlayerDevelopmentState, mergePlayerDevelopmentImport,
  parsePlayerDevelopmentBackup, previewPlayerDevelopmentImport,
  recordDevelopmentSession, sanitizePlayerDevelopmentStore, savePlayerDevelopmentState,
  setDevelopmentGoalStatus
} from "../src/player-development.js";

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem(key) { assert.equal(key, PLAYER_DEVELOPMENT_STORAGE_KEY); return value; },
    setItem(key, next) { assert.equal(key, PLAYER_DEVELOPMENT_STORAGE_KEY); value = next; },
    raw() { return value; }
  };
}

const baseSession = {
  sessionType: "ranked-1v1", focusArea: "attention", plannedMinutes: 20, actualMinutes: 18,
  beforeFocus: 2, afterFocus: 4, breakTaken: true, intention: "Keep the session deliberate",
  reflection: "I stayed more consistent after taking a short break.", nextStep: "Use the same preparation routine."
};

test("empty Player Development store has a stable schema and empty collections", () => {
  const store = createEmptyPlayerDevelopmentStore("2026-11-05T10:00:00.000Z");
  assert.equal(store.schemaVersion, 1);
  assert.deepEqual(store.entries, []);
  assert.deepEqual(store.goals, []);
  assert.equal(store.updatedAt, "2026-11-05T10:00:00.000Z");
});

test("session reflections validate fields and preserve only supported personal data", () => {
  const store = recordDevelopmentSession(createEmptyPlayerDevelopmentStore(), baseSession, "2026-11-05T10:00:00.000Z");
  assert.equal(store.entries.length, 1);
  assert.equal(store.entries[0].sessionType, "ranked-1v1");
  assert.equal(store.entries[0].actualMinutes, 18);
  assert.equal(store.entries[0].breakTaken, true);
  assert.equal(store.entries[0].reflection, baseSession.reflection);
  assert.throws(() => recordDevelopmentSession(store, { ...baseSession, focusArea: "unknown" }), /Check the session type/);
  assert.throws(() => recordDevelopmentSession(store, { ...baseSession, plannedMinutes: 0 }), /Check the session type/);
  assert.throws(() => recordDevelopmentSession(store, { ...baseSession, beforeFocus: 6 }), /Check the session type/);
});

test("personal goals can be created, linked to entries and completed by session count", () => {
  let store = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: "Build a consistent preparation routine", focusArea: "preparation", targetSessions: 2
  }, "2026-11-05T10:00:00.000Z");
  const goalId = store.goals[0].id;
  store = recordDevelopmentSession(store, { ...baseSession, goalId }, "2026-11-05T10:10:00.000Z");
  assert.equal(store.goals[0].completedSessions, 1);
  assert.equal(store.goals[0].status, "active");
  store = recordDevelopmentSession(store, { ...baseSession, goalId }, "2026-11-05T10:20:00.000Z");
  assert.equal(store.goals[0].completedSessions, 2);
  assert.equal(store.goals[0].status, "completed");
  assert.throws(() => recordDevelopmentSession(store, { ...baseSession, goalId }), /active personal goal/);
});

test("deleting a linked entry adjusts its goal progress safely", () => {
  let store = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: "Three reflection entries", focusArea: "review-habits", targetSessions: 1
  });
  const goalId = store.goals[0].id;
  store = recordDevelopmentSession(store, { ...baseSession, goalId });
  assert.equal(store.goals[0].status, "completed");
  store = deleteDevelopmentSession(store, store.entries[0].id);
  assert.equal(store.entries.length, 0);
  assert.equal(store.goals[0].completedSessions, 0);
  assert.equal(store.goals[0].status, "active");
});

test("goal pause, resume and removal are bounded to known records", () => {
  let store = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: "Weekly reflection habit", focusArea: "review-habits", targetSessions: 4
  });
  const id = store.goals[0].id;
  store = setDevelopmentGoalStatus(store, id, "paused");
  assert.equal(store.goals[0].status, "paused");
  store = setDevelopmentGoalStatus(store, id, "active");
  assert.equal(store.goals[0].status, "active");
  assert.throws(() => setDevelopmentGoalStatus(store, id, "completed"), /active or paused/);
  store = deleteDevelopmentGoal(store, id);
  assert.equal(store.goals.length, 0);
});

test("summary calculates totals, rolling seven-day entries and self-rated focus change", () => {
  let store = recordDevelopmentSession(createEmptyPlayerDevelopmentStore(), baseSession, "2026-11-05T10:00:00.000Z");
  store = recordDevelopmentSession(store, { ...baseSession, actualMinutes: 12, beforeFocus: 3, afterFocus: 3, breakTaken: false }, "2026-11-01T10:00:00.000Z");
  store = recordDevelopmentSession(store, { ...baseSession, actualMinutes: 90 }, "2026-10-01T10:00:00.000Z");
  const summary = getPlayerDevelopmentSummary(store, new Date("2026-11-05T12:00:00.000Z"));
  assert.equal(summary.totalSessions, 3);
  assert.equal(summary.totalMinutes, 120);
  assert.equal(summary.weeklySessions, 2);
  assert.equal(summary.weeklyMinutes, 30);
  assert.equal(summary.breakCount, 2);
  assert.ok(Math.abs(summary.averageFocusChange - (4 / 3)) < 1e-9);
});

test("storage round-trips sanitised records and handles malformed storage", () => {
  const storage = memoryStorage();
  let store = recordDevelopmentSession(createEmptyPlayerDevelopmentStore(), baseSession);
  assert.equal(savePlayerDevelopmentState(storage, store), true);
  const loaded = loadPlayerDevelopmentState(storage);
  assert.equal(loaded.entries.length, 1);
  assert.equal(loaded.entries[0].intention, baseSession.intention);
  const malformed = memoryStorage("not-json");
  assert.deepEqual(loadPlayerDevelopmentState(malformed).entries, []);
});

test("sanitizer caps entry count, text lengths and removes malformed fields", () => {
  const entries = Array.from({ length: PLAYER_DEVELOPMENT_MAX_ENTRIES + 5 }, (_, index) => ({
    id: `entry-${index}`, createdAt: "2026-11-05T10:00:00.000Z", ...baseSession,
    intention: "x".repeat(500), reflection: "y".repeat(1200), nextStep: "z".repeat(500)
  }));
  const clean = sanitizePlayerDevelopmentStore({ entries, goals: [{ id: "bad" }] });
  assert.equal(clean.entries.length, PLAYER_DEVELOPMENT_MAX_ENTRIES);
  assert.equal(clean.entries[0].intention.length, 240);
  assert.equal(clean.entries[0].reflection.length, 900);
  assert.equal(clean.entries[0].nextStep.length, 240);
  assert.equal(clean.goals.length, 0);
});

test("backup export and import preserve only the supported journal schema", () => {
  const store = recordDevelopmentSession(createEmptyPlayerDevelopmentStore(), baseSession, "2026-11-05T10:00:00.000Z");
  const backup = createPlayerDevelopmentBackup(store, "2026-11-05T11:00:00.000Z");
  const restored = parsePlayerDevelopmentBackup(JSON.parse(JSON.stringify(backup)));
  assert.equal(backup.format, "forge-player-development-backup");
  assert.equal(restored.entries.length, 1);
  assert.throws(() => parsePlayerDevelopmentBackup({ format: "other", version: 1, store }), /not a supported/);
});

test("backup preview merges only new records, skips identical records and blocks ID conflicts", () => {
  let source = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: "Consistent review habit", focusArea: "review-habits", targetSessions: 3
  }, "2026-11-05T09:00:00.000Z");
  const goalId = source.goals[0].id;
  source = recordDevelopmentSession(source, { ...baseSession, goalId }, "2026-11-05T10:00:00.000Z");
  const backup = createPlayerDevelopmentBackup(source);
  const preview = previewPlayerDevelopmentImport(createEmptyPlayerDevelopmentStore(), backup);
  assert.equal(preview.additionCount, 2);
  assert.equal(preview.duplicateCount, 0);

  const existing = recordDevelopmentSession(createEmptyPlayerDevelopmentStore(), baseSession, "2026-11-05T10:00:00.000Z");
  const duplicateBackup = createPlayerDevelopmentBackup({ ...existing, entries: [{ ...source.entries[0], id: existing.entries[0].id, goalId: null }] });
  const duplicatePreview = previewPlayerDevelopmentImport(existing, duplicateBackup);
  assert.equal(duplicatePreview.duplicateCount, 1);
  assert.equal(duplicatePreview.additionCount, 0);

  const conflictBackup = createPlayerDevelopmentBackup({ ...existing, entries: [{ ...existing.entries[0], reflection: "different" }] });
  const conflictPreview = previewPlayerDevelopmentImport(existing, conflictBackup);
  assert.equal(conflictPreview.conflicts.length, 1);
  assert.throws(() => mergePlayerDevelopmentImport(existing, conflictPreview), /conflicting journal record IDs/);
});

test("backup merge restores goals and recomputes their linked-entry counts", () => {
  let source = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: "Three thoughtful reviews", focusArea: "review-habits", targetSessions: 2
  }, "2026-11-05T09:00:00.000Z");
  const goalId = source.goals[0].id;
  source = recordDevelopmentSession(source, { ...baseSession, goalId }, "2026-11-05T10:00:00.000Z");
  source = recordDevelopmentSession(source, { ...baseSession, goalId }, "2026-11-05T11:00:00.000Z");
  const preview = previewPlayerDevelopmentImport(createEmptyPlayerDevelopmentStore(), createPlayerDevelopmentBackup(source));
  const merged = mergePlayerDevelopmentImport(createEmptyPlayerDevelopmentStore(), preview, "2026-11-06T10:00:00.000Z");
  assert.equal(merged.entries.length, 2);
  assert.equal(merged.goals[0].completedSessions, 2);
  assert.equal(merged.goals[0].status, "completed");
});

test("backup merge combines new entries for an existing goal without treating progress as a conflict", () => {
  let source = createDevelopmentGoal(createEmptyPlayerDevelopmentStore(), {
    title: "Keep a short review routine", focusArea: "review-habits", targetSessions: 3
  }, "2026-11-05T09:00:00.000Z");
  const goalId = source.goals[0].id;
  source = recordDevelopmentSession(source, { ...baseSession, goalId }, "2026-11-05T10:00:00.000Z");
  const localBaseline = source;
  const backupSource = recordDevelopmentSession(source, { ...baseSession, goalId }, "2026-11-05T11:00:00.000Z");
  const preview = previewPlayerDevelopmentImport(localBaseline, createPlayerDevelopmentBackup(backupSource));
  assert.equal(preview.conflicts.length, 0);
  assert.equal(preview.entries.additions.length, 1);
  const merged = mergePlayerDevelopmentImport(localBaseline, preview, "2026-11-06T10:00:00.000Z");
  assert.equal(merged.entries.length, 2);
  assert.equal(merged.goals[0].completedSessions, 2);
  assert.equal(merged.goals[0].status, "active");
});
