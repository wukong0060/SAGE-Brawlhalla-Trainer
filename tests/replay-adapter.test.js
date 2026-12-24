import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeReplayExport, readReplayJsonFile } from "../src/replay-adapter.js";

const fixture = JSON.parse(await readFile(new URL("./fixtures/synthetic-replay-export.json", import.meta.url), "utf8"));

test("normalizes third-party replay-reader JSON and preserves timestamped input records", () => {
  const replay = normalizeReplayExport(fixture, "synthetic.json");
  assert.equal(replay.schemaVersion, "forge.replay.v3-json");
  assert.equal(replay.source.binaryParsedByForge, false);
  assert.equal(replay.source.rawFormatVersion, 999);
  assert.equal(replay.metadata.elapsedDurationSeconds, 12.345);
  assert.equal(replay.metadata.timeLimitSeconds, 480);
  assert.equal(replay.metadata.lengthMs, 12345);
  assert.equal(replay.summary.playerCount, 2);
  assert.equal(replay.summary.deathCount, 2);
  assert.equal(replay.summary.inputCount, 3);
  assert.equal(replay.players[0].heroId, 10);
  assert.deepEqual(replay.deaths.map((death) => death.timestampMs), [12000, 25000]);
  assert.deepEqual(replay.inputs["1"], [
    { timestampMs: 0, inputState: 0 },
    { timestampMs: 16, inputState: 8 }
  ]);
  assert.equal(replay.inputSummary.activeSampleCounts.moveRight, 1);
  assert.deepEqual(replay.warnings, []);
});

test("re-imports Forge's own JSON export without inheriting binary verification", () => {
  const forgeExport = {
    schemaVersion: "forge.replay.v3",
    source: { parser: "Forge native replay decoder", filename: "sample.replay", rawFormatVersion: 271, binaryParsedByForge: true },
    metadata: { lengthMs: 1000, playlistId: 2, playlistName: "Ranked", onlineGame: true, levelId: 4, heroCount: 1, resultEntryCount: 1, gameSettings: { durationSeconds: 480, maxPlayers: 2 } },
    integrity: { checksumStored: 12, checksumCalculated: 12, checksumValid: true },
    players: [{ entityId: 1, name: "Player A", team: 1, bot: false, heroIds: [3], heroes: [{ heroId: 3, costumeId: 7, stance: 1 }], inputCount: 2, result: 1 }],
    deaths: [{ entityId: 1, timestampMs: 900 }],
    inputs: { "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 100, inputState: 8 }] },
    summary: { playerCount: 1, deathCount: 1, inputCount: 2, resultEntryCount: 1 }
  };
  const replay = normalizeReplayExport(forgeExport, "sample.forge.json");
  assert.equal(replay.source.parser, "Forge normalized JSON re-import");
  assert.equal(replay.source.originalBinaryParsedByForge, true);
  assert.equal(replay.source.binaryParsedByForge, false);
  assert.equal(replay.integrity.checksumValid, null);
  assert.equal(replay.integrity.originalChecksumValid, true);
  assert.deepEqual(replay.inputs["1"], forgeExport.inputs["1"]);
  assert.equal(replay.players[0].heroId, 3);
  assert.equal(replay.summary.inputCount, 2);
});

test("rejects malformed or unsupported exports and invalid input-state records", () => {
  assert.throws(() => normalizeReplayExport(null), /JSON object/);
  assert.throws(() => normalizeReplayExport({ entities: [], deaths: [], inputs: {} }), /player count/);
  assert.throws(() => normalizeReplayExport({ ...fixture, entities: [{ id: 1, data: {} }, { id: 1, data: {} }] }), /duplicate/i);
  assert.throws(() => normalizeReplayExport({ ...fixture, deaths: [{ entityId: 1, timestamp: -1 }] }), /Invalid death event timestamp/);
  assert.throws(() => normalizeReplayExport({ ...fixture, inputs: { "1": [{ timestamp: 1, inputState: 0x4000 }] } }), /14-bit input state/);
  assert.throws(() => normalizeReplayExport({ ...fixture, inputs: { "1": [{ timestamp: -1, inputState: 0 }] } }), /input timestamp/);
});

test("flags death and input records with unknown entity IDs", () => {
  const replay = normalizeReplayExport({ ...fixture, inputs: { ...fixture.inputs, "31": [{ timestamp: 5, inputState: 1 }] }, deaths: [{ entityId: 30, timestamp: 50 }] });
  assert.deepEqual(replay.summary.unknownInputEntityIds, [31]);
  assert.deepEqual(replay.summary.unknownDeathEntityIds, [30]);
  assert.equal(replay.inputs["31"][0].timestampMs, 5);
  assert.equal(replay.warnings.length, 2);
});

test("keeps JSON inputs decodable while leaving binary integrity unverified", () => {
  const replay = normalizeReplayExport(fixture);
  assert.equal(replay.players[0].inputCount, 2);
  assert.equal(replay.inputs["1"][1].inputState, 8);
  assert.equal(replay.integrity.checksumValid, null);
  assert.ok(replay.limitations.some((item) => /not reverified/.test(item)));
});


test("reads a JSON replay file through the same bounded file-import path as the UI", async () => {
  const payload = JSON.stringify(fixture);
  const file = { name: "review-export.json", size: Buffer.byteLength(payload), text: async () => payload };
  const replay = await readReplayJsonFile(file);
  assert.equal(replay.source.filename, "review-export.json");
  assert.equal(replay.summary.inputCount, 3);
  assert.deepEqual(replay.inputs["1"], [
    { timestampMs: 0, inputState: 0 },
    { timestampMs: 16, inputState: 8 }
  ]);
  await assert.rejects(readReplayJsonFile(null), /Choose a JSON replay export/);
  await assert.rejects(readReplayJsonFile({ name: "large.json", size: 20 * 1024 * 1024 + 1, text: async () => "{}" }), /20 MB safety limit/);
  await assert.rejects(readReplayJsonFile({ name: "broken.json", size: 2, text: async () => "{}{" }), /not valid JSON/);
});
