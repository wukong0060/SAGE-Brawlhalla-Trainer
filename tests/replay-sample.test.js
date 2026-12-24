import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { readReplayBinaryFile } from "../src/replay-binary.js";
import { buildPlayerCoachBrief, buildReplayTimelineEvents } from "../src/coach-insights.js";
import { assessReplayQuality } from "../src/replay-quality.js";
import { normalizeReplayExport, readReplayJsonFile } from "../src/replay-adapter.js";
import { buildReplayViewerSnapshot, findAdjacentReplayMoment, getReplayViewerDurationMs } from "../src/replay-viewer.js";

// This test accepts ANY real Brawlhalla .replay file supplied through
// FORGE_REPLAY_SAMPLE and asserts the structural invariants that must hold for
// every valid decode: consistent checksum, consistent participant/input
// counts, honest quality reporting, evidence-derived coach brief and timeline,
// correct viewer duration semantics, and a lossless JSON round-trip. It no
// longer hardcodes one specific recording's magic numbers (the original
// fixture values — checksum 148, 4 players, 993 inputs — belonged to a file
// that is not in this repository; see AUDIT notes).
const samplePath = process.env.FORGE_REPLAY_SAMPLE;
const SUPPORTED_FORMAT_MIN = 268;
const SUPPORTED_FORMAT_MAX = 271;

