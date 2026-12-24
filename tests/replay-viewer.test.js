import test from "node:test";
import assert from "node:assert/strict";
import { buildReplayViewerSnapshot, findAdjacentReplayMoment, getReplayViewerDurationMs } from "../src/replay-viewer.js";

const replay = {
  players: [
    { entityId: 1, name: "A", team: 1, heroIds: [3] },
    { entityId: 2, name: "B", team: 2, heroIds: [7] }
  ],
  metadata: { lengthMs: 1000 },
  inputs: {
    "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 100, inputState: 8 }, { timestampMs: 250, inputState: 16 }],
    "2": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 180, inputState: 4 }]
  },
  deaths: [{ entityId: 2, timestampMs: 300 }]
};

test("builds an accurate participant snapshot at a selected replay timestamp", () => {
  const snapshot = buildReplayViewerSnapshot(replay, 200);
  assert.equal(snapshot.positionMs, 200);
  assert.equal(snapshot.durationMs, 1000);
  assert.equal(snapshot.totalInputSamples, 5);
  assert.equal(snapshot.koCount, 1);
  assert.equal(snapshot.players[0].sampleIndex, 2);
  assert.equal(snapshot.players[0].sampleTimestampMs, 100);
  assert.equal(snapshot.players[0].inputStateHex, "0x0008");
  assert.equal(snapshot.players[0].flags.moveRight, true);
  assert.equal(snapshot.players[0].flags.jump, false);
  assert.equal(snapshot.players[1].flags.moveLeft, true);
});

test("extends the viewer range to include input samples beyond declared match duration", () => {
  const longer = { ...replay, inputs: { "1": [{ timestampMs: 1300, inputState: 0 }] } };
  assert.equal(getReplayViewerDurationMs(longer), 1300);
  const snapshot = buildReplayViewerSnapshot(longer, 1300);
  assert.equal(snapshot.positionMs, 1300);
  assert.equal(snapshot.players[0].sampleTimestampMs, 1300);
});

test("moves to the previous and next distinct input or KO moment", () => {
  assert.equal(findAdjacentReplayMoment(replay, 100, 1), 180);
  assert.equal(findAdjacentReplayMoment(replay, 200, 1), 250);
  assert.equal(findAdjacentReplayMoment(replay, 250, 1), 300);
  assert.equal(findAdjacentReplayMoment(replay, 250, -1), 180);
  assert.equal(findAdjacentReplayMoment(replay, 0, -1), null);
  assert.equal(findAdjacentReplayMoment(replay, 1000, 1), null);
});

test("indexes unsorted and malformed records once without exposing invalid samples", () => {
  const messy = {
    players: [{ entityId: 3, name: "C", team: null, heroIds: [] }],
    metadata: { lengthMs: 0 },
    deaths: [{ entityId: 3, timestampMs: 90 }, { entityId: 3, timestampMs: -1 }],
    inputs: { "3": [
      { timestampMs: 120, inputState: 8 },
      { timestampMs: 40, inputState: 4 },
      { timestampMs: -4, inputState: 1 },
      { timestampMs: 60, inputState: 0x4000 }
    ] }
  };
  assert.equal(getReplayViewerDurationMs(messy), 120);
  const snapshot = buildReplayViewerSnapshot(messy, 80);
  assert.equal(snapshot.totalInputSamples, 2);
  assert.equal(snapshot.players[0].sampleTimestampMs, 40);
  assert.equal(findAdjacentReplayMoment(messy, 40, 1), 90);
  assert.equal(findAdjacentReplayMoment(messy, 90, -1), 40);
});

test("handles missing participant input streams without inventing zero samples", () => {
  const noInputs = { players: [{ entityId: 9, name: "No data", team: null }], metadata: { lengthMs: 800 }, deaths: [], inputs: {} };
  const snapshot = buildReplayViewerSnapshot(noInputs, 500);
  assert.equal(snapshot.totalInputSamples, 0);
  assert.equal(snapshot.players[0].sampleCount, 0);
  assert.equal(snapshot.players[0].inputState, null);
  assert.equal(snapshot.players[0].flags, null);
  assert.equal(snapshot.players[0].status, "No input sample recorded yet");
});

test("rejects non-normalized replay input", () => {
  assert.throws(() => buildReplayViewerSnapshot(null), /normalized replay/);
  assert.throws(() => findAdjacentReplayMoment(null, 0), /normalized replay/);
});
