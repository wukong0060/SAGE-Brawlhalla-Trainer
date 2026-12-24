// SAGE FORGE v16.0.0 — Live Companion capture pipeline + the coordinate
// regression (synthetic buffers with known zone positions), zone drag math,
// capture session persistence and the debrief.

import test from "node:test";
import assert from "node:assert/strict";
import {
  createCapturePipeline, QUALITY_TIERS, saveCaptureSummary, loadCaptureSummary
} from "../src/live-capture.js";
import {
  sampleZoneSignature, collectZoneSignatures, validateZone,
  hitTestZone, beginZoneDrag, dragZoneTo, nudgeZone,
  saveCompanionCaptureSession, loadCompanionCaptureSessions, buildCaptureDebrief,
  createCompanionSession, processSampleTick
} from "../src/live-companion.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
}

/* -------------------- the v14 coordinate bug, pinned fixed -------------------- */

// A synthetic 16x8 full frame. Two colored blocks at known normalized zones:
// zone A (x .0 y .0 w .5 h .5) = pure red; zone B (x .5 y .5 w .5 h .5) = pure blue.
function syntheticFrame() {
  const width = 16;
  const height = 8;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const inA = x < 8 && y < 4;
      const inB = x >= 8 && y >= 4;
      pixels[offset] = inA ? 255 : inB ? 30 : 12;
      pixels[offset + 1] = 12;
      pixels[offset + 2] = inB ? 255 : 12;
      pixels[offset + 3] = 255;
    }
  }
  return { pixels, width, height };
}

const zoneA = { id: "p1-stocks", kind: "stocks", x: 0, y: 0, width: 0.5, height: 0.5 };
const zoneB = { id: "p1-damage", kind: "damage", x: 0.5, y: 0.5, width: 0.5, height: 0.5 };

test("REGRESSION: the sampler reads zones from the FULL frame in one coordinate system", () => {
  const { pixels, width, height } = syntheticFrame();
  const { signatures, failures } = collectZoneSignatures(pixels, width, height, [zoneA, zoneB]);
  assert.deepEqual(failures, {}, "no zone should fail on a well-formed frame");
  const avgA = signatures["p1-stocks"].reduce((sum, cell) => sum + cell[0], 0) / 16;
  const avgB = signatures["p1-damage"].reduce((sum, cell) => sum + cell[2], 0) / 16;
  assert.equal(avgA, 255, "zone A samples RED — reading the wrong quadrant would return ~12");
  assert.equal(avgB, 255, "zone B samples BLUE");
});

test("REGRESSION: mixing a cropped buffer with full-frame dimensions fails loudly", () => {
  const { pixels, width, height } = syntheticFrame();
  // The exact v14 bug shape: crop zone B out, then claim full-frame dims.
  const cropped = pixels.filter((_, index) => {
    const pixelIndex = Math.floor(index / 4);
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);
    return x >= 8 && y >= 4;
  });
  assert.throws(() => collectZoneSignatures(cropped, width, height, [zoneB]), /mixing cropped buffers/);
});

test("REGRESSION: sampleZoneSignature reads the calibrated zone on a synthetic buffer", () => {
  const { pixels, width, height } = syntheticFrame();
  const signature = sampleZoneSignature(pixels, width, height, zoneA);
  assert.equal(signature.length, 16);
  assert.equal(signature[0][0], 255, "top-left cell of zone A is red");
  assert.equal(signature[15][2], 12, "blue channel is background inside zone A");
});

test("collectZoneSignatures rejects malformed inputs before sampling", () => {
  assert.throws(() => collectZoneSignatures(new Uint8ClampedArray(10), 4, 4, []), /Uint8ClampedArray|full frame|match/);
  const { pixels, width, height } = syntheticFrame();
  assert.throws(() => collectZoneSignatures(pixels, 0, height, []), /frameWidth/);
  assert.throws(() => collectZoneSignatures(new Uint8ClampedArray(width * height * 2), width, height, []), /does not match/);
});

/* ------------------------------- drag math ------------------------------- */

