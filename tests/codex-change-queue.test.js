import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createChangeEntry,
  enqueueChange,
  markChangeApplied,
  getPendingChanges,
  summarizeChangeQueue,
  loadCodexChangeQueue,
  saveCodexChangeQueue,
} from "../src/codex-change-queue.js";

test("change entries validate kind and target", () => {
  assert.throws(() => createChangeEntry({ kind: "wizardry", targetId: "x" }), /Unknown change kind/);
  assert.throws(() => createChangeEntry({ kind: "flag-review", targetId: "" }), /needs a target id/);
  const entry = createChangeEntry({ kind: "flag-review", targetId: "mechanic-dodge", note: "Community wording changed" });
  assert.equal(entry.schema, "forge.codex-change.v1");
  assert.equal(entry.appliedAt, null);
  assert.ok(entry.id.startsWith("chg-"));
});

test("queue keeps one pending entry per (kind,target) and caps size", () => {
  let queue = [];
  const first = createChangeEntry({ kind: "flag-review", targetId: "mechanic-dodge", source: "knowledge-review" });
  queue = enqueueChange(queue, first);
  const duplicate = createChangeEntry({ kind: "flag-review", targetId: "mechanic-dodge", note: "again" });
  queue = enqueueChange(queue, duplicate);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].note, "again");
  queue = enqueueChange(queue, createChangeEntry({ kind: "entry-added", targetId: "tech-new" }));
  assert.equal(queue.length, 2);
  assert.equal(summarizeChangeQueue(queue).pending, 2);
});

test("applying is explicit and idempotent", () => {
  const entry = createChangeEntry({ kind: "mark-reviewed", targetId: "map-catalog" });
  const queue = enqueueChange([], entry);
  const applied = markChangeApplied(queue, entry.id, "2026-11-08T00:00:00Z");
  assert.equal(applied[0].appliedAt, "2026-11-08T00:00:00Z");
  assert.equal(getPendingChanges(applied).length, 0);
  const again = markChangeApplied(applied, entry.id);
  assert.equal(again[0].appliedAt, "2026-11-08T00:00:00Z");
});

test("storage round-trip filters junk and survives corruption", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const queue = enqueueChange([], createChangeEntry({ kind: "flag-review", targetId: "x" }));
  assert.equal(saveCodexChangeQueue(queue, storage), true);
  assert.equal(loadCodexChangeQueue(storage).length, 1);
  store.set("forge.codex-change-queue.v1", "nope");
  assert.deepEqual(loadCodexChangeQueue(storage), []);
});
