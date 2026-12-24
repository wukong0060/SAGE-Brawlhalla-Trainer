import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseReplayPayload } from "../src/replay-binary.js";
import { buildPlayerCoachBrief, buildReplayTimelineEvents } from "../src/coach-insights.js";
import { assessReplayQuality } from "../src/replay-quality.js";
import { getReplayViewerDurationMs, buildReplayViewerSnapshot, computeTimelineMarkerOffsets, MARKER_CLUSTER_THRESHOLD_PERCENT, MARKER_MIN_SEPARATION_PERCENT, MARKER_MAX_CLUSTER_SPREAD_PERCENT } from "../src/replay-viewer.js";
import { inflateSync } from "node:zlib";

const fixturePath = new URL("./fixtures/synthetic-format271.replay", import.meta.url);
const compressed = readFileSync(fixturePath);
const inflated = new Uint8Array(inflateSync(compressed));
const replay = parseReplayPayload(inflated, "synthetic-format271.replay");

const fixture272Path = new URL("./fixtures/synthetic-format272.replay", import.meta.url);
const compressed272 = readFileSync(fixture272Path);
const inflated272 = new Uint8Array(inflateSync(compressed272));
const replay272 = parseReplayPayload(inflated272, "[11.01] MishimaDojo.replay");

test("synthetic format-271 binary fixture decodes with a valid embedded checksum", () => {
  assert.equal(replay.source.rawFormatVersion, 271);
  assert.equal(replay.integrity.checksumValid, true, "Forge-authored fixture must carry a correct player checksum");
  assert.equal(replay.summary.playerCount, 2);
  assert.equal(replay.summary.inputCount, 100);
  assert.deepEqual(replay.players.map((player) => player.inputCount), [60, 40]);
  assert.equal(replay.summary.deathCount, 2);
  assert.equal(replay.summary.resultEntryCount, 2);
  assert.equal(replay.metadata.lengthMs, 61000);
  assert.equal(replay.metadata.playlistName, "Forge Synthetic 1v1");
  assert.deepEqual(replay.warnings, []);
});

test("format-272 fixture (the community-replay case, e.g. MishimaDojo) decodes under checksum-verified forward compatibility", () => {
  assert.equal(replay272.source.rawFormatVersion, 272, "the version gate must accept format 272");
  assert.equal(replay272.integrity.checksumValid, true, "271-layout assumption must be verified by the embedded checksum");
  assert.equal(replay272.summary.playerCount, 2);
  assert.equal(replay272.summary.inputCount, 100);
  assert.equal(replay272.summary.deathCount, 2);
  assert.equal(replay272.metadata.playlistName, "Forge Synthetic 1v1");
  assert.ok(replay272.source.layoutAssumption, "the layout assumption must be recorded in source metadata");
  assert.match(replay272.source.layoutAssumption, /assumed identical to documented layout 271/);
  assert.equal(replay272.warnings.length, 1);
  assert.match(replay272.warnings[0], /never guessed/);
});

test("synthetic binary drives the same viewer, timeline, coach and quality pipelines as a real replay", () => {
  assert.equal(getReplayViewerDurationMs(replay), 61000);
  const snapshot = buildReplayViewerSnapshot(replay, 61000);
  assert.equal(snapshot.totalInputSamples, 100);
  assert.equal(snapshot.players.length, 2);
  const events = buildReplayTimelineEvents(replay);
  assert.ok(events.length > 0, "timeline events derive from recorded inputs");
  assert.ok(events.some((event) => event.kind === "ko"), "the two recorded KO markers appear in the timeline");
  const brief = buildPlayerCoachBrief(replay, replay.players[0].entityId);
  assert.ok(brief.metrics.sampleCount > 0);
  assert.ok(Array.isArray(brief.insights) && brief.insights.length >= 2);
  const quality = assessReplayQuality(replay);
  assert.equal(quality.classification, "decoded");
  assert.equal(quality.checks.find((item) => item.id === "checksum").status, "pass");
});