test("zone dragging: hit test, move, resize corners, min size, clamping", () => {
  const zone = { id: "z", kind: "stocks", x: 0.2, y: 0.2, width: 0.2, height: 0.1 };
  assert.equal(hitTestZone(zone, 0.3, 0.25), true);
  assert.equal(hitTestZone(zone, 0.05, 0.05), false);
  const drag = beginZoneDrag(zone, 0.3, 0.25);
  assert.equal(drag.handle, "move");
  const moved = dragZoneTo(drag, 0.4, 0.3);
  assert.equal(moved.x, 0.3);
  assert.equal(moved.y, 0.25);
  assert.equal(moved.width, 0.2);
  // Corner resize (nw) shrinks from the left — drag deltas are relative.
  const corner = beginZoneDrag(zone, 0.205, 0.205);
  assert.equal(corner.handle, "nw");
  const resized = dragZoneTo(corner, 0.25, 0.25);
  assert.equal(resized.x, 0.245);
  assert.equal(resized.width, 0.155);
  // Min span enforced.
  const shrink = dragZoneTo(corner, 0.39, 0.205);
  assert.ok(shrink.width >= 0.02, "width never collapses below the minimum span");
  // Dragging beyond the frame clamps inside it.
  const off = dragZoneTo(drag, 1.5, 1.5);
  assert.ok(off.x + off.width <= 1 && off.y + off.height <= 1);
  // Clicking outside returns null.
  assert.equal(beginZoneDrag(zone, 0.9, 0.9), null);
  assert.throws(() => dragZoneTo(null, 0, 0), /beginZoneDrag/);
});

test("keyboard nudging keeps zones inside the frame", () => {
  const zone = { id: "n", kind: "clock", x: 0.95, y: 0.02, width: 0.05, height: 0.05 };
  const nudged = nudgeZone(zone, 0.1, -0.1);
  assert.ok(nudged.x + nudged.width <= 1);
  assert.equal(nudged.y, 0);
  assert.throws(() => nudgeZone({ id: "bad", kind: "stocks", x: 2, y: 0, width: 0.1, height: 0.1 }, 0, 0), /normalized fractions/);
});

/* ----------------------------- capture pipeline ----------------------------- */

test("the pipeline admits frames with backpressure and counts drops honestly", () => {
  const pipeline = createCapturePipeline({ sessionId: "cap-1", nowMs: () => 1000 + admittedCounter * 16 });
  let admittedCounter = 0;
  pipeline.start();
  for (let i = 0; i < 10; i++) {
    const result = pipeline.admitFrame({ timestampMs: 1000 + i * 16 });
    admittedCounter = i;
    assert.equal(result.admitted, true);
  }
  assert.ok(pipeline.queueDepth() <= pipeline.config.maxQueueDepth);
  assert.ok(pipeline.stats().droppedFrames > 0, "overflow frames are dropped and COUNTED");
  assert.throws(() => pipeline.admitFrame({ timestampMs: 500 }), /non-decreasing/);
});

test("the pipeline degrades under load and upgrades after sustained headroom", () => {
  let clock = 0;
  const pipeline = createCapturePipeline({ sessionId: "cap-2", config: { frameBudgetMs: 8, upgradeAfterMs: 100 }, nowMs: () => clock });
  pipeline.start();
  for (let i = 0; i < 25; i++) pipeline.recordProcessingDuration(14); // slow: degrade
  assert.equal(pipeline.qualityTier, "low");
  const stepDown = pipeline.recordProcessingDuration(30);
  assert.match(stepDown.reason ?? "", /budget|stable/);
  for (let i = 0; i < 25; i++) { clock += 20; pipeline.recordProcessingDuration(2); } // fast: upgrade after headroom
  assert.ok(pipeline.qualityTier !== "low", "sustained headroom climbs back up");
  assert.ok(QUALITY_TIERS[pipeline.qualityTier]);
});

test("interruption marks the gap; resume inside the grace window recovers; beyond it closes", () => {
  let clock = 0;
  const pipeline = createCapturePipeline({ sessionId: "cap-3", nowMs: () => clock });
  pipeline.start();
  pipeline.admitFrame({ timestampMs: 10 });
  clock = 2000;
  const interrupted = pipeline.handleInterruption({ kind: "track-ended" });
  assert.equal(pipeline.state, "interrupted");
  assert.match(interrupted.note, /do not exist/);
  clock = 4000;
  const resumed = pipeline.resume();
  assert.equal(resumed.recovered, true);
  assert.equal(resumed.gapMarked, true);
  pipeline.markStreaming();
  assert.equal(pipeline.state, "capturing");
  clock = 6000;
  pipeline.handleInterruption({ kind: "device-lost" });
  clock = 20000;
  const expired = pipeline.resume();
  assert.equal(expired.recovered, false, "beyond the grace window the session closes honestly");
  assert.equal(pipeline.state, "closed");
  assert.throws(() => pipeline.admitFrame({ timestampMs: 30000 }), /capturing\/recovering/);
});

