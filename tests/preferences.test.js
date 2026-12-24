import test from "node:test";
import assert from "node:assert/strict";
import {
  PREFERENCES_STORE_KEY, DEFAULT_PREFERENCES, normalizePreferences, loadPreferences, savePreferences, applyPreferences
} from "../src/preferences.js";

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

test("preferences normalise strictly and default honestly", () => {
  assert.deepEqual(normalizePreferences(null), DEFAULT_PREFERENCES);
  assert.equal(normalizePreferences({ reducedMotion: "on" }).reducedMotion, "on");
  assert.equal(normalizePreferences({ reducedMotion: "YES_PLEASE" }).reducedMotion, "off");
  assert.equal(normalizePreferences({ density: "compact" }).density, "compact");
  assert.equal(normalizePreferences({ density: "dense" }).density, "comfortable");
  assert.equal(normalizePreferences({ highContrast: "on", schema: 99 }).highContrast, "on");
  assert.equal(normalizePreferences([1, 2]).reducedMotion, "off");
});

test("preferences persist under the forge.* namespace and survive round-trips", () => {
  const storage = fakeStorage();
  const saved = savePreferences(storage, { reducedMotion: "on", density: "compact" });
  assert.equal(saved.reducedMotion, "on");
  assert.ok(storage.getItem(PREFERENCES_STORE_KEY).includes("\"reducedMotion\":\"on\""));
  const loaded = loadPreferences(storage);
  assert.equal(loaded.density, "compact");
  assert.equal(loaded.reducedMotion, "on");
  assert.equal(loaded.highContrast, "off");
});

test("corrupt or foreign-schema stores fall back to defaults", () => {
  assert.deepEqual(loadPreferences(fakeStorage({ [PREFERENCES_STORE_KEY]: "{not json" })), DEFAULT_PREFERENCES);
  assert.deepEqual(loadPreferences(fakeStorage({ [PREFERENCES_STORE_KEY]: JSON.stringify({ schema: 0, density: "compact" }) })), DEFAULT_PREFERENCES);
  assert.deepEqual(loadPreferences(null), DEFAULT_PREFERENCES);
});

test("applyPreferences writes data-attributes on the document root", () => {
  const fakeRoot = { dataset: {} };
  const applied = applyPreferences(fakeRoot, { reducedMotion: "on", highContrast: "on", density: "compact" });
  assert.equal(fakeRoot.dataset.prefMotion, "on");
  assert.equal(fakeRoot.dataset.prefContrast, "on");
  assert.equal(fakeRoot.dataset.prefDensity, "compact");
  assert.equal(applied.density, "compact");
  assert.equal(applyPreferences(null, {}), null);
});
