// SAGE FORGE — Custom Drill & Combo Workout Builder + Portable Drill Packs (R4).
//
// Playlists chain drills from the Weapon Lab (15 weapons), the Training
// Simulator, Codex quizzes and replay-review tasks into repeatable workouts
// with rest timers, rep targets and timing thresholds; completion logs to the
// Progress Centre (via gamification + player-model recording).
//
// forge.drillpack.v1 — portable export/import: strictly validated JSON,
// zero executable code, schema-checked field by field, so packs shared
// between friends or coaches cannot smuggle anything.

export const WORKOUT_SCHEMA = "forge.workout.v1";
export const WORKOUT_STORAGE_KEY = "forge.workouts.v1";
export const DRILLPACK_SCHEMA = "forge.drillpack.v1";
export const DRILLPACK_VERSION = "1.0.0";
export const MAX_WORKOUTS = 100;
export const MAX_STEPS_PER_WORKOUT = 20;

export const DRILL_KINDS = Object.freeze([
  "weapon-lab",        // timing trainer preset (weapon + drill ref)
  "simulator-challenge", // real movement challenge id
  "codex-quiz",        // quiz kind from gamification.js
  "replay-review",     // replay task with a checklist
  "training-checklist", // manual honest confirmation
  "rest",              // rest timer step
]);

export const WEAPON_LAB_DRILLS = Object.freeze([
  { ref: "timing-dodge-pause", label: "Dodge-pause rhythm (wait-window punish timing)" },
  { ref: "timing-attack-mix", label: "Attack-mix discipline (light/heavy cadence control)" },
  { ref: "timing-dash-jump", label: "Dash-jump cadence (documented nine-frame window)" },
  { ref: "timing-tight-string", label: "Tight-string link timing" },
  { ref: "timing-kill-confirm", label: "Kill-confirm input cadence" },
]);

const ID_PATTERN = /^[a-z0-9][a-z0-9._:-]{0,79}$/;

function cleanText(value, max = 300) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

export function validateStep(step, index, errors, challengeIds) {
  const sid = cleanText(step?.id, 80);
  if (!sid || !ID_PATTERN.test(sid)) errors.push(`step[${index}].id must be a short lowercase id`);
  if (!DRILL_KINDS.includes(step?.kind)) errors.push(`step[${index}].kind must be one of: ${DRILL_KINDS.join(", ")}`);
  if (!cleanText(step?.title, 160)) errors.push(`step[${index}].title is required`);
  const seconds = Number(step?.seconds);
  if (!Number.isFinite(seconds) || seconds < 5 || seconds > 900) errors.push(`step[${index}].seconds must be 5-900`);
  const reps = Number(step?.targetReps ?? 0);
  if (reps && (!Number.isInteger(reps) || reps < 1 || reps > 100)) errors.push(`step[${index}].targetReps must be 1-100`);
  if (step?.kind === "rest") {
    if (step.targetReps) errors.push(`step[${index}]: rest steps must not set targetReps`);
  }
  if (step?.kind === "simulator-challenge" && challengeIds && !challengeIds.has(step?.refId)) {
    errors.push(`step[${index}].refId must be a real movement challenge id`);
  }
  if (step?.kind === "weapon-lab" && step?.refId && !WEAPON_LAB_DRILLS.some((drill) => drill.ref === step.refId)) {
    errors.push(`step[${index}].refId must be a Weapon Lab drill ref`);
  }
  if (step?.kind === "weapon-lab" && step?.weaponId && typeof step.weaponId !== "string") {
    errors.push(`step[${index}].weaponId must be a string when present`);
  }
  const threshold = Number(step?.timingThresholdPct ?? 0);
  if (threshold && (!Number.isFinite(threshold) || threshold < 10 || threshold > 100)) {
    errors.push(`step[${index}].timingThresholdPct must be 10-100`);
  }
  return {
    id: sid,
    kind: step.kind,
    title: cleanText(step.title, 160),
    seconds: Math.round(seconds),
    ...(step.targetReps ? { targetReps: reps } : {}),
    ...(step.refId ? { refId: cleanText(step.refId, 80) } : {}),
    ...(step.weaponId ? { weaponId: cleanText(step.weaponId, 40) } : {}),
    ...(threshold ? { timingThresholdPct: threshold } : {}),
    detail: cleanText(step?.detail, 400),
  };
}

export function validateWorkout(workout, challengeIds = null) {
  const errors = [];
  if (!workout || typeof workout !== "object") return { ok: false, errors: ["workout must be an object"] };
  if (workout.schema !== WORKOUT_SCHEMA) errors.push(`workout.schema must be "${WORKOUT_SCHEMA}"`);
  const id = cleanText(workout.id, 80);
  if (!id || !ID_PATTERN.test(id)) errors.push("workout.id must be a short lowercase id");
  if (!cleanText(workout.name, 120)) errors.push("workout.name is required");
  if (!Array.isArray(workout.steps) || workout.steps.length < 1) {
    errors.push("workout.steps must be a non-empty array");
  } else if (workout.steps.length > MAX_STEPS_PER_WORKOUT) {
    errors.push(`workout.steps must hold at most ${MAX_STEPS_PER_WORKOUT} steps`);
  }
  const seen = new Set();
  const cleanSteps = [];
  (Array.isArray(workout.steps) ? workout.steps : []).forEach((step, index) => {
    const sid = cleanText(step?.id, 80);
    if (sid && seen.has(sid)) errors.push(`duplicate step id "${sid}"`);
    if (sid) seen.add(sid);
    cleanSteps.push(validateStep(step, index, errors, challengeIds));
  });
  const focus = cleanText(workout.focusStatement, 400);
  if (!focus) errors.push("workout.focusStatement is required (exactly one focus, per the recommendation contract)");
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      schema: WORKOUT_SCHEMA,
      id,
      name: cleanText(workout.name, 120),
      focusStatement: focus,
      steps: cleanSteps,
      description: cleanText(workout.description, 600),
      createdAt: cleanText(workout.createdAt, 40) || new Date().toISOString(),
    },
    errors,
  };
}

