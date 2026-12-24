// Replay failure-mode matrix (v11.1.0) — the dossier's replay gate, applied
// to the main line: every documented failure path of the native decoder is
// exercised with a purpose-built fixture and must fail CLOSED with its clear,
// bounded message. Corrupt/truncated/oversized fixtures here are synthetic by
// necessity (real corrupt replays cannot be invented) — the point is that the
// parser refuses them safely, never that their "contents" mean anything.
//
// Fixture factory: a BitWriter mirroring src/replay-binary.js's BitReader and
// a local mirror of calculatePlayerChecksum so valid-base fixtures carry a
// correct embedded checksum. The checksum mirror is asserted against the
// parser itself at module load: if the parser's checksum logic ever changes,
// the first test below fails and the matrix must be updated with it.

import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { parseReplayPayload, readReplayBinaryFile } from "../src/replay-binary.js";

// Mirrors XOR_KEY in src/replay-binary.js (documented format constant from
// Talafhah1/BrawlhallaReplayReader, MIT — same source the decoder cites).
const XOR_KEY = Uint8Array.from([
  0x6b, 0x10, 0xde, 0x3c, 0x44, 0x4b, 0xd1, 0x46, 0xa0, 0x10, 0x52, 0xc1,
  0xb2, 0x31, 0xd3, 0x6a, 0xfb, 0xac, 0x11, 0xde, 0x06, 0x68, 0x08, 0x78,
  0x8c, 0xd5, 0xb3, 0xf9, 0x6a, 0x40, 0xd6, 0x13, 0x0c, 0xae, 0x9d, 0xc5,
  0xd4, 0x6b, 0x54, 0x72, 0xfc, 0x57, 0x5d, 0x1a, 0x06, 0x73, 0xc2, 0x51,
  0x4b, 0xb0, 0xc9, 0x8c, 0x78, 0x04, 0x11, 0x7a, 0xef, 0x74, 0x3e, 0x46,
  0x39, 0xa0, 0xc7, 0xa6
]);

