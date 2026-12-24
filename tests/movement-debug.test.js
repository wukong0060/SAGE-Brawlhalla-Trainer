import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDebugLines, drawDebugOverlay, DEBUG_OVERLAY_LINE_LIMIT } from "../src/movement-debug.js";

test("debug lines describe state, metrics and the Forge-only boundary", () => {
  const state = {
    frame: 240, x: 512.4, y: 300.25, vx: -3.75, vy: 1.5, grounded: false,
    metrics: { jumps: 3, airJumpsRemaining: 1, dashes: 2, dashJumps: 1, wallJumps: 0, landings: 2 },
  };
  const lines = formatDebugLines(state, {}, { modelSignature: "FORGE SANDBOX · 60 HZ" });
  assert.ok(lines.length <= DEBUG_OVERLAY_LINE_LIMIT);
  assert.match(lines[0], /frame 240 · airborne/);
  assert.match(lines[1], /x 512\.4/);
  assert.match(lines[2], /vx -3\.75/);
  assert.ok(lines.some((line) => line.includes("FORGE SANDBOX · 60 HZ")));
  assert.equal(lines[lines.length - 1], "Forge approximation — not game telemetry");
});

test("garbage states produce a safe, boundary-labelled readout", () => {
  const lines = formatDebugLines(null, null, {});
  assert.deepEqual(lines, []);
  const junk = formatDebugLines({ metrics: null, x: "oops", y: NaN }, null, {});
  assert.equal(junk[junk.length - 1], "Forge approximation — not game telemetry");
  assert.ok(junk.length <= DEBUG_OVERLAY_LINE_LIMIT);
});

test("canvas painter tolerates missing context or lines", () => {
  assert.doesNotThrow(() => drawDebugOverlay(null, ["frame 0"], undefined));
  assert.doesNotThrow(() => drawDebugOverlay({}, [], undefined));
  const calls = [];
  const fakeCtx = new Proxy({}, {
    get(_target, prop) {
      if (prop === "roundRect") return (...args) => calls.push(["roundRect", ...args]);
      if (prop === "fillText") return (...args) => calls.push(["fillText", ...args]);
      return () => {};
    },
    set() { return true; },
  });
  drawDebugOverlay(fakeCtx, ["frame 0 · grounded"], { width: 1120 });
  assert.ok(calls.some(([name]) => name === "roundRect"));
  assert.ok(calls.some(([name, text]) => name === "fillText" && String(text).includes("frame 0")));
});
