/**
 * Read-only replay data viewer model. It advances through recorded timestamped
 * input-state snapshots; it does not render character positions or game footage.
 *
 * Replay inputs are normalized and sorted once at import. A WeakMap index keeps
 * scrubbing/playback from filtering millions of samples on every UI tick.
 */
import { decodeInputSample } from "./replay-binary.js";

const CONTROL_LABELS = Object.freeze([
  ["moveLeft", "Left"], ["moveRight", "Right"], ["jump", "Jump"],
  ["drop", "Drop"], ["aimUp", "Aim up"], ["lightAttack", "Light"],
  ["heavyAttack", "Heavy"], ["dodgeDash", "Dodge / dash"],
  ["pickupThrow", "Pickup / throw"], ["prioritizeNeutralOverSide", "Neutral priority"]
]);

const replayIndexes = new WeakMap();

function finiteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isValidInputRecord(item) {
  return finiteNonNegative(item?.timestampMs) && Number.isInteger(item?.inputState) && item.inputState >= 0 && item.inputState <= 0x3fff;
}

function sortedValidRecords(source) {
  if (!Array.isArray(source) || source.length === 0) return [];
  let valid = true;
  let sorted = true;
  let previous = -Infinity;
  for (const item of source) {
    if (!isValidInputRecord(item)) {
      valid = false;
      continue;
    }
    if (item.timestampMs < previous) sorted = false;
    previous = item.timestampMs;
  }
  if (valid && sorted) return source;
  return source.filter(isValidInputRecord).sort((a, b) => a.timestampMs - b.timestampMs);
}

function lowerBound(records, timestampMs) {
  let low = 0;
  let high = records.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (records[middle].timestampMs < timestampMs) low = middle + 1;
    else high = middle;
  }
  return low;
}

function upperBound(records, timestampMs) {
  let low = 0;
  let high = records.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (records[middle].timestampMs <= timestampMs) low = middle + 1;
    else high = middle;
  }
  return low;
}

function getReplayIndex(replay) {
  if (!replay || typeof replay !== "object" || !Array.isArray(replay.players)) {
    throw new Error("Replay viewer requires a normalized replay with participant records.");
  }
  const cached = replayIndexes.get(replay);
  if (cached) return cached;

  const playerRecords = new Map();
  let totalInputSamples = 0;
  for (const player of replay.players) {
    if (!Number.isInteger(player?.entityId)) continue;
    const records = sortedValidRecords(replay.inputs?.[String(player.entityId)]);
    playerRecords.set(player.entityId, records);
    totalInputSamples += records.length;
  }

  const deaths = Array.isArray(replay.deaths)
    ? replay.deaths.filter((item) => Number.isInteger(item?.entityId) && finiteNonNegative(item.timestampMs))
      .sort((a, b) => a.timestampMs - b.timestampMs)
    : [];
  const metadataLength = finiteNonNegative(replay.metadata?.lengthMs) ? replay.metadata.lengthMs : 0;
  let latestInput = 0;
  for (const records of playerRecords.values()) latestInput = Math.max(latestInput, records.at(-1)?.timestampMs ?? 0);
  const latestDeath = deaths.at(-1)?.timestampMs ?? 0;
  const index = {
    playerRecords,
    deaths,
    totalInputSamples,
    durationMs: Math.max(metadataLength, latestInput, latestDeath),
    koCount: deaths.length
  };
  replayIndexes.set(replay, index);
  return index;
}

export function getReplayViewerDurationMs(replay) {
  return getReplayIndex(replay).durationMs;
}

/** Return the recorded input state for every participant at a selected replay time. */
export function buildReplayViewerSnapshot(replay, requestedTimeMs = 0) {
  const index = getReplayIndex(replay);
  const requested = finiteNonNegative(requestedTimeMs) ? requestedTimeMs : 0;
  const positionMs = Math.min(index.durationMs, requested);
  const players = replay.players.map((player) => {
    const records = index.playerRecords.get(player.entityId) ?? [];
    const endExclusive = upperBound(records, positionMs);
    const sampleIndex = endExclusive - 1;
    const record = sampleIndex >= 0 ? records[sampleIndex] : null;
    const flags = record ? decodeInputSample(record.inputState) : null;
    const activeControls = flags
      ? CONTROL_LABELS.filter(([key]) => flags[key]).map(([, label]) => label)
      : [];
    if (flags?.taunt) activeControls.push(`Taunt ${flags.taunt}`);
    return {
      entityId: player.entityId,
      name: player.name,
      team: Number.isFinite(player.team) ? player.team : null,
      heroIds: Array.isArray(player.heroIds) ? player.heroIds : [],
      sampleCount: records.length,
      sampleIndex: record ? sampleIndex + 1 : 0,
      sampleTimestampMs: record?.timestampMs ?? null,
      sampleAgeMs: record ? Math.max(0, positionMs - record.timestampMs) : null,
      inputState: record?.inputState ?? null,
      inputStateHex: record ? `0x${record.inputState.toString(16).toUpperCase().padStart(4, "0")}` : null,
      flags,
      activeControls,
      status: record ? (activeControls.length ? "Recorded controls active" : "No mapped controls active") : "No input sample recorded yet"
    };
  });
  return {
    positionMs,
    durationMs: index.durationMs,
    playerCount: players.length,
    totalInputSamples: index.totalInputSamples,
    koCount: index.koCount,
    players
  };
}