class BitWriter {
  constructor() { this.bits = []; }
  writeBits(value, count) {
    for (let i = count - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  }
  writeBool(value) { this.writeBits(value ? 1 : 0, 1); }
  writeUInt32(value) { this.writeBits(value >>> 0, 32); }
  writeInt32(value) { this.writeUInt32(value < 0 ? value + 0x100000000 : value); }
  writeUInt16(value) { this.writeBits(value & 0xffff, 16); }
  writeInt16(value) { this.writeUInt16(value < 0 ? value + 0x10000 : value); }
  writeString(text) {
    const bytes = [...new TextEncoder().encode(text)];
    this.writeBits(bytes.length, 16);
    for (const byte of bytes) this.writeBits(byte, 8);
  }
  toBytes() {
    const out = new Uint8Array(Math.ceil(this.bits.length / 8));
    this.bits.forEach((bit, index) => { if (bit) out[index >>> 3] |= 0x80 >>> (index & 7); });
    return out;
  }
}

function popcount32(input) {
  let value = input >>> 0;
  value -= (value >>> 1) & 0x55555555;
  value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
  return (((value + (value >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function addChecksum(current, value, multiplier) {
  return (current + Math.imul(value >>> 0, multiplier)) >>> 0;
}

// Mirrors calculatePlayerChecksum in src/replay-binary.js for fixture authoring.
function mirrorChecksum(entities, levelId) {
  let checksum = 0;
  for (const player of entities) {
    checksum = addChecksum(checksum, player.colorSchemeId, 5);
    checksum = addChecksum(checksum, player.spawnBotId, 93);
    checksum = addChecksum(checksum, player.emitterId, 97);
    checksum = addChecksum(checksum, player.playerThemeId, 53);
    for (let i = 0; i < player.taunts.length; i++) checksum = addChecksum(checksum, player.taunts[i], 13 + i);
    checksum = addChecksum(checksum, player.winTauntId, 37);
    checksum = addChecksum(checksum, player.loseTauntId, 41);
    for (let i = 0; i < player.tauntDatabase.length; i++) {
      checksum = (checksum + Math.imul(popcount32(player.tauntDatabase[i]), 11 + i)) >>> 0;
    }
    checksum = addChecksum(checksum, player.team, 43);
    for (let i = 0; i < player.heroes.length; i++) {
      const hero = player.heroes[i];
      checksum = addChecksum(checksum, hero.heroId, 17 + i);
      checksum = addChecksum(checksum, hero.costumeId, 7 + i);
      checksum = addChecksum(checksum, hero.stance, 3 + i);
      checksum = addChecksum(checksum, ((hero.weaponSkin2 << 16) | hero.weaponSkin1) >>> 0, 2 + i);
    }
    if (!player.handicapsEnabled) checksum = (checksum + 29) >>> 0;
  }
  checksum = addChecksum(checksum, levelId, 47);
  return checksum % 173;
}

function writePlayer(writer, player, heroCount) {
  writer.writeUInt32(player.colorSchemeId);
  writer.writeUInt32(player.spawnBotId);
  writer.writeUInt32(player.companionId);
  writer.writeUInt32(player.emitterId);
  writer.writeUInt32(player.trailEffectId);
  writer.writeUInt32(player.playerThemeId);
  for (const taunt of player.taunts) writer.writeUInt32(taunt);
  writer.writeUInt16(player.winTauntId);
  writer.writeUInt16(player.loseTauntId);
  for (const word of player.tauntDatabase) { writer.writeBool(true); writer.writeUInt32(word); }
  writer.writeBool(false); // tauntDatabase terminator
  writer.writeUInt16(player.avatarId);
  writer.writeInt32(player.team);
  writer.writeInt32(player.connectionTime);
  for (let i = 0; i < heroCount; i++) {
    const hero = player.heroes[i];
    writer.writeUInt32(hero.heroId);
    writer.writeUInt32(hero.costumeId);
    writer.writeUInt32(hero.stance);
    writer.writeUInt16(hero.weaponSkin2);
    writer.writeUInt16(hero.weaponSkin1);
  }
  writer.writeBool(player.isBot);
  writer.writeBool(player.handicapsEnabled);
}

function defaultPlayer() {
  return {
    colorSchemeId: 1, spawnBotId: 0, companionId: 0, emitterId: 0, trailEffectId: 0,
    playerThemeId: 0, taunts: [0, 0, 0, 0, 0, 0, 0, 0], winTauntId: 0, loseTauntId: 0,
    tauntDatabase: [], avatarId: 0, team: 0, connectionTime: 0,
    heroes: [{ heroId: 5, costumeId: 0, stance: 0, weaponSkin2: 0, weaponSkin1: 0 }],
    isBot: false, handicapsEnabled: false
  };
}

/**
 * Build a format-271 payload with full control over every section.
 * options: { version, players: [name...], heroCount, inputs: {entityId: [[ts, state]...]},
 *            lengthMs, results: {entityId: result}, deaths: [[entityId, ts]...],
 *            checksumOverride, omitPlayerData, omitInputs, omitResults, omitStop,
 *            appendPacketStates: [n...], skipChecksumField, heroCountOverride }
 */
function buildReplayBits(options = {}) {
  const version = options.version ?? 271;
  const heroCount = options.heroCount ?? 1;
  const names = options.players ?? ["Alice", "Bjorn"];
  const players = names.map((name) => ({ ...defaultPlayer(), _name: name }));
  const levelId = options.levelId ?? 1;

  const writer = new BitWriter();
  writer.writeUInt32(version);

  // Packet 3 — seed / playlist / online flag.
  writer.writeBits(3, 4);
  writer.writeInt32(options.randomSeed ?? 12345);
  writer.writeUInt32(options.playlistId ?? 7);
  if ((options.playlistId ?? 7) !== 0) writer.writeString(options.playlistName ?? "Forge Failure Matrix");
  writer.writeBool(options.onlineGame ?? false);

  // Packet 4 — game settings + players + checksum.
  if (!options.omitPlayerData) {
    writer.writeBits(4, 4);
    for (let i = 0; i < 15; i++) writer.writeUInt32(0); // gameSettings
    writer.writeUInt32(levelId);
    writer.writeUInt16(options.heroCountOverride ?? heroCount);
    players.forEach((player, index) => {
      writer.writeBool(true);
      writer.writeInt32(player._entityId ?? index + 1);
      writer.writeInt32(player._playerId ?? 100 + index);
      writer.writeString(player._name);
      writePlayer(writer, player, heroCount);
    });
    writer.writeBool(false); // entity loop terminator
    if (!options.skipChecksumField) {
      const stored = options.checksumOverride ?? mirrorChecksum(players, levelId);
      writer.writeUInt32(stored);
    }
    if (options.duplicatePlayerData) {
      // A second, fully valid player-data section: structurally well-formed,
      // semantically forbidden.
      writer.writeBits(4, 4);
      for (let i = 0; i < 15; i++) writer.writeUInt32(0);
      writer.writeUInt32(levelId);
      writer.writeUInt16(heroCount);
      players.forEach((player, index) => {
        writer.writeBool(true);
        writer.writeInt32(player._entityId ?? index + 1);
        writer.writeInt32(player._playerId ?? 100 + index);
        writer.writeString(player._name);
        writePlayer(writer, player, heroCount);
      });
      writer.writeBool(false);
      writer.writeUInt32(mirrorChecksum(players, levelId));
    }
  }

  // Packet 1 — recorded input streams.
  if (!options.omitInputs) {
    writer.writeBits(1, 4);
    const streams = options.inputs ?? {
      1: [[1000, 0x0090], [2000, 0x0004], [3000, 0x0010]],
      2: [[1500, 0x0008], [2500, 0x0040]]
    };
    for (const [entityId, records] of Object.entries(streams)) {
      writer.writeBool(true);
      writer.writeBits(Number(entityId), 5);
      const count = options.inputCountOverride ?? records.length;
      writer.writeInt32(count);
      for (let i = 0; i < Math.min(count, records.length); i++) {
        writer.writeInt32(records[i][0]);
        writer.writeBool(true);
        writer.writeBits(records[i][1], 14);
      }
    }
    writer.writeBool(false);
  }

  // Packet 6 — length / results / fanfare.
  if (!options.omitResults) {
    writer.writeBits(6, 4);
    writer.writeUInt32(options.lengthMs ?? 60000);
    const results = options.results ?? { 1: 1, 2: 0 };
    if (results) {
      writer.writeBool(true);
      for (const [entityId, result] of Object.entries(results)) {
        writer.writeBool(true);
        writer.writeBits(Number(entityId), 5);
        writer.writeInt16(result);
      }
      writer.writeBool(false);
    } else {
      writer.writeBool(false);
    }
    writer.writeUInt32(options.fanfareId ?? 0);
  }

  // Packet 5 — deaths.
  const deaths = options.deaths ?? [[1, 53000], [2, 58000]];
  if (deaths) {
    writer.writeBits(5, 4);
    for (const [entityId, timestamp] of deaths) {
      writer.writeBool(true);
      writer.writeBits(entityId, 5);
      writer.writeInt32(timestamp);
    }
    writer.writeBool(false);
  }

  if (!options.omitStop) writer.writeBits(2, 4);
  for (const state of options.appendPacketStates ?? []) writer.writeBits(state, 4);
  return writer;
}

function xorEncode(bytes) {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ XOR_KEY[i % XOR_KEY.length];
  return out;
}

function parse(options, label = "matrix.replay") {
  return parseReplayPayload(xorEncode(buildReplayBits(options).toBytes()), label);
}

function expectFailure(options, pattern, label = "matrix.replay") {
  assert.throws(() => parse(options, label), (error) => pattern.test(error.message), `expected failure matching ${pattern}`);
}

// ---------------------------------------------------------------------------
// Happy path: the factory itself must produce a fixture the real parser fully
// accepts, proving every mutation below is a real mutation of a valid file.
// ---------------------------------------------------------------------------

test("fixture factory produces a fully valid format-271 replay (and its checksum mirror matches the parser)", () => {
  const replay = parse({});
  assert.equal(replay.source.rawFormatVersion, 271);
  assert.equal(replay.integrity.checksumValid, true, "checksum mirror must agree with the parser's checksum logic");
  assert.equal(replay.summary.playerCount, 2);
  assert.equal(replay.summary.inputCount, 5);
  assert.equal(replay.summary.deathCount, 2);
  assert.equal(replay.summary.resultEntryCount, 2);
  assert.deepEqual(replay.warnings, []);
});

// ---------------------------------------------------------------------------
// Header / container level
// ---------------------------------------------------------------------------

test("rejects format version 267 (below the supported 268–272 range)", () => {
  expectFailure({ version: 267 }, /Unsupported replay format version 267/);
});

test("accepts format version 272 under checksum-verified forward compatibility", () => {
  const replay = parse({ version: 272 });
  assert.equal(replay.source.rawFormatVersion, 272);
  assert.equal(replay.integrity.checksumValid, true, "272 files must still pass the embedded checksum gate");
  assert.ok(replay.source.layoutAssumption, "forward-compat parse must record the layout assumption");
  assert.match(replay.source.parserFormat, /268-272/);
  assert.equal(replay.warnings.length, 1, "exactly the forward-compat warning");
  assert.match(replay.warnings[0], /newer than the last documented binary layout/);
});

test("rejects format version 273 (above the checksum-verified forward-compat ceiling)", () => {
  expectFailure({ version: 273 }, /Unsupported replay format version 273.*accepts formats 268-272/s);
});

test("a format-272 file whose embedded checksum fails is rejected honestly, not decoded with guessed fields", () => {
  expectFailure(
    { version: 272, checksumOverride: (mirrorChecksum([defaultPlayer(), defaultPlayer()], 1) + 1) % 173 },
    /Replay checksum mismatch.*format version 272.*changed layout/s
  );
});

test("rejects payloads that are empty or trivially small", () => {
  assert.throws(() => parseReplayPayload(new Uint8Array(0)), /invalid size/);
  assert.throws(() => parseReplayPayload(new Uint8Array(4)), /invalid size/);
});

test("rejects non-byte-array payloads", () => {
  assert.throws(() => parseReplayPayload("not bytes"), /must be a byte array/);
  assert.throws(() => parseReplayPayload(null), /must be a byte array/);
});

test("rejects a payload truncated mid-player-data with a bounded end-of-data error", () => {
  const bytes = xorEncode(buildReplayBits().toBytes());
  const cut = bytes.slice(0, Math.floor(bytes.length * 0.55));
  assert.throws(() => parseReplayPayload(cut), /Replay ended/);
});

test("rejects a payload truncated inside the header version field", () => {
  const bytes = xorEncode(buildReplayBits().toBytes());
  assert.throws(() => parseReplayPayload(bytes.slice(0, 2)), /invalid size/);
});

// ---------------------------------------------------------------------------
// Checksum / integrity
// ---------------------------------------------------------------------------

test("rejects a corrupted embedded checksum", () => {
  expectFailure({ checksumOverride: (mirrorChecksum([defaultPlayer(), defaultPlayer()], 1) + 1) % 173 }, /Replay checksum mismatch/);
});

test("rejects a replay whose player-data section is missing the checksum field", () => {
  expectFailure({ skipChecksumField: true }, /Replay ended|checksum/);
});

// ---------------------------------------------------------------------------
// Structural invariants
// ---------------------------------------------------------------------------

test("rejects duplicate player-data sections", () => {
  expectFailure({ duplicatePlayerData: true }, /duplicate player-data/);
});

test("rejects packet state 8 (the game's own invalid-replay marker)", () => {
  // Appended states must come before the stop packet, otherwise the loop has
  // already stopped and would never see them.
  expectFailure({ omitStop: true, appendPacketStates: [8] }, /invalid packet state 8/);
});

test("rejects unknown packet states", () => {
  expectFailure({ omitStop: true, appendPacketStates: [9] }, /Unknown replay packet state 9/);
  expectFailure({ omitStop: true, appendPacketStates: [12] }, /Unknown replay packet state 12/);
});

test("rejects a replay without any player-data section", () => {
  expectFailure({ omitPlayerData: true }, /did not contain a player-data section/);
});

test("rejects a player-data section that contains no entities", () => {
  // heroCount 1 with an immediately-terminated entity loop is structurally
  // buildable by hand; the parser refuses empty rosters.
  const writer = buildReplayBits();
  const bits = new BitWriter();
  // Rebuild manually: version + packet 3 + packet 4 with zero entities.
  bits.writeUInt32(271);
  bits.writeBits(3, 4); bits.writeInt32(1); bits.writeUInt32(0); bits.writeBool(false);
  bits.writeBits(4, 4);
  for (let i = 0; i < 15; i++) bits.writeUInt32(0);
  bits.writeUInt32(1); bits.writeUInt16(1);
  bits.writeBool(false); // zero entities
  bits.writeUInt32(mirrorChecksum([], 1));
  bits.writeBits(2, 4);
  assert.throws(() => parseReplayPayload(xorEncode(bits.toBytes())), /contains no entities/);
});

test("rejects unsupported legend counts (0 and 6)", () => {
  expectFailure({ heroCountOverride: 0 }, /unsupported legend count/);
  expectFailure({ heroCountOverride: 6 }, /unsupported legend count/);
});

// ---------------------------------------------------------------------------
// Input stream bounds
// ---------------------------------------------------------------------------

test("rejects per-entity input counts beyond the 2,000,000 safe limit", () => {
  expectFailure({ inputCountOverride: 2_000_001 }, /Invalid input count/);
});

test("rejects negative input counts", () => {
  expectFailure({ inputCountOverride: -5 }, /Invalid input count/);
});

test("rejects replay strings beyond the 4096-byte safe limit", () => {
  expectFailure({ playlistName: "x".repeat(5000) }, /string exceeds/);
});

// ---------------------------------------------------------------------------
// The file-API layer (readReplayBinaryFile): container-level failures
// ---------------------------------------------------------------------------

function fakeFile(bytes, name = "matrix.replay", size) {
  return {
    name,
    size: size ?? bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
}

test("file layer: rejects files larger than the 20 MB compressed limit", async () => {
  await assert.rejects(
    () => readReplayBinaryFile(fakeFile(new Uint8Array(8), "big.replay", 21 * 1024 * 1024)),
    /20 MB safety limit/
  );
});

test("file layer: rejects files too small to be valid", async () => {
  await assert.rejects(() => readReplayBinaryFile(fakeFile(new Uint8Array(4))), /too small/);
});

test("file layer: rejects a non-file argument with a helpful message", async () => {
  await assert.rejects(() => readReplayBinaryFile(null), /Choose a Brawlhalla .replay file/);
});

test("file layer: fails closed on a damaged zlib container", async () => {
  const garbage = Uint8Array.from([0x78, 0x9c, 0xde, 0xad, 0xbe, 0xef, 0x00, 0x11, 0x22, 0x33]);
  await assert.rejects(() => readReplayBinaryFile(fakeFile(garbage)), /decompression failed|damaged/);
});

test("file layer: rejects a decompressed payload beyond the 64 MB safety limit (zlib bomb guard)", async () => {
  const bomb = deflateSync(new Uint8Array(65 * 1024 * 1024).fill(0));
  await assert.rejects(() => readReplayBinaryFile(fakeFile(bomb)), /64 MB safety limit/);
});

test("file layer: a valid container with an unsupported inner version still fails closed", async () => {
  // 267 is below the documented 268–271 range (270 would be SUPPORTED — the
  // version gate is what must fail here, before any content is trusted).
  const compressed = deflateSync(xorEncode(buildReplayBits({ version: 267 }).toBytes()));
  await assert.rejects(() => readReplayBinaryFile(fakeFile(compressed)), /Unsupported replay format version 267/);
});

test("file layer: happy path — a valid container decodes end-to-end", async () => {
  const compressed = deflateSync(xorEncode(buildReplayBits({}).toBytes()));
  const replay = await readReplayBinaryFile(fakeFile(compressed, "happy.replay"));
  assert.equal(replay.integrity.checksumValid, true);
  assert.equal(replay.summary.playerCount, 2);
});
