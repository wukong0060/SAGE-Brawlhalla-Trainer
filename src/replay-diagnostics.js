/**
 * Replay Studio Import Diagnostics (Master Spec §6.3 module 2).
 *
 * A structured, honest report of what the parser actually did with a file:
 * format version, parser path, checksum status, participant records, sample
 * counts, recorded events, warnings and viewer coverage. Diagnostics describe
 * the import; they never grade the match, the players or the user.
 */
import { assessReplayQuality } from "./replay-quality.js";
import { getReplayViewerDurationMs } from "./replay-viewer.js";

function finiteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/**
 * Build the diagnostics report for a normalized replay.
 * `fileSizeBytes` is optional metadata about the original file.
 */
export function buildReplayDiagnostics(replay, options = {}) {
  if (!replay || typeof replay !== "object" || !Array.isArray(replay.players)) {
    throw new Error("Import diagnostics require a normalized Forge replay.");
  }
  const binary = replay.source?.binaryParsedByForge === true;
  const integrity = replay.integrity ?? {};
  const warnings = Array.isArray(replay.warnings) ? replay.warnings.map(String) : [];
  const declaredLengthMs = finiteNonNegative(replay.metadata?.lengthMs) ? replay.metadata.lengthMs : null;
  const viewerDurationMs = getReplayViewerDurationMs(replay);

  const participants = replay.players.map((player) => {
    if (!Number.isInteger(player?.entityId)) {
      return { entityId: null, name: String(player?.name ?? "Unknown"), sampleCount: 0, firstSampleMs: null, lastSampleMs: null };
    }
    const records = replay.inputs?.[String(player.entityId)];
    const valid = Array.isArray(records)
      ? records.filter((item) => finiteNonNegative(item?.timestampMs) && Number.isInteger(item?.inputState))
      : [];
    return {
      entityId: player.entityId,
      name: typeof player.name === "string" && player.name ? player.name : `Entity ${player.entityId}`,
      team: Number.isFinite(player.team) ? player.team : null,
      heroIds: Array.isArray(player.heroIds) ? player.heroIds : [],
      sampleCount: valid.length,
      firstSampleMs: valid.length ? valid[0].timestampMs : null,
      lastSampleMs: valid.length ? valid[valid.length - 1].timestampMs : null
    };
  });

  const inputSampleCount = participants.reduce((sum, player) => sum + player.sampleCount, 0);
  const deathEventCount = Array.isArray(replay.deaths) ? replay.deaths.length : 0;
  const resultEntryCount = Number.isInteger(replay.summary?.resultEntryCount) ? replay.summary.resultEntryCount : null;

  const quality = assessReplayQuality(replay);

  const latestDeathMs = replay.deaths?.length
    ? replay.deaths.reduce((latest, item) => (finiteNonNegative(item?.timestampMs) ? Math.max(latest, item.timestampMs) : latest), 0)
    : 0;
  const latestRecordedMs = Math.max(
    participants.reduce((latest, player) => (player.lastSampleMs !== null ? Math.max(latest, player.lastSampleMs) : latest), 0),
    latestDeathMs
  );
  const coverage = [];
  if (declaredLengthMs !== null && latestRecordedMs > declaredLengthMs) {
    coverage.push(`Recorded timestamps extend ${Math.round(latestRecordedMs - declaredLengthMs)} ms beyond the declared match length; the viewer covers the full recorded span.`);
  } else if (declaredLengthMs !== null && latestRecordedMs < declaredLengthMs) {
    coverage.push(`Declared match length is ${Math.round(declaredLengthMs - latestRecordedMs)} ms longer than the latest recorded timestamp; the tail has no recorded samples.`);
  } else {
    coverage.push("Recorded coverage matches the declared match length.");
  }
  if (inputSampleCount === 0) {
    coverage.push("No timestamped input samples were decoded; data playback cannot run for this file.");
  }

  return {
    generatedAt: options.now instanceof Date ? options.now.toISOString() : new Date().toISOString(),
    filename: typeof replay.source?.filename === "string" ? replay.source.filename : null,
    fileSizeBytes: finiteNonNegative(options.fileSizeBytes) ? options.fileSizeBytes : null,
    parserPath: binary ? "native-binary" : "normalized-json",
    formatVersion: binary ? replay.source?.rawFormatVersion ?? null : replay.metadata?.formatVersion ?? null,
    supportedFormat: binary ? [268, 269, 270, 271].includes(replay.source?.rawFormatVersion) : null,
    checksumStored: Boolean(integrity.checksumStored !== undefined || integrity.checksumCalculated !== undefined),
    checksumValid: typeof integrity.checksumValid === "boolean" ? integrity.checksumValid : null,
    participantCount: participants.length,
    inputSampleCount,
    deathEventCount,
    resultEntryCount,
    declaredLengthMs,
    viewerDurationMs,
    coverage,
    participants,
    warnings,
    quality,
    boundaries: [
      "Diagnostics describe the decoded file only — not player skill, match importance or outcome.",
      "Input samples record which controls were active; they are not hit counts, reaction times or positions.",
      binary
        ? "The embedded checksum was validated by Forge's local binary reader; it does not certify game behaviour."
        : "JSON imports keep their normalized data but do not inherit binary checksum verification."
    ]
  };
}

