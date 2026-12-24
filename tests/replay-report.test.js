import test from "node:test";
import assert from "node:assert/strict";
import { buildReplayDiagnostics } from "../src/replay-diagnostics.js";
import { buildReplayReviewReport, renderReplayReviewReportText, REPLAY_REPORT_FORMAT } from "../src/replay-report.js";

function diagnostics() {
  return buildReplayDiagnostics({
    metadata: { lengthMs: 542132 },
    source: { binaryParsedByForge: true, rawFormatVersion: 271, filename: "match.replay" },
    integrity: { checksumValid: true },
    summary: { playerCount: 2, inputCount: 4, deathCount: 1, resultEntryCount: 0 },
    players: [
      { entityId: 1, name: "G1izzy", team: 0, heroIds: [] },
      { entityId: 2, name: "nerfed wukong", team: 1, heroIds: [] }
    ],
    inputs: {
      "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 4304, inputState: 8 }],
      "2": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 4304, inputState: 16 }]
    },
    deaths: [{ entityId: 2, timestampMs: 50000 }],
    warnings: []
  });
}

const base = { replayId: "sha:abc" };

test("review report combines import facts, annotations and clips with boundaries", () => {
  const report = buildReplayReviewReport({
    diagnostics: diagnostics(),
    reviewPositionMs: 4304,
    note: "Focus on the opening dash dance.",
    annotations: [
      { timestampMs: 4304, tag: "observation", note: "Both players pressed a control on the same sample." },
      { timestampMs: 30000, tag: "mistake", note: "Late dodge." }
    ],
    clips: [{ label: "Opening", startMs: 0, endMs: 8000, note: "Neutral start" }]
  }, { now: new Date("2026-11-07T00:00:00Z") });
  assert.equal(report.format, REPLAY_REPORT_FORMAT);
  assert.equal(report.version, 1);
  assert.equal(report.replay.formatVersion, 271);
  assert.equal(report.replay.checksumValid, true);
  assert.equal(report.replay.participantCount, 2);
  assert.equal(report.reviewPositionMs, 4304);
  assert.equal(report.annotationCount, 2);
  assert.equal(report.clipCount, 1);
  assert.equal(report.authorNote, "Focus on the opening dash dance.");
  assert.ok(report.boundaries.some((line) => line.includes("user-authored observations")));
});

test("a report can be built from import facts alone", () => {
  const report = buildReplayReviewReport({ diagnostics: diagnostics() });
  assert.equal(report.annotationCount, 0);
  assert.equal(report.clipCount, 0);
  assert.equal(report.authorNote, "");
  assert.equal(report.reviewPositionMs, null);
});

test("reports require diagnostics and clamp overlong notes", () => {
  assert.throws(() => buildReplayReviewReport({}), /import diagnostics/);
  assert.throws(() => buildReplayReviewReport({ diagnostics: { nope: true } }), /import diagnostics/);
  const report = buildReplayReviewReport({ diagnostics: diagnostics(), note: "x".repeat(2000) });
  assert.equal(report.authorNote.length, 600);
});

test("text rendering is complete, ordered and honest", () => {
  const diag = diagnostics();
  diag.warnings = ["Test warning."];
  const report = buildReplayReviewReport({
    diagnostics: diag,
    reviewPositionMs: 4304,
    note: "Review note text.",
    annotations: [{ timestampMs: 4304, tag: "observation", note: "Same-sample inputs." }],
    clips: [{ label: "Opening", startMs: 0, endMs: 8000, note: "Neutral" }]
  });
  const text = renderReplayReviewReportText(report);
  assert.match(text, /SAGE FORGE — Replay Review Report/);
  assert.match(text, /native binary · format 271/);
  assert.match(text, /Checksum: valid/);
  assert.match(text, /Duration: declared 09:02\.132 · viewer covers 09:02\.132/);
  assert.match(text, /Participants: 2 · Input samples: 4 · KO markers: 1/);
  assert.match(text, /Saved at review time: 00:04\.304/);
  assert.match(text, /Review note\n  Review note text\./);
  assert.match(text, /\[00:04\.304\] observation: Same-sample inputs\./);
  assert.match(text, /\[00:00\.000 → 00:08\.000\] Opening — Neutral/);
  assert.match(text, /Import warnings\n  - Test warning\./);
  assert.match(text, /no positions, hitboxes, damage or intent/);
  assert.throws(() => renderReplayReviewReportText(null), /built report/);
});

test("clock formatting keeps sub-second precision", () => {
  const report = buildReplayReviewReport({ diagnostics: diagnostics(), reviewPositionMs: 3599999 });
  const text = renderReplayReviewReportText(report);
  assert.match(text, /Saved at review time: 59:59\.999/);
});