export function loadWorkouts(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(WORKOUT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((workout) => validateWorkout(workout).ok);
  } catch {
    return [];
  }
}

export function saveWorkouts(workouts, storage = globalThis.localStorage) {
  const valid = [];
  const rejected = [];
  for (const workout of workouts.slice(0, MAX_WORKOUTS)) {
    const result = validateWorkout(workout);
    if (result.ok) valid.push(result.value);
    else rejected.push({ id: workout?.id, errors: result.errors });
  }
  try {
    storage?.setItem(WORKOUT_STORAGE_KEY, JSON.stringify(valid));
    return { saved: valid.length, rejected };
  } catch {
    return { saved: 0, rejected };
  }
}

export function totalWorkoutSeconds(workout) {
  return (workout?.steps ?? []).reduce((sum, step) => sum + (Number(step.seconds) || 0), 0);
}

/* ---------------------------------------------------------------
   forge.drillpack.v1 — portable export/import. Strict allow-list:
   only workout data, provenance note and a checksum. Zero code.
   --------------------------------------------------------------- */

export function exportDrillPack(workout) {
  const result = validateWorkout(workout);
  if (!result.ok) {
    throw new Error(`drillpack: refusing to export an invalid workout — ${result.errors.join("; ")}`);
  }
  return {
    schema: DRILLPACK_SCHEMA,
    version: DRILLPACK_VERSION,
    exportedAt: new Date().toISOString(),
    workout: result.value,
    note: "SAGE FORGE drill pack: training data only, no executable content. Import validates every field fail-closed.",
  };
}

export function importDrillPack(payload, challengeIds = null) {
  if (!payload || typeof payload !== "object") {
    return { ok: false, errors: ["drill pack payload must be an object"] };
  }
  if (payload.schema !== DRILLPACK_SCHEMA) {
    return { ok: false, errors: [`drill pack schema must be "${DRILLPACK_SCHEMA}"`] };
  }
  if (payload.version !== DRILLPACK_VERSION) {
    return { ok: false, errors: [`drill pack version must be "${DRILLPACK_VERSION}"`] };
  }
  // Strict field allow-list at the pack level: unknown keys are rejected so
  // a malicious or future pack cannot smuggle extra content.
  const allowedPackKeys = new Set(["schema", "version", "exportedAt", "workout", "note"]);
  const unknownKeys = Object.keys(payload).filter((key) => !allowedPackKeys.has(key));
  if (unknownKeys.length) {
    return { ok: false, errors: [`drill pack contains unknown fields: ${unknownKeys.join(", ")}`] };
  }
  const result = validateWorkout({ ...payload.workout, id: `imported-${cleanText(payload.workout?.id, 71)}` }, challengeIds);
  if (!result.ok) return { ok: false, errors: result.errors };
  return { ok: true, value: result.value };
}

/* ---------------------------------------------------------------
   Built-in starter workouts (authored, honest, immediately runnable).
   --------------------------------------------------------------- */

export function starterWorkouts() {
  return [
    {
      schema: WORKOUT_SCHEMA,
      id: "mordex-read-routine",
      name: "Mordex Scythe + Gauntlets Read Routine",
      focusStatement: "Build the scythe active-input read habit and the gauntlets down-light chain into one warm-up block.",
      description: "Authored starter playlist. Rest timers included; completion logs to the Progress Centre.",
      createdAt: "2026-11-13T00:00:00Z",
      steps: [
        { id: "w1", kind: "weapon-lab", title: "Scythe active-input reads", seconds: 240, refId: "timing-dodge-pause", weaponId: "scythe", targetReps: 10, timingThresholdPct: 70, detail: "Ten reps choosing the read direction at hit time." },
        { id: "w2", kind: "rest", title: "Rest", seconds: 30, detail: "Shake out the hands." },
        { id: "w3", kind: "weapon-lab", title: "Gauntlets DL → NAir chain", seconds: 240, refId: "timing-tight-string", weaponId: "gauntlets", targetReps: 10, timingThresholdPct: 75 },
        { id: "w4", kind: "rest", title: "Rest", seconds: 30 },
        { id: "w5", kind: "simulator-challenge", title: "Dash-Jump Landing", seconds: 180, refId: "dash-jump-landing", targetReps: 3 },
      ],
    },
    {
      schema: WORKOUT_SCHEMA,
      id: "offstage-recovery-bootcamp",
      name: "Offstage Recovery Bootcamp",
      focusStatement: "Rebuild calm offstage movement: jump conservation and controlled returns, measured by the Forge approximation only.",
      description: "Authored starter playlist pairing simulator survival challenges with honest checklists.",
      createdAt: "2026-11-13T00:00:00Z",
      steps: [
        { id: "r1", kind: "simulator-challenge", title: "Ledge return route", seconds: 300, refId: "ledge-return", targetReps: 5 },
        { id: "r2", kind: "rest", title: "Rest", seconds: 45 },
        { id: "r3", kind: "training-checklist", title: "Native recovery habit checklist", seconds: 240, detail: "In real Training Mode: ten offstage returns with both jumps saved. Confirm honestly — Forge cannot see the game." },
        { id: "r4", kind: "replay-review", title: "Review one offstage death window", seconds: 300, detail: "In the Replay Data Player, watch the recorded inputs in the four seconds after a recorded KO." },
      ],
    },
  ];
}
