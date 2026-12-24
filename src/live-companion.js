// SAGE FORGE — Non-Intrusive Live Companion engine (R4): screen-capture
// zone calibration + Web Audio cue scheduling. EAC-SAFE BY CONSTRUCTION:
// the browser glue uses only `navigator.mediaDevices.getDisplayMedia`,
// local canvas pixel sampling and Web Audio nodes. No game memory, no
// DLLs, no input injection, no uploads — frames never leave the page.
//
// This module is the pure, testable logic layer; LiveCompanion.jsx wraps it
// in browser APIs. Pixel sampling reduces each calibrated zone to a small
// color signature; transitions (stock icon disappearing, damage tier
// escalation white→yellow→orange→red, match start/end) are computed from
// those signatures — always labelled approximate, never game telemetry.

export const LIVE_COMPANION_SCHEMA = "forge.live-companion.v1";
export const LIVE_COMPANION_STORAGE_KEY = "forge.live-companion.v1";
export const DAMAGE_TIERS = Object.freeze(["white", "yellow", "orange", "red"]);

// HUD damage-ramp colors (UI tokens from the Valhallan Tactical spec).
export const TIER_COLORS = Object.freeze({
  white: { r: 248, g: 250, b: 252 },
  yellow: { r: 250, g: 204, b: 21 },
  orange: { r: 251, g: 146, b: 60 },
  red: { r: 239, g: 68, b: 68 },
});

export const CUE_KINDS = Object.freeze(["tone", "voice-text", "metronome"]);

function clampNumber(value, min, max, fallback) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
}

/* ------------------------- zone calibration ------------------------- */

export function validateZone(zone) {
  if (!zone || typeof zone !== "object") return { ok: false, errors: ["zone must be an object"] };
  const errors = [];
  const id = String(zone.id ?? "").trim().slice(0, 60);
  if (!id) errors.push("zone.id is required");
  if (!["stocks", "damage", "clock", "custom"].includes(zone.kind)) {
    errors.push("zone.kind must be one of: stocks, damage, clock, custom");
  }
  const x = Number(zone.x);
  const y = Number(zone.y);
  const w = Number(zone.width);
  const h = Number(zone.height);
  const inRange = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
  if (!inRange(x) || !inRange(y) || !inRange(w) || !inRange(h) || w <= 0 || h <= 0) {
    errors.push("zone.x/y/width/height must be normalized fractions of the captured frame (0-1, width/height > 0)");
  }
  return errors.length ? { ok: false, errors } : {
    ok: true,
    value: { id, kind: zone.kind, x, y, width: w, height: h },
  };
}

/**
 * Down-sample one zone of an RGBA pixel buffer into a compact signature.
 * `pixels` is a Uint8ClampedArray of the whole captured frame;
 * `frameWidth`/`frameHeight` describe it. Deterministic, tiny, local.
 */
export function sampleZoneSignature(pixels, frameWidth, frameHeight, zone) {
  const validated = validateZone(zone);
  if (!validated.ok) throw new Error(validated.errors.join("; "));
  const grid = 4; // 4x4 average cells = 16 RGB cells
  const startX = Math.floor(validated.value.x * frameWidth);
  const startY = Math.floor(validated.value.y * frameHeight);
  const spanX = Math.max(1, Math.floor(validated.value.width * frameWidth));
  const spanY = Math.max(1, Math.floor(validated.value.height * frameHeight));
  const signature = [];
  for (let cellY = 0; cellY < grid; cellY++) {
    for (let cellX = 0; cellX < grid; cellX++) {
      const px = Math.min(frameWidth - 1, startX + Math.floor(((cellX + 0.5) / grid) * spanX));
      const py = Math.min(frameHeight - 1, startY + Math.floor(((cellY + 0.5) / grid) * spanY));
      const offset = (py * frameWidth + px) * 4;
      signature.push([pixels[offset], pixels[offset + 1], pixels[offset + 2]]);
    }
  }
  return signature;
}

function averageCells(signature) {
  const channels = [0, 0, 0];
  for (const cell of signature) {
    channels[0] += cell[0];
    channels[1] += cell[1];
    channels[2] += cell[2];
  }
  return channels.map((value) => value / signature.length);
}

function colorDistance(a, b) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

