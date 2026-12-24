import test from "node:test";
import assert from "node:assert/strict";
import {
  createReplayAnnotation, addReplayAnnotation, sortReplayAnnotations, annotationsForReplay,
  annotationsInWindow, updateReplayAnnotation, deleteReplayAnnotation,
  loadReplayAnnotationStore, saveReplayAnnotations, createReplayAnnotationPack,
  parseReplayAnnotationPack, mergeReplayAnnotationImport, normalizeReplayAnnotations,
  getAnnotationTagLabel, ANNOTATION_TAGS, MAX_ANNOTATION_NOTE_LENGTH
} from "../src/replay-annotations.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); }
  };
}

const base = { replayId: "sha:abc123", timestampMs: 42000, note: "Dodge used at ledge." };

test("creates validated annotations with tag fallback and timestamps", () => {
  const annotation = createReplayAnnotation(base, { now: new Date("2026-11-07T10:00:00Z") });
  assert.equal(annotation.replayId, "sha:abc123");
  assert.equal(annotation.timestampMs, 42000);
  assert.equal(annotation.tag, "observation");
  assert.equal(annotation.note, "Dodge used at ledge.");
  assert.equal(annotation.createdAt, "2026-11-07T10:00:00.000Z");
  assert.ok(annotation.id.startsWith("ann-"));
  const tagged = createReplayAnnotation({ ...base, tag: "mistake" });
  assert.equal(tagged.tag, "mistake");
  assert.equal(getAnnotationTagLabel("mistake"), "Mistake to review");
  assert.equal(getAnnotationTagLabel("nonexistent"), "Observation");
  assert.equal(ANNOTATION_TAGS.length, 5);
});

test("rejects annotations without a replay identity, timestamp or note", () => {
  assert.throws(() => createReplayAnnotation({ ...base, replayId: "  " }), /replay's identifier/);
  assert.throws(() => createReplayAnnotation({ ...base, timestampMs: -1 }), /recorded timestamp/);
  assert.throws(() => createReplayAnnotation({ ...base, timestampMs: "x" }), /recorded timestamp/);
  assert.throws(() => createReplayAnnotation({ ...base, note: "   " }), /short note/);
  assert.throws(() => createReplayAnnotation({ ...base, note: "x".repeat(MAX_ANNOTATION_NOTE_LENGTH + 1) }), /500 characters/);
});

test("normalization drops malformed records and keeps valid ones once", () => {
  const valid = { id: "ann-1", replayId: "sha:a", timestampMs: 10, tag: "question", note: "Why here?", createdAt: "2026-11-07T00:00:00.000Z" };
  const dirty = [
    valid,
    valid, // duplicate id
    { id: "", replayId: "sha:a", timestampMs: 5, note: "x", createdAt: "t" },
    { id: "ann-2", replayId: "", timestampMs: 5, note: "x", createdAt: "t" },
    { id: "ann-3", replayId: "sha:a", timestampMs: -5, note: "x", createdAt: "t" },
    { id: "ann-4", replayId: "sha:a", timestampMs: 5, note: "", createdAt: "t" },
    { id: "ann-5", replayId: "sha:a", timestampMs: 5, note: "ok", createdAt: "2026-11-07T00:05:00.000Z" },
    null,
    "junk"
  ];
  const clean = normalizeReplayAnnotations(dirty);
  assert.equal(clean.length, 2);
  assert.equal(clean[0].id, "ann-1");
  assert.equal(clean[1].id, "ann-5");
  assert.equal(clean[1].tag, "observation", "unknown tags fall back to observation");
});

test("sorting, per-replay filtering and window queries are timestamp-ordered", () => {
  const a = { ...base, timestampMs: 9000 };
  const b = { ...base, timestampMs: 1000, replayId: "other" };
  const c = { ...base, timestampMs: 5000 };
  const store = sortReplayAnnotations([a, b, c].map((item) => createReplayAnnotation(item)));
  assert.deepEqual(store.map((item) => item.timestampMs), [1000, 5000, 9000]);
  assert.equal(annotationsForReplay(store, "sha:abc123").length, 2);
  assert.deepEqual(annotationsInWindow(store, "sha:abc123", 4000, 10000).map((item) => item.timestampMs), [5000, 9000]);
  assert.deepEqual(annotationsInWindow(store, "sha:abc123", 10000, 4000), []);
});

test("add, update and delete maintain the sorted store and fail closed", () => {
  let store = [];
  store = addReplayAnnotation(store, createReplayAnnotation({ ...base, timestampMs: 2000 }));
  store = addReplayAnnotation(store, createReplayAnnotation({ ...base, timestampMs: 1000 }));
  assert.deepEqual(store.map((item) => item.timestampMs), [1000, 2000]);
  const target = store[0].id;
  store = updateReplayAnnotation(store, target, { note: "Updated note.", tag: "good-play" });
  assert.equal(store.find((item) => item.id === target).note, "Updated note.");
  assert.equal(store.find((item) => item.id === target).tag, "good-play");
  assert.throws(() => updateReplayAnnotation(store, "missing", { note: "x" }), /no longer exists/);
  assert.throws(() => updateReplayAnnotation(store, target, { note: "" }), /contain text/);
  store = deleteReplayAnnotation(store, target);
  assert.equal(store.length, 1);
  assert.equal(deleteReplayAnnotation(store, "missing").length, 1);
});

test("localStorage persistence is fail-closed in both directions", () => {
  const storage = memoryStorage();
  assert.deepEqual(loadReplayAnnotationStore(storage), []);
  assert.deepEqual(loadReplayAnnotationStore(null), []);
  const annotation = createReplayAnnotation(base);
  assert.equal(saveReplayAnnotations([annotation], storage), true);
  assert.deepEqual(loadReplayAnnotationStore(storage).map((item) => item.id), [annotation.id]);
  storage.setItem("forge.replayAnnotations.v1", "{not json");
  assert.deepEqual(loadReplayAnnotationStore(storage), []);
  storage.setItem("forge.replayAnnotations.v1", JSON.stringify({ schemaVersion: 1, annotations: [{ id: "x", replayId: "r", timestampMs: 1, note: "n", createdAt: "c" }] }));
  assert.equal(loadReplayAnnotationStore(storage).length, 1);
  assert.equal(saveReplayAnnotations([], null), false);
});

test("portable packs round-trip and merges skip conflicting ids", () => {
  const annotations = [
    createReplayAnnotation({ ...base, timestampMs: 1000 }),
    createReplayAnnotation({ ...base, timestampMs: 2000, tag: "adaptation" })
  ];
  const pack = createReplayAnnotationPack(annotations, { now: new Date("2026-11-07T00:00:00Z") });
  assert.equal(pack.format, "forge-replay-annotations");
  assert.equal(pack.annotationCount, 2);
  const parsed = parseReplayAnnotationPack(JSON.stringify(pack));
  assert.equal(parsed.annotations.length, 2);
  assert.equal(parsed.skipped, 0);
  assert.throws(() => parseReplayAnnotationPack("nope"), /not valid JSON/);
  assert.throws(() => parseReplayAnnotationPack(JSON.stringify({ format: "other" })), /not a Forge replay-annotation backup/);
  assert.throws(() => parseReplayAnnotationPack(JSON.stringify({ format: "forge-replay-annotations", version: 99, annotations: [] })), /Unsupported annotation backup version/);
  const merge = mergeReplayAnnotationImport(annotations, [...parsed.annotations, createReplayAnnotation({ ...base, timestampMs: 3000 })]);
  assert.equal(merge.annotations.length, 3);
  assert.equal(merge.added, 1);
  assert.equal(merge.conflicting, 2);
});
