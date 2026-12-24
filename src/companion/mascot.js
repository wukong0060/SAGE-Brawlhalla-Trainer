/**
 * Hattori Companion — mascot state machine (v12.0.0).
 *
 * Capri-inspired companion states ported to FORGE and redrawn as Hattori:
 * a deterministic, test-pinned transition table drives which original SVG
 * interpretation renders in the panel. No randomness inside transitions —
 * callers pass the event and the table answers.
 *
 * The art files are original Forge vector interpretations (see
 * scripts/generate_companion_art.mjs); the official portrait ships separately
 * with recorded provenance in docs/ASSET_SOURCES.json.
 */

export const COMPANION_MASCOT_SCHEMA = "forge.companion.state.v1";
export const COMPANION_MASCOT_STORAGE_KEY = "forge.companion.state.v1";

export const MASCOT_STATES = Object.freeze({
  idle: {
    id: "idle",
    label: "Standing by",
    art: "assets/img/companion/hattori-idle.svg",
    blurb: "Calm and ready. Ask about the game, training or your workspace."
  },
  attentive: {
    id: "attentive",
    label: "Listening",
    art: "assets/img/companion/hattori-attentive.svg",
    blurb: "Reading your question carefully before answering."
  },
  talking: {
    id: "talking",
    label: "Answering",
    art: "assets/img/companion/hattori-talking.svg",
    blurb: "Answering from the knowledge library, with citations."
  },
  coaching: {
    id: "coaching",
    label: "Coaching",
    art: "assets/img/companion/hattori-coaching.svg",
    blurb: "Walking you through a drill or a focus decision."
  },
  celebrating: {
    id: "celebrating",
    label: "Celebrating",
    art: "assets/img/companion/hattori-celebrating.svg",
    blurb: "A process win just landed — marking it so it sticks."
  },
  napping: {
    id: "napping",
    label: "Resting",
    art: "assets/img/companion/hattori-napping.svg",
    blurb: "Long idle. The coach rests so your rest also counts."
  },
  alarmed: {
    id: "alarmed",
    label: "Alarm!",
    art: "assets/img/companion/hattori-alarmed.svg",
    blurb: "A reminder or timer just fired while Forge is open."
  }
});

/**
 * Transition table: [currentState, event] → nextState. Unknown pairs keep
 * the current state (fail-closed). Events are checked before rendering.
 */
const TRANSITIONS = Object.freeze({
  "idle|message-sent": "attentive",
  "idle|answered": "talking",
  "idle|check-in": "coaching",
  "idle|reminder-fired": "alarmed",
  "idle|tip-shared": "talking",
  "idle|long-idle": "napping",
  "attentive|answered": "talking",
  "attentive|tip-shared": "talking",
  "attentive|reminder-fired": "alarmed",
  "attentive|cancelled": "idle",
  "talking|idle-timeout": "idle",
  "talking|message-sent": "attentive",
  "talking|reminder-fired": "alarmed",
  "talking|idle-timeout-long": "napping",
  "coaching|answered": "talking",
  "coaching|idle-timeout": "idle",
  "coaching|reminder-fired": "alarmed",
  "celebrating|idle-timeout": "idle",
  "celebrating|message-sent": "attentive",
  "celebrating|reminder-fired": "alarmed",
  "napping|message-sent": "attentive",
  "napping|check-in": "coaching",
  "napping|reminder-fired": "alarmed",
  "napping|wake": "idle",
  "alarmed|acknowledged": "idle",
  "alarmed|message-sent": "attentive"
});

export function nextMascotState(current, event) {
  const from = MASCOT_STATES[current] ? current : "idle";
  const key = `${from}|${event}`;
  const next = TRANSITIONS[key];
  return MASCOT_STATES[next] ? next : from;
}

export function isMascotState(state) {
  return typeof state === "string" && Object.hasOwn(MASCOT_STATES, state);
}

export function mascotArt(state) {
  const resolved = MASCOT_STATES[state] ?? MASCOT_STATES.idle;
  return resolved.art;
}

/** Long-idle threshold (minutes) for the napping transition. */
export const NAP_AFTER_MINUTES = 20;

export function napDue(lastActivityAt, now, minutes = NAP_AFTER_MINUTES) {
  if (!(lastActivityAt instanceof Date) || Number.isNaN(lastActivityAt.getTime())) return false;
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) return false;
  return now.getTime() - lastActivityAt.getTime() >= minutes * 60_000;
}

/* ---------------------------------------------------------------- persisted companion state */

export function createDefaultCompanionState(now = new Date()) {
  return {
    schema: COMPANION_MASCOT_SCHEMA,
    mascotState: "idle",
    personalityMode: "balanced",
    lastActivityAt: now.toISOString(),
    lastCheckInAt: now.toISOString(),
    checkInMinutes: 45,
    updatedAt: now.toISOString()
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeCompanionState(input, now = new Date()) {
  if (!isRecord(input) || input.schema !== COMPANION_MASCOT_SCHEMA) {
    return createDefaultCompanionState(now);
  }
  const minutes = Number(input.checkInMinutes);
  return {
    schema: COMPANION_MASCOT_SCHEMA,
    mascotState: isMascotState(input.mascotState) ? input.mascotState : "idle",
    personalityMode: typeof input.personalityMode === "string" ? input.personalityMode : "balanced",
    lastActivityAt: normalizeTs(input.lastActivityAt, now),
    lastCheckInAt: normalizeTs(input.lastCheckInAt, now),
    checkInMinutes: Number.isFinite(minutes) ? Math.trunc(minutes) : 45,
    updatedAt: normalizeTs(input.updatedAt, now)
  };
}

function normalizeTs(value, fallback) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback.toISOString() : date.toISOString();
}

export function loadCompanionState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(COMPANION_MASCOT_STORAGE_KEY);
    if (!raw) return createDefaultCompanionState();
    return normalizeCompanionState(JSON.parse(raw));
  } catch {
    return createDefaultCompanionState();
  }
}

export function saveCompanionState(state, storage = globalThis.localStorage) {
  const normalized = normalizeCompanionState(state);
  try {
    storage?.setItem?.(COMPANION_MASCOT_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    /* storage unavailable — mascot state stays in-session */
  }
  return normalized;
}

export function touchCompanionActivity(state, mascotState = "idle", now = new Date()) {
  const base = normalizeCompanionState(state, now);
  return {
    ...base,
    mascotState: isMascotState(mascotState) ? mascotState : base.mascotState,
    lastActivityAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
}
