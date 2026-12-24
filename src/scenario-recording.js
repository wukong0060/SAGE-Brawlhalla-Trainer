// Scenario attempt recording & replay (TRN-019).
// Every scenario submission is recorded locally as an ordered step list so the
// attempt can be stepped back through afterwards: the question shown, the call
// made, and the evaluation the coach returned. Recordings describe decisions —
// they are not gameplay captures and contain no replay data.

export const SCENARIO_ATTEMPTS_STORAGE_KEY = "forge.scenario-attempts.v1";
export const MAX_STORED_ATTEMPTS = 100;
export const MAX_STEPS_PER_ATTEMPT = 40;

let attemptCounter = 0;

export function createAttemptRecording({ scenarioId, scenarioTitle = "", startedAt = new Date().toISOString() } = {}) {
  if (!scenarioId || typeof scenarioId !== "string") {
    throw new Error("An attempt recording needs a scenario id.");
  }
  attemptCounter += 1;
  return {
    schema: "forge.scenario-attempt.v1",
    id: `attempt-${Date.now()}-${attemptCounter}`,
    scenarioId,
    scenarioTitle: String(scenarioTitle).slice(0, 120),
    startedAt: normalizeTimestamp(startedAt),
    finishedAt: null,
    score: null,
    steps: [],
  };
}

function normalizeTimestamp(value) {
  const date = new Date(value ?? Date.now());
  return Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString();
}

/** Appends one decision step. Extra fields (labels, notes) are clamped strings. */
export function recordStep(recording, step = {}) {
  if (!recording || recording.schema !== "forge.scenario-attempt.v1") {
    throw new Error("recordStep needs an attempt recording.");
  }
  if (recording.steps.length >= MAX_STEPS_PER_ATTEMPT) return recording;
  const entry = {
    index: recording.steps.length + 1,
    questionId: String(step.questionId ?? `q${recording.steps.length + 1}`).slice(0, 80),
    prompt: String(step.prompt ?? "").slice(0, 400),
    choiceId: step.choiceId == null ? null : String(step.choiceId).slice(0, 80),
    choiceLabel: String(step.choiceLabel ?? "").slice(0, 200),
    customText: String(step.customText ?? "").slice(0, 600),
    evaluation: String(step.evaluation ?? "").slice(0, 600),
    outcome: step.outcome === "hit" || step.outcome === "miss" || step.outcome === "partial" ? step.outcome : "partial",
    recordedAt: normalizeTimestamp(step.recordedAt),
  };
  recording.steps.push(entry);
  return recording;
}

export function finalizeAttempt(recording, { score = null, finishedAt = new Date().toISOString() } = {}) {
  if (!recording) throw new Error("finalizeAttempt needs an attempt recording.");
  recording.finishedAt = normalizeTimestamp(finishedAt);
  recording.score = Number.isFinite(Number(score)) ? Number(score) : null;
  return recording;
}

/** Ordered replay view: steps with a monotonic index and relative second offsets. */
export function buildAttemptReplay(recording) {
  if (!recording || !Array.isArray(recording.steps)) return [];
  const started = new Date(recording.startedAt).getTime();
  return recording.steps.map((step) => {
    const at = new Date(step.recordedAt).getTime();
    const offsetSeconds = Number.isFinite(started) && Number.isFinite(at) ? Math.max(0, Math.round((at - started) / 1000)) : null;
    return { ...step, replayIndex: step.index, offsetSeconds };
  });
}

export function serializeAttemptRecording(recording) {
  return JSON.parse(JSON.stringify(recording));
}

/** Fail-closed parse: unknown shapes are rejected, valid shapes are clamped. */
export function parseAttemptRecording(raw) {
  let data;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!data || data.schema !== "forge.scenario-attempt.v1" || typeof data.id !== "string" || typeof data.scenarioId !== "string") {
    return null;
  }
  const recording = {
    schema: "forge.scenario-attempt.v1",
    id: data.id.slice(0, 80),
    scenarioId: data.scenarioId.slice(0, 80),
    scenarioTitle: String(data.scenarioTitle ?? "").slice(0, 120),
    startedAt: normalizeTimestamp(data.startedAt),
    finishedAt: data.finishedAt ? normalizeTimestamp(data.finishedAt) : null,
    score: Number.isFinite(Number(data.score)) ? Number(data.score) : null,
    steps: [],
  };
  if (Array.isArray(data.steps)) {
    for (const step of data.steps.slice(0, MAX_STEPS_PER_ATTEMPT)) {
      recording.steps.push({
        index: Number.isFinite(Number(step?.index)) ? Number(step.index) : recording.steps.length + 1,
        questionId: String(step?.questionId ?? "").slice(0, 80),
        prompt: String(step?.prompt ?? "").slice(0, 400),
        choiceId: step?.choiceId == null ? null : String(step.choiceId).slice(0, 80),
        choiceLabel: String(step?.choiceLabel ?? "").slice(0, 200),
        customText: String(step?.customText ?? "").slice(0, 600),
        evaluation: String(step?.evaluation ?? "").slice(0, 600),
        outcome: ["hit", "miss", "partial"].includes(step?.outcome) ? step.outcome : "partial",
        recordedAt: normalizeTimestamp(step?.recordedAt),
      });
    }
  }
  return recording;
}

export function loadScenarioAttempts(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(SCENARIO_ATTEMPTS_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => parseAttemptRecording(item))
      .filter(Boolean)
      .slice(-MAX_STORED_ATTEMPTS);
  } catch {
    return [];
  }
}

export function saveScenarioAttempts(attempts, storage = globalThis.localStorage) {
  if (!storage) return false;
  const clean = (Array.isArray(attempts) ? attempts : [])
    .filter((item) => item?.schema === "forge.scenario-attempt.v1")
    .slice(-MAX_STORED_ATTEMPTS);
  try {
    storage.setItem(SCENARIO_ATTEMPTS_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function appendScenarioAttempt(attempts, recording) {
  const valid = (Array.isArray(attempts) ? attempts : []).filter((item) => item?.schema === "forge.scenario-attempt.v1");
  if (!recording?.schema) return valid;
  valid.push(recording);
  return valid.slice(-MAX_STORED_ATTEMPTS);
}

export function summarizeScenarioAttempts(attempts, scenarioId = null) {
  const list = (Array.isArray(attempts) ? attempts : []).filter(
    (item) => item?.finishedAt && (scenarioId ? item.scenarioId === scenarioId : true),
  );
  const scores = list.map((item) => item.score).filter((score) => Number.isFinite(score));
  return {
    total: list.length,
    averageScore: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
    bestScore: scores.length ? Math.max(...scores) : null,
    lastAttemptId: list.length ? list[list.length - 1].id : null,
  };
}
