import {
  DEFAULT_MOVEMENT_PHYSICS, SIMULATION_HZ, createMovementState,
  normalizeMovementPhysics, stepMovementFrame
} from "./movement-simulator.js";

export const MOVEMENT_PROFILE_STORAGE_KEY = "forge.movement-simulator.profiles.v1";
export const MOVEMENT_COMPARISON_STORAGE_KEY = "forge.movement-simulator.comparisons.v1";
export const MAX_MOVEMENT_COMPARISONS = 60;

export const MOVEMENT_COMPARISON_SAMPLES = Object.freeze([
  {
    id: "ground-run-60",
    label: "60-frame ground run",
    unit: "character widths",
    instructions: "In Standard Training, choose a flat section, stand still, then hold right for exactly 60 game frames. Measure horizontal travel in your character's body widths. Do not dash. Repeat 3–5 times.",
    valueLabel: "Game distance",
    precision: 2
  },
  {
    id: "jump-apex",
    label: "Ground jump to apex",
    unit: "frames",
    instructions: "On a flat section, start stationary and tap jump once. Count from take-off until the first frame the character stops rising and begins descending. Repeat 3–5 times.",
    valueLabel: "Frames to apex",
    precision: 0
  },
  {
    id: "fast-fall-to-land",
    label: "Apex to landing with down held",
    unit: "frames",
    instructions: "On a flat section, jump once. At the apex, hold down until platform contact. Count frames from the first down input to landing. Repeat 3–5 times.",
    valueLabel: "Frames to land",
    precision: 0
  },
  {
    id: "air-steer-30",
    label: "30-frame right air-steer",
    unit: "character widths",
    instructions: "Start stationary on a flat section, jump, then hold right for exactly 30 airborne frames. Measure horizontal travel in your character's body widths. Repeat 3–5 times.",
    valueLabel: "Game distance",
    precision: 2
  },
  {
    id: "ground-dash-9",
    label: "9-frame forward dash",
    unit: "character widths",
    instructions: "On a flat section, stand still, press Dodge/Dash + right, and keep right held for 9 game frames total. Measure horizontal travel in body widths. Repeat 3–5 times.",
    valueLabel: "Game distance",
    precision: 2
  },
  {
    id: "dash-jump-30",
    label: "30-frame dash-jump travel",
    unit: "character widths",
    instructions: "From a flat section, forward dash and press jump within the 9-frame dash-jump window. Keep right held for 30 total frames, counting the dash input as frame 1. Measure horizontal travel in body widths. Repeat 3–5 times.",
    valueLabel: "Game distance",
    precision: 2
  },
  {
    id: "wall-jump-30",
    label: "30-frame wall-jump clearance",
    unit: "character widths",
    instructions: "In Training, move to a stage side wall, touch it, and wall-jump away. Hold toward the stage for 30 total frames, counting the wall-jump input as frame 1. Measure horizontal travel in body widths. Repeat 3–5 times.",
    valueLabel: "Game distance",
    precision: 2
  }
]);

function parseObject(storage, key, fallback) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? "null");
    return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function calibrationProfileKey(legendId, stanceId) {
  return `${String(legendId || "hattori").toLowerCase()}:${String(stanceId || "base").toLowerCase()}`;
}

export function loadCalibrationProfile(legendId, stanceId, storage = globalThis.localStorage) {
  const profiles = parseObject(storage, MOVEMENT_PROFILE_STORAGE_KEY, {});
  const key = calibrationProfileKey(legendId, stanceId);
  if (profiles[key] && typeof profiles[key] === "object") {
    return { physics: normalizeMovementPhysics(profiles[key]), source: "legend-profile", saved: true };
  }
  // Preserve a v2.6.0 user's previous global calibration as the starting point for each new profile.
  try {
    const legacy = JSON.parse(storage?.getItem("forge.movement-simulator.v1") ?? "null");
    if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
      return { physics: normalizeMovementPhysics(legacy), source: "legacy-import", saved: false };
    }
  } catch {
    // A malformed legacy profile falls through to the clean baseline.
  }
  return { physics: normalizeMovementPhysics(DEFAULT_MOVEMENT_PHYSICS), source: "default", saved: false };
}

