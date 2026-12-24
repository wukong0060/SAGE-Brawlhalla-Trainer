export const PLAYER_DEVELOPMENT_STORAGE_KEY = "forge.player-development.v1";
export const PLAYER_DEVELOPMENT_MAX_ENTRIES = 300;
export const PLAYER_DEVELOPMENT_MAX_GOALS = 30;

export const DEVELOPMENT_FOCUS_AREAS = Object.freeze([
  { id: "preparation", label: "Preparation & intention" },
  { id: "attention", label: "Attention & consistency" },
  { id: "patience", label: "Patience & composure" },
  { id: "communication", label: "Communication & teamwork" },
  { id: "review-habits", label: "Review & reflection habits" },
  { id: "study-routine", label: "Study routine" },
  { id: "time-management", label: "Time management" },
  { id: "rest-reset", label: "Breaks & reset" }
]);

export const DEVELOPMENT_SESSION_TYPES = Object.freeze([
  { id: "ranked-1v1", label: "Ranked 1v1" },
  { id: "ranked-2v2", label: "Ranked 2v2" },
  { id: "ranked-3v3", label: "Ranked 3v3" },
  { id: "casual", label: "Casual play" },
  { id: "training", label: "Training session" },
  { id: "study", label: "Video / replay study" },
  { id: "other", label: "Other" }
]);

const FOCUS_IDS = new Set(DEVELOPMENT_FOCUS_AREAS.map((item) => item.id));
const SESSION_IDS = new Set(DEVELOPMENT_SESSION_TYPES.map((item) => item.id));
const MAX_TEXT = Object.freeze({ title: 90, intention: 240, reflection: 900, nextStep: 240 });

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, maxLength) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLength)
    : "";
}

function validDate(value) {
  if (typeof value !== "string" || value.length > 40) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function boundedInteger(value, min, max) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : null;
}

function cleanIdList(value, limit = 30) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === "string").map((item) => cleanText(item, 100)).filter(Boolean))].slice(0, limit)
    : [];
}

