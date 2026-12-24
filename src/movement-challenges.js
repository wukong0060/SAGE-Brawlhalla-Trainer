import { normalizeMovementPhysics } from "./movement-simulator.js";

export const MOVEMENT_CHALLENGE_STORAGE_KEY = "forge.movement-challenges.v1";
export const MAX_MOVEMENT_CHALLENGE_RESULTS = 50;

// Forge-authored movement exercises. These are not official Brawlhalla modes,
// ranked grades, or claims about the game's internal physics constants.
export const MOVEMENT_CHALLENGES = Object.freeze([
  {
    id: "platform-circuit",
    label: "Platform Circuit",
    stageId: "forge-training-grid",
    scenario: "platform-tour",
    goal: "Land on every marked platform in the listed order, then return to the main platform.",
    hint: "Use a deliberate approach to each platform. Make small air-steering corrections before landing.",
    completion: "circuit"
  },
  {
    id: "precision-landing",
    label: "Precision Landing",
    stageId: "brawlhaven-small",
    scenario: "precision-landing",
    goal: "Travel from the left start area and land inside the highlighted centre target.",
    hint: "Watch horizontal speed on descent. Reduce directional input before the target rather than correcting at the last moment.",
    completion: "precision"
  },
  {
    id: "stage-return",
    label: "Stage Return",
    stageId: "brawlhaven-small",
    scenario: "recovery-route",
    goal: "Return from beyond the left edge and land safely on the main platform.",
    hint: "Plan the return early. Use the available aerial jumps deliberately and steer toward the stage before descending.",
    completion: "main-return"
  },
  {
    id: "wall-return",
    label: "Wall Return",
    stageId: "brawlhaven-small",
    scenario: "wall-return",
    goal: "Use a wall jump, steer back toward the stage and land on the main platform.",
    hint: "Confirm wall contact before jumping. After the wall jump, steer inward and prepare for the landing.",
    completion: "wall-main-return"
  },
  {
    id: "dash-jump-landing",
    label: "Dash-Jump Landing",
    stageId: "brawlhaven-standard",
    scenario: "free",
    goal: "Perform a forward dash-jump and complete a controlled platform landing.",
    hint: "Jump promptly after the forward dash. The nine-frame input window is a documented movement mechanic; Forge's dash speed values remain calibration estimates.",
    completion: "dash-jump-land"
  }
]);