/**
 * Find the next distinct recorded input or KO timestamp. Returns null when no
 * later/earlier event exists; metadata duration is not invented as an event.
 */
export function findAdjacentReplayMoment(replay, currentTimeMs, direction = 1) {
  const index = getReplayIndex(replay);
  const current = finiteNonNegative(currentTimeMs) ? currentTimeMs : 0;
  const forward = direction >= 0;
  let candidate = null;
  const consider = (timestampMs) => {
    if (!finiteNonNegative(timestampMs)) return;
    if (forward && timestampMs > current && (candidate === null || timestampMs < candidate)) candidate = timestampMs;
    if (!forward && timestampMs < current && (candidate === null || timestampMs > candidate)) candidate = timestampMs;
  };

  for (const records of index.playerRecords.values()) {
    const offset = forward ? upperBound(records, current) : lowerBound(records, current) - 1;
    if (records[offset]) consider(records[offset].timestampMs);
  }
  const deathOffset = forward ? upperBound(index.deaths, current) : lowerBound(index.deaths, current) - 1;
  if (index.deaths[deathOffset]) consider(index.deaths[deathOffset].timestampMs);
  return candidate;
}

export function getReplayViewerControls() {
  return CONTROL_LABELS.map(([key, label]) => ({ key, label }));
}

/**
 * Timeline markers are absolutely positioned on a percentage scale. When two or
 * more recorded events fall close enough together, their hit targets overlap
 * and the later-rendered marker blocks the earlier one from clicks and
 * keyboard focus. This spreads each overlapping cluster symmetrically around
 * its mean position while keeping every marker inside the track and leaving
 * well-separated markers untouched. The separation (2% of track width, about
 * 12–16 px on common panel sizes) exceeds the 9 px marker box so neighbouring
 * markers never cover each other's click point. Marker tooltips and the event
 * list always carry the exact recorded timestamps; only the visual marker
 * position is adjusted, by at most a few percent of the track. Extremely dense
 * input streams (hundreds of markers) remain list-and-filter territory: the
 * event list and the type filter stay the navigation tools there.
 *
 * A cluster's spread band is bounded by MARKER_MAX_CLUSTER_SPREAD_PERCENT and,
 * near a track edge, by twice the distance from the cluster mean to that edge —
 * so a burst of events at the very start or end of a long replay renders as a
 * tight, honest band at its true location instead of being pushed off the
 * track (or fanned across most of it). The cluster centre never moves.
 */
export const MARKER_CLUSTER_THRESHOLD_PERCENT = 1.1;
export const MARKER_MIN_SEPARATION_PERCENT = 2.0;
export const MARKER_MAX_CLUSTER_SPREAD_PERCENT = 10;

export function computeTimelineMarkerOffsets(events, durationMs, options = {}) {
  const threshold = Number.isFinite(options.thresholdPercent) && options.thresholdPercent > 0
    ? options.thresholdPercent
    : MARKER_CLUSTER_THRESHOLD_PERCENT;
  const separation = Number.isFinite(options.separationPercent) && options.separationPercent > 0
    ? options.separationPercent
    : MARKER_MIN_SEPARATION_PERCENT;
  const maxSpread = Number.isFinite(options.maxSpreadPercent) && options.maxSpreadPercent > 0
    ? options.maxSpreadPercent
    : MARKER_MAX_CLUSTER_SPREAD_PERCENT;
  const positions = events.map((event) => {
    const timestamp = event?.timestampMs;
    if (!finiteNonNegative(timestamp) || !finiteNonNegative(durationMs) || durationMs <= 0) return 0;
    return Math.max(0, Math.min(100, (timestamp / durationMs) * 100));
  });
  const adjusted = positions.slice();
  let index = 0;
  while (index < positions.length) {
    let end = index + 1;
    while (end < positions.length && positions[end] - positions[end - 1] < threshold) end++;
    if (end - index > 1) {
      const count = end - index;
      const mean = positions.slice(index, end).reduce((sum, value) => sum + value, 0) / count;
      const fullSpread = (count - 1) * separation;
      const band = Math.min(fullSpread, maxSpread, 2 * Math.min(mean, 100 - mean));
      const step = band / (count - 1);
      for (let offset = 0; offset < count; offset++) {
        adjusted[index + offset] = mean + (offset - (count - 1) / 2) * step;
      }
      for (let offset = index; offset < end; offset++) {
        adjusted[offset] = Math.max(0, Math.min(100, adjusted[offset]));
      }
    }
    index = end;
  }
  return adjusted;
}
