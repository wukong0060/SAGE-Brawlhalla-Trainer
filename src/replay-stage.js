/**
 * Replay Stage: an honest visualization model for the Replay Data Player.
 *
 * A native .replay file records timestamped input states, not character
 * positions or rendered frames. The stage therefore draws one input lane per
 * participant (a compact activity strip of recorded input samples) plus
 * recorded KO markers. It never draws positions, hitboxes, damage or any
 * reconstruction of gameplay footage.
 *
 * The model builder is pure and independently testable. The renderer only
 * issues standard 2D-context calls so tests can drive it with a recording
 * stub; the app owns the canvas element and device-pixel-ratio scaling.
 */
import { decodeInputSample } from "./replay-binary.js";
import { getReplayViewerDurationMs } from "./replay-viewer.js";

export const REPLAY_STAGE_DEFAULT_WINDOW_MS = 8000;
export const REPLAY_STAGE_MAX_SAMPLES_PER_LANE = 480;
export const REPLAY_STAGE_LANE_FLAG_KEYS = Object.freeze([
  "moveLeft", "moveRight", "jump", "drop", "aimUp",
  "lightAttack", "heavyAttack", "dodgeDash", "pickupThrow", "prioritizeNeutralOverSide"
]);

function finiteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function normalizeOptions(options = {}) {
  const windowMs = finiteNonNegative(options.windowMs) && options.windowMs > 0
    ? options.windowMs
    : REPLAY_STAGE_DEFAULT_WINDOW_MS;
  const maxSamplesPerLane = Number.isInteger(options.maxSamplesPerLane) && options.maxSamplesPerLane > 0
    ? Math.min(options.maxSamplesPerLane, REPLAY_STAGE_MAX_SAMPLES_PER_LANE)
    : REPLAY_STAGE_MAX_SAMPLES_PER_LANE;
  return { windowMs, maxSamplesPerLane };
}

function laneRecords(replay, entityId) {
  const key = String(entityId);
  const source = replay.inputs?.[key];
  if (!Array.isArray(source)) return [];
  return source.filter((item) => finiteNonNegative(item?.timestampMs) && Number.isInteger(item?.inputState) && item.inputState >= 0 && item.inputState <= 0x3fff);
}

/**
 * Build the stage model for a replay at a playhead position.
 * - The window is centred on the playhead and clamped to [0, durationMs].
 * - Each lane keeps the latest recorded samples at or before the window end,
 *   capped at maxSamplesPerLane, so very dense streams stay renderable.
 * - Recorded KO markers inside the window are returned as markers.
 */
export function buildReplayStageModel(replay, positionMs = 0, options = {}) {
  if (!replay || typeof replay !== "object" || !Array.isArray(replay.players)) {
    throw new Error("Replay stage requires a normalized Forge replay with participant records.");
  }
  const { windowMs, maxSamplesPerLane } = normalizeOptions(options);
  const durationMs = getReplayViewerDurationMs(replay);
  const playhead = finiteNonNegative(positionMs) ? Math.min(positionMs, durationMs) : 0;
  const halfWindow = windowMs / 2;
  const windowStartMs = Math.max(0, playhead - halfWindow);
  const windowEndMs = Math.min(durationMs, playhead + halfWindow);

  const lanes = replay.players.map((player) => {
    if (!Number.isInteger(player?.entityId)) return null;
    const records = laneRecords(replay, player.entityId);
    // Records are not guaranteed sorted (the viewer sorts its own copy), so a
    // single pass tracks both the window slice and the latest sample at or
    // before the playhead.
    const inWindow = [];
    let atPlayhead = null;
    for (const item of records) {
      if (item.timestampMs >= windowStartMs && item.timestampMs <= windowEndMs) inWindow.push(item);
      if (item.timestampMs <= playhead && (atPlayhead === null || item.timestampMs >= atPlayhead.timestampMs)) atPlayhead = item;
    }
    const capped = inWindow.length > maxSamplesPerLane ? inWindow.slice(-maxSamplesPerLane) : inWindow;
    const flags = atPlayhead ? decodeInputSample(atPlayhead.inputState) : null;
    const activeFlags = flags
      ? REPLAY_STAGE_LANE_FLAG_KEYS.filter((key) => flags[key])
      : [];
    return {
      entityId: player.entityId,
      name: typeof player.name === "string" && player.name ? player.name : `Entity ${player.entityId}`,
      team: Number.isFinite(player.team) ? player.team : null,
      totalSamples: records.length,
      windowSamples: capped.length,
      sampled: capped.length < inWindow.length,
      playheadSample: atPlayhead
        ? { timestampMs: atPlayhead.timestampMs, inputState: atPlayhead.inputState, flags, activeFlags }
        : null,
      samples: capped.map((item) => ({ timestampMs: item.timestampMs, inputState: item.inputState }))
    };
  }).filter(Boolean);

  const deaths = Array.isArray(replay.deaths) ? replay.deaths : [];
  const markers = deaths
    .filter((item) => Number.isInteger(item?.entityId) && finiteNonNegative(item?.timestampMs))
    .filter((item) => item.timestampMs >= windowStartMs && item.timestampMs <= windowEndMs)
    .sort((a, b) => a.timestampMs - b.timestampMs)
    .map((item) => {
      const owner = replay.players.find((player) => player?.entityId === item.entityId);
      return { kind: "ko", entityId: item.entityId, name: owner?.name ?? `Entity ${item.entityId}`, timestampMs: item.timestampMs };
    });

  return {
    playheadMs: playhead,
    durationMs,
    windowStartMs,
    windowEndMs,
    windowMs,
    laneCount: lanes.length,
    lanes,
    markers,
    totalWindowSamples: lanes.reduce((sum, lane) => sum + lane.windowSamples, 0)
  };
}

