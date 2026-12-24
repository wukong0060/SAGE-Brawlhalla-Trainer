import test from "node:test";
import assert from "node:assert/strict";
import {
  KNOWLEDGE_PACK_FORMAT, KNOWLEDGE_PACK_VERSION, MAX_KNOWLEDGE_PACK_BYTES,
  validateKnowledgeEntry, createKnowledgePack, parseKnowledgePack,
  previewKnowledgeImport, mergeKnowledgeEntries,
  loadCustomKnowledgeEntries, saveCustomKnowledgeEntries,
  loadKnowledgeReviewState, saveKnowledgeReviewState,
  getEditorialReviewStatus, getKnowledgeReviewQueue,
  markKnowledgeReviewed, flagKnowledgeForReview, getKnowledgeStudyPlanIds
} from "../src/knowledge-intelligence.js";
import { KNOWLEDGE_ENTRIES } from "../src/knowledge-base.js";

class MemoryStorage {
  #map = new Map();
  getItem(key) { return this.#map.get(key) ?? null; }
  setItem(key, value) { this.#map.set(key, String(value)); }
}

const sample = {
  id: "community-guide-test", category: "Practice & replay", title: "A small practice guide",
  summary: "An imported original note about reviewing a practice session.",
  facts: ["Record what you can observe directly.", "Keep uncertain interpretations separate from the source."],
  sourceTitle: "Example community reference", sourceUrl: "https://example.org/guide",
  sourceKind: "Community-maintained reference", checkedOn: "2026-11-04", reviewDays: 45,
  version: "General reference", relatedView: "pro", relatedLabel: "Open Study Room",
  tags: ["practice", "observation"], status: "User imported", confidence: "Unverified community reference"
};

test("knowledge pack export/import round-trips a validated, source-linked pack", () => {
  const pack = createKnowledgePack([sample], { createdAt: "2026-11-04T10:00:00.000Z" });
  assert.equal(pack.format, KNOWLEDGE_PACK_FORMAT);
  assert.equal(pack.formatVersion, KNOWLEDGE_PACK_VERSION);
  const parsed = parseKnowledgePack(JSON.stringify(pack));
  assert.deepEqual(parsed.entries, [validateKnowledgeEntry(sample)]);
});

test("knowledge pack validator rejects unknown formats, malformed records and unsafe URLs", () => {
  assert.throws(() => parseKnowledgePack("[]"), /Unrecognised/);
  assert.throws(() => validateKnowledgeEntry({ ...sample, sourceUrl: "javascript:alert(1)" }), /HTTPS/);
  assert.throws(() => validateKnowledgeEntry({ ...sample, id: "../path" }), /id/);
  assert.throws(() => validateKnowledgeEntry({ ...sample, checkedOn: "04-11-2026" }), /date/);
  assert.throws(() => validateKnowledgeEntry({ ...sample, checkedOn: "2026-02-31" }), /date/);
  assert.throws(() => validateKnowledgeEntry({ ...sample, facts: ["one"] }), /2–20 facts/);
  assert.throws(() => parseKnowledgePack("x".repeat(MAX_KNOWLEDGE_PACK_BYTES + 1)), /1 MB/);
});

test("knowledge import preview adds new IDs, ignores identical duplicates and blocks conflicting IDs", () => {
  const base = [validateKnowledgeEntry(sample)];
  const other = { ...sample, id: "second-entry" };
  const preview = previewKnowledgeImport(base, [sample, other]);
  assert.equal(preview.additions.length, 1);
  assert.equal(preview.duplicates.length, 1);
  assert.equal(preview.canImport, true);
  const conflict = previewKnowledgeImport(base, [{ ...sample, title: "Different title" }]);
  assert.equal(conflict.conflicts.length, 1);
  assert.equal(conflict.canImport, false);
  assert.throws(() => mergeKnowledgeEntries(base, [{ ...sample, title: "Different title" }]), /Import stopped/);
  assert.equal(mergeKnowledgeEntries(base, [other]).entries.length, 2);
});

test("custom knowledge entries persist locally and malformed records are ignored on load", () => {
  const storage = new MemoryStorage();
  const saved = saveCustomKnowledgeEntries(storage, [sample]);
  assert.equal(saved.length, 1);
  assert.equal(loadCustomKnowledgeEntries(storage)[0].id, sample.id);
  storage.setItem("forge.knowledge.custom.v1", JSON.stringify([sample, { id: "bad" }]));
  assert.equal(loadCustomKnowledgeEntries(storage).length, 1);
  assert.throws(() => saveCustomKnowledgeEntries(null, [sample]), /unavailable/);
});

test("editorial review queue includes overdue and manually flagged items", () => {
  const entry = { ...sample, checkedOn: "2026-01-01", reviewDays: 30 };
  const state = { version: 1, entries: {} };
  assert.equal(getKnowledgeReviewQueue([entry], state, "2026-11-04").length, 1);
  const flagged = flagKnowledgeForReview(state, entry.id, "Check the source redirect");
  const status = getEditorialReviewStatus(entry, flagged, "2026-11-04");
  assert.equal(status.pending, true);
  assert.equal(status.note, "Check the source redirect");
  assert.equal(getKnowledgeReviewQueue([entry], flagged, "2026-11-04").length, 1);
  const reviewed = markKnowledgeReviewed(flagged, entry.id, "Source opened and checked", "2026-11-04");
  assert.equal(getKnowledgeReviewQueue([entry], reviewed, "2026-11-04").length, 0);
  assert.equal(getEditorialReviewStatus(entry, reviewed, "2026-11-05").reviewedAt, "2026-11-04");
});

test("review state is stored locally with bounded notes", () => {
  const storage = new MemoryStorage();
  const next = markKnowledgeReviewed({ version: 1, entries: {} }, sample.id, "x".repeat(500), "2026-11-04");
  saveKnowledgeReviewState(storage, next);
  const loaded = loadKnowledgeReviewState(storage);
  assert.equal(loaded.entries[sample.id].note.length, 300);
  storage.setItem("forge.knowledge.review.v1", "not json");
  assert.deepEqual(loadKnowledgeReviewState(storage), { version: 1, entries: {} });
});

test("knowledge references connect to related general practice plans", () => {
  const replayEntry = KNOWLEDGE_ENTRIES.find((entry) => entry.id === "training-mode");
  const mapEntry = KNOWLEDGE_ENTRIES.find((entry) => entry.id === "maps");
  assert.ok(getKnowledgeStudyPlanIds(replayEntry).includes("quick-observation"));
  assert.ok(getKnowledgeStudyPlanIds(mapEntry).includes("stage-space-review"));
  assert.ok(getKnowledgeStudyPlanIds({ ...sample, tags: ["movement"] }).includes("movement-audit"));
});

test("all built-in knowledge records can be exported and safely re-imported as identical duplicates", () => {
  const pack = createKnowledgePack(KNOWLEDGE_ENTRIES);
  const parsed = parseKnowledgePack(JSON.stringify(pack));
  const preview = previewKnowledgeImport(KNOWLEDGE_ENTRIES, parsed.entries);
  assert.equal(parsed.entries.length, KNOWLEDGE_ENTRIES.length);
  assert.equal(preview.duplicates.length, KNOWLEDGE_ENTRIES.length);
  assert.equal(preview.additions.length, 0);
  assert.equal(preview.conflicts.length, 0);
});
