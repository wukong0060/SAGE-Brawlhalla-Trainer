// SAGE FORGE — Longitudinal Player Model (forge.player_model.v1, R4).
//
// The adaptive coach's memory: rolling habit trends across replays, Weapon
// Lab timing drills and Simulator runs; skill-decay/retention flags per
// foundation domain; readiness & tilt/fatigue scaling. Local-first, stored
// under forge.player-model.v1, and the exact payload the Python sidecar
// /api/ai/adaptive-plan consumes.
//
// Honesty rules: every trend records its sampleCount and method; a single
// sample is an incident, not a habit (three or more samples before the UI
// may present a trend as a habit); nothing here infers game outcomes —
// these are recorded-input and drill-telemetry aggregates only.

export const PLAYER_MODEL_SCHEMA = "forge.player_model.v1";
export const PLAYER_MODEL_STORAGE_KEY = "forge.player-model.v1";
export const PLAYER_MODEL_VERSION = 1;

export const HABIT_TREND_KEYS = Object.freeze([
  "dodge-tempo", "dodge-burst", "post-dodge-variety", "move-balance",
  "attack-mix", "jump-tempo", "neutral-share", "post-ko-panic",
  "timing-consistency", "timing-drift-ms",
]);

export const FOUNDATION_DOMAIN_LETTERS = Object.freeze(
  ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"]
);

export const RETENTION_FLAG_DAYS = 7;
export const HABIT_SAMPLE_MINIMUM = 3;
export const TREND_CAP = 24;
export const DECAY_CAP = 24;

function today(now) {
  return (now instanceof Date ? now : new Date(now ?? Date.now())).toISOString().slice(0, 10);
}

function daysBetween(fromIso, toIso) {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.round((to - from) / 86_400_000);
}

export function createEmptyPlayerModel(now = new Date()) {
  return {
    schema: PLAYER_MODEL_SCHEMA,
    version: PLAYER_MODEL_VERSION,
    updatedAt: (now instanceof Date ? now : new Date(now)).toISOString(),
    sampleCount: 0,
    habitTrends: [],
    skillDecay: [],
    readiness: { lastCheckIn: null, level: null, note: "" },
    tiltFlags: [],
  };
}

export function normalizePlayerModel(input) {
  const base = createEmptyPlayerModel();
  if (!input || typeof input !== "object") return base;
  return {
    ...base,
    ...(typeof input.updatedAt === "string" ? { updatedAt: input.updatedAt } : {}),
    ...(Number.isInteger(input.sampleCount) ? { sampleCount: Math.max(0, input.sampleCount) } : {}),
    ...(Array.isArray(input.habitTrends) ? { habitTrends: input.habitTrends.slice(0, TREND_CAP) } : {}),
    ...(Array.isArray(input.skillDecay) ? { skillDecay: input.skillDecay.slice(0, DECAY_CAP) } : {}),
    ...(input.readiness && typeof input.readiness === "object" ? { readiness: { ...base.readiness, ...input.readiness } } : {}),
    ...(Array.isArray(input.tiltFlags) ? { tiltFlags: input.tiltFlags.slice(0, 12) } : {}),
  };
}

export function loadPlayerModel(storage = globalThis.localStorage) {
  if (!storage) return createEmptyPlayerModel();
  try {
    const raw = storage.getItem(PLAYER_MODEL_STORAGE_KEY);
    return raw ? normalizePlayerModel(JSON.parse(raw)) : createEmptyPlayerModel();
  } catch {
    return createEmptyPlayerModel();
  }
}

