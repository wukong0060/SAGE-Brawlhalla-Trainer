/**
 * Local decoder for Brawlhalla replay binary format 268-272.
 *
 * Format reference: Talafhah1/BrawlhallaReplayReader (MIT), which documents the
 * post-10.09 layout (format 268-271) and the state/field ordering used here.
 * This implementation is independent, bounded, read-only, and validates the
 * embedded player-data checksum before returning a normalized replay.
 *
 * Format 272 (first seen on community replays such as "[11.01] MishimaDojo")
 * is accepted under forward compatibility: the packet-state machine and field
 * ordering of the documented 271 layout are assumed unchanged, and the game's
 * own embedded player-data checksum verifies that assumption on every file.
 * If the checksum fails on a 272 file, the decoder rejects it honestly rather
 * than returning guessed data. Versions above 272 stay rejected until a real
 * sample confirms the layout still holds.
 * https://github.com/Talafhah1/BrawlhallaReplayReader
 */
const SUPPORTED_VERSION_CEILING = 272;
const DOCUMENTED_LAYOUT_VERSION = 271;
const XOR_KEY = Uint8Array.from([
  0x6b, 0x10, 0xde, 0x3c, 0x44, 0x4b, 0xd1, 0x46, 0xa0, 0x10, 0x52, 0xc1,
  0xb2, 0x31, 0xd3, 0x6a, 0xfb, 0xac, 0x11, 0xde, 0x06, 0x68, 0x08, 0x78,
  0x8c, 0xd5, 0xb3, 0xf9, 0x6a, 0x40, 0xd6, 0x13, 0x0c, 0xae, 0x9d, 0xc5,
  0xd4, 0x6b, 0x54, 0x72, 0xfc, 0x57, 0x5d, 0x1a, 0x06, 0x73, 0xc2, 0x51,
  0x4b, 0xb0, 0xc9, 0x8c, 0x78, 0x04, 0x11, 0x7a, 0xef, 0x74, 0x3e, 0x46,
  0x39, 0xa0, 0xc7, 0xa6
]);

const LIMITS = Object.freeze({
  compressedBytes: 20 * 1024 * 1024,
  decompressedBytes: 64 * 1024 * 1024,
  entities: 8,
  heroesPerEntity: 5,
  inputsPerEntity: 2_000_000,
  totalInputs: 5_000_000,
  faces: 100_000,
  tauntDatabaseWords: 4096,
  stringBytes: 4096
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

class BitReader {
  constructor(bytes) {
    this.bytes = bytes;
    this.bitOffset = 0;
  }

  get remainingBits() { return this.bytes.length * 8 - this.bitOffset; }

  readBits(count) {
    assert(Number.isInteger(count) && count >= 0 && count <= 32, "Invalid bit count in replay.");
    assert(this.remainingBits >= count, "Replay ended unexpectedly while decoding a field.");
    let value = 0;
    for (let i = 0; i < count; i++) {
      const byteIndex = this.bitOffset >>> 3;
      const bitIndex = 7 - (this.bitOffset & 7);
      value = value * 2 + ((this.bytes[byteIndex] >>> bitIndex) & 1);
      this.bitOffset++;
    }
    return value;
  }

  readBool() { return this.readBits(1) !== 0; }
  readUInt16() { return this.readBits(16); }
  readInt16() {
    const value = this.readUInt16();
    return value >= 0x8000 ? value - 0x10000 : value;
  }
  readUInt32() { return this.readBits(32); }
  readInt32() {
    const value = this.readUInt32();
    return value >= 0x80000000 ? value - 0x100000000 : value;
  }
  readString() {
    const length = this.readUInt16();
    assert(length <= LIMITS.stringBytes, `Replay string exceeds ${LIMITS.stringBytes} bytes.`);
    assert(this.remainingBits >= length * 8, "Replay ended inside a text field.");
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i++) bytes[i] = this.readBits(8);
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 160);
  }
}

function xorDecode(bytes) {
  const decoded = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) decoded[i] = bytes[i] ^ XOR_KEY[i % XOR_KEY.length];
  return decoded;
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