/** Compact one-line summary used in the library list and status labels. */
export function summarizeReplayDiagnostics(diagnostics) {
  if (!diagnostics || typeof diagnostics !== "object") return "Diagnostics unavailable";
  const source = diagnostics.parserPath === "native-binary"
    ? `format ${diagnostics.formatVersion ?? "?"}${diagnostics.checksumValid ? " · checksum valid" : " · checksum unconfirmed"}`
    : "JSON import · not binary-verified";
  return `${diagnostics.participantCount} participants · ${diagnostics.inputSampleCount.toLocaleString()} samples · ${source}`;
}

// ---------------------------------------------------------------------------
// Replay Library (Master Spec §6.3 module 1): local import history metadata.
// Only import metadata is stored — never replay bytes, video or account IDs.
// ---------------------------------------------------------------------------

export const REPLAY_LIBRARY_STORAGE_KEY = "forge.replayLibrary.v1";
export const REPLAY_LIBRARY_VERSION = 1;
export const MAX_REPLAY_LIBRARY_ENTRIES = 50;
export const REPLAY_LIBRARY_TAGS = Object.freeze([
  { id: "review", label: "For review" },
  { id: "reference", label: "Reference" },
  { id: "opponent", label: "Opponent study" },
  { id: "archived", label: "Archived" }
]);

export function getReplayLibraryTagLabel(tagId) {
  return REPLAY_LIBRARY_TAGS.find((tag) => tag.id === tagId)?.label ?? "For review";
}

/** Stable identity for a replay: embedded checksum when present, else file+size. */
export function makeReplayLibraryEntryId(diagnostics) {
  if (!diagnostics || typeof diagnostics !== "object") return null;
  if (typeof diagnostics.checksumStoredValue === "string" && diagnostics.checksumStoredValue) {
    return `sha256:${diagnostics.checksumStoredValue}`;
  }
  const filename = typeof diagnostics.filename === "string" ? diagnostics.filename : "unknown";
  const size = Number.isFinite(diagnostics.fileSizeBytes) ? diagnostics.fileSizeBytes : 0;
  return `file:${filename}:${size}`;
}

/**
 * Record an import in the library. Re-importing the same replay refreshes its
 * entry (last opened time, counters) instead of creating a duplicate.
 */