export function savePlayerModel(model, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    storage.setItem(PLAYER_MODEL_STORAGE_KEY, JSON.stringify(normalizePlayerModel(model)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Fold one habit observation into the rolling trend store.
 * `observation` comes from input-fingerprint.js / the sidecar ledger:
 * { key, value, sampleCount, method, sourceRef, recordedAt }.
 * Trends need HABIT_SAMPLE_MINIMUM samples before `isHabit` turns true.
 */
export function foldObservation(model, observation, now = new Date()) {
  const next = normalizePlayerModel(model);
  if (!observation || !HABIT_TREND_KEYS.includes(observation.key)) {
    throw new Error(`player model: unknown habit key "${observation?.key}"`);
  }
  if (!Number.isFinite(Number(observation.value))) {
    throw new Error("player model: observation.value must be numeric");
  }
  const value = Number(observation.value);
  const samples = Number.isInteger(observation.sampleCount) && observation.sampleCount >= 1 ? observation.sampleCount : 1;
  const recordedAt = today(observation.recordedAt ?? now);
  const existing = next.habitTrends.find((trend) => trend.key === observation.key);
  const method = typeof observation.method === "string" ? observation.method.slice(0, 300) : "";
  if (existing) {
    const totalSamples = existing.sampleCount + samples;
    // Rolling mean over samples; older observations keep weight but fade.
    existing.value = Number(((existing.value * existing.sampleCount + value * samples) / totalSamples).toFixed(4));
    existing.sampleCount = Math.min(totalSamples, 10_000);
    existing.lastValue = value;
    existing.recordedAt = recordedAt;
    existing.method = method || existing.method;
    existing.isHabit = existing.sampleCount >= HABIT_SAMPLE_MINIMUM;
    existing.sourceRefs = Array.from(new Set([...(existing.sourceRefs ?? []), observation.sourceRef ?? ""].filter(Boolean))).slice(-5);
  } else {
    next.habitTrends.push({
      key: observation.key,
      value,
      sampleCount: samples,
      lastValue: value,
      recordedAt,
      method,
      isHabit: samples >= HABIT_SAMPLE_MINIMUM,
      sourceRefs: [observation.sourceRef].filter(Boolean),
    });
  }
  next.habitTrends.sort((a, b) => String(a.key).localeCompare(String(b.key)));
  if (next.habitTrends.length > TREND_CAP) next.habitTrends.length = TREND_CAP;
  next.sampleCount += samples;
  next.updatedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  return next;
}

/**
 * Record that a foundation domain (letter A–L) or weapon was drilled.
 * Used by Weapon Lab / Simulator / Curriculum on session completion.
 */
export function recordPractice(model, { kind, ref, label }, now = new Date()) {
  const next = normalizePlayerModel(model);
  if (!["foundation", "weapon"].includes(kind)) throw new Error("player model: practice kind must be foundation or weapon");
  const id = `${kind}:${String(ref ?? "").slice(0, 80)}`;
  if (!ref) throw new Error("player model: practice ref is required");
  const day = today(now);
  const existing = next.skillDecay.find((entry) => entry.id === id);
  if (existing) {
    existing.lastPracticedAt = day;
    existing.sessions += 1;
    existing.label = label ?? existing.label;
  } else {
    next.skillDecay.push({
      id,
      kind,
      ref: String(ref).slice(0, 80),
      label: label ?? ref,
      lastPracticedAt: day,
      sessions: 1,
    });
  }
  next.skillDecay.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  if (next.skillDecay.length > DECAY_CAP) next.skillDecay.length = DECAY_CAP;
  next.updatedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  return next;
}

/**
 * Retention / rust flags: a previously drilled skill not practised for more
 * than RETENTION_FLAG_DAYS days surfaces a "Retention Check" (spec: adaptive
 * coach tracks decay and resurfaces rust before it compounds).
 */
export function computeRetentionFlags(model, now = new Date()) {
  const day = today(now);
  return normalizePlayerModel(model).skillDecay
    .map((entry) => {
      const days = daysBetween(entry.lastPracticedAt, day);
      return days === null ? null : { ...entry, daysSincePractice: days, rusted: days > RETENTION_FLAG_DAYS };
    })
    .filter((entry) => entry && entry.rusted)
    .sort((a, b) => b.daysSincePractice - a.daysSincePractice);
}

/**
 * Readiness & tilt scaling. `checkIn` is the user's honest self-report
 * (fresh / ready / tired / tilted) plus optional recorded context
 * (lossStreak, erraticInputSpikes — both already computed elsewhere from
 * honest data). High-tilt or low-readiness down-scales session intensity:
 * the adaptive cycle swaps 2-frame tight-string drills for low-stress
 * movement & neutral-awareness blocks.
 */
export const READINESS_LEVELS = Object.freeze(["fresh", "ready", "tired", "tilted"]);

export function setReadiness(model, level, note = "", now = new Date()) {
  const next = normalizePlayerModel(model);
  if (!READINESS_LEVELS.includes(level)) {
    throw new Error(`player model: readiness must be one of ${READINESS_LEVELS.join(", ")}`);
  }
  next.readiness = { lastCheckIn: today(now), level, note: String(note ?? "").slice(0, 300) };
  next.updatedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  return next;
}

export function flagTilt(model, reason, now = new Date()) {
  const next = normalizePlayerModel(model);
  const entry = `${today(now)}:${String(reason).slice(0, 80)}`;
  if (!next.tiltFlags.includes(entry)) next.tiltFlags.unshift(entry);
  next.tiltFlags = next.tiltFlags.slice(0, 12);
  next.updatedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  return next;
}

export function computeIntensity(model) {
  const normalized = normalizePlayerModel(model);
  const tiltRecent = normalized.tiltFlags.length > 0;
  const readiness = normalized.readiness.level;
  if (readiness === "tilted" || tiltRecent) return { intensity: "low", reason: "Tilt guard active — low-stress movement and neutral-awareness blocks only." };
  if (readiness === "tired") return { intensity: "low", reason: "Low readiness reported — reduced-intensity session." };
  if (readiness === "fresh") return { intensity: "high", reason: "Fresh readiness — full-intensity block authorized." };
  return { intensity: "moderate", reason: "Standard readiness — normal training block." };
}

/** The sidecar payload: exactly what /api/ai/adaptive-plan consumes. */
export function toSidecarPayload(model) {
  const normalized = normalizePlayerModel(model);
  return {
    schema: PLAYER_MODEL_SCHEMA,
    updatedAt: normalized.updatedAt,
    sampleCount: normalized.sampleCount,
    habitTrends: normalized.habitTrends.map((trend) => ({
      key: trend.key,
      value: trend.value,
      sampleCount: trend.sampleCount,
      isHabit: trend.isHabit,
      method: trend.method,
      recordedAt: trend.recordedAt,
    })),
    skillDecay: computeRetentionFlags(normalized).map((flag) => ({
      ref: flag.ref,
      daysSincePractice: flag.daysSincePractice,
    })),
    readiness: { level: normalized.readiness.level ?? "unknown", lastCheckIn: normalized.readiness.lastCheckIn },
    tiltFlags: normalized.tiltFlags.length > 0 ? ["recent-tilt-flag"] : [],
  };
}
