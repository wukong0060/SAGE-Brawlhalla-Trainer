import test from "node:test";
import assert from "node:assert/strict";
import {
  CROSS_MATCH_MIN_REPORTS,
  REPLAY_INTELLIGENCE_VERSION,
  buildCrossMatchTrends,
  buildKoContextExplorer,
  buildParticipantComparison,
  buildReplayIntelligenceSnapshot
} from "../src/replay-intelligence.js";
import { normalizeMatchReport } from "../src/match-notebook.js";

function replayFixture() {
  return {
    source: { rawFormatVersion: 271, binaryParsedByForge: true },
    integrity: { checksumValid: true },
    metadata: { lengthMs: 10000 },
    summary: { playerCount: 2, inputCount: 12, deathCount: 1 },
    players: [
      { entityId: 1, name: "Player One", team: 0, inputCount: 6 },
      { entityId: 2, name: "Player Two", team: 1, inputCount: 6 }
    ],
    inputs: {
      "1": [
        { timestampMs: 0, inputState: 0 },
        { timestampMs: 100, inputState: 4 },
        { timestampMs: 400, inputState: 16 },
        { timestampMs: 800, inputState: 0 },
        { timestampMs: 5200, inputState: 256 },
        { timestampMs: 7000, inputState: 0 }
      ],
      "2": [
        { timestampMs: 0, inputState: 0 },
        { timestampMs: 200, inputState: 8 },
        { timestampMs: 450, inputState: 128 },
        { timestampMs: 900, inputState: 0 },
        { timestampMs: 5100, inputState: 16 },
        { timestampMs: 7300, inputState: 0 }
      ]
    },
    deaths: [{ entityId: 2, timestampMs: 5000 }]
  };
}

function report(id, at, overrides = {}) {
  return normalizeMatchReport({
    id,
    createdAt: at,
    title: `Match ${id}`,
    source: { kind: "native-binary", fileName: `${id}.replay`, formatVersion: 271, checksumState: "verified" },
    summary: { durationMs: 60000, playerCount: 2, inputCount: 100, koCount: 2, resultEntryCount: 0, selectedPlayerKoCount: 1 },
    matchContext: { playlistId: 3, playlistName: "Ranked 1v1", mapId: 5, onlineGame: true },
    players: [{ name: "Player One", team: 0, inputCount: 50, selected: true }, { name: "Player Two", team: 1, inputCount: 50, selected: false }],
    selectedPlayerName: "Player One",
    focus: "Replay observation",
    studyPlanId: "quick-observation",
    metrics: {
      sampleCount: 50,
      medianIntervalMs: 100 + Number(id.slice(-1) || 0) * 10,
      p90IntervalMs: 250,
      fullStateChanges: 40,
      directionalChanges: 20,
      directionalSamples: { left: 15, right: 20, neutral: 12, both: 3 },
      activeSamples: { lightAttack: 2, heavyAttack: 1, dodgeDash: 5, jump: 8, moveLeft: 15, moveRight: 20, drop: 2, pickupThrow: 1 },
      risingEdges: { jump: 4, dodgeDash: 2 }
    },
    events: [{ kind: "ko", timestampMs: 12000, label: "KO · Player One" }],
    annotations: [],
    ...overrides
  });
}

test("participant comparison reports recorded input shares and event counts without grading players", () => {
  const comparison = buildParticipantComparison(replayFixture());
  assert.equal(comparison.length, 2);
  assert.equal(comparison[0].name, "Player One");
  assert.equal(comparison[0].sampleCount, 6);
  assert.equal(comparison[0].directionSamples.left, 1);
  assert.equal(comparison[1].recordedKoCount, 1);
  assert.equal(comparison[0].inputActivity.jump.percent, 16.666666666666664);
  assert.match(comparison[0].evidence, /Recorded input-state samples/);
  assert.equal(Object.hasOwn(comparison[0], "skillScore"), false);
});

test("KO context explorer builds bounded before and after windows for each participant", () => {
  const contexts = buildKoContextExplorer(replayFixture(), { beforeMs: 3000, afterMs: 2000 });
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].victimName, "Player Two");
  assert.equal(contexts[0].startMs, 2000);
  assert.equal(contexts[0].endMs, 7000);
  assert.equal(contexts[0].participantWindows.length, 2);
  assert.equal(contexts[0].participantWindows[1].isRecordedVictim, true);
  assert.match(contexts[0].evidence, /does not establish why/);
});