export function recordReplayImport(library, diagnostics, options = {}) {
  if (!Array.isArray(library)) throw new Error("Replay library must be an array of import entries.");
  if (!diagnostics || typeof diagnostics !== "object") throw new Error("Recording an import requires import diagnostics.");
  const entryId = makeReplayLibraryEntryId(diagnostics);
  if (!entryId) throw new Error("Import diagnostics must provide a checksum or filename identity.");
  const importedAt = options.now instanceof Date ? options.now.toISOString() : new Date().toISOString();
  const existingIndex = library.findIndex((item) => item?.id === entryId);
  const base = existingIndex >= 0 ? library[existingIndex] : null;
  const entry = {
    id: entryId,
    filename: diagnostics.filename ?? "in-memory replay",
    fileSizeBytes: diagnostics.fileSizeBytes ?? null,
    parserPath: diagnostics.parserPath,
    formatVersion: diagnostics.formatVersion ?? null,
    checksumValid: diagnostics.checksumValid ?? null,
    participantCount: diagnostics.participantCount,
    inputSampleCount: diagnostics.inputSampleCount,
    deathEventCount: diagnostics.deathEventCount ?? 0,
    viewerDurationMs: diagnostics.viewerDurationMs ?? 0,
    tag: base && REPLAY_LIBRARY_TAGS.some((tag) => tag.id === base.tag) ? base.tag : "review",
    importCount: (base?.importCount ?? 0) + 1,
    firstImportedAt: base?.firstImportedAt ?? importedAt,
    lastImportedAt: importedAt
  };
  const next = existingIndex >= 0
    ? library.map((item, index) => (index === existingIndex ? entry : item))
    : [entry, ...library];
  return next.slice(0, MAX_REPLAY_LIBRARY_ENTRIES);
}

export function setReplayLibraryTag(library, entryId, tag) {
  if (!Array.isArray(library)) return [];
  if (!REPLAY_LIBRARY_TAGS.some((item) => item.id === tag)) throw new Error("Unknown library tag.");
  return library.map((item) => (item?.id === entryId ? { ...item, tag } : item));
}

export function deleteReplayLibraryEntry(library, entryId) {
  if (!Array.isArray(library)) return [];
  return library.filter((item) => item?.id !== entryId);
}

export function sortReplayLibrary(library) {
  if (!Array.isArray(library)) return [];
  return library
    .filter((item) => item && typeof item === "object" && typeof item.id === "string")
    .slice()
    .sort((a, b) => String(b.lastImportedAt ?? "").localeCompare(String(a.lastImportedAt ?? "")));
}

export function loadReplayLibrary(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return [];
  try {
    const raw = storage.getItem(REPLAY_LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const entries = Array.isArray(parsed) ? parsed : parsed?.entries;
    if (!Array.isArray(entries)) return [];
    return entries
      .filter((item) => item && typeof item === "object" && typeof item.id === "string" && item.id)
      .slice(0, MAX_REPLAY_LIBRARY_ENTRIES)
      .map((item) => ({
        id: item.id,
        filename: typeof item.filename === "string" ? item.filename : "unknown",
        fileSizeBytes: Number.isFinite(item.fileSizeBytes) ? item.fileSizeBytes : null,
        parserPath: item.parserPath === "native-binary" ? "native-binary" : "normalized-json",
        formatVersion: item.formatVersion ?? null,
        checksumValid: typeof item.checksumValid === "boolean" ? item.checksumValid : null,
        participantCount: Number.isInteger(item.participantCount) ? item.participantCount : 0,
        inputSampleCount: Number.isFinite(item.inputSampleCount) ? item.inputSampleCount : 0,
        deathEventCount: Number.isFinite(item.deathEventCount) ? item.deathEventCount : 0,
        viewerDurationMs: Number.isFinite(item.viewerDurationMs) ? item.viewerDurationMs : 0,
        tag: REPLAY_LIBRARY_TAGS.some((tag) => tag.id === item.tag) ? item.tag : "review",
        importCount: Number.isInteger(item.importCount) && item.importCount > 0 ? item.importCount : 1,
        firstImportedAt: typeof item.firstImportedAt === "string" ? item.firstImportedAt : "",
        lastImportedAt: typeof item.lastImportedAt === "string" ? item.lastImportedAt : ""
      }));
  } catch { return []; }
}

export function saveReplayLibrary(library, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = sortReplayLibrary(library).slice(0, MAX_REPLAY_LIBRARY_ENTRIES);
    storage.setItem(REPLAY_LIBRARY_STORAGE_KEY, JSON.stringify({ schemaVersion: REPLAY_LIBRARY_VERSION, entries: clean }));
    return true;
  } catch { return false; }
}

/** Checksum value helper used by makeReplayLibraryEntryId via diagnostics. */
export function attachChecksumIdentity(diagnostics, checksumValue) {
  return { ...diagnostics, checksumStoredValue: typeof checksumValue === "string" ? checksumValue : undefined };
}
