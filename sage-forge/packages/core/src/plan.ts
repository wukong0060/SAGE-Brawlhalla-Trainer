import { latestAssessment } from './assessment';
import { allowedTierFrom, allResults, localKey } from './drills';
import { localDateKey } from './ids';
import { DIMENSION_LABELS, type Dimension, type Drill, type PersistedState } from './types';

export interface PlanItem {
  id: string;
  /** Local date key this item belongs to. */
  date: string;
  drillId: string;
  title: string;
  dimension: Dimension;
  tier: number;
  minutes: number;
  role: 'focus' | 'support';
  reason: string;
  /** True once a result for this drill has been logged on this date. */
  done: boolean;
}

export interface DailyPlan {
  date: string;
  focus: Dimension;
  focusSource: 'assessment' | 'starter';
  focusReason: string;
  items: PlanItem[];
  totalMinutes: number;
  /** Drills unlocked for today. */
  allowedTier: 1 | 2 | 3;
}

const STARTER_FOCUS: Dimension = 'movement';
const MAX_FOCUS_ITEMS = 2;
const MAX_MINUTES = 30;

/**
 * Deterministic daily plan.
 *
 * - Focus comes from the latest assessment's priority dimension (or movement on a fresh profile).
 * - Drills are chosen from the focus dimension, least-recently practised first.
 * - "Least recent" ignores results logged today, so the plan stays stable while you tick items off.
 * - One support drill from the runner-up dimension is added if the time budget allows.
 */
export function generateDailyPlan(state: PersistedState, drills: readonly Drill[], now: Date): DailyPlan {
  const date = localDateKey(now);
  const results = allResults(state.sessions);
  const resultsToday = results.filter((r) => localKey(r.at) === date);
  const resultsBeforeToday = results.filter((r) => localKey(r.at) < date);
  const tier = allowedTierFrom(results, date);

  const assessment = latestAssessment(state.assessments);
  const focus: Dimension = assessment ? assessment.priority : STARTER_FOCUS;
  const runnerUp: Dimension | null = assessment ? assessment.runnerUp : null;
  const focusSource: DailyPlan['focusSource'] = assessment ? 'assessment' : 'starter';
  const focusReason = assessment
    ? `From your ${localDateKey(new Date(assessment.takenAt))} assessment: ${DIMENSION_LABELS[focus]} rated ${assessment.scores[focus]}/5.`
    : 'Starter plan: movement is the base every other skill sits on.';

  const lastPracticed = (drillId: string): number => {
    let latest = -Infinity;
    for (const r of resultsBeforeToday) {
      if (r.drillId !== drillId) continue;
      const t = Date.parse(r.at);
      if (t > latest) latest = t;
    }
    return latest;
  };

  const byLeastRecent = (dimension: Dimension): Drill[] =>
    drills
      .filter((d) => d.dimension === dimension && d.tier <= tier)
      .sort((a, b) => {
        const la = lastPracticed(a.id);
        const lb = lastPracticed(b.id);
        if (la !== lb) return la - lb;
        if (a.tier !== b.tier) return a.tier - b.tier;
        return a.id.localeCompare(b.id);
      });

  const picked: { drill: Drill; role: 'focus' | 'support' }[] = [];
  const seen = new Set<string>();
  const tryAdd = (drill: Drill, role: 'focus' | 'support'): boolean => {
    if (seen.has(drill.id)) return false;
    const focusCount = picked.filter((p) => p.role === 'focus').length;
    const supportCount = picked.filter((p) => p.role === 'support').length;
    if (role === 'focus' && focusCount >= MAX_FOCUS_ITEMS) return false;
    if (role === 'support' && supportCount >= 1) return false;
    const used = picked.reduce((sum, p) => sum + p.drill.minutes, 0);
    if (used + drill.minutes > MAX_MINUTES) return false;
    picked.push({ drill, role });
    seen.add(drill.id);
    return true;
  };

  for (const drill of byLeastRecent(focus)) {
    if (picked.filter((p) => p.role === 'focus').length >= MAX_FOCUS_ITEMS) break;
    tryAdd(drill, 'focus');
  }

  if (runnerUp) {
    for (const drill of byLeastRecent(runnerUp)) {
      if (tryAdd(drill, 'support')) break;
    }
  }

  const doneToday = new Set(resultsToday.map((r) => r.drillId));

  const items: PlanItem[] = picked.map(({ drill, role }) => ({
    id: `${date}:${drill.id}`,
    date,
    drillId: drill.id,
    title: drill.title,
    dimension: drill.dimension,
    tier: drill.tier,
    minutes: drill.minutes,
    role,
    reason:
      role === 'focus'
        ? `${DIMENSION_LABELS[drill.dimension]} is today's focus.`
        : `Support block for ${DIMENSION_LABELS[drill.dimension]}, your next focus area.`,
    done: doneToday.has(drill.id),
  }));

  return {
    date,
    focus,
    focusSource,
    focusReason,
    items,
    totalMinutes: items.reduce((sum, item) => sum + item.minutes, 0),
    allowedTier: tier,
  };
}

/** True when every item on the plan has been completed today. */
export function isPlanComplete(plan: DailyPlan): boolean {
  return plan.items.length > 0 && plan.items.every((item) => item.done);
}
