// Replay video renderer (v9.1.0) — capability detection fail-closes, the plan
// is honest about real-time capture, and frames draw only recorded data with
// the watermark burned in.
import test from "node:test";
import assert from "node:assert/strict";
import {
  checkVideoCaptureSupport, buildReplayVideoPlan, drawReplayVideoFrame,
  buildReplayVideoFilename, REPLAY_VIDEO_WATERMARK, REPLAY_VIDEO_MAX_SPEED
} from "../src/replay-renderer.js";

const replay = {
  players: [
    { entityId: 1, name: "A", team: 1, heroIds: [3] },
    { entityId: 2, name: "B", team: 2, heroIds: [7] }
  ],
  metadata: { lengthMs: 542132 },
  inputs: {
    "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 100, inputState: 8 }],
    "2": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 180, inputState: 4 }]
  },
  deaths: [{ entityId: 2, timestampMs: 300 }]
};

test("capability detection fails closed with an honest reason when MediaRecorder is absent", () => {
  const result = checkVideoCaptureSupport(null);
  assert.equal(result.supported, false);
  assert.match(result.reason, /MediaRecorder/);
  assert.match(result.reason, /data player itself still works/);
});

test("the render plan states real-time capture cost and the watermark", () => {
  const plan = buildReplayVideoPlan(replay, { speed: 4 });
  assert.equal(plan.valid, true);
  assert.equal(plan.durationMs, 542132);
  assert.equal(plan.speed, 4);
  assert.equal(plan.expectedCaptureMs, Math.round(542132 / 4));
  assert.equal(plan.watermark, REPLAY_VIDEO_WATERMARK);
  assert.match(plan.note, /real time/);
  assert.match(plan.note, /not game footage|input-state/);
});

test("invalid plans fail closed instead of guessing", () => {
  const empty = buildReplayVideoPlan({ metadata: { lengthMs: 0 }, players: [], inputs: {} });
  assert.equal(empty.valid, false);
  assert.ok(empty.reason.length > 10);
});

test("drawReplayVideoFrame burns the watermark and timecode into the frame", () => {
  const calls = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({}, {
    get(_target, property) {
      if (property === "createLinearGradient") return () => gradient;
      return (...args) => { calls.push([property, args]); };
    }
  });
  drawReplayVideoFrame(ctx, replay, 12000, { width: 960, height: 420 });
  const texts = calls.filter(([property]) => property === "fillText").map(([, args]) => args[0]);
  assert.ok(texts.some((text) => text.includes(REPLAY_VIDEO_WATERMARK)), "watermark burned into the frame");
  assert.ok(texts.some((text) => text.includes("00:12.000")), "timecode burned into the frame");
  assert.ok(texts.some((text) => text.includes("A vs B")), "participant names drawn");
  assert.throws(() => drawReplayVideoFrame(null, replay, 0));
});

test("filenames are webm with a speed tag", () => {
  assert.match(buildReplayVideoFilename(4), /^forge-replay-render-\d{4}-\d{2}-\d{2}T[\d-]+-4x\.webm$/);
});

test("speed is clamped to the documented maximum", () => {
  const plan = buildReplayVideoPlan(replay, { speed: 1000 });
  assert.equal(plan.speed, REPLAY_VIDEO_MAX_SPEED);
});
