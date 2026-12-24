// Feature flags (QA-009) — local-first, fail-closed runtime flags.
// Flags exist so optional surfaces (debug overlay, notification centre, …)
// can be switched without code paths silently disappearing. A flag never
// gates an honesty boundary: boundaries are unconditional.

export const FEATURE_FLAGS_STORAGE_KEY = "forge.feature-flags.v1";

export const FEATURE_FLAG_DEFS = Object.freeze([
  {
    key: "sim.debugOverlay",
    label: "Simulator debug overlay",
    default: false,
    description: "Shows the live Forge-simulator frame counter, position and velocity readout inside the Movement Simulator. The values describe the Forge approximation, not Brawlhalla.",
  },
  {
    key: "coach.notifications",
    label: "Local notification centre",
    default: true,
    description: "Collects local reminders (review queues, stale Codex records, practice-cycle progress) into the bell menu. Everything is computed on this device.",
  },
  {
    key: "studio.techniqueLibrary",
    label: "Technique library",
    default: true,
    description: "Shows the sourced technique library in the Training Studio (PRO-005). Qualitative entries only — no frame data or damage claims.",
  },
  {
    key: "scenario.attemptReplay",
    label: "Scenario attempt replay",
    default: true,
    description: "Records each scenario attempt locally and lets you step back through your decisions (TRN-019).",
  },
]);

const FLAG_KEYS = new Set(FEATURE_FLAG_DEFS.map((def) => def.key));

export function normalizeFeatureFlags(input) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const flags = {};
  for (const def of FEATURE_FLAG_DEFS) {
    const value = source[def.key];
    flags[def.key] = typeof value === "boolean" ? value : def.default;
  }
  return flags;
}

export function loadFeatureFlags(storage = globalThis.localStorage) {
  try {
    return normalizeFeatureFlags(JSON.parse(storage?.getItem(FEATURE_FLAGS_STORAGE_KEY) ?? "null"));
  } catch {
    return normalizeFeatureFlags(null);
  }
}

export function saveFeatureFlags(flags, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    storage.setItem(FEATURE_FLAGS_STORAGE_KEY, JSON.stringify(normalizeFeatureFlags(flags)));
    return true;
  } catch {
    return false;
  }
}

export function isFlagEnabled(flags, key) {
  const def = FEATURE_FLAG_DEFS.find((item) => item.key === key);
  if (!def) return false;
  const normalized = normalizeFeatureFlags(flags);
  return normalized[key];
}

/** Unknown keys are dropped; values are coerced to boolean; result is a new object. */
export function setFeatureFlag(flags, key, value) {
  if (!FLAG_KEYS.has(key)) return normalizeFeatureFlags(flags);
  const next = normalizeFeatureFlags(flags);
  next[key] = Boolean(value);
  return next;
}

/** Row model for the Settings UI: definition + effective value. */
export function describeFeatureFlags(flags) {
  const normalized = normalizeFeatureFlags(flags);
  return FEATURE_FLAG_DEFS.map((def) => ({ ...def, enabled: normalized[def.key] }));
}
