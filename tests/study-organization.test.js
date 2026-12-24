import test from "node:test";
import assert from "node:assert/strict";
import {
  STUDY_WORKSPACE_FORMAT, STUDY_WORKSPACE_VERSION, STUDY_WORKSPACE_STORAGE_KEY,
  createEmptyStudyWorkspace, createStudyCollection, createStudyItem, createStudySession,
  validateStudyWorkspace, parseStudyTimestamp, formatStudyTimestamp,
  updateStudyCollection, updateStudyItem, deleteStudyCollection, deleteStudyItem, deleteStudySession,
  saveStudyWorkspace, loadStudyWorkspace, searchStudyItems, getStudyWorkspaceSummary,
  createStudyWorkspacePack, parseStudyWorkspacePack,
  previewStudyWorkspaceImport, mergeStudyWorkspaceImport, MAX_STUDY_WORKSPACE_BYTES
} from "../src/study-organization.js";

class MemoryStorage {
  #map = new Map();
  getItem(key) { return this.#map.get(key) ?? null; }
  setItem(key, value) { this.#map.set(key, String(value)); }
}

const fixed = { now: () => new Date("2026-11-05T09:00:00.000Z"), random: () => 0.5 };
function baseWorkspace() {
  let workspace = createEmptyStudyWorkspace();
  const collection = createStudyCollection({ name: "Tournament review", description: "A private notebook." }, { ...fixed, id: "collection-main" });
  workspace.collections.push(collection);
  const item = createStudyItem({
    kind: "video", title: "Example match review", url: "https://www.youtube.com/watch?v=example",
    sourceName: "User supplied video", sourceKind: "user-provided", sourceStatus: "unreviewed",
    context: "Seasonal event study", bookmarkSeconds: 92, observation: "A visible spacing change occurs before the round shifts.",
    interpretation: "The sequence may show a change in pace; review another example before treating it as a pattern.",
    openQuestion: "Does the same observation appear in another set?", nextStep: "Compare a second source.",
    tags: ["review", "video"], collectionIds: [collection.id]
  }, workspace, { ...fixed, id: "study-item-video" });
  workspace.items.push(item);
  const session = createStudySession({
    title: "First source review", studyDate: "2026-11-05", minutes: 15, itemId: item.id,
    collectionId: collection.id, evidence: "The recording shows the visible stage position at the selected timestamp.",
    interpretation: "One clip is not enough to establish a repeated style.", openQuestion: "Can another set confirm it?", nextStep: "Save a comparable bookmark."
  }, workspace, { ...fixed, id: "study-session-first" });
  workspace.sessions.push(session);
  return validateStudyWorkspace(workspace);
}

test("study timestamps parse and format MM:SS and HH:MM:SS safely", () => {
  assert.equal(parseStudyTimestamp("01:32"), 92);
  assert.equal(parseStudyTimestamp("00:01:32"), 92);
  assert.equal(formatStudyTimestamp(92), "01:32");
  assert.equal(formatStudyTimestamp(3723), "01:02:03");
  assert.equal(parseStudyTimestamp(""), null);
  assert.throws(() => parseStudyTimestamp("01:75"), /outside the supported range/);
  assert.throws(() => parseStudyTimestamp("javascript"), /MM:SS/);
});

test("collections, study items and sessions create with validated links", () => {
  const workspace = baseWorkspace();
  assert.equal(workspace.collections.length, 1);
  assert.equal(workspace.items[0].collectionIds[0], "collection-main");
  assert.equal(workspace.sessions[0].itemId, "study-item-video");
  assert.equal(workspace.sessions[0].collectionId, "collection-main");
  assert.throws(() => createStudyItem({ kind: "video", title: "Broken", collectionIds: ["missing-collection"] }, workspace), /not found/);
  assert.throws(() => createStudySession({ title: "Broken", studyDate: "2026-11-05", minutes: 5, itemId: "missing-item" }, workspace), /existing saved study item/);
});

test("validators reject unsafe URLs, invalid categories, IDs, dates and timestamps", () => {
  const workspace = baseWorkspace();
  assert.throws(() => validateStudyWorkspace({ ...workspace, items: [{ ...workspace.items[0], url: "javascript:alert(1)" }] }), /HTTPS/);
  assert.throws(() => validateStudyWorkspace({ ...workspace, items: [{ ...workspace.items[0], kind: "unknown" }] }), /unsupported type/);
  assert.throws(() => validateStudyWorkspace({ ...workspace, sessions: [{ ...workspace.sessions[0], studyDate: "2026-02-31" }] }), /invalid date/);
  assert.throws(() => validateStudyWorkspace({ ...workspace, items: [{ ...workspace.items[0], bookmarkSeconds: -1 }] }), /bookmark timestamp/);
  assert.throws(() => validateStudyWorkspace({ ...workspace, collections: [{ ...workspace.collections[0], id: "../bad" }] }), /valid record ID/);
  assert.throws(() => validateStudyWorkspace({ ...workspace, collections: [{ ...workspace.collections[0], id: "" }] }), /required/);
  assert.throws(() => validateStudyWorkspace({ ...workspace, items: [{ ...workspace.items[0], kind: "reference", bookmarkSeconds: 10 }] }), /only use a media timestamp/);
});

test("collection rename and archive update timestamps without losing memberships", () => {
  const workspace = baseWorkspace();
  const renamed = updateStudyCollection(workspace, "collection-main", { name: "Finals study", archived: true }, fixed);
  assert.equal(renamed.collections[0].name, "Finals study");
  assert.equal(renamed.collections[0].archived, true);
  assert.equal(renamed.items[0].collectionIds[0], "collection-main");
});

test("study item updates preserve record identity and validate changed collection links", () => {
  const workspace = baseWorkspace();
  const updated = updateStudyItem(workspace, "study-item-video", { observation: "Updated observation." }, fixed);
  assert.equal(updated.items[0].id, "study-item-video");
  assert.equal(updated.items[0].observation, "Updated observation.");
  assert.throws(() => updateStudyItem(workspace, "study-item-video", { collectionIds: ["not-present"] }, fixed), /no longer exists/);
});

test("deleting a collection or item safely removes links but preserves study-session notes", () => {
  const workspace = baseWorkspace();
  const noCollection = deleteStudyCollection(workspace, "collection-main");
  assert.equal(noCollection.items[0].collectionIds.length, 0);
  assert.equal(noCollection.sessions[0].collectionId, null);
  assert.equal(noCollection.sessions[0].evidence, workspace.sessions[0].evidence);
  const noItem = deleteStudyItem(workspace, "study-item-video");
  assert.equal(noItem.items.length, 0);
  assert.equal(noItem.sessions[0].itemId, null);
  assert.equal(noItem.sessions[0].interpretation, workspace.sessions[0].interpretation);
  assert.equal(deleteStudySession(workspace, "study-session-first").sessions.length, 0);
});

test("local storage round-trip is validated and malformed backups fail closed", () => {
  const storage = new MemoryStorage();
  const workspace = baseWorkspace();
  saveStudyWorkspace(storage, workspace);
  assert.deepEqual(loadStudyWorkspace(storage), workspace);
  storage.setItem(STUDY_WORKSPACE_STORAGE_KEY, "not json");
  assert.deepEqual(loadStudyWorkspace(storage), createEmptyStudyWorkspace());
  assert.throws(() => saveStudyWorkspace(null, workspace), /unavailable/);
});

test("search covers title, context, notes and tags with optional collection filters", () => {
  const workspace = baseWorkspace();
  assert.equal(searchStudyItems(workspace.items, "spacing").length, 1);
  assert.equal(searchStudyItems(workspace.items, "seasonal").length, 1);
  assert.equal(searchStudyItems(workspace.items, "review", "collection-main").length, 1);
  assert.equal(searchStudyItems(workspace.items, "review", "missing-collection").length, 0);
});

test("study workspace summary counts collections, bookmarks, sessions and study minutes", () => {
  const summary = getStudyWorkspaceSummary(baseWorkspace());
  assert.equal(summary.collections, 1);
  assert.equal(summary.items, 1);
  assert.equal(summary.videos, 1);
  assert.equal(summary.sessions, 1);
  assert.equal(summary.totalMinutes, 15);
});

test("study workspace pack export and import round-trip a linked workspace", () => {
  const pack = createStudyWorkspacePack(baseWorkspace(), { createdAt: "2026-11-05T09:00:00.000Z" });
  assert.equal(pack.format, STUDY_WORKSPACE_FORMAT);
  assert.equal(pack.formatVersion, STUDY_WORKSPACE_VERSION);
  assert.deepEqual(parseStudyWorkspacePack(JSON.stringify(pack)).workspace, baseWorkspace());
  assert.throws(() => parseStudyWorkspacePack("{}"), /Unrecognised/);
  assert.throws(() => parseStudyWorkspacePack("x".repeat(MAX_STUDY_WORKSPACE_BYTES + 1)), /1 MB/);
});

test("study workspace import skips identical records and rejects conflicting IDs", () => {
  const base = baseWorkspace();
  const duplicate = previewStudyWorkspaceImport(base, base);
  assert.equal(duplicate.duplicateCount, 3);
  assert.equal(duplicate.additionCount, 0);
  assert.equal(duplicate.canImport, false);

  const extra = createStudyCollection({ name: "Second collection" }, { ...fixed, id: "collection-second" });
  const incoming = { ...createEmptyStudyWorkspace(), collections: [extra] };
  const preview = previewStudyWorkspaceImport(base, incoming);
  assert.equal(preview.canImport, true);
  assert.equal(mergeStudyWorkspaceImport(base, incoming).workspace.collections.length, 2);

  const conflict = { ...createEmptyStudyWorkspace(), collections: [{ ...base.collections[0], name: "Different meaning" }] };
  assert.equal(previewStudyWorkspaceImport(base, conflict).conflicts.length, 1);
  assert.throws(() => mergeStudyWorkspaceImport(base, conflict), /Nothing was overwritten/);
});

// Keep imported workspace records independent of files and network downloads.
test("study workspace stores only metadata and reference URLs, not media payloads", () => {
  const workspace = baseWorkspace();
  assert.equal(Object.hasOwn(workspace.items[0], "fileBytes"), false);
  assert.equal(Object.hasOwn(workspace.items[0], "blob"), false);
  assert.equal(Object.hasOwn(workspace.items[0], "mediaData"), false);
});
