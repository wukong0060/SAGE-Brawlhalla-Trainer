/**
 * Workspace preferences — accessibility presets that actually change the UI.
 *
 * Three presets ship: reduced motion, high contrast and compact density.
 * They are stored locally (forge.preferences.v1), validated strictly, and
 * applied as data-attributes on <html> so stylesheets can react. Boundaries
 * and honesty labels are never affected by preferences.
 */

export const PREFERENCES_STORE_KEY = "forge.preferences.v1";
export const PREFERENCES_SCHEMA_VERSION = 1;

export const DEFAULT_PREFERENCES = Object.freeze({
  schema: PREFERENCES_SCHEMA_VERSION,
  reducedMotion: "off",
  highContrast: "off",
  density: "comfortable"
});

export const PREFERENCE_VALUES = Object.freeze({
  reducedMotion: new Set(["off", "on"]),
  highContrast: new Set(["off", "on"]),
  density: new Set(["comfortable", "compact"])
});

export const PREFERENCE_LABELS = Object.freeze({
  reducedMotion: "Reduced motion",
  highContrast: "High contrast",
  density: "Interface density"
});

export function normalizePreferences(input) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const pick = (key, fallback) => {
    const value = source[key];
    return typeof value === "string" && PREFERENCE_VALUES[key].has(value) ? value : fallback;
  };
  return {
    schema: PREFERENCES_SCHEMA_VERSION,
    reducedMotion: pick("reducedMotion", DEFAULT_PREFERENCES.reducedMotion),
    highContrast: pick("highContrast", DEFAULT_PREFERENCES.highContrast),
    density: pick("density", DEFAULT_PREFERENCES.density)
  };
}

export function loadPreferences(storage) {
  if (!storage || typeof storage.getItem !== "function") return normalizePreferences(null);
  try {
    const raw = storage.getItem(PREFERENCES_STORE_KEY);
    if (!raw) return normalizePreferences(null);
    const parsed = JSON.parse(raw);
    if (parsed?.schema !== PREFERENCES_SCHEMA_VERSION) return normalizePreferences(null);
    return normalizePreferences(parsed);
  } catch {
    return normalizePreferences(null);
  }
}

export function savePreferences(storage, preferences) {
  const clean = normalizePreferences(preferences);
  try {
    storage?.setItem?.(PREFERENCES_STORE_KEY, JSON.stringify(clean));
  } catch {
    // Storage may be unavailable (private mode); preferences stay session-only.
  }
  return clean;
}

/** Apply preferences as data-attributes on the document root element. */
export function applyPreferences(rootElement, preferences) {
  if (!rootElement) return null;
  const clean = normalizePreferences(preferences);
  rootElement.dataset.prefMotion = clean.reducedMotion;
  rootElement.dataset.prefContrast = clean.highContrast;
  rootElement.dataset.prefDensity = clean.density;
  return clean;
}