function safeStorageObject(storage, key, fallback) {
  try {
    const parsed = JSON.parse(storage?.getItem(key) ?? "null");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeStorageArray(storage, key) {
  try {
    const parsed = JSON.parse(storage?.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((entry) => entry && typeof entry === "object") : [];
  } catch {
    return [];
  }
}

const metricSnapshot = (state) => ({
  falls: Number(state?.metrics?.falls) || 0,
  missed: Number(state?.circuit?.missed) || 0,
  completed: Number(state?.circuit?.completed) || 0,
  landings: Number(state?.metrics?.landings) || 0,
  wallJumps: Number(state?.metrics?.wallJumps) || 0,
  dashJumps: Number(state?.metrics?.dashJumps) || 0,
  precisionLandings: Number(state?.metrics?.precisionLandings) || 0,
  jumps: Number(state?.metrics?.jumps) || 0
});

function physicsSignature(rawPhysics = {}) {
  const physics = normalizeMovementPhysics(rawPhysics);
  return Object.keys(physics).sort().map((key) => `${key}:${physics[key]}`).join("|");
}

export function getMovementChallenge(challengeId) {
  return MOVEMENT_CHALLENGES.find((challenge) => challenge.id === challengeId) ?? MOVEMENT_CHALLENGES[0];
}

export function createMovementChallengeAttempt(challengeId, state, options = {}) {
  const challenge = getMovementChallenge(challengeId);
  if (!state || typeof state !== "object" || !state.player || !state.metrics) {
    throw new TypeError("A valid movement simulator state is required to start a challenge.");
  }
  return {
    challengeId: challenge.id,
    challengeLabel: challenge.label,
    status: "running",
    startFrame: Number(state.frame) || 0,
    elapsedFrames: 0,
    progress: 0,
    initial: metricSnapshot(state),
    legendId: state.legend?.id ?? options.legendId ?? "hattori",
    stanceId: state.legend?.stanceId ?? options.stanceId ?? "base",
    stageId: state.stageId ?? challenge.stageId,
    physicsSignature: physicsSignature(options.physics),
    startedAt: options.startedAt ?? new Date().toISOString()
  };
}

function progressFor(challenge, attempt, state) {
  const metrics = metricSnapshot(state);
  if (challenge.completion === "circuit") {
    const total = Number(state.circuit?.total) || 0;
    return total ? Math.min(99, Math.round((metrics.completed / total) * 100)) : 0;
  }
  if (challenge.completion === "precision") return metrics.jumps > attempt.initial.jumps ? 50 : 0;
  if (challenge.completion === "main-return") return metrics.landings > attempt.initial.landings ? 80 : 0;
  if (challenge.completion === "wall-main-return") return metrics.wallJumps > attempt.initial.wallJumps ? 65 : 0;
  if (challenge.completion === "dash-jump-land") return metrics.dashJumps > attempt.initial.dashJumps ? 65 : 0;
  return 0;
}

function didComplete(challenge, attempt, state) {
  const metrics = metricSnapshot(state);
  const landedAfterStart = metrics.landings > attempt.initial.landings;
  const landedOnMain = state.player?.grounded && state.lastLandingPlatformId === "main" && landedAfterStart;
  switch (challenge.completion) {
    case "circuit": return (Number(state.circuit?.total) || 0) > 0 && metrics.completed >= Number(state.circuit.total);
    case "precision": return metrics.precisionLandings > attempt.initial.precisionLandings;
    case "main-return": return landedOnMain;
    case "wall-main-return": return landedOnMain && metrics.wallJumps > attempt.initial.wallJumps;
    case "dash-jump-land": return landedAfterStart && metrics.dashJumps > attempt.initial.dashJumps && state.player?.grounded;
    default: return false;
  }
}

function executionGrade(falls, missed) {
  if (falls === 0 && missed === 0) return "Clean clear";
  if (falls <= 1 && missed <= 1) return "Recovered clear";
  return "Completed with resets";
}

function coachFeedback(challenge, falls, missed) {
  if (falls > 0) return `${falls} stage reset${falls === 1 ? "" : "s"} recorded. ${challenge.hint}`;
  if (missed > 0) return `${missed} checkpoint${missed === 1 ? " was" : "s were"} missed. Follow the numbered route and confirm each landing before moving on.`;
  return challenge.hint;
}

export function updateMovementChallengeAttempt(attempt, state) {
  if (!attempt || attempt.status !== "running") return attempt;
  const challenge = getMovementChallenge(attempt.challengeId);
  const elapsedFrames = Math.max(0, (Number(state.frame) || 0) - attempt.startFrame);
  const metrics = metricSnapshot(state);
  const falls = Math.max(0, metrics.falls - attempt.initial.falls);
  const missedCheckpoints = Math.max(0, metrics.missed - attempt.initial.missed);
  const progress = didComplete(challenge, attempt, state) ? 100 : progressFor(challenge, attempt, state);
  const updated = {
    ...attempt,
    elapsedFrames,
    elapsedSeconds: Number((elapsedFrames / 60).toFixed(2)),
    progress,
    falls,
    missedCheckpoints
  };
  if (progress === 100) {
    updated.status = "complete";
    updated.completedAtFrame = Number(state.frame) || 0;
    updated.executionGrade = executionGrade(falls, missedCheckpoints);
    updated.coachFeedback = coachFeedback(challenge, falls, missedCheckpoints);
    updated.finalMetrics = metrics;
  }
  return updated;
}

export function loadMovementChallengeResults(storage = globalThis.localStorage) {
  return safeStorageArray(storage, MOVEMENT_CHALLENGE_STORAGE_KEY)
    .filter((entry) => entry.status === "complete")
    .slice(0, MAX_MOVEMENT_CHALLENGE_RESULTS);
}

export function saveMovementChallengeResult(result, storage = globalThis.localStorage) {
  if (!result || result.status !== "complete" || !result.challengeId || !Number.isFinite(result.elapsedFrames)) {
    return { saved: false, reason: "Only completed challenge attempts can be saved." };
  }
  try {
    const history = loadMovementChallengeResults(storage);
    const sameProfile = history.filter((entry) => entry.challengeId === result.challengeId &&
      entry.legendId === result.legendId && entry.stanceId === result.stanceId &&
      entry.stageId === result.stageId && entry.physicsSignature === result.physicsSignature);
    const previousBest = sameProfile.reduce((best, entry) => Math.min(best, Number(entry.elapsedFrames) || Infinity), Infinity);
    let personalBestLabel = "First completion";
    if (Number.isFinite(previousBest)) {
      if (result.elapsedFrames < previousBest) personalBestLabel = "New personal best";
      else if (result.elapsedFrames <= previousBest * 1.05) personalBestLabel = "Within 5% of personal best";
      else personalBestLabel = `Previous best: ${(previousBest / 60).toFixed(2)}s`;
    }
    const savedRecord = {
      ...result,
      id: result.id ?? `${result.challengeId}-${Date.now()}-${history.length}`,
      savedAt: new Date().toISOString(),
      previousBestFrames: Number.isFinite(previousBest) ? previousBest : null,
      personalBestLabel
    };
    storage?.setItem(MOVEMENT_CHALLENGE_STORAGE_KEY, JSON.stringify([savedRecord, ...history].slice(0, MAX_MOVEMENT_CHALLENGE_RESULTS)));
    return { saved: Boolean(storage), record: savedRecord };
  } catch {
    return { saved: false, reason: "Browser storage is unavailable; this result remains in the current session." };
  }
}

export function getMovementChallengeHistorySummary(history, challengeId) {
  const rows = (Array.isArray(history) ? history : []).filter((entry) => entry.challengeId === challengeId && entry.status === "complete");
  if (!rows.length) return { attempts: 0, bestFrames: null, bestGrade: null, latest: null };
  const best = rows.reduce((current, entry) => Number(entry.elapsedFrames) < Number(current.elapsedFrames) ? entry : current, rows[0]);
  return { attempts: rows.length, bestFrames: best.elapsedFrames, bestGrade: best.executionGrade, latest: rows[0] };
}