function makeId(prefix) {
  const randomPart = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

function focusLabel(id) {
  return DEVELOPMENT_FOCUS_AREAS.find((item) => item.id === id)?.label ?? "Personal development";
}

function sessionLabel(id) {
  return DEVELOPMENT_SESSION_TYPES.find((item) => item.id === id)?.label ?? "Other";
}

export function createEmptyPlayerDevelopmentStore(now = new Date().toISOString()) {
  return { schemaVersion: 1, entries: [], goals: [], updatedAt: validDate(now) ?? new Date().toISOString() };
}

function sanitizeEntry(value) {
  if (!isRecord(value)) return null;
  const id = cleanText(value.id, 80);
  const createdAt = validDate(value.createdAt);
  const sessionType = SESSION_IDS.has(value.sessionType) ? value.sessionType : null;
  const focusArea = FOCUS_IDS.has(value.focusArea) ? value.focusArea : null;
  const plannedMinutes = boundedInteger(value.plannedMinutes, 5, 180);
  const actualMinutes = boundedInteger(value.actualMinutes, 0, 180);
  const beforeFocus = boundedInteger(value.beforeFocus, 1, 5);
  const afterFocus = boundedInteger(value.afterFocus, 1, 5);
  if (!id || !createdAt || !sessionType || !focusArea || plannedMinutes === null || actualMinutes === null || beforeFocus === null || afterFocus === null) return null;
  return {
    id,
    createdAt,
    sessionType,
    focusArea,
    plannedMinutes,
    actualMinutes,
    beforeFocus,
    afterFocus,
    breakTaken: value.breakTaken === true,
    intention: cleanText(value.intention, MAX_TEXT.intention),
    reflection: cleanText(value.reflection, MAX_TEXT.reflection),
    nextStep: cleanText(value.nextStep, MAX_TEXT.nextStep),
    goalId: cleanText(value.goalId, 80) || null,
    academyAssignmentId: cleanText(value.academyAssignmentId, 100) || null,
    practiceCycleId: cleanText(value.practiceCycleId, 100) || null,
    sourceReportIds: cleanIdList(value.sourceReportIds)
  };
}

function sanitizeGoal(value) {
  if (!isRecord(value)) return null;
  const id = cleanText(value.id, 80);
  const createdAt = validDate(value.createdAt);
  const updatedAt = validDate(value.updatedAt);
  const title = cleanText(value.title, MAX_TEXT.title);
  const focusArea = FOCUS_IDS.has(value.focusArea) ? value.focusArea : null;
  const targetSessions = boundedInteger(value.targetSessions, 1, 30);
  const completedSessions = boundedInteger(value.completedSessions, 0, 30);
  const status = ["active", "paused", "completed"].includes(value.status) ? value.status : null;
  if (!id || !createdAt || !updatedAt || !title || !focusArea || targetSessions === null || completedSessions === null || !status) return null;
  return {
    id,
    title,
    focusArea,
    targetSessions,
    completedSessions: Math.min(completedSessions, targetSessions),
    status: completedSessions >= targetSessions ? "completed" : status,
    academyAssignmentId: cleanText(value.academyAssignmentId, 100) || null,
    practiceCycleIds: cleanIdList(value.practiceCycleIds, 40),
    sourceReportIds: cleanIdList(value.sourceReportIds),
    createdAt,
    updatedAt
  };
}

export function sanitizePlayerDevelopmentStore(value) {
  if (!isRecord(value)) return createEmptyPlayerDevelopmentStore();
  const entries = Array.isArray(value.entries)
    ? value.entries.map(sanitizeEntry).filter(Boolean).slice(0, PLAYER_DEVELOPMENT_MAX_ENTRIES)
    : [];
  const goals = Array.isArray(value.goals)
    ? value.goals.map(sanitizeGoal).filter(Boolean).slice(0, PLAYER_DEVELOPMENT_MAX_GOALS)
    : [];
  const uniqueEntries = [...new Map(entries.map((entry) => [entry.id, entry])).values()];
  const uniqueGoals = [...new Map(goals.map((goal) => [goal.id, goal])).values()];
  return {
    schemaVersion: 1,
    entries: uniqueEntries,
    goals: uniqueGoals,
    updatedAt: validDate(value.updatedAt) ?? new Date().toISOString()
  };
}

export function loadPlayerDevelopmentState(storage) {
  if (!storage || typeof storage.getItem !== "function") return createEmptyPlayerDevelopmentStore();
  try {
    const raw = storage.getItem(PLAYER_DEVELOPMENT_STORAGE_KEY);
    return raw ? sanitizePlayerDevelopmentStore(JSON.parse(raw)) : createEmptyPlayerDevelopmentStore();
  } catch {
    return createEmptyPlayerDevelopmentStore();
  }
}

export function savePlayerDevelopmentState(storage, store) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    storage.setItem(PLAYER_DEVELOPMENT_STORAGE_KEY, JSON.stringify(sanitizePlayerDevelopmentStore(store)));
    return true;
  } catch {
    return false;
  }
}

export function createDevelopmentGoal(store, input, now = new Date().toISOString()) {
  const current = sanitizePlayerDevelopmentStore(store);
  if (current.goals.length >= PLAYER_DEVELOPMENT_MAX_GOALS) throw new Error(`Keep no more than ${PLAYER_DEVELOPMENT_MAX_GOALS} active or saved goals.`);
  const title = cleanText(input?.title, MAX_TEXT.title);
  const focusArea = FOCUS_IDS.has(input?.focusArea) ? input.focusArea : null;
  const targetSessions = boundedInteger(input?.targetSessions, 1, 30);
  if (!title) throw new Error("Enter a short title for this personal goal.");
  if (!focusArea) throw new Error("Choose a supported development focus.");
  if (targetSessions === null) throw new Error("Choose a target between 1 and 30 sessions.");
  const timestamp = validDate(now) ?? new Date().toISOString();
  const goal = {
    id: makeId("goal"), title, focusArea, targetSessions,
    completedSessions: 0, status: "active",
    academyAssignmentId: cleanText(input?.academyAssignmentId, 100) || null,
    practiceCycleIds: cleanIdList(input?.practiceCycleIds, 40),
    sourceReportIds: cleanIdList(input?.sourceReportIds),
    createdAt: timestamp, updatedAt: timestamp
  };
  return { ...current, goals: [goal, ...current.goals], updatedAt: timestamp };
}