test("computeTimelineMarkerOffsets separates overlapping markers and leaves isolated ones untouched", () => {
  // Fixture KOs at 53000 and 53650 over 61000 ms are ~1.07% apart: inside the cluster threshold.
  const events = [
    { timestampMs: 53000 }, { timestampMs: 53650 }
  ];
  const positions = computeTimelineMarkerOffsets(events, 61000);
  assert.ok(Math.abs(positions[1] - positions[0]) >= MARKER_MIN_SEPARATION_PERCENT - 1e-9, "overlapping markers must be separated by at least the minimum separation");
  // Symmetric around the mean of the raw positions.
  const rawMean = events.reduce((sum, event) => sum + (event.timestampMs / 61000) * 100, 0) / 2;
  assert.ok(Math.abs(((positions[0] + positions[1]) / 2) - rawMean) < 1e-9, "cluster stays centred on the recorded times");
  // Isolated markers are untouched.
  const isolated = computeTimelineMarkerOffsets([{ timestampMs: 1000 }, { timestampMs: 30000 }, { timestampMs: 59000 }], 61000);
  assert.deepEqual(isolated, isolated.map((value) => Math.max(0, Math.min(100, value))));
  assert.ok(Math.abs(isolated[1] - (30000 / 61000) * 100) < 1e-9);
  // Chain of three near-identical KOs stays inside the track.
  const clustered = computeTimelineMarkerOffsets([{ timestampMs: 10000 }, { timestampMs: 10500 }, { timestampMs: 11000 }], 61000);
  for (const position of clustered) {
    assert.ok(position >= 0 && position <= 100, "cluster markers stay inside the track");
  }
  assert.equal(MARKER_CLUSTER_THRESHOLD_PERCENT, 1.1);
});

test("computeTimelineMarkerOffsets keeps dense start-of-replay bursts on the track (real-replay regression)", () => {
  // Reproduces the shipped defect found in live-browser verification with a
  // real 9:02 replay whose 38 recorded events all fall in the first 1.7% of
  // the track: the previous overflow correction shifted left-edge clusters
  // further left, rendering markers at negative percentages (off-track,
  // unclickable). The band must shrink instead: stay inside [0, 100], keep
  // the recorded order, and stay centred on the true recorded mean.
  const timestamps = [];
  for (let ms = 4240; ms <= 9168; ms += 132) timestamps.push(ms);
  const durationMs = 542132;
  const events = timestamps.map((timestampMs) => ({ timestampMs }));
  const positions = computeTimelineMarkerOffsets(events, durationMs);
  assert.equal(positions.length, events.length);
  for (const position of positions) {
    assert.ok(position >= 0 && position <= 100, `marker position ${position} must stay inside the track`);
  }
  for (let i = 1; i < positions.length; i += 1) {
    assert.ok(positions[i] >= positions[i - 1], "marker order must follow recorded time order");
  }
  const rawMean = events.reduce((sum, event) => sum + (event.timestampMs / durationMs) * 100, 0) / events.length;
  const adjustedMean = positions.reduce((sum, value) => sum + value, 0) / positions.length;
  assert.ok(Math.abs(adjustedMean - rawMean) < 1e-9, "cluster must stay centred on the recorded times");
  // A dense burst must not be fanned across the track: the total distortion
  // stays within the documented maximum band.
  const band = positions[positions.length - 1] - positions[0];
  assert.ok(band <= MARKER_MAX_CLUSTER_SPREAD_PERCENT + 1e-9, "dense cluster spread respects the maximum band");
  assert.ok(band < (positions.length - 1) * MARKER_MIN_SEPARATION_PERCENT, "dense cluster is compressed rather than fanned");
});

test("computeTimelineMarkerOffsets caps mid-track dense clusters and keeps edge clusters inside the track", () => {
  // Mid-track burst of 30 events: full separation would fan 58% of the track;
  // the band cap keeps the distortion bounded while preserving order and centre.
  const midEvents = Array.from({ length: 30 }, (_, i) => ({ timestampMs: 300000 + i * 60 }));
  const mid = computeTimelineMarkerOffsets(midEvents, 542132);
  const midBand = mid[mid.length - 1] - mid[0];
  assert.ok(midBand <= MARKER_MAX_CLUSTER_SPREAD_PERCENT + 1e-9, "mid-track dense cluster respects the maximum band");
  const midRawMean = midEvents.reduce((sum, event) => sum + (event.timestampMs / 542132) * 100, 0) / midEvents.length;
  const midMean = mid.reduce((sum, value) => sum + value, 0) / mid.length;
  assert.ok(Math.abs(midMean - midRawMean) < 1e-9, "mid-track cluster stays centred on the recorded times");
  for (const position of mid) assert.ok(position >= 0 && position <= 100);

  // Two events at the very end of a replay: spreading must not push past 100%.
  const tail = computeTimelineMarkerOffsets([{ timestampMs: 536000 }, { timestampMs: 536500 }], 542132);
  for (const position of tail) {
    assert.ok(position >= 0 && position <= 100, "end-of-track cluster stays inside the track");
  }
  assert.ok(tail[1] - tail[0] >= MARKER_MIN_SEPARATION_PERCENT - 1e-9, "small tail cluster still gets full separation when it fits");
});
