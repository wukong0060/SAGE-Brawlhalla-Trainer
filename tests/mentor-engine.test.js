// Replay Mentor engine (v9.1.0) — deterministic, evidence-cited reports that
// never leave the input-state boundary.
import test from "node:test";
import assert from "node:assert/strict";
import { buildMentorReport, MENTOR_REPORT_FORMAT, MENTOR_BOUNDARY } from "../src/mentor-engine.js";

const replay = {
  players: [
    { entityId: 1, name: "You", team: 1, heroIds: [3] },
    { entityId: 2, name: "Foe", team: 2, heroIds: [7] }
  ],
  metadata: { lengthMs: 1200 },
  inputs: {
    "1": [
      { timestampMs: 0, inputState: 0 }, { timestampMs: 100, inputState: 8 },
      { timestampMs: 250, inputState: 24 }, { timestampMs: 700, inputState: 16 },
      { timestampMs: 760, inputState: 0 }, { timestampMs: 1400, inputState: 0 }
    ],
    "2": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 180, inputState: 4 }]
  },
  deaths: [{ entityId: 1, timestampMs: 1000 }]
};

test("the report declares its format, boundary and participant", () => {
  const report = buildMentorReport(replay, 1);
  assert.equal(report.format, MENTOR_REPORT_FORMAT);
  assert.equal(report.participant.name, "You");
  assert.equal(report.participant.entityId, 1);
  assert.equal(report.boundary, MENTOR_BOUNDARY);
  assert.match(report.boundary, /input states/);
  assert.match(report.overview, /recorded input samples/);
});

test("every focus area cites recorded evidence and hands to a real workspace", () => {
  const report = buildMentorReport(replay, 1);
  assert.ok(report.focusAreas.length >= 1);
  for (const area of report.focusAreas) {
    assert.ok(area.body.length > 40);
    if (area.id !== "no-ko-data") {
      assert.ok(/\d/.test(area.body), `${area.id}: focus areas must cite counts`);
    }
    assert.ok(area.drill && typeof area.drill.view === "string");
  }
  for (const drill of report.drills) assert.ok(drill.label.length > 5);
});

test("KO windows appear in the citations with their recorded sample coverage", () => {
  const report = buildMentorReport(replay, 1);
  const koCitations = report.citations.filter((citation) => citation.kind === "ko-window");
  assert.equal(koCitations.length, 1);
  assert.equal(koCitations[0].timestampMs, 1000);
  assert.equal(koCitations[0].startMs, 0);
  assert.equal(koCitations[0].endMs, 1000);
  assert.equal(koCitations[0].sampleCount, 5);
  const koFocus = report.focusAreas.find((area) => area.id === "ko-1000");
  assert.ok(koFocus, "the KO window produces a review focus area");
});

test("reports are deterministic for the same replay and entity", () => {
  const first = buildMentorReport(replay, 1, { generatedAt: new Date("2026-11-13T00:00:00Z") });
  const second = buildMentorReport(replay, 1, { generatedAt: new Date("2026-11-13T00:00:00Z") });
  assert.deepEqual(first.strengths, second.strengths);
  assert.deepEqual(first.focusAreas, second.focusAreas);
  assert.deepEqual(first.citations, second.citations);
});

test("a replay without participants degrades honestly", () => {
  const report = buildMentorReport({ players: [], inputs: {}, deaths: [] }, null);
  assert.equal(report.participant, null);
  assert.match(report.overview, /No normalized replay loaded/);
  assert.deepEqual(report.strengths, []);
});

test("reports never claim positions, hitboxes, damage or reaction time", () => {
  const report = buildMentorReport(replay, 2);
  // The advisory content itself stays inside the boundary; the boundary
  // disclaimer necessarily names what is absent.
  const advisory = JSON.stringify({ overview: report.overview, strengths: report.strengths, focusAreas: report.focusAreas, drills: report.drills });
  for (const bannedTerm of [/hitbox/i, /\breaction time\b/i, /confirmed hit/i, /world position/i, /damage dealt/i]) {
    assert.doesNotMatch(advisory, bannedTerm);
  }
  assert.match(report.boundary, /hitboxes/);
});