test("KO context window options are clamped and event output is bounded", () => {
  const replay = replayFixture();
  replay.deaths = Array.from({ length: 60 }, (_, index) => ({ entityId: 1, timestampMs: index * 100 }));
  const contexts = buildKoContextExplorer(replay, { beforeMs: 999999, afterMs: 999999, limit: 55 });
  assert.equal(contexts.length, 50);
  assert.ok(contexts.every((item) => item.beforeMs <= 15000 && item.afterMs <= 10000));
});

test("Replay Intelligence snapshot combines participant, timeline and KO context records", () => {
  const result = buildReplayIntelligenceSnapshot(replayFixture(), 1);
  assert.equal(result.version, REPLAY_INTELLIGENCE_VERSION);
  assert.equal(result.participantCount, 2);
  assert.equal(result.inputSampleCount, 12);
  assert.equal(result.koEventCount, 1);
  assert.equal(result.selectedParticipant.entityId, 1);
  assert.ok(result.events.length > 0);
  assert.ok(result.limitations.length >= 3);
});

test("cross-match analysis requires three reports and explicit same-participant confirmation", () => {
  const reports = [report("m1", "2026-11-01T10:00:00.000Z"), report("m2", "2026-11-02T10:00:00.000Z"), report("m3", "2026-11-03T10:00:00.000Z")];
  assert.throws(() => buildCrossMatchTrends(reports, ["m1", "m2"], { sameParticipantConfirmed: true }), /at least 3/);
  assert.throws(() => buildCrossMatchTrends(reports, ["m1", "m2", "m3"], { sameParticipantConfirmed: false }), /Confirm that the selected report uses the same participant/);
  const result = buildCrossMatchTrends(reports, ["m1", "m2", "m3"], { sameParticipantConfirmed: true });
  assert.equal(result.matchesAnalysed, 3);
  assert.equal(result.participantConfirmed, true);
  assert.equal(result.metrics.find((item) => item.key === "medianIntervalMs").availableMatches, 3);
  assert.equal(result.inputActivity.find((item) => item.key === "jump").availableMatches, 3);
  assert.equal(result.inputActivity.find((item) => item.key === "jump").averageActiveShare, 16);
  assert.match(result.interpretation, /not a skill score/);
});

test("cross-match analysis warns on context or participant label differences", () => {
  const reports = [
    report("m1", "2026-11-01T10:00:00.000Z"),
    report("m2", "2026-11-02T10:00:00.000Z", { selectedPlayerName: "Player Alias" }),
    report("m3", "2026-11-03T10:00:00.000Z", { matchContext: { playlistId: 4, playlistName: "Friendly 1v1", mapId: 8, onlineGame: true }, source: { kind: "native-binary", formatVersion: 270, checksumState: "verified" } })
  ];
  const result = buildCrossMatchTrends(reports, ["m1", "m2", "m3"], { sameParticipantConfirmed: true });
  assert.ok(result.warnings.some((item) => item.includes("display names differ")));
  assert.ok(result.warnings.some((item) => item.includes("different playlist")));
  assert.ok(result.warnings.some((item) => item.includes("different map")));
  assert.ok(result.warnings.some((item) => item.includes("different replay format")));
});

test("cross-match activity preserves missing legacy fields as unavailable", () => {
  const legacy = report("m1", "2026-11-01T10:00:00.000Z", { metrics: { sampleCount: 50, activeSamples: { jump: 7, dodgeDash: 3 }, directionalSamples: { left: 2, right: 3, neutral: 2, both: 0 } } });
  const reports = [legacy, report("m2", "2026-11-02T10:00:00.000Z"), report("m3", "2026-11-03T10:00:00.000Z")];
  const result = buildCrossMatchTrends(reports, ["m1", "m2", "m3"], { sameParticipantConfirmed: true });
  assert.equal(result.inputActivity.find((item) => item.key === "lightAttack").availableMatches, 2);
  assert.equal(result.inputActivity.find((item) => item.key === "jump").availableMatches, 3);
});

test("cross-match analysis caps selected reports and ignores unknown report IDs", () => {
  const reports = Array.from({ length: 35 }, (_, index) => report(`m${index}`, new Date(Date.UTC(2026, 10, 1 + index)).toISOString()));
  assert.throws(() => buildCrossMatchTrends(reports, reports.map((item) => item.id), { sameParticipantConfirmed: true }), /no more than 30/);
  const result = buildCrossMatchTrends(reports, [...reports.slice(0, 2).map((item) => item.id), "missing", ...reports.slice(2, 3).map((item) => item.id)], { sameParticipantConfirmed: true });
  assert.equal(result.matchesAnalysed, CROSS_MATCH_MIN_REPORTS);
});