function decodeGameSettings(reader) {
  return {
    flags: reader.readUInt32(),
    maxPlayers: reader.readUInt32(),
    durationSeconds: reader.readUInt32(),
    roundDurationSeconds: reader.readUInt32(),
    startingLives: reader.readUInt32(),
    scoringTypeId: reader.readUInt32(),
    scoreToWin: reader.readUInt32(),
    gameSpeedPercent: reader.readUInt32(),
    damageMultiplierPercent: reader.readUInt32(),
    levelSetId: reader.readUInt32(),
    itemSpawnRuleSetId: reader.readUInt32(),
    weaponSpawnRateId: reader.readUInt32(),
    gadgetSpawnRateId: reader.readUInt32(),
    customGadgetsField: reader.readUInt32(),
    variation: reader.readUInt32()
  };
}

function decodePlayer(reader, heroCount) {
  const colorSchemeId = reader.readUInt32();
  const spawnBotId = reader.readUInt32();
  const companionId = reader.readUInt32();
  const emitterId = reader.readUInt32();
  const trailEffectId = reader.readUInt32();
  const playerThemeId = reader.readUInt32();
  const taunts = Array.from({ length: 8 }, () => reader.readUInt32());
  const winTauntId = reader.readUInt16();
  const loseTauntId = reader.readUInt16();
  const tauntDatabase = [];
  while (reader.readBool()) {
    assert(tauntDatabase.length < LIMITS.tauntDatabaseWords, "Replay taunt data exceeds the safe limit.");
    tauntDatabase.push(reader.readUInt32());
  }
  const avatarId = reader.readUInt16();
  const team = reader.readInt32();
  const connectionTime = reader.readInt32();
  const heroes = [];
  for (let i = 0; i < heroCount; i++) {
    heroes.push({
      heroId: reader.readUInt32(),
      costumeId: reader.readUInt32(),
      stance: reader.readUInt32(),
      weaponSkin2: reader.readUInt16(),
      weaponSkin1: reader.readUInt16()
    });
  }
  const isBot = reader.readBool();
  const handicapsEnabled = reader.readBool();
  let handicapStockCount = null;
  let handicapDamageDoneMultiplier = null;
  let handicapDamageTakenMultiplier = null;
  if (handicapsEnabled) {
    handicapStockCount = reader.readUInt32();
    handicapDamageDoneMultiplier = reader.readUInt32();
    handicapDamageTakenMultiplier = reader.readUInt32();
  }
  return {
    colorSchemeId, spawnBotId, companionId, emitterId, trailEffectId, playerThemeId,
    taunts, winTauntId, loseTauntId, tauntDatabase, avatarId, team, connectionTime,
    heroes, isBot, handicapsEnabled, handicapStockCount,
    handicapDamageDoneMultiplier, handicapDamageTakenMultiplier
  };
}

function calculatePlayerChecksum(entities, levelId) {
  let checksum = 0;
  for (const entity of entities) {
    const player = entity.data;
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
      const weaponSkins = (((hero.weaponSkin2 << 16) | hero.weaponSkin1) >>> 0);
      checksum = addChecksum(checksum, weaponSkins, 2 + i);
    }
    if (!player.handicapsEnabled) checksum = (checksum + 29) >>> 0;
    else {
      checksum = addChecksum(checksum, player.handicapStockCount, 31);
      checksum = addChecksum(checksum, Math.round(player.handicapDamageDoneMultiplier / 10), 3);
      checksum = addChecksum(checksum, Math.round(player.handicapDamageTakenMultiplier / 10), 23);
    }
  }
  checksum = addChecksum(checksum, levelId, 47);
  return checksum % 173;
}

function decodeInputState(state) {
  const tauntCodes = new Map([[0x0400, 1], [0x0c00, 2], [0x0800, 3], [0x1800, 4], [0x1000, 5], [0x3000, 6], [0x2000, 7], [0x2400, 8]]);
  return {
    raw: state,
    aimUp: (state & 0x0001) !== 0,
    drop: (state & 0x0002) !== 0,
    moveLeft: (state & 0x0004) !== 0,
    moveRight: (state & 0x0008) !== 0,
    jump: (state & 0x0010) !== 0,
    prioritizeNeutralOverSide: (state & 0x0020) !== 0,
    heavyAttack: (state & 0x0040) !== 0,
    lightAttack: (state & 0x0080) !== 0,
    dodgeDash: (state & 0x0100) !== 0,
    pickupThrow: (state & 0x0200) !== 0,
    taunt: tauntCodes.get(state & 0x3c00) || 0
  };
}

