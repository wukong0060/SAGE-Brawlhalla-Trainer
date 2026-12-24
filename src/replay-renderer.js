// SAGE FORGE — Replay video renderer (v9.0.0).
// Renders the recorded input-state timeline into a REAL video file (WebM)
// using canvas.captureStream + MediaRecorder. The result plays in any video
// player and can be downloaded — but it is a rendering of the recorded input
// states (lanes, flags, KO events, timecode), never game footage: Brawlhalla
// .replay files contain no frames to play. The watermark is burned into every
// frame so the boundary survives sharing.
import { buildReplayStageModel, drawReplayStage, REPLAY_STAGE_DEFAULT_WINDOW_MS } from "./replay-stage.js";
import { getReplayViewerDurationMs } from "./replay-viewer.js";

export const REPLAY_VIDEO_WATERMARK = "FORGE · rendered from recorded input states — not game footage";
export const REPLAY_VIDEO_FORMATS = Object.freeze(["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]);
export const REPLAY_VIDEO_MAX_SPEED = 8;

/** Capability detection — fail-closed with an honest reason string. */
export function checkVideoCaptureSupport(MediaRecorderCtor = typeof MediaRecorder === "undefined" ? null : MediaRecorder) {
  if (!MediaRecorderCtor) {
    return { supported: false, reason: "This browser does not expose MediaRecorder, so replay video rendering is unavailable. The data player itself still works everywhere." };
  }
  const canvasStream = typeof HTMLCanvasElement !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
  if (!canvasStream) {
    return { supported: false, reason: "This browser's canvas cannot produce a capture stream, so replay video rendering is unavailable here." };
  }
  for (const format of REPLAY_VIDEO_FORMATS) {
    if (typeof MediaRecorderCtor.isTypeSupported === "function" && MediaRecorderCtor.isTypeSupported(format)) {
      return { supported: true, mimeType: format, reason: null };
    }
  }
  return { supported: false, reason: "No supported WebM recording profile was found, so replay video rendering is unavailable here." };
}

/** Duration/speed/fps plan for a render pass. */
export function buildReplayVideoPlan(replay, options = {}) {
  const durationMs = getReplayViewerDurationMs(replay);
  const speed = !Number.isFinite(options.speed) || options.speed <= 0
    ? 1
    : Math.min(REPLAY_VIDEO_MAX_SPEED, options.speed);
  const fps = Number.isFinite(options.fps) && options.fps >= 10 && options.fps <= 60 ? Math.round(options.fps) : 30;
  if (!(durationMs > 0)) {
    return { valid: false, reason: "The loaded replay has no measurable duration to render." };
  }
  return {
    valid: true,
    durationMs,
    speed,
    fps,
    videoDurationMs: durationMs / speed,
    expectedCaptureMs: durationMs / speed,
    windowMs: REPLAY_STAGE_DEFAULT_WINDOW_MS,
    watermark: REPLAY_VIDEO_WATERMARK,
    note: `Rendering captures the input-state visualization in real time: a ${Math.round(durationMs / 1000)}s replay at ${speed}× takes about ${Math.round(durationMs / speed / 1000)}s of capture and plays back as a ${Math.round(durationMs / speed / 1000)}s video.`
  };
}

function formatClock(timeMs) {
  const total = Math.max(0, Math.floor(timeMs));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

/**
 * Draw one video frame: the input-lane stage plus a burned-in header
 * (timecode) and the honesty watermark. Works with any 2D-canvas-like
 * context, so tests can pass a recording mock.
 */
export function drawReplayVideoFrame(ctx, replay, timeMs, options = {}) {
  const width = Number.isFinite(options.width) ? options.width : 960;
  const height = Number.isFinite(options.height) ? options.height : 420;
  if (!ctx || typeof ctx.clearRect !== "function") {
    throw new Error("drawReplayVideoFrame requires a 2D canvas context.");
  }
  const durationMs = getReplayViewerDurationMs(replay);
  const positionMs = Math.max(0, Math.min(durationMs, Number.isFinite(timeMs) ? timeMs : 0));
  const model = buildReplayStageModel(replay, positionMs, { windowMs: options.windowMs ?? REPLAY_STAGE_DEFAULT_WINDOW_MS });

  ctx.clearRect(0, 0, width, height);
  // Void backdrop
  const bg = options.background ?? "#07090E";
  if (typeof ctx.createLinearGradient === "function") {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, bg);
    gradient.addColorStop(1, "#0d1220");
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = bg;
  }
  ctx.fillRect(0, 0, width, height);

  const headerHeight = 34;
  const stageTop = headerHeight + 6;
  const stageHeight = height - headerHeight - 30;
  ctx.save();
  ctx.translate(0, stageTop);
  drawReplayStage(ctx, model, { width, height: stageHeight, labelFont: "10px Inter, system-ui, sans-serif" });
  ctx.restore();

  // Header: timecode + participants (recorded data only)
  ctx.fillStyle = "rgba(0,229,255,0.92)";
  ctx.font = "600 12px Inter, system-ui, sans-serif";
  ctx.fillText(`FORGE REPLAY RENDER · ${formatClock(positionMs)} / ${formatClock(durationMs)}`, 12, 22);
  const names = model.lanes?.map((lane) => lane.name ?? `Entity ${lane.entityId}`).join(" vs ") ?? "";
  ctx.fillStyle = "rgba(241,245,249,0.85)";
  ctx.fillText(names.slice(0, Math.floor(width / 7)), 12 + 220, 22);

  // Burned-in honesty watermark
  ctx.fillStyle = "rgba(148,163,184,0.75)";
  ctx.font = "500 10px Inter, system-ui, sans-serif";
  ctx.fillText(REPLAY_VIDEO_WATERMARK, 12, height - 10);
}

export function buildReplayVideoFilename(speed = 1) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `forge-replay-render-${stamp}-${speed}x.webm`;
}