/** Convert a stage position to track percentage, clamped to [0, 100]. */
export function stageTrackPercent(model, timestampMs) {
  if (!model || !Number.isFinite(model.windowEndMs) || model.windowEndMs <= model.windowStartMs) return null;
  if (!finiteNonNegative(timestampMs)) return null;
  const span = model.windowEndMs - model.windowStartMs;
  return Math.max(0, Math.min(100, ((timestampMs - model.windowStartMs) / span) * 100));
}

const STAGE_COLORS = Object.freeze([
  { lane: "#ff9b6d", glow: "rgba(255,123,66,0.55)", accent: "#ffb388" },
  { lane: "#7fc8ff", glow: "rgba(131,169,255,0.55)", accent: "#a9c8ff" },
  { lane: "#8fe3b0", glow: "rgba(121,213,163,0.5)", accent: "#b5ecd0" },
  { lane: "#e2b3ff", glow: "rgba(205,153,255,0.5)", accent: "#e6c9ff" },
  { lane: "#ffd98a", glow: "rgba(255,201,105,0.5)", accent: "#ffe4ae" },
  { lane: "#ff9fb8", glow: "rgba(255,138,164,0.5)", accent: "#ffc2d0" }
]);

export function stageLaneColors(count) {
  return Array.from({ length: Math.max(0, count) }, (_, index) => STAGE_COLORS[index % STAGE_COLORS.length]);
}

function hexToRgba(hex, alpha) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const value = Number.parseInt(match[1], 16);
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${alpha})`;
}

/**
 * Render the stage model onto a 2D context. The context is abstract so tests
 * can pass a recording stub; no DOM or canvas API beyond 2D calls is used.
 * Layout: one lane band per participant, tick marks for recorded samples,
 * stronger marks while a mapped control is active in that sample, KO markers
 * as diamonds across the full height, playhead as a bright line.
 */
export function drawReplayStage(ctx, model, options = {}) {
  if (!ctx || typeof ctx.fillRect !== "function") throw new Error("Replay stage rendering requires a 2D canvas context.");
  if (!model || !Array.isArray(model.lanes)) throw new Error("Replay stage rendering requires a stage model.");
  const width = Number.isFinite(options.width) && options.width > 0 ? options.width : 600;
  const height = Number.isFinite(options.height) && options.height > 0 ? options.height : 160;
  const colors = Array.isArray(options.colors) && options.colors.length ? options.colors : stageLaneColors(model.laneCount);
  const labelFont = options.labelFont ?? "10px sans-serif";
  const span = model.windowEndMs - model.windowStartMs;
  const xFor = (timestampMs) => span > 0 ? ((timestampMs - model.windowStartMs) / span) * width : 0;

  ctx.clearRect(0, 0, width, height);

  const laneGap = 10;
  const headerSpace = 4;
  const laneHeight = model.laneCount > 0
    ? Math.max(18, Math.min(44, (height - headerSpace - laneGap * Math.max(0, model.laneCount - 1)) / model.laneCount))
    : 0;

  // Lane bands
  model.lanes.forEach((lane, index) => {
    const color = colors[index % colors.length];
    const top = headerSpace + index * (laneHeight + laneGap);
    ctx.fillStyle = hexToRgba(color.lane, 0.07);
    ctx.fillRect(0, top, width, laneHeight);
    ctx.fillStyle = hexToRgba(color.lane, 0.35);
    ctx.fillRect(0, top, width, 1);
    ctx.fillStyle = hexToRgba(color.lane, 0.85);
    ctx.font = labelFont;
    ctx.textBaseline = "middle";
    const label = `${lane.name} · ${lane.totalSamples.toLocaleString()} samples${lane.sampled ? " (window sampled)" : ""}`;
    ctx.fillText(label, 8, top + laneHeight / 2 - 6 > top ? top + 8 : top + laneHeight / 2);

    const baseline = top + laneHeight - 6;
    const laneActiveHeight = Math.max(4, laneHeight - 16);
    for (const sample of lane.samples) {
      const x = xFor(sample.timestampMs);
      const flags = decodeInputSample(sample.inputState);
      const anyActive = REPLAY_STAGE_LANE_FLAG_KEYS.some((key) => flags[key]);
      ctx.fillStyle = anyActive ? color.lane : hexToRgba(color.lane, 0.28);
      ctx.fillRect(x - 1, baseline - laneActiveHeight, 2, laneActiveHeight);
    }
    if (lane.playheadSample) {
      const x = xFor(lane.playheadSample.timestampMs);
      ctx.fillStyle = color.accent;
      ctx.fillRect(x - 1.5, baseline - laneActiveHeight - 3, 3, laneActiveHeight + 3);
    }
  });

  // KO markers
  for (const marker of model.markers) {
    const x = xFor(marker.timestampMs);
    ctx.fillStyle = "rgba(255,92,110,0.9)";
    ctx.beginPath();
    ctx.moveTo(x, 2);
    ctx.lineTo(x + 4, 8);
    ctx.lineTo(x, 14);
    ctx.lineTo(x - 4, 8);
    ctx.closePath();
    ctx.fill();
  }

  // Playhead
  const px = xFor(model.playheadMs);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(px - 0.5, 0, 1, height);
  return { width, height, lanesDrawn: model.lanes.length, markersDrawn: model.markers.length };
}
