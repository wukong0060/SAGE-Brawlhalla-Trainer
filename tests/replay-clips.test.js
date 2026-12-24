import test from "node:test";
import assert from "node:assert/strict";
import {
  createReplayClip, addReplayClip, sortReplayClips, clipsForReplay, deleteReplayClip,
  clipsOverlap, loadReplayClipStore, saveReplayClips, createReplayClipPack,
  parseReplayClipPack, mergeReplayClipImport, normalizeReplayClips,
  DEFAULT_CLIP_CONTEXT_MS, MAX_REPLAY_CLIP_DURATION_MS
} from "../src/replay-clips.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); }
  };
}

const base = { replayId: "sha:abc123", label: "Ledge trap attempt" };

test("creates a point clip with default context and a ranged clip with explicit bounds", () => {
  const point = createReplayClip({ ...base, startMs: 50000 }, { now: new Date("2026-11-07T00:00:00Z") });
  assert.equal(point.startMs, 50000 - DEFAULT_CLIP_CONTEXT_MS);
  assert.equal(point.endMs, 50000 + DEFAULT_CLIP_CONTEXT_MS);
  assert.equal(point.durationMs, DEFAULT_CLIP_CONTEXT_MS * 2);
  assert.equal(point.label, "Ledge trap attempt");
  const ranged = createReplayClip({ ...base, startMs: 2000, endMs: 7000 });
  assert.equal(ranged.startMs, 2000);
  assert.equal(ranged.endMs, 7000);
  assert.equal(ranged.durationMs, 5000);
  assert.ok(ranged.id.startsWith("clip-"));
  const unlabeled = createReplayClip({ replayId: "sha:a", startMs: 0, endMs: 100 });
  assert.equal(unlabeled.label, "Untitled clip");
});

test("point clips at time zero never start negative", () => {
  const clip = createReplayClip({ replayId: "sha:a", startMs: 0 });
  assert.equal(clip.startMs, 0);
  assert.equal(clip.endMs, DEFAULT_CLIP_CONTEXT_MS * 2);
});

test("rejects clips without identity, with invalid bounds or oversized spans", () => {
  assert.throws(() => createReplayClip({ ...base, startMs: -1 }), /replay clock/);
  assert.throws(() => createReplayClip({ replayId: "", startMs: 0 }), /identifier/);
  assert.throws(() => createReplayClip({ ...base, startMs: 5000, endMs: 5000 }), /positive amount/);
  assert.throws(() => createReplayClip({ ...base, startMs: 6000, endMs: 5000 }), /positive amount/);
  assert.throws(() => createReplayClip({ ...base, startMs: 0, endMs: MAX_REPLAY_CLIP_DURATION_MS + 1 }), /within 120 seconds/);
});

test("normalization keeps valid clips once and repairs minor fields", () => {
  const valid = { id: "clip-1", replayId: "sha:a", label: "Kept", startMs: 100, endMs: 400, note: "n", createdAt: "c" };
  const clean = normalizeReplayClips([
    valid, valid,
    { id: "", replayId: "sha:a", startMs: 0, endMs: 10 },
    { id: "clip-2", replayId: "sha:a", startMs: 10, endMs: 10 },
    { id: "clip-3", replayId: "sha:a", startMs: 0, endMs: MAX_REPLAY_CLIP_DURATION_MS * 10 },
    { id: "clip-4", replayId: "sha:a", startMs: -5, endMs: 10 },
    null,
    "junk"
  ]);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].label, "Kept");
  assert.equal(clean[0].durationMs, 300);
});

test("sorting, per-replay filtering, deletion and overlap detection", () => {
  let store = sortReplayClips([
    createReplayClip({ ...base, startMs: 9000, endMs: 11000 }),
    createReplayClip({ replayId: "other", startMs: 1000, endMs: 3000 }),
    createReplayClip({ ...base, startMs: 2000, endMs: 7000 })
  ]);
  assert.deepEqual(store.map((item) => item.startMs), [1000, 2000, 9000]);
  assert.equal(clipsForReplay(store, "sha:abc123").length, 2);
  assert.equal(clipsForReplay(store, "other").length, 1);
  const first = store.find((item) => item.replayId === "sha:abc123").id;
  store = deleteReplayClip(store, first);
  assert.equal(clipsForReplay(store, "sha:abc123").length, 1);
  const a = { replayId: "r", startMs: 1000, endMs: 2000 };
  const b = { replayId: "r", startMs: 1500, endMs: 3000 };
  const c = { replayId: "r", startMs: 2000, endMs: 3000 };
  const other = { replayId: "s", startMs: 1000, endMs: 2000 };
  assert.equal(clipsOverlap(a, b), true);
  assert.equal(clipsOverlap(a, c), false, "touching bounds do not overlap");
  assert.equal(clipsOverlap(a, other), false, "different replays never overlap");
  assert.equal(clipsOverlap(a, null), false);
});

test("localStorage persistence is fail-closed", () => {
  const storage = memoryStorage();
  assert.deepEqual(loadReplayClipStore(storage), []);
  assert.deepEqual(loadReplayClipStore(null), []);
  const clip = createReplayClip({ ...base, startMs: 1000 });
  assert.equal(saveReplayClips([clip], storage), true);
  assert.deepEqual(loadReplayClipStore(storage).map((item) => item.id), [clip.id]);
  storage.setItem("forge.replayClips.v1", "{{{");
  assert.deepEqual(loadReplayClipStore(storage), []);
  assert.equal(saveReplayClips([], null), false);
});

test("portable packs round-trip and merges skip conflicting ids", () => {
  const clips = [
    createReplayClip({ ...base, startMs: 1000, endMs: 4000 }),
    createReplayClip({ ...base, startMs: 8000, endMs: 9000, label: "Punish window" })
  ];
  const pack = createReplayClipPack(clips, { now: new Date("2026-11-07T00:00:00Z") });
  assert.equal(pack.format, "forge-replay-clips");
  assert.equal(pack.clipCount, 2);
  const parsed = parseReplayClipPack(JSON.stringify(pack));
  assert.equal(parsed.clips.length, 2);
  assert.throws(() => parseReplayClipPack("nope"), /not valid JSON/);
  assert.throws(() => parseReplayClipPack(JSON.stringify({ format: "other" })), /not a Forge replay-clip backup/);
  assert.throws(() => parseReplayClipPack(JSON.stringify({ format: "forge-replay-clips", version: 99, clips: [] })), /Unsupported clip backup version/);
  const merge = mergeReplayClipImport(clips, [...parsed.clips, createReplayClip({ ...base, startMs: 20000 })]);
  assert.equal(merge.clips.length, 3);
  assert.equal(merge.added, 1);
  assert.equal(merge.conflicting, 2);
});
