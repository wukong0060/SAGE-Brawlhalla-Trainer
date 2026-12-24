import { STUDY_PLANS } from "./study-room.js";
import { suggestPracticePlanForSnapshot } from "./practice-cycles.js";
import { PRACTICE_FOCUSES } from "./training-lab.js";

export const ADAPTIVE_COACH_STORAGE_KEY = "forge.adaptive-coach.v1";
export const ADAPTIVE_COACH_SCHEMA_VERSION = 1;
export const ADAPTIVE_SESSION_DURATIONS = [15, 20, 30];
const MAX_HISTORY = 100;
const MAX_FEEDBACK = 100;

const FEEDBACK_VALUES = ["helpful", "not-useful", "too-easy", "too-hard"];
const PLAN_STATUSES = ["active", "completed", "discarded"];

function safeText(value, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function safeIdList(value, max = 40) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim().slice(0, 100)))].slice(0, max)
    : [];
}

function safeDate(value) {
  return typeof value === "string" && Number.isFinite(new Date(value).getTime())
    ? value.slice(0, 40) : "";
}

function makeEmptyState() {
  return {
    schemaVersion: ADAPTIVE_COACH_SCHEMA_VERSION,
    activePlanId: null,
    plans: [],
    feedback: [],
    updatedAt: null
  };
}

function cleanBlock(input, index) {
  if (!input || typeof input !== "object") return null;
  const minutes = Number(input.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 30) return null;
  const steps = Array.isArray(input.steps)
    ? input.steps.slice(0, 8).map((step) => safeText(step, 220)).filter(Boolean)
    : [];
  return {
    id: safeText(input.id, 40) || `block-${index + 1}`,
    title: safeText(input.title, 90),
    minutes,
    purpose: safeText(input.purpose, 240),
    steps
  };
}

function cleanPlan(input, index) {
  if (!input || typeof input !== "object") return null;
  const createdAt = safeDate(input.createdAt);
  const duration = Number(input.duration);
  const status = PLAN_STATUSES.includes(input.status) ? input.status : null;
  const plan = STUDY_PLANS.find((item) => item.id === input.planId);
  const focus = PRACTICE_FOCUSES.includes(input.focus) ? input.focus : plan?.focus;
  const blocks = Array.isArray(input.blocks) ? input.blocks.slice(0, 6).map(cleanBlock).filter(Boolean) : [];
  if (!createdAt || !status || !plan || !focus || !ADAPTIVE_SESSION_DURATIONS.includes(duration) || blocks.length !== 4) return null;
  if (blocks.reduce((sum, block) => sum + block.minutes, 0) !== duration) return null;
  const taskCount = blocks.reduce((sum, block) => sum + block.steps.length, 0);
  const checkedTasks = Array.from({ length: taskCount }, (_, taskIndex) => input.checkedTasks?.[taskIndex] === true);
  if (status === "completed" && checkedTasks.some((checked) => !checked)) return null;
  return {
    id: safeText(input.id, 90) || `adaptive-${index + 1}`,
    createdAt,
    completedAt: safeDate(input.completedAt) || null,
    duration,
    planId: plan.id,
    focus,
    title: safeText(input.title, 100) || plan.title,
    recommendationReason: safeText(input.recommendationReason, 400),
    evidenceLabel: ["replay", "history", "reflection", "foundation"].includes(input.evidenceLabel) ? input.evidenceLabel : "foundation",
    academyAssignmentId: safeText(input.academyAssignmentId, 100) || null,
    developmentGoalId: safeText(input.developmentGoalId, 100) || null,
    sourceReportIds: safeIdList(input.sourceReportIds),
    status,
    reflection: safeText(input.reflection, 400),
    blocks,
    checkedTasks
  };
}

function cleanFeedback(input, index) {
  if (!input || typeof input !== "object") return null;
  const createdAt = safeDate(input.createdAt);
  const value = FEEDBACK_VALUES.includes(input.value) ? input.value : null;
  const planId = safeText(input.planId, 80);
  if (!createdAt || !value || !STUDY_PLANS.some((plan) => plan.id === planId)) return null;
  return {
    id: safeText(input.id, 90) || `feedback-${index + 1}`,
    createdAt,
    planId,
    value,
    note: safeText(input.note, 240)
  };
}