/** Nearest HUD damage tier for a zone signature (labelled approximate). */
export function classifyDamageTier(signature) {
  const average = averageCells(signature);
  let best = null;
  let bestDistance = Infinity;
  for (const [tier, color] of Object.entries(TIER_COLORS)) {
    const distance = colorDistance(average, [color.r, color.g, color.b]);
    if (distance < bestDistance) {
      best = tier;
      bestDistance = distance;
    }
  }
  return { tier: best, distance: Number(bestDistance.toFixed(1)), note: "nearest-match of the HUD damage-ramp palette; approximate by design" };
}

/** Stock-icon presence: a zone that was bright and becomes dark. */
export function detectStockChange(previousSignature, currentSignature, threshold = 110) {
  const before = averageCells(previousSignature);
  const after = averageCells(currentSignature);
  const distance = colorDistance(before, after);
  const brightnessBefore = (before[0] + before[1] + before[2]) / 3;
  const brightnessAfter = (after[0] + after[1] + after[2]) / 3;
  const lost = brightnessBefore > 120 && brightnessAfter < brightnessBefore - threshold / 2.2;
  return { changed: distance > threshold, stockLost: lost, distance: Number(distance.toFixed(1)), note: "luminance-drop heuristic on a user-calibrated zone; approximate by design" };
}

/* ------------------------- cue scheduling ------------------------- */

export function validateCue(cue) {
  if (!cue || typeof cue !== "object") return { ok: false, errors: ["cue must be an object"] };
  const errors = [];
  if (!CUE_KINDS.includes(cue.kind)) errors.push(`cue.kind must be one of: ${CUE_KINDS.join(", ")}`);
  const label = String(cue.label ?? "").trim().slice(0, 120);
  if (!label) errors.push("cue.label is required");
  const frequency = clampNumber(cue.frequencyHz, 40, 4000, 880);
  const volume = clampNumber(cue.volume, 0, 1, 0.5);
  const durationMs = clampNumber(cue.durationMs, 30, 2000, 180);
  return errors.length ? { ok: false, errors } : {
    ok: true,
    value: { id: String(cue.id ?? label.toLowerCase().replace(/\s+/g, "-")).slice(0, 60), kind: cue.kind, label, frequencyHz: frequency, volume, durationMs, text: String(cue.text ?? "").slice(0, 200) },
  };
}

export const DEFAULT_CUES = Object.freeze([
  validateCue({ kind: "voice-text", label: "Stock lost — reset neutral", text: "Stock down. Slow down, reset neutral.", frequencyHz: 660, volume: 0.6 }).value,
  validateCue({ kind: "voice-text", label: "Opponent at red — look for kill confirm", text: "Opponent in red. Look for your kill confirm.", frequencyHz: 720, volume: 0.6 }).value,
  validateCue({ kind: "voice-text", label: "Vary your dodge direction", text: "Vary your dodge direction.", frequencyHz: 600, volume: 0.5 }).value,
  validateCue({ kind: "voice-text", label: "Watch the jump habit", text: "Watch your jump habit offstage.", frequencyHz: 580, volume: 0.5 }).value,
  validateCue({ kind: "tone", label: "Perfect hit chime", frequencyHz: 1318, volume: 0.4, durationMs: 120 }).value,
  validateCue({ kind: "tone", label: "Early/late click", frequencyHz: 440, volume: 0.35, durationMs: 80 }).value,
]);

/**
 * Frame metronome schedule: audible clicks at a custom frame interval so
 * players train cadence inside the real client (e.g. the documented
 * nine-frame dash-jump window). 60 Hz frame clock, pure function.
 */
export function buildMetronomeSchedule(frameInterval, reps, frameMs = 1000 / 60) {
  const interval = clampNumber(frameInterval, 2, 120, 9);
  const count = clampNumber(reps, 1, 64, 10);
  const schedule = [];
  for (let index = 0; index < count; index++) {
    schedule.push({ rep: index + 1, offsetMs: Number((index * interval * frameMs).toFixed(2)), frame: Math.round(index * interval) });
  }
  return {
    schema: "forge.metronome-schedule.v1",
    frameInterval: interval,
    reps: count,
    frameMs: Number(frameMs.toFixed(3)),
    totalMs: Number((count * interval * frameMs).toFixed(1)),
    schedule,
    note: "The interval is YOUR chosen frame count; the documented nine-frame dash-jump window is the common preset (Brawlhalla Wiki — Movement).",
  };
}

