import test from "node:test";
import assert from "node:assert/strict";
import {
  MATCH_NOTEBOOK_FORMAT,
  addMatchAnnotation,
  compareMatchReports,
  createMatchNotebookPack,
  createMatchReport,
  deleteMatchReport,
  loadMatchReports,
  mergeMatchNotebookReports,
  normalizeMatchReport,
  parseMatchNotebookPack,
  previewMatchNotebookImport,
  saveMatchReports
} from "../src/match-notebook.js";

function sampleReplay() {
  return {
    source: { parser: "test parser", filename: "sample.replay", rawFormatVersion: 271, binaryParsedByForge: true },
    metadata: { lengthMs: 12000, resultEntryCount: 0 },
    summary: { playerCount: 2, inputCount: 6, deathCount: 1, resultEntryCount: 0 },
    integrity: { checksumValid: true },
    players: [
      { entityId: 1, name: "Player One", team: 0, inputCount: 3 },
      { entityId: 2, name: "Player Two", team: 1, inputCount: 3 }
    ],
    deaths: [{ entityId: 2, timestampMs: 8500 }],
    inputs: {
      "1": [
        { timestampMs: 0, inputState: 0 },
        { timestampMs: 100, inputState: 4 },
        { timestampMs: 200, inputState: 0 }
      ],
      "2": [
        { timestampMs: 0, inputState: 0 },
        { timestampMs: 110, inputState: 8 },
        { timestampMs: 220, inputState: 0 }
      ]
    }
  };
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); }
  };
}

test("creates a privacy-limited replay report with checksum and input evidence", () => {
  const report = createMatchReport(sampleReplay(), {
    entityId: 1,
    note: "Review neutral spacing later.",
    studyPlanId: "quick-observation",
    now: new Date("2026-11-04T10:00:00.000Z")
  });
  assert.equal(report.source.checksumState, "verified");
  assert.equal(report.summary.playerCount, 2);
  assert.equal(report.summary.durationMs, 12000);
  assert.equal(report.summary.koCount, 1);
  assert.equal(report.selectedPlayerName, "Player One");
  assert.equal(report.metrics.sampleCount, 3);
  assert.equal(report.note, "Review neutral spacing later.");
  assert.ok(!JSON.stringify(report).includes('"entityId"'));
  assert.ok(!JSON.stringify(report).includes('"playerId"'));
  assert.ok(!JSON.stringify(report).includes('"inputs"'));
});

test("adds timestamp annotations and rejects notes outside report duration", () => {
  const report = createMatchReport(sampleReplay(), { entityId: 1, now: new Date("2026-11-04T10:00:00.000Z") });
  const next = addMatchAnnotation([report], report.id, {
    timestampMs: 8500,
    type: "observation",
    text: "Check this moment against the video."
  }, new Date("2026-11-04T10:01:00.000Z"));
  assert.equal(next[0].annotations.length, 1);
  assert.equal(next[0].annotations[0].timestampMs, 8500);
  assert.throws(() => addMatchAnnotation(next, report.id, {
    timestampMs: 13000,
    type: "question",
    text: "Outside match"
  }), /inside the saved match duration/);
});

test("saves and loads reports through storage with malformed records ignored", () => {
  const storage = memoryStorage();
  const report = createMatchReport(sampleReplay());
  assert.equal(saveMatchReports([report], storage), true);
  assert.equal(loadMatchReports(storage).length, 1);
  storage.setItem("forge.match-notebook.v1", JSON.stringify([report, { invalid: true }]));
  assert.equal(loadMatchReports(storage).length, 1);
});

test("exports and parses a portable notebook backup", () => {
  const report = createMatchReport(sampleReplay());
  const pack = createMatchNotebookPack([report]);
  assert.equal(pack.format, MATCH_NOTEBOOK_FORMAT);
  assert.equal(parseMatchNotebookPack(JSON.stringify(pack)).length, 1);
  assert.throws(() => parseMatchNotebookPack(JSON.stringify({ ...pack, version: 99 })), /Unsupported notebook backup/);
  assert.throws(() => parseMatchNotebookPack("{"), /not valid JSON/);
});

test("notebook import ignores identical duplicates and blocks conflicting IDs", () => {
  const report = createMatchReport(sampleReplay());
  const same = normalizeMatchReport(report);
  assert.equal(previewMatchNotebookImport([report], [same]).duplicates.length, 1);
  const conflict = { ...same, title: "Different title" };
  assert.equal(previewMatchNotebookImport([report], [conflict]).conflicts.length, 1);
  assert.throws(() => mergeMatchNotebookReports([report], [conflict]), /Nothing was changed/);
  const added = createMatchReport(sampleReplay(), { now: new Date("2026-11-05T00:00:00.000Z") });
  assert.equal(mergeMatchNotebookReports([report], [added]).length, 2);
});

test("deletes one report without mutating the source array", () => {
  const a = createMatchReport(sampleReplay());
  const b = createMatchReport(sampleReplay(), { now: new Date("2026-11-05T00:00:00.000Z") });
  const source = [a, b];
  const next = deleteMatchReport(source, a.id);
  assert.equal(source.length, 2);
  assert.deepEqual(next.map((item) => item.id), [b.id]);
});

test("portable notebook export enforces its size limit", () => {
  const base = createMatchReport(sampleReplay(), { now: new Date("2026-11-04T10:00:00.000Z") });
  const reports = Array.from({ length: 20 }, (_, index) => ({
    ...base,
    id: `large-report-${index}`,
    annotations: Array.from({ length: 200 }, (_, noteIndex) => ({
      id: `note-${index}-${noteIndex}`,
      createdAt: "2026-11-04T10:00:00.000Z",
      timestampMs: 1000,
      type: "observation",
      text: "x".repeat(400)
    }))
  }));
  assert.throws(() => createMatchNotebookPack(reports), /exceeds the 1 MB portable export limit/);
});

