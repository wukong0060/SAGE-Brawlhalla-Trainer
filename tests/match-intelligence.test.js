import test from "node:test";
import assert from "node:assert/strict";
import {
  MATCH_INTELLIGENCE_FORMAT,
  MATCH_INTELLIGENCE_STORAGE_KEY,
  addTendencyEvidence,
  buildMatchReviewTimeline,
  buildOpponentReviewSummary,
  createEmptyMatchIntelligenceStore,
  createMatchIntelligencePack,
  createOpponentProfile,
  createTendencyObservation,
  deleteTendencyObservation,
  loadMatchIntelligenceStore,
  mergeMatchIntelligenceImport,
  normalizeMatchIntelligenceStore,
  parseMatchIntelligencePack,
  previewMatchIntelligenceImport,
  saveMatchIntelligenceStore,
  setTendencyStatus
} from "../src/match-intelligence.js";

const dateA = new Date("2026-11-01T10:00:00.000Z");
function sampleReports() {
  return [
    { id: "report-a", title: "Match A", createdAt: "2026-11-01T10:00:00.000Z", summary: { durationMs: 60000 }, events: [{ kind: "ko", timestampMs: 25000, label: "KO · Player A" }], annotations: [{ id: "note-a", createdAt: "2026-11-01T10:01:00.000Z", timestampMs: 12500, type: "observation", text: "Visible moment" }] },
    { id: "report-b", title: "Match B", createdAt: "2026-11-02T10:00:00.000Z", summary: { durationMs: 90000 }, events: [], annotations: [{ id: "note-b", createdAt: "2026-11-02T10:01:00.000Z", timestampMs: 5000, type: "question", text: "Check the next replay" }] },
    { id: "report-c", title: "Match C", createdAt: "2026-11-03T10:00:00.000Z", summary: { durationMs: 45000 }, events: [], annotations: [] }
  ];
}
function createSeed() {
  const profile = createOpponentProfile(createEmptyMatchIntelligenceStore(), { label: "Opponent A" }, dateA);
  return { store: profile.store, opponent: profile.opponent };
}
function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

test("creates pseudonymous opponent labels and reuses an existing label case-insensitively", () => {
  const first = createOpponentProfile(createEmptyMatchIntelligenceStore(), { label: "Opponent A" }, dateA);
  const second = createOpponentProfile(first.store, { label: "opponent a" }, dateA);
  assert.equal(second.opponent.id, first.opponent.id);
  assert.equal(second.store.opponents.length, 1);
  assert.throws(() => createOpponentProfile(second.store, { label: "   " }), /short opponent label/);
});

test("creates observations only when a saved Match Vault report and in-range timestamp are supplied", () => {
  const { store, opponent } = createSeed();
  const reports = sampleReports();
  const next = createTendencyObservation(store, {
    opponentId: opponent.id,
    category: "tempo",
    statement: "The opponent changes pace after losing the first exchange.",
    context: "Observed in ranked review",
    confidence: "medium",
    reportId: "report-a",
    timestampMs: 20000,
    evidenceNote: "Compare the following sequence",
    referenceUrl: "https://example.com/match-video"
  }, reports, dateA);
  assert.equal(next.observations.length, 1);
  assert.equal(next.observations[0].status, "hypothesis");
  assert.equal(next.observations[0].evidence[0].reportId, "report-a");
  assert.equal(next.observations[0].referenceUrl, "https://example.com/match-video");
  assert.throws(() => createTendencyObservation(store, { opponentId: opponent.id, statement: "Missing source", reportId: "not-saved", timestampMs: 0 }, reports), /saved Match Vault report/);
  assert.throws(() => createTendencyObservation(store, { opponentId: opponent.id, statement: "Outside duration", reportId: "report-a", timestampMs: 70000 }, reports), /inside the selected match duration/);
});

test("requires support from two separate matches before an observation can be marked repeated", () => {
  const { store, opponent } = createSeed();
  const reports = sampleReports();
  let next = createTendencyObservation(store, {
    opponentId: opponent.id, category: "space", statement: "Often holds the far side of the stage.",
    reportId: "report-a", timestampMs: 12000
  }, reports, dateA);
  const observationId = next.observations[0].id;
  assert.throws(() => setTendencyStatus(next, observationId, "repeated"), /at least two different saved matches/);
  next = addTendencyEvidence(next, observationId, { kind: "support", reportId: "report-b", timestampMs: 18000, note: "Second match" }, reports, new Date("2026-11-02T10:00:00.000Z"));
  next = setTendencyStatus(next, observationId, "repeated", new Date("2026-11-02T10:05:00.000Z"));
  assert.equal(next.observations[0].status, "repeated");
  next = addTendencyEvidence(next, observationId, { kind: "counterexample", reportId: "report-c", timestampMs: 22000, note: "Different choice in this match" }, reports, new Date("2026-11-03T10:00:00.000Z"));
  assert.equal(next.observations[0].status, "hypothesis", "new evidence reopens the review state");
  next = setTendencyStatus(next, observationId, "challenged");
  assert.equal(next.observations[0].status, "challenged");
});

test("rejects duplicate evidence links and evidence timestamps outside the source report", () => {
  const { store, opponent } = createSeed();
  const reports = sampleReports();
  const next = createTendencyObservation(store, { opponentId: opponent.id, statement: "A repeated choice", reportId: "report-a", timestampMs: 3000 }, reports, dateA);
  const id = next.observations[0].id;
  assert.throws(() => addTendencyEvidence(next, id, { kind: "support", reportId: "report-a", timestampMs: 3000 }, reports), /already linked/);
  assert.throws(() => addTendencyEvidence(next, id, { kind: "support", reportId: "report-b", timestampMs: 100000 }, reports), /inside the selected match duration/);
});