/* ------------------------- session state ------------------------- */

export function createCompanionSession({ zones, cues, sampleIntervalMs = 500 }) {
  const validatedZones = (zones ?? []).map((zone) => validateZone(zone));
  const badZones = validatedZones.filter((result) => !result.ok);
  if (badZones.length) throw new Error(`invalid zones: ${badZones.flatMap((result) => result.errors).join("; ")}`);
  const validatedCues = (cues ?? DEFAULT_CUES).map((cue) => validateCue(cue));
  const badCues = validatedCues.filter((result) => !result.ok);
  if (badCues.length) throw new Error(`invalid cues: ${badCues.flatMap((result) => result.errors).join("; ")}`);
  return {
    schema: LIVE_COMPANION_SCHEMA,
    startedAt: new Date().toISOString(),
    zones: validatedZones.map((result) => result.value),
    cues: validatedCues.map((result) => result.value),
    sampleIntervalMs: clampNumber(sampleIntervalMs, 100, 5000, 500),
    signatures: {},
    damageTier: null,
    stocksDetected: 0,
    matchPhase: "unknown",
    muted: false,
    eacSafetyNote: "getDisplayMedia + canvas sampling + Web Audio only. No game hooks, no memory reads, no input injection; frames never leave this page.",
  };
}

/** Fold one sampling tick into the session; returns cues to fire. */
export function processSampleTick(session, zoneSignatures, nowMs = Date.now()) {
  const events = [];
  const next = { ...session, signatures: { ...session.signatures, ...zoneSignatures } };
  for (const zone of session.zones) {
    const signature = zoneSignatures[zone.id];
    if (!signature) continue;
    const previous = session.signatures[zone.id];
    if (zone.kind === "damage") {
      const classification = classifyDamageTier(signature);
      if (classification.tier && classification.tier !== next.damageTier) {
        const order = DAMAGE_TIERS.indexOf(classification.tier);
        const previousOrder = next.damageTier ? DAMAGE_TIERS.indexOf(next.damageTier) : -1;
        if (order > previousOrder) {
          events.push({ type: "damage-tier-up", tier: classification.tier, cueLabel: classification.tier === "red" ? "Opponent at red — look for kill confirm" : null, nowMs });
        }
        next.damageTier = classification.tier;
      }
    }
    if (zone.kind === "stocks" && previous) {
      const change = detectStockChange(previous, signature);
      if (change.stockLost) {
        next.stocksDetected += 1;
        events.push({ type: "stock-lost", total: next.stocksDetected, cueLabel: "Stock lost — reset neutral", nowMs });
      }
    }
  }
  return { session: next, events };
}

/** Settings persistence (zones, cue choices, hotkeys). */
export function saveCompanionSettings(settings, storage = globalThis.localStorage) {
  try {
    storage?.setItem(LIVE_COMPANION_STORAGE_KEY, JSON.stringify({ schema: LIVE_COMPANION_SCHEMA, ...settings }));
    return true;
  } catch {
    return false;
  }
}