test("normalization drops imported annotations beyond a known replay duration", () => {
  const report = createMatchReport(sampleReplay());
  const normalized = normalizeMatchReport({
    ...report,
    annotations: [{
      id: "out-of-range",
      createdAt: "2026-11-04T10:00:00.000Z",
      timestampMs: 13000,
      type: "observation",
      text: "This timestamp is outside the 12-second replay."
    }]
  });
  assert.equal(normalized.annotations.length, 0);
});


test("notebook import detects conflicting duplicate IDs inside the incoming pack", () => {
  const first = createMatchReport(sampleReplay(), { now: new Date("2026-11-04T10:00:00.000Z") });
  const sameIdConflict = { ...first, title: "Conflicting copy" };
  const preview = previewMatchNotebookImport([], [first, sameIdConflict]);
  assert.equal(preview.additions.length, 1);
  assert.equal(preview.conflicts.length, 1);
  assert.throws(() => mergeMatchNotebookReports([], [first, sameIdConflict]), /Nothing was changed/);
});


test("stores safe match context and compares reports without inventing an improvement score", () => {
  const firstReplay = sampleReplay();
  firstReplay.metadata.playlistId = 3;
  firstReplay.metadata.playlistName = "Ranked 1v1";
  firstReplay.metadata.levelId = 12;
  firstReplay.metadata.onlineGame = true;
  const first = createMatchReport(firstReplay, { entityId: 1, now: new Date("2026-11-04T10:00:00.000Z") });
  const secondReplay = sampleReplay();
  secondReplay.metadata.playlistId = 3;
  secondReplay.metadata.playlistName = "Ranked 1v1";
  secondReplay.metadata.levelId = 12;
  secondReplay.metadata.onlineGame = true;
  secondReplay.metadata.lengthMs = 15000;
  secondReplay.inputs["1"].push({ timestampMs: 300, inputState: 4 });
  secondReplay.players[0].inputCount = 4;
  const second = createMatchReport(secondReplay, { entityId: 1, now: new Date("2026-11-05T10:00:00.000Z") });

  assert.equal(first.matchContext.playlistName, "Ranked 1v1");
  assert.equal(first.matchContext.mapId, 12);
  const comparison = compareMatchReports(first, second, { sameParticipantConfirmed: true });
  assert.equal(comparison.sameParticipantConfirmed, true);
  assert.ok(comparison.metrics.some((item) => item.key === "inputSampleCount" && item.delta === 1));
  assert.equal(typeof comparison.interpretation, "string");
  assert.ok(!Object.hasOwn(comparison, "skillScore"));
  assert.throws(() => compareMatchReports(first, first), /two different match reports/);
});

test("comparison warns when context differs or participant identity is not confirmed", () => {
  const first = createMatchReport(sampleReplay(), { entityId: 1, now: new Date("2026-11-04T10:00:00.000Z") });
  const secondReplay = sampleReplay();
  secondReplay.players[0].name = "Renamed Player";
  secondReplay.source.rawFormatVersion = 270;
  secondReplay.metadata.playlistName = "Friendly 1v1";
  const second = createMatchReport(secondReplay, { entityId: 1, now: new Date("2026-11-05T10:00:00.000Z") });
  const comparison = compareMatchReports(first, second);
  assert.equal(comparison.sameParticipantConfirmed, false);
  assert.ok(comparison.warnings.length >= 3);
});

test("comparison shows all available input-state shares and does not convert missing fields into zero", () => {
  const base = createMatchReport(sampleReplay(), { entityId: 1, now: new Date("2026-11-04T10:00:00.000Z") });
  const partial = normalizeMatchReport({
    ...base,
    id: "partial-input-report",
    metrics: {
      ...base.metrics,
      sampleCount: 3,
      activeSamples: { jump: 1, moveLeft: 2 },
      activeSampleAvailability: undefined
    }
  });
  const complete = normalizeMatchReport({
    ...base,
    id: "complete-input-report",
    metrics: { ...base.metrics, sampleCount: 4, activeSamples: { ...base.metrics.activeSamples, jump: 2 } }
  });
  const comparison = compareMatchReports(partial, complete, { sameParticipantConfirmed: true });
  assert.equal(comparison.inputActivity.length, 8);
  assert.equal(comparison.inputActivity.find((item) => item.key === "lightAttack").left, null);
  assert.equal(comparison.inputActivity.find((item) => item.key === "jump").left, 33.3);
  assert.equal(comparison.inputActivity.find((item) => item.key === "moveLeft").left, 66.7);
  assert.equal(comparison.evidenceCoverage.left.availableInputFields, 2);
  assert.ok(comparison.contextComparison.some((item) => item.label === "Map ID"));
});

test("comparison calls missing mode/map data unknown and warns about unavailable context", () => {
  const left = createMatchReport(sampleReplay(), { entityId: 1, now: new Date("2026-11-04T10:00:00.000Z") });
  const rightReplay = sampleReplay();
  rightReplay.metadata.playlistName = "Ranked 1v1";
  rightReplay.metadata.playlistId = 3;
  rightReplay.metadata.levelId = 12;
  const right = createMatchReport(rightReplay, { entityId: 1, now: new Date("2026-11-05T10:00:00.000Z") });
  const comparison = compareMatchReports(left, right, { sameParticipantConfirmed: true });
  assert.ok(comparison.contextComparison.some((item) => item.label === "Map ID" && item.status === "unknown"));
  assert.ok(comparison.warnings.some((item) => /mode context is missing/i.test(item)));
  assert.ok(comparison.warnings.some((item) => /map context is missing/i.test(item)));
});