test("companion reference URLs are restricted to HTTPS and never preserve executable schemes", () => {
  const { store, opponent } = createSeed();
  const created = createTendencyObservation(store, {
    opponentId: opponent.id, statement: "Video-linked observation", reportId: "report-a", timestampMs: 1000,
    referenceUrl: "javascript:alert(1)"
  }, sampleReports(), dateA);
  assert.equal(created.observations[0].referenceUrl, "");
  const secure = createTendencyObservation(store, {
    opponentId: opponent.id, statement: "Secure reference", reportId: "report-a", timestampMs: 1100,
    referenceUrl: "https://example.com/review"
  }, sampleReports(), dateA);
  assert.equal(secure.observations[0].referenceUrl, "https://example.com/review");
});

test("normalization downgrades imported repeated/challenged statuses when supporting evidence is absent", () => {
  const { store, opponent } = createSeed();
  const next = createTendencyObservation(store, { opponentId: opponent.id, statement: "One sample only", reportId: "report-a", timestampMs: 1000 }, sampleReports(), dateA);
  const normalized = normalizeMatchIntelligenceStore({
    ...next,
    observations: [{ ...next.observations[0], status: "repeated" }]
  });
  assert.equal(normalized.observations[0].status, "hypothesis");
});

test("builds a unified review timeline from recorded KO markers and user-authored annotations", () => {
  const timeline = buildMatchReviewTimeline(sampleReports());
  assert.equal(timeline.length, 3);
  assert.deepEqual(timeline.map((item) => item.timestampMs), [5000, 12500, 25000]);
  assert.ok(timeline.some((item) => item.kind === "recorded-ko" && item.evidence === "Recorded replay marker"));
  assert.ok(timeline.some((item) => item.kind === "user-observation"));
  assert.ok(timeline.some((item) => item.kind === "user-question"));
  assert.equal(buildMatchReviewTimeline(sampleReports(), { limit: 1 }).length, 1);
});

test("summarizes missing report links without treating them as valid evidence", () => {
  const { store, opponent } = createSeed();
  const linked = createTendencyObservation(store, { opponentId: opponent.id, statement: "One observation", reportId: "report-a", timestampMs: 1000 }, sampleReports(), dateA);
  const summary = buildOpponentReviewSummary(linked, sampleReports());
  assert.equal(summary.opponentCount, 1);
  assert.equal(summary.observationCount, 1);
  assert.equal(summary.linkedEvidenceCount, 1);
  assert.equal(summary.missingEvidenceCount, 0);
  const missing = buildOpponentReviewSummary(linked, []);
  assert.equal(missing.missingEvidenceCount, 1);
  assert.match(missing.interpretation, /does not automatically detect/);
});

test("exports, parses and merges portable backups with duplicate and conflict protection", () => {
  const { store, opponent } = createSeed();
  const seeded = createTendencyObservation(store, { opponentId: opponent.id, statement: "Pace changes between rounds", reportId: "report-a", timestampMs: 1000 }, sampleReports(), dateA);
  const pack = createMatchIntelligencePack(seeded, { now: dateA });
  assert.equal(pack.format, MATCH_INTELLIGENCE_FORMAT);
  const parsed = parseMatchIntelligencePack(JSON.stringify(pack));
  assert.equal(parsed.observations.length, 1);
  const preview = previewMatchIntelligenceImport(seeded, parsed);
  assert.equal(preview.duplicates.observations.length, 1);
  const added = createOpponentProfile(createEmptyMatchIntelligenceStore(), { label: "Opponent B" }, new Date("2026-11-02T10:00:00.000Z"));
  const merged = mergeMatchIntelligenceImport(seeded, added.store);
  assert.equal(merged.opponents.length, 2);
  const conflict = { ...parsed, observations: [{ ...parsed.observations[0], statement: "Conflicting duplicate" }] };
  assert.equal(previewMatchIntelligenceImport(seeded, conflict).conflicts.length, 1);
  assert.throws(() => mergeMatchIntelligenceImport(seeded, conflict), /Nothing was changed/);
  assert.throws(() => parseMatchIntelligencePack("{"), /not valid JSON/);
  assert.throws(() => parseMatchIntelligencePack(JSON.stringify({ format: MATCH_INTELLIGENCE_FORMAT, version: 9, store: {} })), /Unsupported/);
});

test("persists the opponent notebook locally and deletes observations without deleting Match Vault reports", () => {
  const { store, opponent } = createSeed();
  const seeded = createTendencyObservation(store, { opponentId: opponent.id, statement: "Review this pattern", reportId: "report-a", timestampMs: 1000 }, sampleReports(), dateA);
  const storage = memoryStorage();
  assert.equal(saveMatchIntelligenceStore(seeded, storage), true);
  assert.equal(loadMatchIntelligenceStore(storage).observations.length, 1);
  assert.ok(storage.getItem(MATCH_INTELLIGENCE_STORAGE_KEY));
  const deleted = deleteTendencyObservation(seeded, seeded.observations[0].id);
  assert.equal(deleted.observations.length, 0);
  assert.equal(seeded.observations.length, 1);
});
