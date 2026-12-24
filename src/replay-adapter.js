/**
 * Validates and normalizes replay-reader JSON exports and Forge's own decoded
 * JSON backups. JSON imports are never treated as freshly binary-verified.
 */
import { decodeInputSample } from "./replay-binary.js";

const MAX_PLAYERS = 8;
const MAX_INPUTS_PER_PLAYER = 2_000_000;
const MAX_TOTAL_INPUTS = 5_000_000;
const MAX_DEATHS = 100_000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function optionalNumber(value) {
  return finiteNumber(value) ? value : null;
}
function cleanText(value, max = 120) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : null;
}
function cleanNonNegativeTime(value, message) {
  if (!finiteNumber(value) || value < 0) throw new Error(message);
  return value;
}

function normalizePlayers(raw, inputs, results) {
  const sourcePlayers = Array.isArray(raw.entities) ? raw.entities : raw.players;
  if (!Array.isArray(sourcePlayers) || sourcePlayers.length < 1 || sourcePlayers.length > MAX_PLAYERS) {
    throw new Error(`Invalid player count: expected 1–${MAX_PLAYERS} entities.`);
  }
  const entityIds = new Set();
  return sourcePlayers.map((entity) => {
    const normalizedShape = Number.isInteger(entity?.entityId);
    const id = normalizedShape ? entity.entityId : entity?.id;
    if (!isRecord(entity) || !Number.isInteger(id) || id < 0 || id > 31) {
      throw new Error("Invalid player entity in export.");
    }
    if (entityIds.has(id)) throw new Error("Export contains duplicate player entity IDs.");
    entityIds.add(id);
    const data = isRecord(entity.data) ? entity.data : entity;
    const heroes = Array.isArray(entity.heroes)
      ? entity.heroes
      : Array.isArray(data.heroes) ? data.heroes : [];
    const firstHero = heroes[0] ?? null;
    const heroId = finiteNumber(entity.heroId) ? entity.heroId : optionalNumber(firstHero?.heroId);
    const records = inputs[String(id)] ?? [];
    const resultValue = finiteNumber(entity.result) ? entity.result : (isRecord(results) ? optionalNumber(results[String(id)]) : null);
    return {
      entityId: id,
      name: cleanText(entity.name, 64) || `Player ${id}`,
      team: optionalNumber(normalizedShape ? entity.team : data.team),
      bot: typeof (normalizedShape ? entity.bot : data.bot) === "boolean" ? (normalizedShape ? entity.bot : data.bot) : null,
      heroId,
      heroIds: heroes.map((hero) => hero?.heroId).filter(Number.isInteger),
      heroes: heroes.filter(isRecord).map((hero) => ({
        heroId: optionalNumber(hero.heroId),
        costumeId: optionalNumber(hero.costumeId),
        stance: optionalNumber(hero.stance),
        weaponSkin1: optionalNumber(hero.weaponSkin1),
        weaponSkin2: optionalNumber(hero.weaponSkin2)
      })),
      costumeId: optionalNumber(firstHero?.costumeId ?? entity.costumeId),
      stance: optionalNumber(firstHero?.stance ?? entity.stance),
      inputCount: records.length,
      result: resultValue
    };
  });
}

function normalizeInputs(rawInputs) {
  if (!isRecord(rawInputs)) throw new Error("Invalid export: expected an inputs object keyed by participant entity ID.");
  const inputs = {};
  let total = 0;
  for (const [rawId, rawRecords] of Object.entries(rawInputs)) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 0 || id > 31) throw new Error(`Invalid input entity ID: ${rawId}.`);
    if (!Array.isArray(rawRecords) || rawRecords.length > MAX_INPUTS_PER_PLAYER) {
      throw new Error(`Invalid or oversized input timeline for player ${rawId}.`);
    }
    total += rawRecords.length;
    if (total > MAX_TOTAL_INPUTS) throw new Error("Export exceeds the safe total input-event limit.");
    const records = rawRecords.map((record) => {
      if (!isRecord(record)) throw new Error(`Invalid input record for player ${rawId}.`);
      const timestampMs = cleanNonNegativeTime(
        record.timestampMs ?? record.timestamp,
        `Invalid input timestamp for player ${rawId}.`
      );
      if (!Number.isInteger(record.inputState) || record.inputState < 0 || record.inputState > 0x3fff) {
        throw new Error(`Invalid 14-bit input state for player ${rawId}.`);
      }
      return { timestampMs, inputState: record.inputState };
    }).sort((a, b) => a.timestampMs - b.timestampMs);
    inputs[String(id)] = records;
  }
  return inputs;
}

function summarizeInputs(inputs) {
  const activeSampleCounts = {
    aimUp: 0, drop: 0, moveLeft: 0, moveRight: 0, jump: 0,
    prioritizeNeutralOverSide: 0, heavyAttack: 0, lightAttack: 0,
    dodgeDash: 0, pickupThrow: 0, taunt: 0, neutral: 0
  };
  let totalSamples = 0;
  for (const records of Object.values(inputs)) {
    for (const record of records) {
      totalSamples++;
      const flags = decodeInputSample(record.inputState);
      for (const key of Object.keys(activeSampleCounts)) {
        if (key === "neutral" ? record.inputState === 0 : key === "taunt" ? flags.taunt > 0 : flags[key]) activeSampleCounts[key]++;
      }
    }
  }
  return { totalSamples, activeSampleCounts };
}

function normalizeDeaths(rawDeaths) {
  if (!Array.isArray(rawDeaths) || rawDeaths.length > MAX_DEATHS) throw new Error("Invalid or oversized death-event list.");
  return rawDeaths.map((death) => {
    if (!isRecord(death) || !Number.isInteger(death.entityId) || death.entityId < 0 || death.entityId > 31) {
      throw new Error("Invalid death event in export.");
    }
    const timestampMs = cleanNonNegativeTime(death.timestampMs ?? death.timestamp, "Invalid death event timestamp in export.");
    return { entityId: death.entityId, timestampMs };
  }).sort((a, b) => a.timestampMs - b.timestampMs);
}