test("decodes a real replay supplied via FORGE_REPLAY_SAMPLE and verifies its checksum through the browser-style stream path", { skip: !samplePath }, async (t) => {
  const compressed = readFileSync(samplePath);
  const filename = samplePath.split(/[\\/]/).at(-1);
  const fileSha256 = createHash("sha256").update(compressed).digest("hex");
  t.diagnostic(`sample file: ${filename}`);
  t.diagnostic(`sample sha256: ${fileSha256}`);

  const replay = await readReplayBinaryFile(new File([compressed], filename, { type: "application/octet-stream" }));

  // Identity & provenance: Forge parsed the bounded native binary locally.
  assert.equal(replay.source.binaryParsedByForge, true);
  assert.ok(
    Number.isInteger(replay.source.rawFormatVersion) &&
      replay.source.rawFormatVersion >= SUPPORTED_FORMAT_MIN &&
      replay.source.rawFormatVersion <= SUPPORTED_FORMAT_MAX,
    `format ${replay.source.rawFormatVersion} must be inside the supported ${SUPPORTED_FORMAT_MIN}-${SUPPORTED_FORMAT_MAX} range`
  );
  t.diagnostic(`format version: ${replay.source.rawFormatVersion}`);

  // Integrity: the embedded checksum must be internally consistent.
  assert.equal(replay.integrity.checksumValid, true);
  assert.equal(replay.integrity.checksumStored, replay.integrity.checksumCalculated);
  t.diagnostic(`checksum stored/calculated: ${replay.integrity.checksumStored}/${replay.integrity.checksumCalculated}`);

  // Metadata: a real replay carries a positive duration in two consistent units.
  assert.ok(replay.metadata.lengthMs > 0, "replay length metadata must be positive");
  assert.equal(replay.metadata.elapsedDurationSeconds, replay.metadata.lengthMs / 1000);
  t.diagnostic(`length: ${replay.metadata.lengthMs} ms; playlist: ${replay.metadata.playlistName ?? "unknown"}`);

  // Participants: normalized records, no account identifiers exposed.
  assert.ok(replay.summary.playerCount > 0, "a real replay must contain at least one participant");
  assert.equal(replay.players.length, replay.summary.playerCount);
  assert.ok(
    replay.players.every((player) => !Object.hasOwn(player, "playerId")),
    "public player records do not expose player account IDs"
  );

  // Input streams: per-player counts, totals, and ordering must be consistent.
  assert.ok(replay.summary.inputCount > 0, "a real replay must contain recorded input samples");
  let streamTotal = 0;
  for (const player of replay.players) {
    const stream = replay.inputs[String(player.entityId)] ?? [];
    assert.equal(stream.length, player.inputCount, `entity ${player.entityId} stream length must match its reported input count`);
    streamTotal += stream.length;
    for (const record of stream) {
      assert.ok(Number.isInteger(record.timestampMs) && record.timestampMs >= 0, "input timestamps are non-negative integers");
      assert.ok(Number.isInteger(record.inputState) && record.inputState >= 0, "input states are non-negative integers");
    }
    for (let i = 1; i < stream.length; i += 1) {
      assert.ok(stream[i].timestampMs >= stream[i - 1].timestampMs, "input stream is ordered by timestamp");
    }
  }
  assert.equal(streamTotal, replay.summary.inputCount, "per-player input counts must sum to the reported total");
  t.diagnostic(`participants: ${replay.summary.playerCount}; input samples: ${replay.summary.inputCount}`);

  // Quality gate: honest, decoded classification with passing core checks.
  const quality = assessReplayQuality(replay);
  assert.equal(quality.classification, "decoded");
  assert.equal(quality.checks.find((item) => item.id === "checksum").status, "pass");
  assert.equal(quality.checks.find((item) => item.id === "format").status, "pass");

  // Coach brief: metrics come from the real replay input stream.
  const brief = buildPlayerCoachBrief(replay, replay.players[0].entityId);
  assert.equal(brief.metrics.sampleCount, replay.players[0].inputCount);
  assert.ok(brief.metrics.sampleCount > 0, "coach brief uses the real replay input stream");
  assert.ok(Array.isArray(brief.insights) && brief.insights.length >= 1);

  // Watch timeline: derived from real recorded input transitions.
  const timeline = buildReplayTimelineEvents(replay);
  assert.ok(Array.isArray(timeline) && timeline.length > 0, "watch timeline is derived from real input records");

  // Viewer duration: max of metadata length, latest input sample, latest death.
  const latestInputTs = replay.players.reduce((latest, player) => {
    const stream = replay.inputs[String(player.entityId)] ?? [];
    return Math.max(latest, stream.at(-1)?.timestampMs ?? 0);
  }, 0);
  const latestDeathTs = (replay.deaths ?? []).reduce((latest, death) => Math.max(latest, death.timestampMs ?? 0), 0);
  const viewerDurationMs = getReplayViewerDurationMs(replay);
  assert.equal(viewerDurationMs, Math.max(replay.metadata.lengthMs, latestInputTs, latestDeathTs));
  t.diagnostic(`viewer duration: ${viewerDurationMs} ms (metadata ${replay.metadata.lengthMs} ms, latest input ${latestInputTs} ms)`);

  // Final snapshot: the last recorded sample of every participant is surfaced.
  const finalSnapshot = buildReplayViewerSnapshot(replay, viewerDurationMs);
  assert.equal(finalSnapshot.totalInputSamples, replay.summary.inputCount);
  assert.equal(finalSnapshot.players.length, replay.players.length);
  for (const snap of finalSnapshot.players) {
    const stream = replay.inputs[String(snap.entityId)] ?? [];
    const last = stream.at(-1) ?? null;
    assert.equal(snap.sampleTimestampMs, last ? last.timestampMs : null);
    assert.equal(snap.inputState, last ? last.inputState : null);
  }

  // Adjacent-moment navigation is derived only from real recorded moments.
  assert.equal(findAdjacentReplayMoment(replay, 0, -1), null, "no recorded moment exists before the replay start");
  const laterTimestamps = [];
  for (const player of replay.players) {
    for (const record of replay.inputs[String(player.entityId)] ?? []) {
      if (record.timestampMs > 0) laterTimestamps.push(record.timestampMs);
    }
  }
  for (const death of replay.deaths ?? []) {
    if (death.timestampMs > 0) laterTimestamps.push(death.timestampMs);
  }
  const forwardFromStart = findAdjacentReplayMoment(replay, 0, 1);
  if (laterTimestamps.length === 0) {
    assert.equal(forwardFromStart, null);
  } else {
    assert.equal(forwardFromStart, Math.min(...laterTimestamps), "first forward moment is the earliest recorded event after t=0");
  }

  // A Forge JSON download must re-import with its input streams intact.
  const jsonRoundTrip = normalizeReplayExport(JSON.parse(JSON.stringify(replay)), "fixture.forge.json");
  assert.equal(jsonRoundTrip.source.binaryParsedByForge, false, "JSON re-import must not inherit binary verification");
  assert.equal(jsonRoundTrip.integrity.checksumValid, null);
  assert.equal(jsonRoundTrip.summary.inputCount, replay.summary.inputCount);
  assert.deepEqual(jsonRoundTrip.inputs, replay.inputs);
  const jsonSnapshot = buildReplayViewerSnapshot(jsonRoundTrip, viewerDurationMs);
  assert.equal(jsonSnapshot.totalInputSamples, replay.summary.inputCount);
  assert.deepEqual(
    jsonSnapshot.players.map((snap) => [snap.entityId, snap.sampleTimestampMs, snap.inputState]),
    finalSnapshot.players.map((snap) => [snap.entityId, snap.sampleTimestampMs, snap.inputState])
  );

  const exportedText = JSON.stringify(replay);
  const importedFromFile = await readReplayJsonFile({
    name: "real-replay.forge.json",
    size: Buffer.byteLength(exportedText),
    text: async () => exportedText
  });
  const fileSnapshot = buildReplayViewerSnapshot(importedFromFile, viewerDurationMs);
  assert.equal(fileSnapshot.totalInputSamples, replay.summary.inputCount);
  assert.deepEqual(
    fileSnapshot.players.map((snap) => [snap.sampleTimestampMs, snap.inputState]),
    finalSnapshot.players.map((snap) => [snap.sampleTimestampMs, snap.inputState])
  );
});