export function normalizeAdaptiveCoachState(input) {
  const clean = makeEmptyState();
  if (!input || typeof input !== "object" || input.schemaVersion !== ADAPTIVE_COACH_SCHEMA_VERSION) return clean;
  const seen = new Set();
  clean.plans = Array.isArray(input.plans)
    ? input.plans.slice(-MAX_HISTORY).map(cleanPlan).filter((plan) => {
      if (!plan || seen.has(plan.id)) return false;
      seen.add(plan.id);
      return true;
    })
    : [];
  clean.feedback = Array.isArray(input.feedback)
    ? input.feedback.slice(-MAX_FEEDBACK).map(cleanFeedback).filter(Boolean)
    : [];
  const active = clean.plans.find((plan) => plan.status === "active");
  let activeKept = false;
  for (const plan of clean.plans) {
    if (plan.status !== "active") continue;
    if (!activeKept) activeKept = true;
    else plan.status = "discarded";
  }
  clean.activePlanId = active?.id ?? null;
  clean.updatedAt = safeDate(input.updatedAt) || null;
  return clean;
}

export function loadAdaptiveCoachState(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return makeEmptyState();
  try {
    const raw = storage.getItem(ADAPTIVE_COACH_STORAGE_KEY);
    return raw ? normalizeAdaptiveCoachState(JSON.parse(raw)) : makeEmptyState();
  } catch {
    return makeEmptyState();
  }
}