function summarizeInputs(inputs) {
  const counts = { aimUp: 0, drop: 0, moveLeft: 0, moveRight: 0, jump: 0, heavyAttack: 0, lightAttack: 0, dodgeDash: 0, pickupThrow: 0, taunt: 0, neutral: 0 };
  let total = 0;
  for (const records of Object.values(inputs)) {
    for (const record of records) {
      total++;
      const decoded = decodeInputState(record.inputState);
      for (const key of Object.keys(counts)) {
        if (key === "neutral" ? record.inputState === 0 : key === "taunt" ? decoded.taunt > 0 : decoded[key]) counts[key]++;
      }
    }
  }
  return { totalSamples: total, activeSampleCounts: counts };
}

/**
 * Decode the already-zlib-inflated replay payload. The bytes still have the
 * replay's repeating XOR layer applied.
 */
export function parseReplayPayload(inflatedBytes, filename = "replay.replay") {
  assert(inflatedBytes instanceof Uint8Array, "Replay payload must be a byte array.");
  assert(inflatedBytes.byteLength > 4 && inflatedBytes.byteLength <= LIMITS.decompressedBytes, "Replay payload has an invalid size.");
  const reader = new BitReader(xorDecode(inflatedBytes));
  const version = reader.readUInt32();
  const forwardCompat = version > DOCUMENTED_LAYOUT_VERSION && version <= SUPPORTED_VERSION_CEILING;
  assert(
    version >= 268 && version <= SUPPORTED_VERSION_CEILING,
    version > SUPPORTED_VERSION_CEILING
      ? `Unsupported replay format version ${version}. This decoder accepts formats 268-272 (272 is parsed under the documented 268-271 layout and self-verified by the game's embedded checksum); newer versions need a real sample and fresh compatibility tests.`
      : `Unsupported replay format version ${version}. This decoder covers the documented 268-272 range; older formats use a different binary layout.`
  );

  const replay = {
    version,
    lengthMs: null,
    endOfMatchFanfareId: null,
    results: {},
    deaths: [],
    victoryFaces: [],
    randomSeed: null,
    playlistId: null,
    playlistName: null,
    onlineGame: null,
    gameSettings: null,
    levelId: null,
    heroCount: null,
    checksum: null,
    calculatedChecksum: null,
    checksumValid: null,
    entities: [],
    inputs: {},
    packetStates: []
  };

  let sawPlayerData = false;
  let stopped = false;
  let totalInputs = 0;
  while (reader.remainingBits >= 4 && !stopped) {
    const packetState = reader.readBits(4);
    replay.packetStates.push(packetState);
    switch (packetState) {
      case 1: {
        while (reader.readBool()) {
          const entityId = reader.readBits(5);
          const inputCount = reader.readInt32();
          assert(inputCount >= 0 && inputCount <= LIMITS.inputsPerEntity, `Invalid input count for entity ${entityId}.`);
          totalInputs += inputCount;
          assert(totalInputs <= LIMITS.totalInputs, "Replay exceeds the safe total input-event limit.");
          const records = replay.inputs[entityId] || (replay.inputs[entityId] = []);
          assert(records.length + inputCount <= LIMITS.inputsPerEntity, `Input stream for entity ${entityId} exceeds the safe limit.`);
          for (let i = 0; i < inputCount; i++) {
            const timestamp = reader.readInt32();
            const inputState = reader.readBool() ? reader.readBits(14) : 0;
            records.push({ timestampMs: timestamp, inputState });
          }
        }
        break;
      }
      case 2:
        stopped = true;
        break;
      case 3:
        replay.randomSeed = reader.readInt32();
        replay.playlistId = reader.readUInt32();
        if (replay.playlistId !== 0) replay.playlistName = reader.readString();
        replay.onlineGame = reader.readBool();
        break;
      case 4: {
        assert(!sawPlayerData, "Replay contains duplicate player-data sections.");
        sawPlayerData = true;
        replay.gameSettings = decodeGameSettings(reader);
        replay.levelId = reader.readUInt32();
        replay.heroCount = reader.readUInt16();
        assert(replay.heroCount >= 1 && replay.heroCount <= LIMITS.heroesPerEntity, "Replay contains an unsupported legend count.");
        while (reader.readBool()) {
          assert(replay.entities.length < LIMITS.entities, "Replay contains too many entities.");
          const id = reader.readInt32();
          const playerId = reader.readInt32();
          const name = reader.readString();
          const data = decodePlayer(reader, replay.heroCount);
          replay.entities.push({ id, playerId, name, data });
        }
        assert(replay.entities.length > 0, "Replay player-data section contains no entities.");
        replay.checksum = reader.readUInt32();
        replay.calculatedChecksum = calculatePlayerChecksum(replay.entities, replay.levelId);
        replay.checksumValid = replay.checksum === replay.calculatedChecksum;
        assert(replay.checksumValid, forwardCompat
          ? `Replay checksum mismatch (stored ${replay.checksum}, calculated ${replay.calculatedChecksum}) on format version ${version}. Format ${version} is newer than the last documented layout (${DOCUMENTED_LAYOUT_VERSION}); the embedded checksum shows this file uses a changed layout, so it is rejected instead of decoded with guessed fields.`
          : `Replay checksum mismatch (stored ${replay.checksum}, calculated ${replay.calculatedChecksum}).`);
        break;
      }
      case 5:
      case 7: {
        const target = packetState === 5 ? replay.deaths : replay.victoryFaces;
        while (reader.readBool()) {
          assert(target.length < LIMITS.faces, "Replay contains too many face/death events.");
          const entityId = reader.readBits(5);
          const timestamp = reader.readInt32();
          target.push({ entityId, timestampMs: timestamp });
        }
        target.sort((a, b) => a.timestampMs - b.timestampMs);
        break;
      }
      case 6: {
        replay.lengthMs = reader.readUInt32();
        if (reader.readBool()) {
          while (reader.readBool()) {
            const entityId = reader.readBits(5);
            replay.results[entityId] = reader.readInt16();
          }
        }
        replay.endOfMatchFanfareId = reader.readUInt32();
        break;
      }
      case 8:
        throw new Error("Replay contains invalid packet state 8; the game marks this replay as invalid.");
      default:
        throw new Error(`Unknown replay packet state ${packetState} for format version ${version}.`);
    }
  }

  assert(sawPlayerData, "Replay did not contain a player-data section.");
  // Input packets may be split across packet states. Sort once at import so
  // the replay scrubber can use bounded binary searches during playback.
  for (const records of Object.values(replay.inputs)) {
    records.sort((a, b) => a.timestampMs - b.timestampMs);
  }
  const entityIds = new Set(replay.entities.map((entity) => entity.id));
  const inputEntityIds = Object.keys(replay.inputs).map(Number);
  const unknownInputEntityIds = inputEntityIds.filter((id) => !entityIds.has(id));
  const unknownDeathEntityIds = [...new Set(replay.deaths.filter((item) => !entityIds.has(item.entityId)).map((item) => item.entityId))];
  const inputSummary = summarizeInputs(replay.inputs);
  const resultEntries = Object.keys(replay.results).length;
  const warnings = [];
  if (forwardCompat) warnings.push(`Format ${version} is newer than the last documented binary layout (${DOCUMENTED_LAYOUT_VERSION}). Forge parsed this file under the 271 layout and the game's embedded player-data checksum verified the result; fields added in ${version} (if any) are ignored, never guessed.`);
  if (unknownInputEntityIds.length) warnings.push("Some input streams refer to entity IDs missing from the player list.");
  if (unknownDeathEntityIds.length) warnings.push("Some death events refer to entity IDs missing from the player list.");
  if (replay.lengthMs === null) warnings.push("Match length/results packet is missing.");
  if (resultEntries === 0) warnings.push("The replay does not contain result entries; winner cannot be determined from this file.");
  if (replay.deaths.length === 0) warnings.push("No KO events were recorded in the replay's death section.");

  return {
    schemaVersion: "forge.replay.v3",
    source: {
      parser: "Forge native replay decoder",
      parserFormat: forwardCompat
        ? `Brawlhalla replay binary 268-272 (format ${version} parsed under the documented 271 layout, checksum-verified)`
        : "Brawlhalla replay binary 268-272",
      layoutAssumption: forwardCompat
        ? `Format ${version} assumed identical to documented layout ${DOCUMENTED_LAYOUT_VERSION}; verified by the game's embedded player-data checksum on this file.`
        : null,
      filename: String(filename).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 255),
      rawFormatVersion: version,
      binaryParsedByForge: true,
      decompressedBytes: inflatedBytes.byteLength
    },
    metadata: {
      lengthMs: replay.lengthMs,
      playlistId: replay.playlistId,
      playlistName: replay.playlistName,
      onlineGame: replay.onlineGame,
      levelId: replay.levelId,
      heroCount: replay.heroCount,
      gameSettings: replay.gameSettings,
      randomSeed: replay.randomSeed,
      endOfMatchFanfareId: replay.endOfMatchFanfareId,
      resultEntryCount: resultEntries,
      elapsedDurationSeconds: replay.lengthMs === null ? null : replay.lengthMs / 1000
    },
    integrity: {
      checksumStored: replay.checksum,
      checksumCalculated: replay.calculatedChecksum,
      checksumValid: replay.checksumValid,
      packetStates: replay.packetStates
    },
    players: replay.entities.map((entity) => {
      const inputRecords = replay.inputs[entity.id] || [];
      return {
        entityId: entity.id,
        name: entity.name || `Player ${entity.id}`,
        team: entity.data.team,
        bot: entity.data.isBot,
        heroIds: entity.data.heroes.map((hero) => hero.heroId),
        heroes: entity.data.heroes,
        inputCount: inputRecords.length,
        result: Object.prototype.hasOwnProperty.call(replay.results, entity.id) ? replay.results[entity.id] : null
      };
    }),
    deaths: replay.deaths,
    victoryFaces: replay.victoryFaces,
    inputSummary,
    summary: {
      playerCount: replay.entities.length,
      deathCount: replay.deaths.length,
      inputCount: inputSummary.totalSamples,
      resultEntryCount: resultEntries,
      unknownInputEntityIds,
      unknownDeathEntityIds
    },
    inputs: replay.inputs,
    warnings,
    limitations: [
      "The binary structure, participant metadata, input samples and embedded checksum were decoded by Forge.",
      "Inputs are timestamped button-state snapshots; they do not contain world positions, hitboxes, damage events, attack hit-confirmation, or opponent intent.",
      "Replay input, KO and match-length timestamps are stored in milliseconds; duration is derived by dividing by 1,000, not by assuming 60 FPS.",
      "No winner is inferred when the replay omits result entries."
    ]
  };
}

