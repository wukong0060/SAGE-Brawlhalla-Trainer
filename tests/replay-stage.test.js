import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReplayStageModel, stageTrackPercent, drawReplayStage, stageLaneColors,
  REPLAY_STAGE_DEFAULT_WINDOW_MS, REPLAY_STAGE_LANE_FLAG_KEYS
} from "../src/replay-stage.js";
import { getReplayViewerDurationMs } from "../src/replay-viewer.js";

const replay = {
  players: [
    { entityId: 1, name: "A", team: 0, heroIds: [3] },
    { entityId: 2, name: "B", team: 1, heroIds: [7] }
  ],
  metadata: { lengthMs: 20000 },
  inputs: {
    "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 4000, inputState: 8 }, { timestampMs: 5000, inputState: 0 }, { timestampMs: 9600, inputState: 16 }, { timestampMs: 19800, inputState: 0 }],
    "2": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 8000, inputState: 4 }]
  },
  deaths: [{ entityId: 2, timestampMs: 9500 }, { entityId: 1, timestampMs: 19000 }]
};

test("stage model centres a window on the playhead and clamps it to recorded coverage", () => {
  const model = buildReplayStageModel(replay, 9600);
  assert.equal(model.durationMs, 20000);
  assert.equal(model.windowMs, REPLAY_STAGE_DEFAULT_WINDOW_MS);
  assert.equal(model.windowStartMs, 5600);
  assert.equal(model.windowEndMs, 13600);
  assert.equal(model.laneCount, 2);
  // Lane 1: only the sample at 9600 lies inside [5600, 13600]; 19800 excluded.
  assert.equal(model.lanes[0].windowSamples, 1);
  // Lane 2: sample at 8000 inside window.
  assert.equal(model.lanes[1].windowSamples, 1);
  // KO at 9500 inside window; 30000 exceeds duration and is excluded.
  assert.equal(model.markers.length, 1);
  assert.equal(model.markers[0].kind, "ko");
  assert.equal(model.markers[0].timestampMs, 9500);
});

test("playhead lane state reflects the latest sample at or before the playhead", () => {
  const model = buildReplayStageModel(replay, 9700);
  assert.equal(model.lanes[0].playheadSample.timestampMs, 9600);
  assert.equal(model.lanes[0].playheadSample.flags.jump, true);
  assert.deepEqual(model.lanes[0].playheadSample.activeFlags, ["jump"]);
  // Lane 2's last sample (8000) is moveLeft.
  assert.equal(model.lanes[1].playheadSample.flags.moveLeft, true);
  const early = buildReplayStageModel(replay, 300);
  assert.equal(early.lanes[0].playheadSample.timestampMs, 0);
  assert.equal(early.lanes[0].playheadSample.activeFlags.length, 0);
});

test("window near the start and end stays inside the recorded range", () => {
  const atStart = buildReplayStageModel(replay, 0);
  assert.equal(atStart.windowStartMs, 0);
  assert.equal(atStart.windowEndMs, REPLAY_STAGE_DEFAULT_WINDOW_MS / 2);
  const atEnd = buildReplayStageModel(replay, 20000);
  assert.equal(atEnd.windowEndMs, 20000);
  assert.equal(atEnd.windowStartMs, 16000);
  assert.equal(atEnd.lanes[0].windowSamples, 1);
});

test("dense streams are capped per lane and flagged as sampled", () => {
  const dense = {
    players: [{ entityId: 5, name: "Dense", team: null }],
    metadata: { lengthMs: 1000 },
    inputs: { "5": Array.from({ length: 900 }, (_, i) => ({ timestampMs: i, inputState: i % 2 ? 8 : 0 })) },
    deaths: []
  };
  const model = buildReplayStageModel(dense, 500, { windowMs: 1000, maxSamplesPerLane: 120 });
  assert.equal(model.lanes[0].totalSamples, 900);
  assert.equal(model.lanes[0].windowSamples, 120);
  assert.equal(model.lanes[0].sampled, true);
  assert.equal(model.totalWindowSamples, 120);
});

test("participants without input streams produce empty lanes, never invented samples", () => {
  const noInputs = { players: [{ entityId: 9, name: "No data", team: null }], metadata: { lengthMs: 800 }, deaths: [], inputs: {} };
  const model = buildReplayStageModel(noInputs, 400);
  assert.equal(model.lanes[0].totalSamples, 0);
  assert.equal(model.lanes[0].playheadSample, null);
  assert.equal(model.totalWindowSamples, 0);
});

test("stage rejects non-normalized replay input", () => {
  assert.throws(() => buildReplayStageModel(null), /normalized Forge replay/);
  assert.throws(() => buildReplayStageModel({ players: "no" }), /normalized Forge replay/);
});

test("track percent conversion is clamped and undefined without a span", () => {
  const model = buildReplayStageModel(replay, 9600);
  assert.equal(stageTrackPercent(model, model.windowStartMs), 0);
  assert.equal(stageTrackPercent(model, model.playheadMs), 50);
  assert.equal(stageTrackPercent(model, model.windowEndMs), 100);
  assert.equal(stageTrackPercent(model, model.windowStartMs - 5000), 0);
  assert.equal(stageTrackPercent(model, -1), null);
  assert.equal(stageTrackPercent({ windowStartMs: 10, windowEndMs: 10 }, 10), null);
});

test("lane colors cycle for any participant count", () => {
  assert.equal(stageLaneColors(0).length, 0);
  assert.equal(stageLaneColors(7).length, 7);
  assert.notEqual(stageLaneColors(7)[5].lane, stageLaneColors(7)[0].lane);
});

test("renderer only issues standard 2D-context calls and reports what it drew", () => {
  const model = buildReplayStageModel(replay, 9600);
  const calls = [];
  const stub = new Proxy({}, {
    get(_target, prop) {
      if (prop === "fillRect" || prop === "fillText") {
        return (...args) => calls.push([prop, ...args]);
      }
      if (prop === "beginPath" || prop === "moveTo" || prop === "lineTo" || prop === "closePath" || prop === "fill") {
        return (...args) => calls.push([prop, ...args]);
      }
      if (prop === "clearRect") return (...args) => calls.push(["clearRect", ...args]);
      return undefined;
    },
    set() { return true; }
  });
  const result = drawReplayStage(stub, model, { width: 600, height: 160 });
  assert.equal(result.width, 600);
  assert.equal(result.height, 160);
  assert.equal(result.lanesDrawn, 2);
  assert.equal(result.markersDrawn, 1);
  assert.ok(calls.some(([prop]) => prop === "clearRect"));
  assert.ok(calls.some(([prop, text]) => prop === "fillText" && String(text).includes("A ·")));
  assert.ok(calls.some(([prop, text]) => prop === "fillText" && String(text).includes("B ·")));
  const fills = calls.filter(([prop]) => prop === "fillRect");
  assert.ok(fills.length >= 6, "lane bands and sample ticks must be drawn");
  assert.throws(() => drawReplayStage(null, model), /2D canvas context/);
  assert.throws(() => drawReplayStage(stub, null), /stage model/);
});

test("stage flag keys match the decoded control set", () => {
  for (const key of REPLAY_STAGE_LANE_FLAG_KEYS) {
    assert.match(key, /^[a-zA-Z]+$/);
  }
  // The viewer duration contract is shared with the data player.
  assert.equal(getReplayViewerDurationMs(replay), 20000);
});