test("cloud processing stays off without explicit consent", () => {
  const pipeline = createCapturePipeline({ sessionId: "cap-4" });
  const refused = pipeline.requestCloudProcessing(false);
  assert.equal(refused.enabled, false);
  const granted = pipeline.requestCloudProcessing(true, { providerLabel: "remote analyst" });
  assert.equal(granted.enabled, true);
  assert.match(granted.scope, /selected event windows/);
});

test("capture summaries persist and reload", () => {
  const storage = memoryStorage();
  const pipeline = createCapturePipeline({ sessionId: "cap-5" });
  pipeline.start();
  const summary = pipeline.close();
  saveCaptureSummary(summary, storage);
  const loaded = loadCaptureSummary(storage);
  assert.equal(loaded.sessionId, "cap-5");
  assert.equal(loadCaptureSummary(memoryStorage()), null);
});

/* --------------------------- capture sessions --------------------------- */

test("capture session records persist in a bounded ring and drive the debrief", () => {
  const storage = memoryStorage();
  const first = saveCompanionCaptureSession({
    sessionId: "s1", startedAt: "2026-11-26T10:00:00Z", zoneCount: 2,
    events: [{ type: "stock-lost", at: "10:01" }, { type: "damage-tier-up", tier: "red", at: "10:02" }, { type: "stock-lost", at: "10:03" }],
    effectiveFps: 58.2, qualityTier: "balanced", droppedFrames: 2, admittedFrames: 900
  }, storage);
  saveCompanionCaptureSession({ sessionId: "s2", zoneCount: 2, events: [{ type: "stock-lost", at: "11:00" }], effectiveFps: 30, qualityTier: "low", droppedFrames: 10 }, storage);
  const all = loadCompanionCaptureSessions(storage);
  assert.equal(all.length, 2);
  assert.equal(all[0].sessionId, "s1");
  const debrief = buildCaptureDebrief(all[1], all[0]);
  assert.match(debrief.summary, /1 local transition event/);
  assert.match(debrief.summary, /30 fps/);
  assert.deepEqual(debrief.uncertainObservations, [], "a measured, gap-free session is not flagged uncertain");
  assert.equal(debrief.comparison.previousSessionId, "s1");
  assert.equal(debrief.comparison.delta, -2, "3 events in s1, 1 in s2");
  const gappy = buildCaptureDebrief({ ...all[1], gaps: [{ startMs: 0, endMs: 500 }] });
  assert.equal(gappy.uncertainObservations.length, 1);
  assert.match(debrief.evidenceNote, /never game telemetry/);
});

/* ------------------------- session tick regression ------------------------- */

test("the companion session tick still detects stock loss and tier escalation", () => {
  const session = createCompanionSession({ zones: [zoneA, zoneB], cues: [] });
  const red = (blue = 12) => {
    const pixels = new Uint8ClampedArray(16 * 8 * 4);
    for (let i = 0; i < pixels.length; i += 4) { pixels[i] = 240; pixels[i + 1] = 68; pixels[i + 2] = blue; pixels[i + 3] = 255; }
    return pixels;
  };
  const bright = collectZoneSignatures(new Uint8ClampedArray(16 * 8 * 4).fill(255), 16, 8, [zoneA]);
  const { signatures: s1 } = collectZoneSignatures(new Uint8ClampedArray(16 * 8 * 4).fill(240), 16, 8, [zoneA]);
  const tick1 = processSampleTick(session, { "p1-stocks": s1["p1-stocks"], "p1-damage": s1["p1-stocks"] }, 1000);
  const darkResult = collectZoneSignatures(new Uint8ClampedArray(16 * 8 * 4), 16, 8, [zoneA]);
  const tick2 = processSampleTick(tick1.session, { "p1-stocks": darkResult.signatures["p1-stocks"] }, 1200);
  assert.ok(tick2.events.some((event) => event.type === "stock-lost"), "bright→dark zone loses a stock");
  const damage = collectZoneSignatures(red(250), 16, 8, [zoneB]);
  const tick3 = processSampleTick(tick2.session, { "p1-damage": damage.signatures["p1-damage"] }, 1400);
  assert.ok(tick3.events.some((event) => event.type === "damage-tier-up"), "red damage zone escalates the tier");
});
