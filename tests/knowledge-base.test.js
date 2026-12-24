import test from "node:test";
import assert from "node:assert/strict";
import {
  KNOWLEDGE_ENTRIES,
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_REVIEWED_ON,
  KNOWLEDGE_STATS,
  searchKnowledge,
  getKnowledgeEntry,
  getKnowledgeFreshness
} from "../src/knowledge-base.js";

test("knowledge base has unique, source-linked reference records", () => {
  assert.equal(KNOWLEDGE_ENTRIES.length, 27);
  assert.equal(new Set(KNOWLEDGE_ENTRIES.map((entry) => entry.id)).size, KNOWLEDGE_ENTRIES.length);
  assert.equal(KNOWLEDGE_CATEGORIES.length, 8);
  assert.equal(KNOWLEDGE_STATS.entries, 27);
  assert.equal(KNOWLEDGE_STATS.categories, 8);
  for (const entry of KNOWLEDGE_ENTRIES) {
    assert.ok(entry.title.length >= 4);
    assert.ok(entry.summary.length >= 20);
    assert.ok(entry.facts.length >= 2);
    assert.ok(entry.facts.every((fact) => typeof fact === "string" && fact.length > 10));
    assert.match(entry.sourceUrl, /^https:\/\//);
    assert.doesNotMatch(entry.sourceUrl, /weapon|combo|signature|attack/i);
    assert.ok(entry.sourceTitle.length > 5);
    assert.equal(entry.checkedOn, KNOWLEDGE_REVIEWED_ON);
    assert.ok(Number.isInteger(entry.reviewDays) && entry.reviewDays >= 1);
    assert.ok(entry.version.length > 3);
    assert.ok(entry.relatedView.length > 1);
    assert.ok(Array.isArray(entry.tags));
    assert.ok(entry.confidence.length > 2);
    assert.ok(entry.status.length > 2);
  }
});

test("knowledge search handles title, facts and category filters", () => {
  assert.equal(searchKnowledge("placement matches", "Ranked & competitive").length, 1);
  assert.equal(searchKnowledge("placement matches", "Customization").length, 0);
  assert.equal(searchKnowledge("nothing matches this phrase").length, 0);
  assert.equal(searchKnowledge("Bödvar").length, 1);
  assert.equal(searchKnowledge("asgard").length >= 2, true);
  assert.equal(searchKnowledge("console", "Platforms & community").length >= 1, true);
  assert.equal(searchKnowledge("Elysium", "Modes & maps").length, 0);
  assert.equal(searchKnowledge("", "All").length, KNOWLEDGE_ENTRIES.length);
});

test("encyclopedia expansion includes maps, modes, story profiles, events and platform records", () => {
  for (const id of ["map-catalog", "map-sets", "custom-online", "offline-play-areas", "bödvar-profile", "brynn-profile", "orion-profile", "ulgrim-profile", "kor-profile", "sir-roland-profile", "event-center", "cross-platform-play"]) {
    assert.ok(getKnowledgeEntry(id), `Missing encyclopedia record: ${id}`);
  }
});

test("story-only Legend profiles do not expose gameplay loadouts or move instructions", () => {
  const profiles = KNOWLEDGE_ENTRIES.filter((entry) => entry.id.endsWith("-profile"));
  assert.equal(profiles.length, 6);
  const content = profiles.flatMap((entry) => [entry.summary, ...entry.facts]).join(" ").toLowerCase();
  for (const term of ["combo route", "signature move", "frame data", "loadout", "weapon pairing"]) {
    assert.equal(content.includes(term), false, `Unexpected combat-specific content: ${term}`);
  }
});

test("knowledge retrieval returns a defensive copy", () => {
  const entry = getKnowledgeEntry("training-mode");
  assert.ok(entry);
  entry.facts.pop();
  assert.equal(getKnowledgeEntry("training-mode").facts.length, 3);
  assert.equal(getKnowledgeEntry("missing-entry"), null);
});

test("freshness labels remain current within the review window and stale after it", () => {
  const entry = getKnowledgeEntry("ranked");
  const current = getKnowledgeFreshness(entry, new Date("2026-11-10T12:00:00Z"));
  const stale = getKnowledgeFreshness(entry, new Date("2026-11-12T12:00:00Z"));
  assert.equal(current.reviewDue, false);
  assert.equal(current.label, "Reviewed");
  assert.equal(stale.reviewDue, true);
  assert.equal(stale.label, "Review due");
});

test("knowledge summaries exclude weapon-specific instructions and move-data tables", () => {
  const text = KNOWLEDGE_ENTRIES.flatMap((entry) => [entry.title, entry.summary, ...entry.facts]).join(" ").toLowerCase();
  for (const restrictedTerm of ["combo route", "signature move", "weapon frame", "weapon-specific move", "weapon move list"]) {
    assert.equal(text.includes(restrictedTerm), false, `Unexpected restricted content: ${restrictedTerm}`);
  }
});