export function loadCompanionSettings(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(LIVE_COMPANION_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/* ------------------------- v15 coordinate fix + zone editing ------------------------- */

export const COMPANION_CAPTURES_SCHEMA = "forge.live-companion-captures.v1";
export const COMPANION_CAPTURES_STORAGE_KEY = "forge.live-companion-captures.v1";
export const MIN_ZONE_SPAN = 0.02;

/**
 * ONE coordinate system, one source of truth: `pixels` is the FULL captured
 * frame, `frameWidth`/`frameHeight` describe that same buffer, and every
 * zone is normalized against that frame. (v14 and earlier cropped each zone
 * out of the frame and then handed the cropped buffer to the sampler with
 * full-frame dimensions — the v15 regression tests pin the corrected
 * behaviour with synthetic buffers and known zone positions.)
 */
export function collectZoneSignatures(fullFramePixels, frameWidth, frameHeight, zones) {
  if (!(fullFramePixels instanceof Uint8ClampedArray || fullFramePixels instanceof Uint8Array)) {
    throw new Error("collectZoneSignatures needs the full frame's pixel buffer (Uint8ClampedArray).");
  }
  if (!Number.isFinite(frameWidth) || !Number.isFinite(frameHeight) || frameWidth <= 0 || frameHeight <= 0) {
    throw new Error("frameWidth/frameHeight must describe the same buffer the pixels come from.");
  }
  const expected = frameWidth * frameHeight * 4;
  if (fullFramePixels.length !== expected) {
    throw new Error(`Pixel buffer length ${fullFramePixels.length} does not match ${frameWidth}x${frameHeight}x4 — mixing cropped buffers with full-frame dimensions is the bug this function exists to prevent.`);
  }
  const signatures = {};
  const failures = {};
  for (const zone of Array.isArray(zones) ? zones : []) {
    try {
      signatures[zone.id] = sampleZoneSignature(fullFramePixels, frameWidth, frameHeight, zone);
    } catch (error) {
      failures[zone.id] = String(error.message).slice(0, 160);
    }
  }
  return { signatures, failures };
}

/* --- region-selection editor math (drag/resize, normalized 0-1 space) --- */

export function hitTestZone(zone, nx, ny) {
  return nx >= zone.x && nx <= zone.x + zone.width && ny >= zone.y && ny <= zone.y + zone.height;
}

export function beginZoneDrag(zone, nx, ny, { handleSize = 0.015 } = {}) {
  const validated = validateZone(zone);
  if (!validated.ok) throw new Error(validated.errors.join("; "));
  const z = validated.value;
  if (!hitTestZone(z, nx, ny)) return null;
  const near = (edge, value) => Math.abs(value - edge) <= handleSize;
  let handle = "move";
  if (near(z.x, nx) && near(z.y, ny)) handle = "nw";
  else if (near(z.x + z.width, nx) && near(z.y, ny)) handle = "ne";
  else if (near(z.x, nx) && near(z.y + z.height, ny)) handle = "sw";
  else if (near(z.x + z.width, nx) && near(z.y + z.height, ny)) handle = "se";
  return { zoneId: z.id, handle, startNx: nx, startNy: ny, original: z };
}

function clampSpan(value, max) {
  return Math.max(MIN_ZONE_SPAN, Math.min(max, value));
}

/** Apply a drag delta/state to produce the next zone (clamped, min-sized). */
export function dragZoneTo(dragState, nx, ny) {
  if (!dragState) throw new Error("dragZoneTo needs a beginZoneDrag() state");
  const z = dragState.original;
  const dx = nx - dragState.startNx;
  const dy = ny - dragState.startNy;
  let { x, y, width, height } = z;
  const maxX = 1 - MIN_ZONE_SPAN;
  const maxY = 1 - MIN_ZONE_SPAN;
  if (dragState.handle === "move") {
    x = Math.min(maxX - width + MIN_ZONE_SPAN, Math.max(0, z.x + dx));
    x = Math.min(x, 1 - width);
    y = Math.min(maxY - height + MIN_ZONE_SPAN, Math.max(0, z.y + dy));
    y = Math.min(y, 1 - height);
  } else {
    if (dragState.handle.includes("w")) { x = Math.min(z.x + z.width - MIN_ZONE_SPAN, Math.max(0, z.x + dx)); width = z.x + z.width - x; }
    if (dragState.handle.includes("e")) { width = clampSpan(z.width + dx, 1 - x); }
    if (dragState.handle.includes("n")) { y = Math.min(z.y + z.height - MIN_ZONE_SPAN, Math.max(0, z.y + dy)); height = z.y + z.height - y; }
    if (dragState.handle.includes("s")) { height = clampSpan(z.height + dy, 1 - y); }
  }
  const round4 = (value) => Number(value.toFixed(4));
  const validated = validateZone({ id: z.id, kind: z.kind, x: round4(x), y: round4(y), width: round4(Math.max(MIN_ZONE_SPAN, Math.min(width, 1 - x))), height: round4(Math.max(MIN_ZONE_SPAN, Math.min(height, 1 - y))) });
  if (!validated.ok) return z;
  return validated.value;
}

/** Keyboard nudging for accessibility (arrow-key zone placement). */
export function nudgeZone(zone, dx, dy) {
  const validated = validateZone(zone);
  if (!validated.ok) throw new Error(validated.errors.join("; "));
  const z = validated.value;
  const x = Math.min(Math.max(0, z.x + dx), 1 - z.width);
  const y = Math.min(Math.max(0, z.y + dy), 1 - z.height);
  return { ...z, x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
}

/* ------------------------- capture session records ------------------------- */

const MAX_CAPTURE_SESSIONS = 20;

/**
 * Persist one finished capture session (bounded ring, newest last). Records
 * are evidence for the session debrief — events, gaps and measured rates
 * included, nothing prettified.
 */
export function saveCompanionCaptureSession(record, storage = globalThis.localStorage) {
  if (!record || typeof record !== "object") throw new Error("capture session record must be an object");
  const entry = {
    schema: COMPANION_CAPTURES_SCHEMA,
    sessionId: String(record.sessionId ?? `capture-${Date.now().toString(36)}`).slice(0, 64),
    startedAt: typeof record.startedAt === "string" ? record.startedAt : null,
    endedAt: typeof record.endedAt === "string" ? record.endedAt : new Date().toISOString(),
    zoneCount: Number.isFinite(record.zoneCount) ? Math.round(record.zoneCount) : 0,
    events: (Array.isArray(record.events) ? record.events : []).slice(-50).map((event) => ({ type: String(event.type ?? "unknown").slice(0, 40), at: typeof event.at === "string" ? event.at : null })),
    gaps: (Array.isArray(record.gaps) ? record.gaps : []).slice(-20),
    capture: {
      effectiveFps: Number.isFinite(record.effectiveFps) ? record.effectiveFps : null,
      qualityTier: String(record.qualityTier ?? "balanced").slice(0, 12),
      droppedFrames: Number.isFinite(record.droppedFrames) ? Math.round(record.droppedFrames) : 0,
      admittedFrames: Number.isFinite(record.admittedFrames) ? Math.round(record.admittedFrames) : 0
    },
    notes: String(record.notes ?? "").slice(0, 400)
  };
  try {
    const existing = loadCompanionCaptureSessions(storage);
    const next = [...existing, entry].slice(-MAX_CAPTURE_SESSIONS);
    storage?.setItem(COMPANION_CAPTURES_STORAGE_KEY, JSON.stringify(next));
    return entry;
  } catch {
    return entry; // storage unavailable: the record still returns for display
  }
}

export function loadCompanionCaptureSessions(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(COMPANION_CAPTURES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-MAX_CAPTURE_SESSIONS) : [];
  } catch {
    return [];
  }
}

/**
 * Session debrief builder (directive §7): summary, confirmed events,
 * gaps, one improvement focus hook and the comparison fields — all derived
 * from the persisted record, nothing invented.
 */
export function buildCaptureDebrief(record, previousRecord = null) {
  const eventsByType = {};
  for (const event of record.events ?? []) eventsByType[event.type] = (eventsByType[event.type] ?? 0) + 1;
  const uncertain = (record.gaps ?? []).length > 0 || !record.capture?.effectiveFps;
  return {
    schema: "forge.capture-debrief.v1",
    sessionId: record.sessionId,
    summary: `${record.events?.length ?? 0} local transition event(s) across ${record.zoneCount} zone(s); capture ran at ${record.capture?.effectiveFps ?? "an unmeasured"} fps (${record.capture?.qualityTier ?? "?"} tier), ${record.capture?.droppedFrames ?? 0} frame(s) dropped.`,
    confirmedEvents: eventsByType,
    uncertainObservations: uncertain
      ? ["capture gaps or unmeasured rate — event timing near the gaps is uncertain"]
      : [],
    timestamps: (record.events ?? []).map((event) => event.at).filter(Boolean),
    comparison: previousRecord
      ? {
          previousSessionId: previousRecord.sessionId,
          previousEvents: previousRecord.events?.length ?? 0,
          delta: (record.events?.length ?? 0) - (previousRecord.events?.length ?? 0),
          note: "compared with the previous persisted capture session"
        }
      : { note: "first persisted capture session — no comparison yet" },
    evidenceNote: "HUD transition events are nearest-match heuristics on calibrated zones — approximate by design, never game telemetry."
  };
}
