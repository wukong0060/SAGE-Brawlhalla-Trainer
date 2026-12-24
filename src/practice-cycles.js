import { summarizePlayerInputs, summarizeMovementPatterns, summarizeInputRhythm } from "./coach-insights.js";
import { PRACTICE_FOCUSES } from "./training-lab.js";
import { STUDY_PLANS } from "./study-room.js";

export const PRACTICE_CYCLE_STORAGE_KEY = "forge.practice-cycles.v1";
export const PRACTICE_CYCLE_SCHEMA_VERSION = 1;
export const PRACTICE_CYCLE_TARGET_SESSIONS = 3;
export const PRACTICE_CYCLE_OUTCOMES = ["clearer", "same", "unclear", "needs-more-practice"];
const MAX_CYCLES = 40;
const MAX_SESSIONS_PER_CYCLE = 30;

function safeText(value, max = 240) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function safeDate(value) {
  return typeof value === "string" && Number.isFinite(new Date(value).getTime()) ? value.slice(0, 40) : "";
}

function safeIdList(value, limit = 30) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === "string").map((item) => safeText(item, 100)).filter(Boolean))].slice(0, limit)
    : [];
}

function finiteNumber(value, min = 0, max = 1_000_000_000) {
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function boundedInteger(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
}

function emptyState() {
  return { schemaVersion: PRACTICE_CYCLE_SCHEMA_VERSION, activeCycleId: null, cycles: [], updatedAt: null };
}

function cleanSnapshot(input) {
  if (!input || typeof input !== "object") return null;
  const capturedAt = safeDate(input.capturedAt);
  const fingerprint = safeText(input.fingerprint, 24);
  if (!capturedAt || !/^[a-f0-9]{8}$/i.test(fingerprint)) return null;
  const formatVersion = input.formatVersion === null || input.formatVersion === undefined ? null : safeText(String(input.formatVersion), 20);
  const koEventsAgainstPlayer = boundedInteger(input.koEventsAgainstPlayer, 0, 1000);
  const inputSampleCount = boundedInteger(input.inputSampleCount, 0, 2_000_000);
  if (inputSampleCount === null || koEventsAgainstPlayer === null) return null;
  const percent = (value) => value === null ? null : boundedInteger(value, 0, 100);
  const durationMs = finiteNumber(input.durationMs, 0, 86_400_000);
  const directionStateChanges = boundedInteger(input.directionStateChanges, 0, 2_000_000);
  const medianIntervalMs = input.medianIntervalMs === null ? null : finiteNumber(input.medianIntervalMs, 0, 60_000);
  const p90IntervalMs = input.p90IntervalMs === null ? null : finiteNumber(input.p90IntervalMs, 0, 60_000);
  const dodgeDashActivePercent = percent(input.dodgeDashActivePercent);
  const jumpActivePercent = percent(input.jumpActivePercent);
  return {
    capturedAt, fingerprint, formatVersion, durationMs,
    inputSampleCount, directionStateChanges, medianIntervalMs, p90IntervalMs,
    dodgeDashActivePercent, jumpActivePercent, koEventsAgainstPlayer,
    hasInputData: inputSampleCount > 1 && medianIntervalMs !== null
  };
}

function cleanSession(input, index) {
  if (!input || typeof input !== "object") return null;
  const createdAt = safeDate(input.createdAt);
  const minutes = boundedInteger(input.minutes, 1, 180);
  const clarity = boundedInteger(input.clarity, 1, 5);
  if (!createdAt || minutes === null || clarity === null) return null;
  return {
    id: safeText(input.id, 90) || `session-import-${index + 1}`,
    createdAt, minutes, clarity, note: safeText(input.note, 300),
    developmentEntryId: safeText(input.developmentEntryId, 100) || null
  };
}

function cleanCycle(input, index) {
  if (!input || typeof input !== "object") return null;
  const createdAt = safeDate(input.createdAt);
  const status = ["active", "completed", "abandoned"].includes(input.status) ? input.status : null;
  const baselineSnapshot = cleanSnapshot(input.baselineSnapshot);
  const followUpSnapshot = input.followUpSnapshot ? cleanSnapshot(input.followUpSnapshot) : null;
  const baselineClarity = boundedInteger(input.baselineClarity, 1, 5);
  const followUpClarity = input.followUpClarity === null || input.followUpClarity === undefined
    ? null : boundedInteger(input.followUpClarity, 1, 5);
  if (!createdAt || !status || !baselineSnapshot || baselineClarity === null) return null;
  const planId = safeText(input.planId, 80);
  if (!STUDY_PLANS.some((plan) => plan.id === planId)) return null;
  const focus = PRACTICE_FOCUSES.includes(input.focus) ? input.focus : STUDY_PLANS.find((plan) => plan.id === planId).focus;
  const sessions = Array.isArray(input.sessions)
    ? input.sessions.slice(-MAX_SESSIONS_PER_CYCLE).map(cleanSession).filter(Boolean) : [];
  if (status === "completed" && (!followUpSnapshot || followUpClarity === null || !PRACTICE_CYCLE_OUTCOMES.includes(input.outcome) || sessions.length < PRACTICE_CYCLE_TARGET_SESSIONS)) return null;
  if (followUpSnapshot && followUpSnapshot.fingerprint === baselineSnapshot.fingerprint) return null;
  return {
    id: safeText(input.id, 90) || `cycle-import-${index + 1}`,
    title: safeText(input.title, 90) || "Practice cycle",
    focus, planId, target: safeText(input.target, 240),
    status, createdAt, completedAt: safeDate(input.completedAt) || null,
    baselineClarity, followUpClarity, outcome: PRACTICE_CYCLE_OUTCOMES.includes(input.outcome) ? input.outcome : null,
    baselineNote: safeText(input.baselineNote, 400), reflection: safeText(input.reflection, 600),
    academyAssignmentId: safeText(input.academyAssignmentId, 100) || null,
    developmentGoalId: safeText(input.developmentGoalId, 100) || null,
    developmentEntryIds: safeIdList(input.developmentEntryIds, 40),
    sourceReportIds: safeIdList(input.sourceReportIds),
    baselineSnapshot, followUpSnapshot, sessions
  };
}

export function normalizePracticeCycleState(input) {
  const clean = emptyState();
  if (!input || typeof input !== "object" || input.schemaVersion !== PRACTICE_CYCLE_SCHEMA_VERSION || !Array.isArray(input.cycles)) return clean;
  const seen = new Set();
  clean.cycles = input.cycles.slice(-MAX_CYCLES).map(cleanCycle).filter((cycle) => {
    if (!cycle || seen.has(cycle.id)) return false;
    seen.add(cycle.id);
    return true;
  });
  const active = clean.cycles.find((cycle) => cycle.status === "active");
  let activeKept = false;
  for (const cycle of clean.cycles) {
    if (cycle.status !== "active") continue;
    if (!activeKept) activeKept = true;
    else {
      cycle.status = "abandoned";
      cycle.completedAt = cycle.createdAt;
    }
  }
  clean.activeCycleId = active?.id ?? null;
  clean.updatedAt = safeDate(input.updatedAt) || null;
  return clean;
}

export function loadPracticeCycleState(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return emptyState();
  try {
    const raw = storage.getItem(PRACTICE_CYCLE_STORAGE_KEY);
    return raw ? normalizePracticeCycleState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function savePracticeCycleState(state, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = normalizePracticeCycleState(state);
    clean.updatedAt = new Date().toISOString();
    storage.setItem(PRACTICE_CYCLE_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

function replayFingerprint(replay, entityId, metrics, movement, rhythm, koEvents) {
  const rawRecords = replay?.inputs?.[String(entityId)] ?? replay?.inputs?.[entityId] ?? [];
  const records = Array.isArray(rawRecords) ? rawRecords : [];
  let hash = 0x811c9dc5;
  const feed = (value) => {
    let number = Number(value) >>> 0;
    for (let index = 0; index < 4; index++) {
      hash ^= number & 0xff;
      hash = Math.imul(hash, 0x01000193) >>> 0;
      number >>>= 8;
    }
  };
  for (const record of records) {
    feed(record?.timestampMs ?? 0);
    feed(record?.inputState ?? 0);
  }
  for (const event of koEvents) feed(event.timestampMs);
  feed(replay?.metadata?.lengthMs ?? 0);
  feed(replay?.source?.rawFormatVersion ?? replay?.metadata?.rawFormatVersion ?? 0);
  feed(metrics.sampleCount);
  feed(movement.directionStateChanges);
  feed(rhythm.medianIntervalMs ?? 0);
  return hash.toString(16).padStart(8, "0");
}

/**
 * Stores a deliberately compact, non-identifying replay context snapshot.
 * Input counts are descriptive evidence, not a skill grade or causal diagnosis.
 */
export function createPracticeReplaySnapshot(replay, entityId, now = new Date()) {
  const player = replay?.players?.find((item) => item.entityId === entityId) ?? replay?.players?.[0];
  if (!player) throw new Error("Load a replay with at least one participant before creating a practice cycle.");
  const metrics = summarizePlayerInputs(replay, player.entityId);
  const movement = summarizeMovementPatterns(replay, player.entityId);
  const rhythm = summarizeInputRhythm(replay, player.entityId);
  const koEvents = (Array.isArray(replay?.deaths) ? replay.deaths : []).filter((item) => item?.entityId === player.entityId && Number.isFinite(item.timestampMs) && item.timestampMs >= 0);
  const first = rhythm.firstTimestampMs;
  const last = rhythm.lastTimestampMs;
  const derivedDuration = Number.isFinite(first) && Number.isFinite(last) ? Math.max(0, last - first) : null;
  const durationMs = finiteNumber(replay?.metadata?.lengthMs, 0, 86_400_000) ?? derivedDuration;
  const rawVersion = replay?.source?.rawFormatVersion ?? replay?.metadata?.rawFormatVersion ?? null;
  const snapshot = {
    capturedAt: now.toISOString(), fingerprint: "00000000",
    formatVersion: rawVersion === null ? null : String(rawVersion),
    durationMs, inputSampleCount: metrics.sampleCount,
    directionStateChanges: movement.directionStateChanges,
    medianIntervalMs: rhythm.medianIntervalMs,
    p90IntervalMs: rhythm.p90IntervalMs,
    dodgeDashActivePercent: metrics.sampleCount ? Math.round(metrics.rates.dodgeDash * 100) : null,
    jumpActivePercent: metrics.sampleCount ? Math.round(metrics.rates.jump * 100) : null,
    koEventsAgainstPlayer: koEvents.length,
    hasInputData: metrics.sampleCount > 1 && rhythm.medianIntervalMs !== null
  };
  snapshot.fingerprint = replayFingerprint(replay, player.entityId, metrics, movement, rhythm, koEvents);
  return cleanSnapshot(snapshot);
}

export function suggestPracticePlanForSnapshot(snapshot) {
  const clean = cleanSnapshot(snapshot);
  if (!clean?.hasInputData) {
    return { planId: "quick-observation", reason: "This replay has limited decoded input evidence. Start with direct video and replay observations rather than trying to interpret missing input data." };
  }
  if (clean.koEventsAgainstPlayer > 0) {
    return { planId: "complete-review", reason: "The replay includes recorded KO markers. A structured post-match review gives you timestamps to inspect; it does not assume the markers explain why an event happened." };
  }
  if (clean.medianIntervalMs !== null && clean.p90IntervalMs !== null && clean.p90IntervalMs > clean.medianIntervalMs * 1.8) {
    return { planId: "input-rhythm-audit", reason: "The replay contains a wider spread of input-sample intervals. The rhythm audit checks timestamp evidence against video, without calling it reaction time." };
  }
  return { planId: "movement-audit", reason: "The replay contains timestamped directional input. Compare those records with the visible match context before interpreting them." };
}

export function startPracticeCycle(state, draft, now = new Date()) {
  const clean = normalizePracticeCycleState(state);
  if (clean.activeCycleId) throw new Error("Finish or abandon the active practice cycle before starting another.");
  const planId = safeText(draft?.planId, 80);
  const plan = STUDY_PLANS.find((item) => item.id === planId);
  const baselineSnapshot = cleanSnapshot(draft?.baselineSnapshot);
  const title = safeText(draft?.title, 90);
  const target = safeText(draft?.target, 240);
  const baselineClarity = boundedInteger(Number(draft?.baselineClarity), 1, 5);
  if (!plan) throw new Error("Choose a valid training plan.");
  if (!baselineSnapshot) throw new Error("A valid baseline replay snapshot is required.");
  if (!target) throw new Error("Describe one observable review goal before starting the cycle.");
  if (baselineClarity === null) throw new Error("Choose a baseline clarity rating from 1 to 5.");
  const cycle = {
    id: `cycle-${now.getTime()}-${clean.cycles.length + 1}`,
    title: title || plan.title,
    focus: plan.focus,
    planId, target, status: "active", createdAt: now.toISOString(), completedAt: null,
    baselineClarity, followUpClarity: null, outcome: null,
    baselineNote: safeText(draft?.baselineNote, 400), reflection: "",
    academyAssignmentId: safeText(draft?.academyAssignmentId, 100) || null,
    developmentGoalId: safeText(draft?.developmentGoalId, 100) || null,
    developmentEntryIds: [],
    sourceReportIds: safeIdList(draft?.sourceReportIds),
    baselineSnapshot, followUpSnapshot: null, sessions: []
  };
  clean.cycles.push(cycle);
  clean.cycles = clean.cycles.slice(-MAX_CYCLES);
  clean.activeCycleId = cycle.id;
  clean.updatedAt = now.toISOString();
  return normalizePracticeCycleState(clean);
}

export function logPracticeCycleSession(state, cycleId, input, now = new Date()) {
  const clean = normalizePracticeCycleState(state);
  const cycle = clean.cycles.find((item) => item.id === cycleId && item.status === "active");
  if (!cycle) throw new Error("No active practice cycle matches this session.");
  if (cycle.sessions.length >= MAX_SESSIONS_PER_CYCLE) throw new Error("This cycle has reached its session limit.");
  const minutes = boundedInteger(Number(input?.minutes), 1, 180);
  const clarity = boundedInteger(Number(input?.clarity), 1, 5);
  if (minutes === null) throw new Error("Session length must be between 1 and 180 minutes.");
  if (clarity === null) throw new Error("Choose a clarity rating from 1 to 5.");
  const developmentEntryId = safeText(input?.developmentEntryId, 100) || null;
  cycle.sessions.push({
    id: `cycle-session-${now.getTime()}-${cycle.sessions.length + 1}`,
    createdAt: now.toISOString(), minutes, clarity,
    note: safeText(input?.note, 300), developmentEntryId
  });
  if (developmentEntryId) cycle.developmentEntryIds = safeIdList([...(cycle.developmentEntryIds ?? []), developmentEntryId], 40);
  clean.updatedAt = now.toISOString();
  return normalizePracticeCycleState(clean);
}

export function linkPracticeCycleEntry(state, cycleId, developmentEntryId, now = new Date()) {
  const clean = normalizePracticeCycleState(state);
  const cycle = clean.cycles.find((item) => item.id === cycleId);
  const entryId = safeText(developmentEntryId, 100);
  if (!cycle || !entryId) throw new Error("Choose an existing practice cycle and journal entry.");
  cycle.developmentEntryIds = safeIdList([...(cycle.developmentEntryIds ?? []), entryId], 40);
  clean.updatedAt = now.toISOString();
  return normalizePracticeCycleState(clean);
}

export function finishPracticeCycle(state, cycleId, input, now = new Date()) {
  const clean = normalizePracticeCycleState(state);
  const cycle = clean.cycles.find((item) => item.id === cycleId && item.status === "active");
  if (!cycle) throw new Error("No active practice cycle matches this review.");
  if (cycle.sessions.length < PRACTICE_CYCLE_TARGET_SESSIONS) throw new Error(`Log ${PRACTICE_CYCLE_TARGET_SESSIONS} focused sessions before the follow-up review.`);
  const followUpSnapshot = cleanSnapshot(input?.followUpSnapshot);
  const followUpClarity = boundedInteger(Number(input?.followUpClarity), 1, 5);
  const outcome = PRACTICE_CYCLE_OUTCOMES.includes(input?.outcome) ? input.outcome : null;
  if (!followUpSnapshot) throw new Error("A valid follow-up replay snapshot is required.");
  if (followUpSnapshot.fingerprint === cycle.baselineSnapshot.fingerprint) throw new Error("Load a different replay for the follow-up comparison.");
  if (followUpClarity === null) throw new Error("Choose a follow-up clarity rating from 1 to 5.");
  if (!outcome) throw new Error("Choose the outcome that best describes your review.");
  cycle.followUpSnapshot = followUpSnapshot;
  cycle.followUpClarity = followUpClarity;
  cycle.outcome = outcome;
  cycle.reflection = safeText(input?.reflection, 600);
  cycle.completedAt = now.toISOString();
  cycle.status = "completed";
  clean.activeCycleId = null;
  clean.updatedAt = now.toISOString();
  return normalizePracticeCycleState(clean);
}

export function abandonPracticeCycle(state, cycleId, now = new Date()) {
  const clean = normalizePracticeCycleState(state);
  const cycle = clean.cycles.find((item) => item.id === cycleId && item.status === "active");
  if (!cycle) throw new Error("No active practice cycle matches this request.");
  cycle.status = "abandoned";
  cycle.completedAt = now.toISOString();
  clean.activeCycleId = null;
  clean.updatedAt = now.toISOString();
  return normalizePracticeCycleState(clean);
}

export function getActivePracticeCycle(state) {
  const clean = normalizePracticeCycleState(state);
  return clean.cycles.find((item) => item.id === clean.activeCycleId && item.status === "active") ?? null;
}

export function comparePracticeCycle(cycle) {
  const clean = cleanCycle(cycle, 0);
  if (!clean || clean.status !== "completed" || !clean.followUpSnapshot) return null;
  const before = clean.baselineSnapshot;
  const after = clean.followUpSnapshot;
  const changes = [
    ["Input samples", before.inputSampleCount, after.inputSampleCount, "count"],
    ["Directional input-state changes", before.directionStateChanges, after.directionStateChanges, "count"],
    ["Median sample interval", before.medianIntervalMs, after.medianIntervalMs, "ms"],
    ["90th-percentile sample interval", before.p90IntervalMs, after.p90IntervalMs, "ms"],
    ["Dodge / dash active samples", before.dodgeDashActivePercent, after.dodgeDashActivePercent, "%"],
    ["Jump active samples", before.jumpActivePercent, after.jumpActivePercent, "%"],
    ["Recorded KO markers for selected participant", before.koEventsAgainstPlayer, after.koEventsAgainstPlayer, "count"]
  ].filter(([, a, b]) => Number.isFinite(a) && Number.isFinite(b))
   .map(([label, a, b, unit]) => ({ label, before: a, after: b, delta: Number((b - a).toFixed(2)), unit }));
  return {
    clarityBefore: clean.baselineClarity,
    clarityAfter: clean.followUpClarity,
    clarityDelta: clean.followUpClarity - clean.baselineClarity,
    outcome: clean.outcome,
    changes,
    caveat: "These are differences between two replay snapshots, not a skill score or proof that practice caused a change. Match length, context and sample content can differ. Your clarity rating is self-reported."
  };
}
