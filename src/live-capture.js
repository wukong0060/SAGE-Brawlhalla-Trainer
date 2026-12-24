/**
 * SAGE FORGE v15.0.0 — Live Companion capture pipeline service
 * (customer directive "Live Brawlhalla Training Intelligence" §2, §8).
 *
 * The browser glue (LiveCompanionPage) owns getDisplayMedia and canvas
 * reads; THIS module owns every decision around frames: rate targeting,
 * quality adaptation, queue/backpressure, timestamps, interruption
 * recovery and the privacy tier. Pure and testable — no DOM anywhere.
 *
 * Honesty envelope:
 *  - The effective capture rate is MEASURED from admitted frames and
 *    reported as measured — never displayed as the target.
 *  - Frame-sensitive recognition is fed whatever rate the machine sustains;
 *    the UI shows that number, not a promised one.
 *  - Local processing is the default; cloud interpretation exists only as an
 *    explicitly-configured, explicitly-consented escalation.
 *  - No game-memory reading, no injection: capture is getDisplayMedia of a
 *    window/screen the user chose.
 */

export const CAPTURE_PIPELINE_SCHEMA = "forge.live-capture.v1";
export const CAPTURE_STORAGE_KEY = "forge.live-capture.v1";

export const QUALITY_TIERS = Object.freeze({
  ultra: { scale: 1.0, note: "full resolution, full rate" },
  balanced: { scale: 0.75, note: "three-quarter scale, full rate" },
  low: { scale: 0.5, note: "half scale, reduced rate floor" }
});

export const PIPELINE_STATES = Object.freeze([
  "idle", "capturing", "interrupted", "recovering", "closed", "error"
]);

