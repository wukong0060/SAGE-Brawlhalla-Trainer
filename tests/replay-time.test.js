import test from "node:test";
import assert from "node:assert/strict";
import { formatReplayTimestamp, replayTimestampSeconds } from "../src/replay-time.js";

test("converts replay millisecond timestamps to seconds without assuming 60 FPS", () => {
  assert.equal(replayTimestampSeconds(198128), 198.128);
  assert.equal(formatReplayTimestamp(198128), "3:18.128");
});

test("formats KO event timestamps with millisecond precision", () => {
  assert.equal(formatReplayTimestamp(90112), "1:30.112");
  assert.equal(formatReplayTimestamp(129984), "2:09.984");
  assert.equal(formatReplayTimestamp(159120), "2:39.120");
  assert.equal(formatReplayTimestamp(198128), "3:18.128");
});

test("supports long timestamps and invalid values safely", () => {
  assert.equal(formatReplayTimestamp(3_723_004), "1:02:03.004");
  assert.equal(formatReplayTimestamp(null), "Unknown");
  assert.equal(replayTimestampSeconds(-1), null);
});
