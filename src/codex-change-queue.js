// Codex change queue — the bridge between the knowledge-review store and the
// Game Codex. Editorial decisions taken in the Pro Study workspace (marking an
// entry reviewed, flagging one for review, adding a custom entry) enqueue a
// change suggestion for the Codex store instead of silently disappearing.
// Applying a queue entry is an explicit editorial act; the queue never edits
// sourced Codex records on its own.

export const CODEX_CHANGE_QUEUE_STORAGE_KEY = "forge.codex-change-queue.v1";
export const MAX_QUEUE_ENTRIES = 200;

export const CHANGE_KINDS = Object.freeze(["flag-review", "mark-reviewed", "entry-added"]);

function clampId(value) {
  return String(value ?? "").slice(0, 80);
}

export function createChangeEntry({ kind, targetId, note = "", source = "knowledge-review" }) {
  if (!CHANGE_KINDS.includes(kind)) throw new Error(`Unknown change kind: ${kind}`);
  const id = clampId(targetId);
  if (!id) throw new Error("A change entry needs a target id.");
  return {
    schema: "forge.codex-change.v1",
    id: `chg-${Date.now()}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    kind,
    targetId: id,
    note: String(note ?? "").slice(0, 300),
    source: String(source ?? "knowledge-review").slice(0, 60),
    createdAt: new Date().toISOString(),
    appliedAt: null,
  };
}

export function enqueueChange(queue, entry) {
  const list = (Array.isArray(queue) ? queue : []).filter((item) => item?.schema === "forge.codex-change.v1");
  // One pending entry per (kind, targetId): re-flagging replaces the pending copy.
  const filtered = list.filter(
    (item) => !(item.kind === entry?.kind && item.targetId === entry?.targetId && !item.appliedAt),
  );
  filtered.push(entry);
  return filtered.slice(-MAX_QUEUE_ENTRIES);
}

export function markChangeApplied(queue, changeId, today = new Date().toISOString()) {
  return (Array.isArray(queue) ? queue : []).map((item) =>
    item.id === changeId && !item.appliedAt ? { ...item, appliedAt: today } : item,
  );
}

export function getPendingChanges(queue) {
  return (Array.isArray(queue) ? queue : []).filter((item) => !item.appliedAt);
}

export function summarizeChangeQueue(queue) {
  const list = Array.isArray(queue) ? queue : [];
  return {
    total: list.length,
    pending: getPendingChanges(list).length,
    applied: list.filter((item) => item.appliedAt).length,
  };
}

export function loadCodexChangeQueue(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(CODEX_CHANGE_QUEUE_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.schema === "forge.codex-change.v1").slice(-MAX_QUEUE_ENTRIES);
  } catch {
    return [];
  }
}

export function saveCodexChangeQueue(queue, storage = globalThis.localStorage) {
  if (!storage) return false;
  const clean = (Array.isArray(queue) ? queue : [])
    .filter((item) => item?.schema === "forge.codex-change.v1")
    .slice(-MAX_QUEUE_ENTRIES);
  try {
    storage.setItem(CODEX_CHANGE_QUEUE_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
