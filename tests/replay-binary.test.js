import test from "node:test";
import assert from "node:assert/strict";
import { decodeInputSample, parseReplayPayload } from "../src/replay-binary.js";

test("decodes individual 14-bit input flags", () => {
  const state = decodeInputSample(0x0001 | 0x0004 | 0x0010 | 0x0040 | 0x0080 | 0x0100);
  assert.equal(state.aimUp, true);
  assert.equal(state.moveLeft, true);
  assert.equal(state.jump, true);
  assert.equal(state.heavyAttack, true);
  assert.equal(state.lightAttack, true);
  assert.equal(state.dodgeDash, true);
  assert.equal(state.drop, false);
});

test("decodes taunt flags and neutral samples", () => {
  assert.equal(decodeInputSample(0x0400).taunt, 1);
  assert.equal(decodeInputSample(0x0c00).taunt, 2);
  assert.equal(decodeInputSample(0).raw, 0);
});

test("rejects input values outside the 14-bit range", () => {
  assert.throws(() => decodeInputSample(-1), /14-bit/);
  assert.throws(() => decodeInputSample(0x4000), /14-bit/);
});

test("fails closed when the replay header is not a supported format version", () => {
  assert.throws(() => parseReplayPayload(new Uint8Array(8)), /Unsupported replay format version/);
});