/**
 * Supports either brawlhalla-replay-reader's raw JSON shape (entities plus
 * timestamp fields) or Forge's own forge.replay.v3 JSON export. In both cases
 * the current import is JSON-normalized and cannot inherit binary verification.
 */
export function normalizeReplayExport(raw, filename = "replay-export.json") {
  if (!isRecord(raw)) throw new Error("Invalid export: expected a JSON object.");
  const metadata = isRecord(raw.metadata) ? raw.metadata : {};
  const source = isRecord(raw.source) ? raw.source : {};
  const results = isRecord(raw.results) ? raw.results : {};
  const inputs = normalizeInputs(raw.inputs);
  const players = normalizePlayers(raw, inputs, results);
  const deaths = normalizeDeaths(raw.deaths);
  const entityIds = new Set(players.map((player) => player.entityId));
  const inputEntityIds = Object.keys(inputs).map(Number);
  const unknownInputEntityIds = inputEntityIds.filter((id) => !entityIds.has(id));
  const unknownDeathEntityIds = [...new Set(deaths.filter((death) => !entityIds.has(death.entityId)).map((death) => death.entityId))];
  const inputSummary = summarizeInputs(inputs);
  const version = optionalNumber(source.rawFormatVersion ?? raw.version);
  const lengthMs = optionalNumber(metadata.lengthMs ?? raw.length);
  const resultEntryCount = Number.isInteger(raw.summary?.resultEntryCount)
    ? raw.summary.resultEntryCount
    : Number.isInteger(metadata.resultEntryCount)
      ? metadata.resultEntryCount
      : Object.keys(results).length || players.filter((player) => player.result !== null).length;
  const isForgeExport = typeof raw.schemaVersion === "string" && raw.schemaVersion.startsWith("forge.replay.");
  const warnings = [];
  if (unknownInputEntityIds.length) warnings.push("Some input streams refer to entity IDs missing from the player list.");
  if (unknownDeathEntityIds.length) warnings.push("Some death events refer to entity IDs missing from the player list.");
  if (version === null) warnings.push("Replay format version is missing; compatibility cannot be assessed.");
  if (!cleanText(metadata.playlistName ?? raw.playlistName)) warnings.push("Playlist/mode name is unavailable or not resolved.");
  if (deaths.length === 0) warnings.push("No KO events were recorded in the JSON export's death section.");

  return {
    schemaVersion: "forge.replay.v3-json",
    source: {
      parser: isForgeExport ? "Forge normalized JSON re-import" : "brawlhalla-replay-reader JSON export",
      originalParser: cleanText(source.parser, 120),
      filename: cleanText(filename, 255) || "replay-export.json",
      rawFormatVersion: version,
      binaryParsedByForge: false,
      originalBinaryParsedByForge: source.binaryParsedByForge === true,
      originalFilename: cleanText(source.filename, 255)
    },
    metadata: {
      lengthMs,
      elapsedDurationSeconds: lengthMs !== null && lengthMs >= 0 ? lengthMs / 1000 : null,
      playlistId: optionalNumber(metadata.playlistId ?? raw.playlistId),
      playlistName: cleanText(metadata.playlistName ?? raw.playlistName),
      onlineGame: typeof (metadata.onlineGame ?? raw.onlineGame) === "boolean" ? (metadata.onlineGame ?? raw.onlineGame) : null,
      levelId: optionalNumber(metadata.levelId ?? raw.levelId),
      heroCount: optionalNumber(metadata.heroCount ?? raw.heroCount),
      timeLimitSeconds: optionalNumber(metadata.gameSettings?.durationSeconds ?? raw.gameSettings?.duration ?? raw.gameSettings?.durationSeconds),
      maxPlayers: optionalNumber(metadata.gameSettings?.maxPlayers ?? raw.gameSettings?.maxPlayers),
      gameSettings: isRecord(metadata.gameSettings) ? metadata.gameSettings : isRecord(raw.gameSettings) ? raw.gameSettings : null
    },
    integrity: {
      checksumStored: optionalNumber(raw.integrity?.checksumStored),
      checksumCalculated: optionalNumber(raw.integrity?.checksumCalculated),
      checksumValid: null,
      originalChecksumValid: raw.integrity?.checksumValid === true
    },
    players,
    deaths,
    summary: {
      playerCount: players.length,
      deathCount: deaths.length,
      inputCount: inputSummary.totalSamples,
      resultEntryCount,
      unknownInputEntityIds,
      unknownDeathEntityIds
    },
    inputSummary,
    inputs,
    warnings,
    limitations: [
      "This JSON import was normalized by Forge; the original binary replay and embedded checksum were not reverified during this import.",
      "Input-state bitmaps are interpreted as recorded flag states, not proof of successful actions, character position, hitboxes or damage.",
      "Replay timestamps are preserved in milliseconds. They are not converted using an assumed frame rate.",
      "Missing result records remain unknown; Forge does not infer a winner."
    ]
  };
}

export async function readReplayJsonFile(file) {
  if (!file || typeof file.text !== "function") throw new Error("Choose a JSON replay export first.");
  if (file.size > MAX_FILE_BYTES) throw new Error("JSON export is larger than the 20 MB safety limit.");
  const text = await file.text();
  let parsed;
  try { parsed = JSON.parse(text); }
  catch { throw new Error("This file is not valid JSON. Raw .replay binary files must be imported directly for checksum verification."); }
  return normalizeReplayExport(parsed, file.name);
}
