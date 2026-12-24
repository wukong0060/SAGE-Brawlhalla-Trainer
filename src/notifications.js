// Local notification centre (PROD-008).
// Notices are computed on this device from local stores; nothing is sent,
// fetched or scheduled by an external service. A notice is a pointer to
// work the user already chose to keep locally — never a fabricated claim.

import { countStaleRecords } from "./game-codex.js";

export const NOTIFICATIONS_STORAGE_KEY = "forge.notifications.dismissed.v1";
export const MAX_DISMISSED_NOTICES = 200;

export function createDefaultNoticeFacts() {
  return {
    today: new Date().toISOString().slice(0, 10),
    codexRecords: [],
    knowledgeReviewQueueSize: 0,
    practiceCycle: null, // { target, sessions: [], label }
    academyRankGoal: null, // { awaitingSnapshot: true, currentTier }
    lastPracticeDate: null, // ISO date string
    unreadCoachChallenges: 0,
  };
}

function daysBetween(fromIso, todayIso) {
  if (!fromIso || !todayIso) return null;
  const from = new Date(`${String(fromIso).slice(0, 10)}T00:00:00Z`);
  const today = new Date(`${String(todayIso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(today.getTime())) return null;
  return Math.round((today.getTime() - from.getTime()) / 86_400_000);
}

/**
 * Pure: derives the notice list from local facts.
 * `dismissedIds` are excluded; ids are stable so dismissal persists across reloads.
 */
export function buildNotices(facts = {}, dismissedIds = []) {
  const data = { ...createDefaultNoticeFacts(), ...facts };
  const dismissed = new Set(dismissedIds);
  const notices = [];

  const reviewQueue = Number(data.knowledgeReviewQueueSize) || 0;
  if (reviewQueue > 0) {
    notices.push({
      id: "knowledge-review-queue",
      level: "info",
      title: `${reviewQueue} knowledge item${reviewQueue === 1 ? "" : "s"} awaiting your review`,
      body: "Editorial decisions you deferred are queued in the Pro Study workspace. Reviewed entries keep the knowledge base honest.",
      action: { view: "knowledge", label: "Open review queue" },
    });
  }

  let staleCodex = 0;
  try {
    staleCodex = countStaleRecords(Array.isArray(data.codexRecords) ? data.codexRecords : [], data.today);
  } catch {
    staleCodex = 0;
  }
  if (staleCodex > 0) {
    notices.push({
      id: "codex-stale-records",
      level: "warn",
      title: `${staleCodex} Codex record${staleCodex === 1 ? "" : "s"} past its review horizon`,
      body: "Sourced records carry a checked date. Records past their review window are flagged stale until re-checked — they are never silently deleted.",
      action: { view: "codex", label: "Review Codex records" },
    });
  }

  const cycle = data.practiceCycle;
  if (cycle && typeof cycle.target === "number" && cycle.target > 0) {
    const done = Array.isArray(cycle.sessions) ? cycle.sessions.length : 0;
    if (done > 0 && done < cycle.target) {
      notices.push({
        id: "practice-cycle-progress",
        level: "info",
        title: `Practice cycle: ${done} of ${cycle.target} sessions logged`,
        body: "Finish the remaining sessions to close the cycle and unlock the review step.",
        action: { view: "progress", label: "Open practice cycle" },
      });
    }
  }

  if (data.academyRankGoal?.awaitingSnapshot) {
    notices.push({
      id: "academy-rank-snapshot",
      level: "info",
      title: "Rank goal is waiting for a snapshot",
      body: "Add a current ranked snapshot in the Competitive Academy so the goal can measure real progress.",
      action: { view: "academy", label: "Open Competitive Academy" },
    });
  }

  const idleDays = daysBetween(data.lastPracticeDate, data.today);
  if (idleDays !== null && idleDays >= 3) {
    notices.push({
      id: "practice-idle",
      level: "idle",
      title: `${idleDays} day${idleDays === 1 ? "" : "s"} since your last logged practice`,
      body: "Short, honest sessions beat long breaks. A single drill or scenario check is enough to keep the log alive.",
      action: { view: "pro", label: "Build today's session" },
    });
  }

  return notices.filter((notice) => !dismissed.has(notice.id));
}

export function loadDismissedNotices(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(NOTIFICATIONS_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item === "string").slice(-MAX_DISMISSED_NOTICES);
  } catch {
    return [];
  }
}

export function saveDismissedNotices(ids, storage = globalThis.localStorage) {
  if (!storage) return false;
  const clean = (Array.isArray(ids) ? ids : [])
    .filter((item) => typeof item === "string")
    .slice(-MAX_DISMISSED_NOTICES);
  try {
    storage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function dismissNotice(ids, noticeId) {
  const set = new Set(Array.isArray(ids) ? ids : []);
  set.add(noticeId);
  return [...set].slice(-MAX_DISMISSED_NOTICES);
}