export function recordDevelopmentSession(store, input, now = new Date().toISOString()) {
  const current = sanitizePlayerDevelopmentStore(store);
  if (current.entries.length >= PLAYER_DEVELOPMENT_MAX_ENTRIES) throw new Error(`This journal stores up to ${PLAYER_DEVELOPMENT_MAX_ENTRIES} entries. Export a backup before clearing older records.`);
  const timestamp = validDate(now) ?? new Date().toISOString();
  const candidate = sanitizeEntry({ ...input, id: makeId("session"), createdAt: timestamp });
  if (!candidate) throw new Error("Check the session type, focus area, minutes and focus ratings.");
  let goals = current.goals;
  if (candidate.goalId) {
    const goalIndex = goals.findIndex((item) => item.id === candidate.goalId);
    if (goalIndex < 0 || goals[goalIndex].status !== "active") throw new Error("Choose an active personal goal or clear the goal selection.");
    goals = [...goals];
    const goal = goals[goalIndex];
    const completedSessions = Math.min(goal.targetSessions, goal.completedSessions + 1);
    goals[goalIndex] = {
      ...goal,
      completedSessions,
      status: completedSessions >= goal.targetSessions ? "completed" : goal.status,
      updatedAt: timestamp,
      academyAssignmentId: goal.academyAssignmentId || candidate.academyAssignmentId,
      sourceReportIds: cleanIdList([...goal.sourceReportIds, ...candidate.sourceReportIds])
    };
  }
  return {
    ...current,
    entries: [candidate, ...current.entries],
    goals,
    updatedAt: timestamp
  };
}

export function deleteDevelopmentSession(store, entryId, now = new Date().toISOString()) {
  const current = sanitizePlayerDevelopmentStore(store);
  const entry = current.entries.find((item) => item.id === entryId);
  if (!entry) return current;
  const timestamp = validDate(now) ?? new Date().toISOString();
  const goals = entry.goalId ? current.goals.map((goal) => {
    if (goal.id !== entry.goalId) return goal;
    const completedSessions = Math.max(0, goal.completedSessions - 1);
    return { ...goal, completedSessions, status: goal.status === "completed" && completedSessions < goal.targetSessions ? "active" : goal.status, updatedAt: timestamp };
  }) : current.goals;
  return { ...current, entries: current.entries.filter((item) => item.id !== entryId), goals, updatedAt: timestamp };
}

export function setDevelopmentGoalStatus(store, goalId, status, now = new Date().toISOString()) {
  if (!["active", "paused"].includes(status)) throw new Error("A goal can be set to active or paused.");
  const current = sanitizePlayerDevelopmentStore(store);
  const found = current.goals.some((goal) => goal.id === goalId);
  if (!found) throw new Error("Personal goal was not found.");
  const timestamp = validDate(now) ?? new Date().toISOString();
  return {
    ...current,
    goals: current.goals.map((goal) => goal.id === goalId
      ? { ...goal, status: goal.completedSessions >= goal.targetSessions ? "completed" : status, updatedAt: timestamp }
      : goal),
    updatedAt: timestamp
  };
}

export function linkDevelopmentGoal(store, goalId, links = {}, now = new Date().toISOString()) {
  const current = sanitizePlayerDevelopmentStore(store);
  const goal = current.goals.find((item) => item.id === goalId);
  if (!goal) throw new Error("Personal goal was not found.");
  const timestamp = validDate(now) ?? new Date().toISOString();
  const practiceCycleIds = cleanIdList([...(goal.practiceCycleIds ?? []), ...(links.practiceCycleIds ?? [])], 40);
  return {
    ...current,
    goals: current.goals.map((item) => item.id === goalId ? {
      ...item,
      academyAssignmentId: item.academyAssignmentId || cleanText(links.academyAssignmentId, 100) || null,
      practiceCycleIds,
      sourceReportIds: cleanIdList([...(item.sourceReportIds ?? []), ...(links.sourceReportIds ?? [])]),
      updatedAt: timestamp
    } : item),
    updatedAt: timestamp
  };
}

export function deleteDevelopmentGoal(store, goalId, now = new Date().toISOString()) {
  const current = sanitizePlayerDevelopmentStore(store);
  const timestamp = validDate(now) ?? new Date().toISOString();
  return { ...current, goals: current.goals.filter((goal) => goal.id !== goalId), updatedAt: timestamp };
}

export function getPlayerDevelopmentSummary(store, now = new Date()) {
  const current = sanitizePlayerDevelopmentStore(store);
  const cutoff = new Date(now).getTime() - 7 * 24 * 60 * 60 * 1000;
  const lastSeven = current.entries.filter((entry) => Date.parse(entry.createdAt) >= cutoff);
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const before = average(current.entries.map((entry) => entry.beforeFocus));
  const after = average(current.entries.map((entry) => entry.afterFocus));
  return {
    totalSessions: current.entries.length,
    totalMinutes: current.entries.reduce((sum, entry) => sum + entry.actualMinutes, 0),
    averageBeforeFocus: before,
    averageAfterFocus: after,
    averageFocusChange: before === null || after === null ? null : after - before,
    breakCount: current.entries.filter((entry) => entry.breakTaken).length,
    weeklySessions: lastSeven.length,
    weeklyMinutes: lastSeven.reduce((sum, entry) => sum + entry.actualMinutes, 0),
    activeGoals: current.goals.filter((goal) => goal.status === "active").length,
    completedGoals: current.goals.filter((goal) => goal.status === "completed").length
  };
}

