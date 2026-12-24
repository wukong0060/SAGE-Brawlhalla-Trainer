import { clamp, round1 } from './ids';
import type { Dimension, Drill, DrillResult, DrillTier, TrainingSession } from './types';

export interface DrillFilter {
  /** Free text; every word must appear in the title, summary, a step or the success criteria (case-insensitive). */
  query?: string;
  dimension?: Dimension | 'all';
  tier?: DrillTier | 'all';
}

/** Pure search/filter for the drill picker. Empty or blank filters keep every drill. */
export function filterDrills<T extends Pick<Drill, 'title' | 'dimension' | 'tier' | 'summary' | 'steps' | 'successCriteria'>>(
  drills: readonly T[],
  filter: DrillFilter = {},
): T[] {
  const terms = (filter.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const dimension = filter.dimension && filter.dimension !== 'all' ? filter.dimension : null;
  const tier = filter.tier && filter.tier !== 'all' ? filter.tier : null;
  return drills.filter((d) => {
    if (dimension !== null && d.dimension !== dimension) return false;
    if (tier !== null && d.tier !== tier) return false;
    if (terms.length === 0) return true;
    const haystack = [d.title, d.summary, ...d.steps, d.successCriteria].join(' ').toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

export interface DrillOutcome {
  reps?: number | null;
  /** Self-rated execution quality, 1–5. */
  quality: number;
  criteriaMet?: boolean | null;
}

export interface DrillScore {
  score: number;
  passed: boolean;
  detail: string;
}

export function normalizeQuality(quality: number): number {
  if (!Number.isFinite(quality)) return 1;
  return clamp(Math.round(quality), 1, 5);
}

/**
 * Deterministic block scoring.
 * - self-rating: quality drives the score (20–100); pass at quality ≥ 3.
 * - reps: completion of target reps is 60% of the score, quality is 40%; pass needs both.
 * - pass-fail: the user's judgement on the success criteria plus quality ≥ 3.
 */
export function scoreDrill(drill: Drill, outcome: DrillOutcome): DrillScore {
  const quality = normalizeQuality(outcome.quality);

  if (drill.scoring === 'reps') {
    const target = drill.targetReps && drill.targetReps > 0 ? drill.targetReps : 1;
    const reps = Math.max(0, Math.floor(outcome.reps ?? 0));
    const completion = clamp(reps / target, 0, 1);
    const score = Math.round(completion * 60 + quality * 8);
    const passed = completion >= 1 && quality >= 3;
    return {
      score,
      passed,
      detail: `${reps}/${target} reps at quality ${quality}/5 → ${score}/100`,
    };
  }

  if (drill.scoring === 'pass-fail') {
    const met = outcome.criteriaMet === true;
    const score = met ? quality * 20 : Math.round(quality * 10);
    const passed = met && quality >= 3;
    return {
      score,
      passed,
      detail: `${met ? 'Criteria met' : 'Criteria not met'} at quality ${quality}/5 → ${score}/100`,
    };
  }

  const score = quality * 20;
  return {
    score,
    passed: quality >= 3,
    detail: `Quality ${quality}/5 → ${score}/100`,
  };
}

export function buildDrillResult(args: {
  id: string;
  drill: Drill;
  outcome: DrillOutcome;
  note: string;
  at: Date;
}): DrillResult {
  const scored = scoreDrill(args.drill, args.outcome);
  return {
    id: args.id,
    drillId: args.drill.id,
    dimension: args.drill.dimension,
    at: args.at.toISOString(),
    reps: args.drill.scoring === 'reps' ? Math.max(0, Math.floor(args.outcome.reps ?? 0)) : null,
    quality: normalizeQuality(args.outcome.quality),
    criteriaMet: args.drill.scoring === 'pass-fail' ? args.outcome.criteriaMet === true : null,
    score: scored.score,
    passed: scored.passed,
    note: args.note.trim(),
  };
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

/**
 * Append a completed drill to today's open training session, creating the session if needed.
 * Pure: returns a new sessions array.
 */
export function appendDrillResult(
  sessions: readonly TrainingSession[],
  args: { id: string; at: Date; planDate: string; focus: Dimension | null; result: DrillResult },
): TrainingSession[] {
  const next = sessions.map((s) => ({ ...s, results: [...s.results] }));
  const open = next.find((s) => s.closedAt === null && s.planDate === args.planDate);
  if (open) {
    open.results.push(args.result);
    return next;
  }
  return [
    ...next,
    {
      id: args.id,
      startedAt: args.at.toISOString(),
      closedAt: null,
      planDate: args.planDate,
      focus: args.focus,
      results: [args.result],
    },
  ];
}

export function closeSession(sessions: readonly TrainingSession[], sessionId: string, at: Date): TrainingSession[] {
  return sessions.map((s) =>
    s.id === sessionId && s.closedAt === null ? { ...s, closedAt: at.toISOString() } : s,
  );
}

export function allResults(sessions: readonly TrainingSession[]): DrillResult[] {
  return sessions.flatMap((s) => s.results);
}

/* ------------------------------------------------------------------ */
/* History helpers                                                     */
/* ------------------------------------------------------------------ */

export interface DrillHistory {
  drillId: string;
  attempts: number;
  passes: number;
  lastAt: string | null;
  lastQuality: number | null;
  avgScore: number | null;
  bestQuality: number | null;
}

export function drillHistory(results: readonly DrillResult[], drillId: string): DrillHistory {
  const mine = results.filter((r) => r.drillId === drillId).sort((a, b) => a.at.localeCompare(b.at));
  if (mine.length === 0) {
    return { drillId, attempts: 0, passes: 0, lastAt: null, lastQuality: null, avgScore: null, bestQuality: null };
  }
  const last = mine[mine.length - 1]!;
  return {
    drillId,
    attempts: mine.length,
    passes: mine.filter((r) => r.passed).length,
    lastAt: last.at,
    lastQuality: last.quality,
    avgScore: round1(mine.reduce((sum, r) => sum + r.score, 0) / mine.length),
    bestQuality: Math.max(...mine.map((r) => r.quality)),
  };
}

/** Pass rate over the most recent `window` results (all results when omitted). */
export function recentPassRate(results: readonly DrillResult[], window?: number): number | null {
  const sorted = [...results].sort((a, b) => a.at.localeCompare(b.at));
  const slice = window && window > 0 ? sorted.slice(-window) : sorted;
  if (slice.length === 0) return null;
  return round1(slice.filter((r) => r.passed).length / slice.length);
}

/** Count of distinct drills that have at least one passing result. */
export function drillsPassed(results: readonly DrillResult[]): number {
  return new Set(results.filter((r) => r.passed).map((r) => r.drillId)).size;
}

/** Which tier a player has unlocked, from results strictly before `beforeDate` (exclusive local date key). */
export function allowedTierFrom(results: readonly DrillResult[], beforeDate?: string): 1 | 2 | 3 {
  const eligible = beforeDate ? results.filter((r) => localKey(r.at) < beforeDate) : results;
  if (eligible.length === 0) return 1;
  const recent = [...eligible].sort((a, b) => a.at.localeCompare(b.at)).slice(-5);
  const rate = recent.filter((r) => r.passed).length / recent.length;
  if (eligible.length >= 5 && rate >= 0.6) return 3;
  if (eligible.some((r) => r.passed)) return 2;
  return 1;
}

/** Local date key of an ISO timestamp (falls back to the date prefix if the value is not parseable). */
export function localKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
