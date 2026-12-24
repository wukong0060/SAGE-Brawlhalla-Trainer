import test from "node:test";
import assert from "node:assert/strict";
import {
  MOVEMENT_PROFILE_STORAGE_KEY, MOVEMENT_COMPARISON_STORAGE_KEY,
  calibrationProfileKey, compareMovementSample, loadCalibrationProfile,
  loadMovementComparisons, runMovementCalibrationSample, saveCalibrationProfile,
  saveMovementComparison, compareMovementTrials, MOVEMENT_COMPARISON_SAMPLES
} from "../src/movement-calibration.js";
import { DEFAULT_MOVEMENT_PHYSICS } from "../src/movement-simulator.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    values
  };
}

test("Legend and stance profiles save independently", () => {
  const storage = memoryStorage();
  const hattori = { ...DEFAULT_MOVEMENT_PHYSICS, maxRunSpeed: 7.1 };
  const yumiko = { ...DEFAULT_MOVEMENT_PHYSICS, maxRunSpeed: 6.4 };
  assert.equal(saveCalibrationProfile("hattori", "base", hattori, storage), true);
  assert.equal(saveCalibrationProfile("yumiko", "speed", yumiko, storage), true);
  assert.equal(loadCalibrationProfile("hattori", "base", storage).physics.maxRunSpeed, 7.1);
  assert.equal(loadCalibrationProfile("yumiko", "speed", storage).physics.maxRunSpeed, 6.4);
  assert.equal(loadCalibrationProfile("petra", "base", storage).source, "default");
  assert.ok(storage.getItem(MOVEMENT_PROFILE_STORAGE_KEY));
  assert.equal(calibrationProfileKey("Hattori", "Base"), "hattori:base");
});

test("v2.6 global calibration is imported as a starting point without overwriting profile isolation", () => {
  const legacy = { ...DEFAULT_MOVEMENT_PHYSICS, gravity: 0.49 };
  const storage = memoryStorage({ "forge.movement-simulator.v1": JSON.stringify(legacy) });
  const loaded = loadCalibrationProfile("hattori", "base", storage);
  assert.equal(loaded.source, "legacy-import");
  assert.equal(loaded.saved, false);
  assert.equal(loaded.physics.gravity, 0.49);
  saveCalibrationProfile("hattori", "base", { ...loaded.physics, gravity: 0.51 }, storage);
  assert.equal(loadCalibrationProfile("hattori", "base", storage).physics.gravity, 0.51);
  assert.equal(loadCalibrationProfile("yumiko", "base", storage).physics.gravity, 0.49);
});

test("all repeatable samples return finite, deterministic output", () => {
  for (const sampleId of MOVEMENT_COMPARISON_SAMPLES.map((sample) => sample.id)) {
    const first = runMovementCalibrationSample(sampleId, DEFAULT_MOVEMENT_PHYSICS, { legendId: "hattori", stanceId: "base", stageId: "brawlhaven-small" });
    const second = runMovementCalibrationSample(sampleId, DEFAULT_MOVEMENT_PHYSICS, { legendId: "hattori", stanceId: "base", stageId: "brawlhaven-small" });
    assert.ok(first.value > 0, `${sampleId} should produce a positive measurement`);
    assert.equal(first.value, second.value);
    assert.equal(first.unit, second.unit);
    if (["air-steer-30", "dash-jump-30", "wall-jump-30"].includes(sampleId)) assert.equal(first.simulationFrames, 30, `${sampleId} must contain exactly 30 frames`);
    if (sampleId === "ground-dash-9") assert.equal(first.simulationFrames, 9);
  }
});

test("comparison computes percentage difference and retains selected context", () => {
  const sandbox = runMovementCalibrationSample("ground-run-60", DEFAULT_MOVEMENT_PHYSICS, { legendId: "petra", stanceId: "speed", stageId: "brawlhaven-small" });
  const result = compareMovementSample("ground-run-60", sandbox.value * 1.1, DEFAULT_MOVEMENT_PHYSICS, { legendId: "petra", stanceId: "speed", stageId: "brawlhaven-small" });
  assert.equal(result.legendId, "petra");
  assert.equal(result.stanceId, "speed");
  assert.equal(result.stageId, "brawlhaven-small");
  assert.equal(result.percentDifference, -9.09);
  assert.equal(result.match, false);
  assert.throws(() => compareMovementSample("jump-apex", 0, DEFAULT_MOVEMENT_PHYSICS), /positive/);
  assert.throws(() => runMovementCalibrationSample("unknown", DEFAULT_MOVEMENT_PHYSICS), /Unknown/);
});

test("comparison history persists newest-first and is locally bounded", () => {
  const storage = memoryStorage();
  assert.deepEqual(loadMovementComparisons(storage), []);
  for (let i = 0; i < 75; i++) {
    assert.equal(saveMovementComparison({ id: i, value: i + 1 }, storage), true);
  }
  const records = loadMovementComparisons(storage);
  assert.equal(records.length, 60);
  assert.equal(records[0].id, 74);
  assert.equal(records.at(-1).id, 15);
  assert.ok(storage.getItem(MOVEMENT_COMPARISON_STORAGE_KEY));
});


test("repeated calibration trials use the median and report consistency statistics", () => {
  const result = compareMovementTrials(
    "ground-run-60", [1.8, 1.82, 1.79, 1.81], DEFAULT_MOVEMENT_PHYSICS,
    { legendId: "hattori", stanceId: "base", stageId: "brawlhaven-small" }
  );
  assert.equal(result.trialCount, 4);
  assert.equal(result.median, 1.805);
  assert.equal(result.gameValue, 1.805);
  assert.equal(result.minimum, 1.79);
  assert.equal(result.maximum, 1.82);
  assert.ok(result.coefficientOfVariation >= 0);
  assert.equal(result.reliability, "Consistent trials");
  assert.deepEqual(result.trialValues, [1.8, 1.82, 1.79, 1.81]);
});

test("repeated calibration trials reject fewer than three or invalid observations", () => {
  assert.throws(() => compareMovementTrials("jump-apex", [12, 13], DEFAULT_MOVEMENT_PHYSICS), /at least three/);
  assert.throws(() => compareMovementTrials("jump-apex", [12, "bad", 13], DEFAULT_MOVEMENT_PHYSICS), /positive numeric/);
  assert.throws(() => compareMovementTrials("jump-apex", [12, 13, 14, 15, 16, 17], DEFAULT_MOVEMENT_PHYSICS), /no more than five/);
});