export function createPlayerDevelopmentBackup(store, exportedAt = new Date().toISOString()) {
  return {
    format: "forge-player-development-backup",
    version: 1,
    exportedAt: validDate(exportedAt) ?? new Date().toISOString(),
    store: sanitizePlayerDevelopmentStore(store)
  };
}

export function parsePlayerDevelopmentBackup(value) {
  if (!isRecord(value) || value.format !== "forge-player-development-backup" || value.version !== 1 || !isRecord(value.store)) {
    throw new Error("This is not a supported Forge Player Development backup.");
  }
  return sanitizePlayerDevelopmentStore(value.store);
}

export function previewPlayerDevelopmentImport(currentStore, backup) {
  const current = sanitizePlayerDevelopmentStore(currentStore);
  const incoming = parsePlayerDevelopmentBackup(backup);
  const compare = (existing, imported, type) => {
    const byId = new Map(existing.map((item) => [item.id, item]));
    const additions = [];
    const duplicates = [];
    const conflicts = [];
    for (const item of imported) {
      const prior = byId.get(item.id);
      if (!prior) additions.push(item);
      else if (JSON.stringify(prior) === JSON.stringify(item)) duplicates.push(item.id);
      else conflicts.push({ type, id: item.id });
    }
    return { additions, duplicates, conflicts };
  };
  const entries = compare(current.entries, incoming.entries, "entry");
  const goals = (() => {
    const byId = new Map(current.goals.map((item) => [item.id, item]));
    const additions = [];
    const duplicates = [];
    const conflicts = [];
    for (const item of incoming.goals) {
      const prior = byId.get(item.id);
      if (!prior) additions.push(item);
      else if (prior.title === item.title && prior.focusArea === item.focusArea && prior.targetSessions === item.targetSessions && prior.academyAssignmentId === item.academyAssignmentId && JSON.stringify(prior.sourceReportIds) === JSON.stringify(item.sourceReportIds)) duplicates.push(item.id);
      else conflicts.push({ type: "goal", id: item.id });
    }
    return { additions, duplicates, conflicts };
  })();
  return {
    incoming,
    entries,
    goals,
    conflicts: [...entries.conflicts, ...goals.conflicts],
    additionCount: entries.additions.length + goals.additions.length,
    duplicateCount: entries.duplicates.length + goals.duplicates.length
  };
}

export function mergePlayerDevelopmentImport(currentStore, preview, now = new Date().toISOString()) {
  if (!preview || !preview.incoming || !Array.isArray(preview.conflicts) || preview.conflicts.length) {
    throw new Error("Resolve conflicting journal record IDs before importing this backup.");
  }
  const current = sanitizePlayerDevelopmentStore(currentStore);
  const timestamp = validDate(now) ?? new Date().toISOString();
  const entries = [...current.entries, ...preview.entries.additions]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
  const goals = [...current.goals, ...preview.goals.additions].map((goal) => {
    const completedSessions = Math.min(goal.targetSessions, entries.filter((entry) => entry.goalId === goal.id).length);
    return {
      ...goal,
      completedSessions,
      status: completedSessions >= goal.targetSessions ? "completed" : goal.status === "paused" ? "paused" : "active",
      updatedAt: timestamp
    };
  });
  if (entries.length > PLAYER_DEVELOPMENT_MAX_ENTRIES) {
    throw new Error(`This import would exceed the ${PLAYER_DEVELOPMENT_MAX_ENTRIES}-entry journal limit. Export and remove older records first.`);
  }
  if (goals.length > PLAYER_DEVELOPMENT_MAX_GOALS) {
    throw new Error(`This import would exceed the ${PLAYER_DEVELOPMENT_MAX_GOALS}-goal limit. Remove older goals first.`);
  }
  return sanitizePlayerDevelopmentStore({ entries, goals, updatedAt: timestamp });
}

export function getDevelopmentFocusLabel(id) {
  return focusLabel(id);
}

export function getDevelopmentSessionLabel(id) {
  return sessionLabel(id);
}