export function saveAdaptiveCoachState(state, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = normalizeAdaptiveCoachState(state);
    clean.updatedAt = new Date().toISOString();
    storage.setItem(ADAPTIVE_COACH_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

function chooseAlternativePlan(previousPlanId, progress = {}) {
  const sessionHistory = Array.isArray(progress?.sessions) ? progress.sessions : [];
  const candidates = STUDY_PLANS.filter((plan) => plan.id !== previousPlanId);
  const ordered = [...candidates].sort((a, b) => {
    const aCount = sessionHistory.filter((item) => item.focus === a.focus).length;
    const bCount = sessionHistory.filter((item) => item.focus === b.focus).length;
    return aCount - bCount || a.minutes - b.minutes;
  });
  return ordered[0] ?? STUDY_PLANS[0];
}

/**
 * Transparent recommendation rules. The engine never infers player position,
 * intent, opponent adaptation, reaction time or skill from input-state counts.
 */
export function buildAdaptiveRecommendation({ replaySnapshot = null, progress = null, cycles = [], feedback = [] } = {}) {
  const cleanCycles = Array.isArray(cycles) ? cycles.filter((cycle) => cycle && typeof cycle === "object") : [];
  const activeCycle = [...cleanCycles].reverse().find((cycle) => cycle.status === "active");
  if (activeCycle) {
    const plan = STUDY_PLANS.find((item) => item.id === activeCycle.planId) ?? STUDY_PLANS[0];
    return {
      planId: plan.id,
      title: `Continue: ${plan.title}`,
      reason: "An existing three-session practice cycle is active. Staying with its original focus makes the follow-up review easier to interpret.",
      evidenceLabel: "history",
      source: "active-cycle",
      requiresReplay: false
    };
  }

  const latestCompleted = [...cleanCycles].reverse().find((cycle) => cycle.status === "completed");
  if (latestCompleted) {
    const clarity = Number(latestCompleted.followUpClarity ?? 0);
    if (clarity > 0 && clarity <= 2 || ["unclear", "needs-more-practice"].includes(latestCompleted.outcome)) {
      return {
        planId: "quick-observation",
        title: "Simplify the next review",
        reason: "Your last cycle ended with low self-rated clarity or a request for more practice. Start with directly visible facts and one unresolved question before adding complexity.",
        evidenceLabel: "reflection",
        source: "cycle-reflection",
        requiresReplay: false
      };
    }
    if (clarity >= 4 && latestCompleted.outcome === "clearer") {
      const alternative = chooseAlternativePlan(latestCompleted.planId, progress);
      return {
        planId: alternative.id,
        title: "Broaden the next review",
        reason: "You reported clearer understanding in the last cycle. This is a self-report, not a skill certification; try a different review lens to broaden your evidence.",
        evidenceLabel: "reflection",
        source: "cycle-reflection",
        requiresReplay: false
      };
    }
  }

  const recentFeedback = Array.isArray(feedback) ? feedback.slice(-3) : [];
  const tooHardCount = recentFeedback.filter((item) => item?.value === "too-hard").length;
  const notUsefulCount = recentFeedback.filter((item) => item?.value === "not-useful").length;
  if (tooHardCount >= 2) {
    return {
      planId: "quick-observation",
      title: "Step back to a simpler session",
      reason: "Recent sessions were marked too difficult. Reduce the task to direct observation and one clear question.",
      evidenceLabel: "reflection",
      source: "recommendation-feedback",
      requiresReplay: false
    };
  }
  const tooEasyCount = recentFeedback.filter((item) => item?.value === "too-easy").length;
  if (tooEasyCount >= 2) {
    const previousPlanId = recentFeedback.at(-1)?.planId;
    const deeper = STUDY_PLANS.filter((plan) => plan.level === "Intermediate" && plan.id !== previousPlanId)
      .sort((a, b) => b.minutes - a.minutes)[0] ?? STUDY_PLANS.find((plan) => plan.id === "complete-review");
    return {
      planId: deeper.id,
      title: "Add more depth to the next review",
      reason: "Recent sessions were marked too easy. Forge is suggesting a more involved evidence-review plan; you can still choose a different blueprint.",
      evidenceLabel: "reflection",
      source: "recommendation-feedback",
      requiresReplay: false
    };
  }
  if (notUsefulCount >= 2) {
    const priorPlan = recentFeedback.at(-1)?.planId;
    const alternative = chooseAlternativePlan(priorPlan, progress);
    return {
      planId: alternative.id,
      title: "Try a different learning lens",
      reason: "Recent recommendations were marked not useful. Forge is switching to a different foundation plan; you can still choose another blueprint.",
      evidenceLabel: "reflection",
      source: "recommendation-feedback",
      requiresReplay: false
    };
  }

  const sessionCount = Array.isArray(progress?.sessions) ? progress.sessions.length : 0;
  if (replaySnapshot) {
    const suggestion = suggestPracticePlanForSnapshot(replaySnapshot);
    const plan = STUDY_PLANS.find((item) => item.id === suggestion.planId) ?? STUDY_PLANS[0];
    return {
      planId: plan.id,
      title: `Replay-informed: ${plan.title}`,
      reason: suggestion.reason,
      evidenceLabel: "replay",
      source: "replay-snapshot",
      requiresReplay: false
    };
  }

  if (sessionCount >= 4) {
    const focusCounts = progress.sessions.reduce((counts, item) => {
      counts[item.focus] = (counts[item.focus] ?? 0) + 1;
      return counts;
    }, {});
    const mostPractisedFocus = Object.entries(focusCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
    const candidate = STUDY_PLANS.find((plan) => plan.focus !== mostPractisedFocus) ?? STUDY_PLANS[0];
    return {
      planId: candidate.id,
      title: "Balance your practice history",
      reason: "Your saved sessions show one focus appearing most often. This suggestion introduces a different review category; it does not imply that the previous focus is mastered.",
      evidenceLabel: "history",
      source: "practice-history",
      requiresReplay: false
    };
  }

  return {
    planId: "quick-observation",
    title: "Start with a clear observation",
    reason: "There is not yet enough local history for a personal recommendation. Begin with a short review that separates visible evidence from assumptions.",
    evidenceLabel: "foundation",
    source: "foundation",
    requiresReplay: false
  };
}

function distributeMinutes(duration) {
  if (duration === 15) return [2, 7, 4, 2];
  if (duration === 20) return [3, 9, 5, 3];
  return [5, 14, 7, 4];
}

export function createAdaptiveSessionDraft(recommendation, duration = 20, now = new Date()) {
  const plan = STUDY_PLANS.find((item) => item.id === recommendation?.planId);
  if (!plan) throw new Error("Choose a valid guided practice plan.");
  if (!ADAPTIVE_SESSION_DURATIONS.includes(Number(duration))) throw new Error("Choose a 15, 20 or 30 minute session.");
  const total = Number(duration);
  const [warmupMinutes, focusMinutes, reviewMinutes, reflectionMinutes] = distributeMinutes(total);
  const primarySteps = plan.steps.slice(0, 3);
  const reviewStep = plan.steps.at(-1) ?? plan.reflection;
  const blocks = [
    {
      id: "warm-up", title: "Warm-up & set the focus", minutes: warmupMinutes,
      purpose: "Settle into the session and define one observable question.",
      steps: ["Open the relevant replay, video or training reference.", `Read the session objective: ${plan.objective}`]
    },
    {
      id: "main-focus", title: "Main practice block", minutes: focusMinutes,
      purpose: plan.objective,
      steps: primarySteps
    },
    {
      id: "evidence-review", title: "Evidence check", minutes: reviewMinutes,
      purpose: "Check what the source actually supports and keep uncertainty visible.",
      steps: [reviewStep, "Record one directly observed fact and one remaining uncertainty."]
    },
    {
      id: "reflection", title: "Reflection & next step", minutes: reflectionMinutes,
      purpose: "Turn the session into a small next action without declaring mastery.",
      steps: [plan.reflection, "Choose whether to repeat this focus or review a different area next time."]
    }
  ];
  return {
    id: `adaptive-${now.getTime()}`,
    createdAt: now.toISOString(),
    completedAt: null,
    duration: total,
    planId: plan.id,
    focus: plan.focus,
    title: `${total}-minute ${plan.title}`,
    recommendationReason: safeText(recommendation.reason, 400),
    evidenceLabel: ["replay", "history", "reflection", "foundation"].includes(recommendation.evidenceLabel) ? recommendation.evidenceLabel : "foundation",
    academyAssignmentId: safeText(recommendation.academyAssignmentId, 100) || null,
    developmentGoalId: safeText(recommendation.developmentGoalId, 100) || null,
    sourceReportIds: safeIdList(recommendation.sourceReportIds),
    status: "active",
    reflection: "",
    blocks,
    checkedTasks: blocks.flatMap((block) => block.steps.map(() => false))
  };
}

export function createAdaptiveSession(state, recommendation, duration = 20, now = new Date()) {
  const clean = normalizeAdaptiveCoachState(state);
  if (clean.activePlanId) throw new Error("Complete or discard the active Adaptive Studio session first.");
  const draft = createAdaptiveSessionDraft(recommendation, duration, now);
  if (clean.plans.some((plan) => plan.id === draft.id)) throw new Error("A session with this identifier already exists.");
  clean.plans.push(draft);
  clean.plans = clean.plans.slice(-MAX_HISTORY);
  clean.activePlanId = draft.id;
  clean.updatedAt = now.toISOString();
  return normalizeAdaptiveCoachState(clean);
}

export function setAdaptiveSessionTask(state, planId, taskIndex, checked, now = new Date()) {
  const clean = normalizeAdaptiveCoachState(state);
  const plan = clean.plans.find((item) => item.id === planId && item.status === "active");
  if (!plan || clean.activePlanId !== planId) throw new Error("No active Adaptive Studio session matches this task.");
  if (!Number.isInteger(taskIndex) || taskIndex < 0 || taskIndex >= plan.checkedTasks.length) throw new Error("Choose a valid task in this session.");
  plan.checkedTasks[taskIndex] = checked === true;
  clean.updatedAt = now.toISOString();
  return normalizeAdaptiveCoachState(clean);
}

export function completeAdaptiveSession(state, planId, reflection = "", now = new Date()) {
  const clean = normalizeAdaptiveCoachState(state);
  const plan = clean.plans.find((item) => item.id === planId && item.status === "active");
  if (!plan || clean.activePlanId !== planId) throw new Error("No active Adaptive Studio session matches this completion.");
  if (plan.checkedTasks.some((checked) => !checked)) throw new Error("Complete every session task before logging completion.");
  plan.status = "completed";
  plan.completedAt = now.toISOString();
  plan.reflection = safeText(reflection, 400);
  clean.activePlanId = null;
  clean.updatedAt = now.toISOString();
  return normalizeAdaptiveCoachState(clean);
}

export function discardAdaptiveSession(state, planId, now = new Date()) {
  const clean = normalizeAdaptiveCoachState(state);
  const plan = clean.plans.find((item) => item.id === planId && item.status === "active");
  if (!plan || clean.activePlanId !== planId) throw new Error("No active Adaptive Studio session matches this action.");
  plan.status = "discarded";
  plan.completedAt = now.toISOString();
  clean.activePlanId = null;
  clean.updatedAt = now.toISOString();
  return normalizeAdaptiveCoachState(clean);
}

export function recordAdaptiveRecommendationFeedback(state, recommendation, value, note = "", now = new Date()) {
  const clean = normalizeAdaptiveCoachState(state);
  if (!STUDY_PLANS.some((plan) => plan.id === recommendation?.planId)) throw new Error("Choose a valid recommendation before recording feedback.");
  if (!FEEDBACK_VALUES.includes(value)) throw new Error("Choose helpful, not useful, too easy or too hard.");
  clean.feedback.push({
    id: `adaptive-feedback-${now.getTime()}-${clean.feedback.length + 1}`,
    createdAt: now.toISOString(),
    planId: recommendation.planId,
    value,
    note: safeText(note, 240)
  });
  clean.feedback = clean.feedback.slice(-MAX_FEEDBACK);
  clean.updatedAt = now.toISOString();
  return normalizeAdaptiveCoachState(clean);
}

export function getActiveAdaptiveSession(state) {
  const clean = normalizeAdaptiveCoachState(state);
  return clean.plans.find((plan) => plan.id === clean.activePlanId && plan.status === "active") ?? null;
}

export function getAdaptiveSessionHistory(state, limit = 8) {
  const clean = normalizeAdaptiveCoachState(state);
  return clean.plans.slice(-Math.max(1, Math.min(30, limit))).reverse();
}