const DEFAULT_CONFIG = Object.freeze({
  targetFps: 60,
  minFps: 10,
  frameBudgetMs: 8,        // per-frame processing budget before degradation
  upgradeAfterMs: 2000,    // sustained headroom required before upgrading
  maxQueueDepth: 4,
  interruptionGraceMs: 5000
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const medianOf = (values) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/**
 * The pipeline controller. `nowMs()` is injectable for tests (default
 * performance.now-equivalent via Date.now).
 */
export function createCapturePipeline({ sessionId, config = {}, nowMs = () => Date.now() } = {}) {
  assert(typeof sessionId === "string" && sessionId.length > 0, "sessionId is required");
  const cfg = { ...DEFAULT_CONFIG, ...config };
  let state = "idle";
  let startedAtMs = null;
  let lastFrameAtMs = null;
  let currentFps = cfg.targetFps;
  let qualityTier = "balanced";
  let admitted = 0;
  let dropped = 0;
  const processingMs = [];
  let goodSinceMs = null;
  let interruptedAtMs = null;
  let recoveredCount = 0;
  const queue = []; // pending frame receipts awaiting the sampler tick

  function degrade(reason) {
    if (qualityTier === "ultra") { qualityTier = "balanced"; currentFps = Math.min(currentFps, cfg.targetFps); }
    else if (qualityTier === "balanced") { qualityTier = "low"; currentFps = Math.max(cfg.minFps, Math.min(currentFps, 30)); }
    goodSinceMs = null;
    return { degraded: true, qualityTier, currentFps, reason };
  }

  return {
    sessionId,
    config: cfg,
    get state() { return state; },
    get qualityTier() { return qualityTier; },
    get targetFps() { return Math.round(currentFps); },
    scale() { return QUALITY_TIERS[qualityTier].scale; },
    frameIntervalMs() { return Math.round(1000 / currentFps); },
    queueDepth() { return queue.length; },

    start() {
      assert(state === "idle" || state === "closed", `cannot start from state "${state}"`);
      state = "capturing";
      startedAtMs = nowMs();
      return { startedAtMs };
    },

    /**
     * Offer one captured frame. Backpressure: when the queue is at depth,
     * the OLDEST pending frame is dropped (the newest is the one recognition
     * needs) and the drop is counted — silence about drops would be a lie.
     */
    admitFrame({ timestampMs, width = null, height = null } = {}) {
      assert(state === "capturing" || state === "recovering", `admitFrame requires capturing/recovering, got "${state}"`);
      assert(Number.isFinite(timestampMs), "timestampMs is required");
      if (lastFrameAtMs !== null && timestampMs < lastFrameAtMs) {
        throw new Error("Frame timestamps must be non-decreasing — a shrinking clock would corrupt every interval metric.");
      }
      lastFrameAtMs = timestampMs;
      if (queue.length >= cfg.maxQueueDepth) {
        queue.shift();
        dropped += 1;
      }
      queue.push({ timestampMs, width, height });
      admitted += 1;
      return { admitted: true, queueDepth: queue.length, droppedTotal: dropped };
    },

    /** Drain one pending frame for processing (the sampler tick). */
    takeFrame() {
      return queue.shift() ?? null;
    },

    /** Record how long one frame's processing took; adapts the tier. */
    recordProcessingDuration(durationMs) {
      assert(Number.isFinite(durationMs) && durationMs >= 0, "durationMs must be a finite number >= 0");
      processingMs.push(durationMs);
      if (processingMs.length > 120) processingMs.shift();
      const recent = processingMs.slice(-20);
      const median = medianOf(recent);
      if (median > cfg.frameBudgetMs) return degrade(`median processing ${median.toFixed(1)} ms exceeds the ${cfg.frameBudgetMs} ms budget`);
      if (median <= cfg.frameBudgetMs * 0.5) {
        if (goodSinceMs === null) goodSinceMs = nowMs();
        else if (nowMs() - goodSinceMs >= cfg.upgradeAfterMs) {
          if (qualityTier === "low") { qualityTier = "balanced"; currentFps = Math.min(cfg.targetFps, Math.max(currentFps, 30)); goodSinceMs = nowMs(); return { upgraded: true, qualityTier, currentFps }; }
          if (qualityTier === "balanced") { qualityTier = "ultra"; currentFps = cfg.targetFps; goodSinceMs = nowMs(); return { upgraded: true, qualityTier, currentFps }; }
        }
      } else {
        goodSinceMs = null;
      }
      return { stable: true, qualityTier, currentFps: Math.round(currentFps) };
    },

    /** Track/daemon interruption. The pipeline never pretends frames kept flowing. */
    handleInterruption({ kind = "unknown" } = {}) {
      assert(state === "capturing" || state === "recovering", `interruption only applies while capturing, got "${state}"`);
      state = "interrupted";
      interruptedAtMs = nowMs();
      return {
        state,
        kind: String(kind).slice(0, 40),
        droppedDuringCapture: dropped,
        note: "Capture stopped mid-session. Frames sampled during the gap do not exist — recognition and metrics mark the gap instead of papering over it."
      };
    },

    /** Resume after an interruption inside the grace window. */
    resume() {
      assert(state === "interrupted", `resume requires interrupted, got "${state}"`);
      const elapsed = nowMs() - interruptedAtMs;
      if (elapsed > cfg.interruptionGraceMs) {
        state = "closed";
        return { recovered: false, reason: `interruption exceeded the ${cfg.interruptionGraceMs} ms grace window — the session is closed, start a fresh capture` };
      }
      state = "recovering";
      recoveredCount += 1;
      // Mark the gap so downstream consumers see discontinuity.
      queue.length = 0;
      return { recovered: true, gapMs: Math.round(elapsed), gapMarked: true, recoveryCount: recoveredCount, state };
    },

    /** Transition recovering → capturing once frames flow again. */
    markStreaming() {
      assert(state === "recovering", `markStreaming requires recovering, got "${state}"`);
      state = "capturing";
      return { state };
    },

    close() {
      state = "closed";
      return this.stats();
    },

    /** MEASURED stats — the UI displays these, not the targets. */
    stats() {
      const elapsedMs = startedAtMs === null ? 0 : Math.max(1, (lastFrameAtMs ?? startedAtMs) - startedAtMs);
      return {
        schema: CAPTURE_PIPELINE_SCHEMA,
        sessionId,
        state,
        qualityTier,
        qualityNote: QUALITY_TIERS[qualityTier].note,
        targetFps: cfg.targetFps,
        currentFpsTarget: Math.round(currentFps),
        effectiveFps: elapsedMs > 250 ? Number(((admitted / elapsedMs) * 1000).toFixed(1)) : null,
        admittedFrames: admitted,
        droppedFrames: dropped,
        queueDepth: queue.length,
        medianProcessingMs: processingMs.length ? Number(medianOf(processingMs).toFixed(2)) : null,
        frameBudgetMs: cfg.frameBudgetMs,
        interruptionsRecovered: recoveredCount,
        privacy: { processing: "local-only", note: "frames never leave the page; cloud interpretation requires explicit, recorded consent" },
        honestyNote: "effectiveFps is measured from admitted frames; the capture rate adapts to the machine and the displayed number is the measured one."
      };
    },

    /** Explicit, consented escalation for richer remote interpretation. */
    requestCloudProcessing(consent, { providerLabel = "" } = {}) {
      if (consent !== true) {
        return { enabled: false, reason: "Cloud processing stays disabled without explicit consent — frames remain local." };
      }
      return {
        enabled: true,
        providerLabel: String(providerLabel).slice(0, 60),
        scope: "selected event windows only",
        recordedAt: new Date().toISOString(),
        note: "Explicit consent recorded: selected windows may be interpreted remotely. Everything else stays local."
      };
    }
  };
}

/** Persist the last pipeline summary (Settings > Live Companion shows it). */
export function saveCaptureSummary(summary, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CAPTURE_STORAGE_KEY, JSON.stringify({ schema: CAPTURE_PIPELINE_SCHEMA, savedAt: new Date().toISOString(), summary }));
    return true;
  } catch {
    return false;
  }
}

export function loadCaptureSummary(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(CAPTURE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.summary ? parsed.summary : null;
  } catch {
    return null;
  }
}
