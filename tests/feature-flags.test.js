import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FEATURE_FLAG_DEFS,
  normalizeFeatureFlags,
  loadFeatureFlags,
  saveFeatureFlags,
  isFlagEnabled,
  setFeatureFlag,
  describeFeatureFlags,
} from "../src/feature-flags.js";

test("feature flags normalize unknown input to defaults", () => {
  const flags = normalizeFeatureFlags({ nonsense: true, "sim.debugOverlay": true });
  assert.equal(flags["sim.debugOverlay"], true);
  assert.equal(flags["coach.notifications"], true);
  assert.equal(Object.keys(flags).length, FEATURE_FLAG_DEFS.length);
  assert.equal(normalizeFeatureFlags(null)["sim.debugOverlay"], false);
  assert.equal(normalizeFeatureFlags("garbage")["coach.notifications"], true);
});

test("feature flags round-trip through storage with fail-closed parsing", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const saved = saveFeatureFlags({ "sim.debugOverlay": true }, storage);
  assert.equal(saved, true);
  assert.equal(isFlagEnabled(loadFeatureFlags(storage), "sim.debugOverlay"), true);

  store.set("forge.feature-flags.v1", "{not json");
  assert.equal(isFlagEnabled(loadFeatureFlags(storage), "sim.debugOverlay"), false);

  store.set("forge.feature-flags.v1", JSON.stringify({ "sim.debugOverlay": "yes", unknown: true }));
  assert.equal(isFlagEnabled(loadFeatureFlags(storage), "sim.debugOverlay"), false);
});

test("setFeatureFlag rejects unknown keys and coerces values", () => {
  const flags = setFeatureFlag({}, "made.up.key", true);
  assert.equal(isFlagEnabled(flags, "made.up.key"), false);
  const next = setFeatureFlag({ "scenario.attemptReplay": true }, "scenario.attemptReplay", 0);
  assert.equal(next["scenario.attemptReplay"], false);
});

test("describeFeatureFlags returns UI rows with effective values", () => {
  const rows = describeFeatureFlags({ "studio.techniqueLibrary": false });
  assert.equal(rows.length, FEATURE_FLAG_DEFS.length);
  const row = rows.find((item) => item.key === "studio.techniqueLibrary");
  assert.equal(row.enabled, false);
  assert.ok(row.description.length > 10);
});

test("honesty-critical surfaces are NOT flag-gated", () => {
  for (const def of FEATURE_FLAG_DEFS) {
    assert.ok(!/boundary|evidence|disclaimer|honest/i.test(def.key), `flag key ${def.key} must not gate a boundary`);
  }
});