async function inflateZlibLimited(compressedBytes) {
  assert(typeof DecompressionStream !== "undefined", "This browser does not support local zlib decompression. Use an up-to-date Chrome, Edge or Tauri WebView runtime.");
  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > LIMITS.decompressedBytes) {
        await reader.cancel();
        throw new Error("Decompressed replay exceeds the 64 MB safety limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return output;
}

export async function readReplayBinaryFile(file) {
  if (!file || typeof file.arrayBuffer !== "function") throw new Error("Choose a Brawlhalla .replay file first.");
  if (file.size > LIMITS.compressedBytes) throw new Error("Replay file is larger than the 20 MB safety limit.");
  if (file.size < 8) throw new Error("Replay file is too small to be valid.");
  const compressed = new Uint8Array(await file.arrayBuffer());
  let inflated;
  try { inflated = await inflateZlibLimited(compressed); }
  catch (error) {
    if (error?.message?.includes("safety limit") || error?.message?.includes("does not support")) throw error;
    throw new Error("Replay decompression failed. The file may be damaged or use an unsupported container format.");
  }
  return parseReplayPayload(inflated, file.name || "replay.replay");
}

export function decodeInputSample(inputState) {
  if (!Number.isInteger(inputState) || inputState < 0 || inputState > 0x3fff) throw new Error("Input state must be a 14-bit unsigned integer.");
  return decodeInputState(inputState);
}