export function saveCalibrationProfile(legendId, stanceId, physics, storage = globalThis.localStorage) {
  try {
    const profiles = parseObject(storage, MOVEMENT_PROFILE_STORAGE_KEY, {});
    profiles[calibrationProfileKey(legendId, stanceId)] = normalizeMovementPhysics(physics);
    storage?.setItem(MOVEMENT_PROFILE_STORAGE_KEY, JSON.stringify(profiles));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function loadMovementComparisons(storage = globalThis.localStorage) {
  try {
    const values = JSON.parse(storage?.getItem(MOVEMENT_COMPARISON_STORAGE_KEY) ?? "[]");
    return Array.isArray(values) ? values.filter((item) => item && typeof item === "object").slice(0, MAX_MOVEMENT_COMPARISONS) : [];
  } catch {
    return [];
  }
}

export function saveMovementComparison(record, storage = globalThis.localStorage) {
  if (!record || typeof record !== "object") return false;
  try {
    const entries = loadMovementComparisons(storage);
    entries.unshift(record);
    storage?.setItem(MOVEMENT_COMPARISON_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_MOVEMENT_COMPARISONS)));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function runMovementCalibrationSample(sampleId, rawPhysics = DEFAULT_MOVEMENT_PHYSICS, options = {}) {
  const sample = MOVEMENT_COMPARISON_SAMPLES.find((item) => item.id === sampleId);
  if (!sample) throw new RangeError(`Unknown movement calibration sample: ${sampleId}`);
  const physics = normalizeMovementPhysics(rawPhysics);
  const stageId = options.stageId || "brawlhaven-small";
  let state = createMovementState("free", {
    stageId,
    legendId: options.legendId || "hattori",
    stanceId: options.stanceId || "base"
  });
  let value = 0;
  let detail = "";

  if (sampleId === "ground-run-60") {
    for (let frame = 0; frame < 60; frame++) state = stepMovementFrame(state, { right: true }, physics);
    value = state.metrics.distance / state.player.width;
    detail = `60 frames; final horizontal speed ${state.player.vx.toFixed(2)} sandbox units/frame.`;
  } else if (sampleId === "jump-apex") {
    const startBottom = state.player.y + state.player.height;
    state = stepMovementFrame(state, { jump: true }, physics);
    let elapsed = 1;
    while (state.player.vy < 0 && elapsed < 180) {
      state = stepMovementFrame(state, {}, physics);
      elapsed++;
    }
    value = elapsed;
    const heightInBodyLengths = (startBottom - (state.player.y + state.player.height)) / state.player.height;
    detail = `Apex height ${heightInBodyLengths.toFixed(2)} sandbox character heights.`;
  } else if (sampleId === "fast-fall-to-land") {
    state = stepMovementFrame(state, { jump: true }, physics);
    let ascentFrames = 1;
    while (state.player.vy < 0 && ascentFrames < 180) {
      state = stepMovementFrame(state, {}, physics);
      ascentFrames++;
    }
    const startFrame = state.frame;
    let landed = false;
    while (state.frame - startFrame < 240) {
      state = stepMovementFrame(state, { down: true }, physics);
      if (state.player.grounded) { landed = true; break; }
    }
    value = state.frame - startFrame;
    detail = landed ? `Landed after ${value} frames from apex; ${ascentFrames} frames to apex.` : "Did not land within the 240-frame sample window.";
  } else if (sampleId === "air-steer-30") {
    state = stepMovementFrame(state, { jump: true, right: true }, physics);
    for (let frame = 1; frame < 30; frame++) state = stepMovementFrame(state, { right: true }, physics);
    value = state.metrics.distance / state.player.width;
    detail = "30 airborne frames with right held; distance is normalised by the Forge avatar width.";
  } else if (sampleId === "ground-dash-9") {
    state = stepMovementFrame(state, { right: true, dash: true }, physics);
    for (let frame = 1; frame < 9; frame++) state = stepMovementFrame(state, { right: true }, physics);
    value = state.metrics.distance / state.player.width;
    detail = "Nine total frames from the forward-dash input; dash boost values are provisional sandbox estimates.";
  } else if (sampleId === "dash-jump-30") {
    state = stepMovementFrame(state, { right: true, dash: true }, physics);
    state = stepMovementFrame(state, { right: true, jump: true }, physics);
    for (let frame = 2; frame < 30; frame++) state = stepMovementFrame(state, { right: true }, physics);
    value = state.metrics.distance / state.player.width;
    detail = "Thirty total frames from dash input; dash-jump window is nine frames, while impulse/carry values are provisional.";
  } else if (sampleId === "wall-jump-30") {
    state = createMovementState("wall-return", { stageId, legendId: options.legendId || "hattori", stanceId: options.stanceId || "base" });
    state = stepMovementFrame(state, { jump: true }, physics);
    for (let frame = 1; frame < 30; frame++) state = stepMovementFrame(state, { right: true }, physics);
    value = state.metrics.distance / state.player.width;
    detail = "Thirty frames from wall-jump input; wall launch magnitude is a provisional sandbox estimate.";
  }

  if (!Number.isFinite(value) || value <= 0) throw new Error("The sample did not produce a valid positive measurement.");
  return {
    sampleId, label: sample.label, unit: sample.unit,
    value: Number(value.toFixed(sample.precision)), detail,
    simulationFrames: state.frame,
    simulationSeconds: Number((state.frame / SIMULATION_HZ).toFixed(2)),
    stageId, legendId: state.legend.id, stanceId: state.legend.stanceId
  };
}

export function compareMovementSample(sampleId, gameValue, rawPhysics = DEFAULT_MOVEMENT_PHYSICS, options = {}) {
  const measured = Number(gameValue);
  if (!Number.isFinite(measured) || measured <= 0) throw new RangeError("Enter a positive in-game measurement.");
  const sandbox = runMovementCalibrationSample(sampleId, rawPhysics, options);
  const difference = sandbox.value - measured;
  const percentDifference = (difference / measured) * 100;
  return {
    ...sandbox,
    gameValue: Number(measured.toFixed(3)),
    difference: Number(difference.toFixed(3)),
    percentDifference: Number(percentDifference.toFixed(2)),
    match: Math.abs(percentDifference) <= 5
  };
}


export function compareMovementTrials(sampleId, rawValues, rawPhysics = DEFAULT_MOVEMENT_PHYSICS, options = {}) {
  const sample = MOVEMENT_COMPARISON_SAMPLES.find((item) => item.id === sampleId);
  if (!sample) throw new RangeError(`Unknown movement calibration sample: ${sampleId}`);
  if (!Array.isArray(rawValues)) throw new TypeError("Enter at least three repeated game measurements.");
  const supplied = rawValues.filter((value) => String(value ?? "").trim() !== "");
  if (supplied.length < 3) throw new RangeError("Enter at least three valid trials before comparing.");
  if (supplied.length > 5) throw new RangeError("Use no more than five trials in one comparison.");
  const values = supplied.map((value) => Number(value));
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError("Every trial must be a positive numeric measurement.");
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const median = sorted.length % 2
    ? sorted[(sorted.length - 1) / 2]
    : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const variance = values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / values.length;
  const standardDeviation = Math.sqrt(variance);
  const coefficientOfVariation = mean > 0 ? (standardDeviation / mean) * 100 : 0;
  const reliability = coefficientOfVariation <= 3
    ? "Consistent trials"
    : coefficientOfVariation <= 7
      ? "Some trial variation"
      : "Repeat recommended";
  const comparison = compareMovementSample(sampleId, median, rawPhysics, options);
  return {
    ...comparison,
    trialValues: values.map((value) => Number(value.toFixed(sample.precision))),
    trialCount: values.length,
    mean: Number(mean.toFixed(3)),
    median: Number(median.toFixed(3)),
    minimum: Number(sorted[0].toFixed(3)),
    maximum: Number(sorted.at(-1).toFixed(3)),
    standardDeviation: Number(standardDeviation.toFixed(3)),
    coefficientOfVariation: Number(coefficientOfVariation.toFixed(2)),
    reliability
  };
}
