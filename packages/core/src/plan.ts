import { latestAssessment } from './assessment';
import { isValidDateKey, weekdayOfKey } from './calendar';
import { allowedTierFrom, allResults, localKey } from './drills';
import { localDateKey } from './ids';
import { DIMENSION_LABELS, type Dimension, type Drill, type PersistedState, type PlanPin, type PlanPinRepeat } from './types';

export interface PlanItem {
  id: string;
  /** Local date key this item belongs to. */
  date: string;
  drillId: string;
  title: string;
  dimension: Dimension;
  tier: number;
  minutes: number;
  role: 'focus' | 'support' | 'pinned' | 'moved';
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
  /** True when the player marked this date as a rest day (R38). */
  restDay: boolean;
}

const STARTER_FOCUS: Dimension = 'movement';
const MAX_FOCUS_ITEMS = 2;
const MAX_MINUTES = 30;
const MAX_PINNED_ITEMS = 6;

/** Monday, Wednesday and Friday — the weekdays a 'mwf' pin repeats on. */
export const MWF_WEEKDAYS: readonly number[] = [1, 3, 5];

/** True when a pin places its drill on the given local date key. */
export function pinOccursOn(pin: Pick<PlanPin, 'date' | 'repeat'>, dateKey: string): boolean {
  if (pin.repeat === 'mwf') return dateKey >= pin.date && MWF_WEEKDAYS.includes(weekdayOfKey(dateKey));
  return pin.date === dateKey;
}

/**
 * Deterministic daily plan.
 *
 * - Focus comes from the latest assessment's priority dimension (or movement on a fresh profile).
 * - Drills are chosen from the focus dimension, least-recently practised first.
 * - "Least recent" ignores results logged today, so the plan stays stable while you tick items off.
 * - One support drill from the runner-up dimension is added if the time budget allows.
 * - A rest day (R38) empties the generated plan; skipped drills (R35) are removed; moved drills appear
 *   on their new day; pinned drills (R23, R33) are added alongside (rotating Mon/Wed/Fri when asked).
 */
export function generateDailyPlan(state: PersistedState, drills: readonly Drill[], now: Date): DailyPlan {
  const date = localDateKey(now);
  const results = allResults(state.sessions);
  const resultsToday = results.filter((r) => localKey(r.at) === date);
  const resultsBeforeToday = results.filter((r) => localKey(r.at) < date);
  const tier = allowedTierFrom(results, date);
  const restDay = state.restDays.includes(date);
  const byId = new Map(drills.map((d) => [d.id, d]));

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
      // Variants are optional alternates (R01); the generated plan uses the base drills.
      .filter((d) => d.dimension === dimension && d.tier <= tier && !d.variant)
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

  if (!restDay) {
    for (const drill of byLeastRecent(focus)) {
      if (picked.filter((p) => p.role === 'focus').length >= MAX_FOCUS_ITEMS) break;
      tryAdd(drill, 'focus');
    }

    if (runnerUp) {
      for (const drill of byLeastRecent(runnerUp)) {
        if (tryAdd(drill, 'support')) break;
      }
    }
  }

  /* Skipped or moved away from this day: removed from the generated part; moved-in drills are added below. */
  const skippedHere = new Set(state.planSkips.filter((s) => s.date === date).map((s) => s.drillId));
  const remaining = restDay ? [] : picked.filter((p) => !skippedHere.has(p.drill.id));

  const doneToday = new Set(resultsToday.map((r) => r.drillId));
  const items: PlanItem[] = remaining.map(({ drill, role }) => ({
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

  const extra: { drill: Drill; role: 'pinned' | 'moved'; reason: string }[] = [];
  const extraSeen = new Set(items.map((i) => i.drillId));
  const addExtra = (drill: Drill | undefined, role: 'pinned' | 'moved', reason: string) => {
    if (!drill || extraSeen.has(drill.id) || extra.length >= MAX_PINNED_ITEMS) return;
    extraSeen.add(drill.id);
    extra.push({ drill, role, reason });
  };

  if (!restDay) {
    for (const pin of state.planPins) {
      if (!pinOccursOn(pin, date)) continue;
      if (skippedHere.has(pin.drillId)) continue;
      addExtra(
        byId.get(pin.drillId),
        'pinned',
        pin.repeat === 'mwf' ? 'Pinned to rotate every Monday, Wednesday and Friday.' : 'Pinned to this day by you.',
      );
    }
    for (const skip of state.planSkips) {
      if (skip.movedTo !== date) continue;
      if (extraSeen.has(skip.drillId)) continue;
      addExtra(byId.get(skip.drillId), 'moved', `Moved here from ${skip.date}.`);
    }
  }

  for (const entry of extra) {
    items.push({
      id: `${date}:${entry.drill.id}`,
      date,
      drillId: entry.drill.id,
      title: entry.drill.title,
      dimension: entry.drill.dimension,
      tier: entry.drill.tier,
      minutes: entry.drill.minutes,
      role: entry.role,
      reason: entry.reason,
      done: doneToday.has(entry.drill.id),
    });
  }

  return {
    date,
    focus,
    focusSource,
    focusReason,
    items,
    totalMinutes: items.reduce((sum, item) => sum + item.minutes, 0),
    allowedTier: tier,
    restDay,
  };
}

/** True when every item on the plan has been completed today. */
export function isPlanComplete(plan: DailyPlan): boolean {
  return plan.items.length > 0 && plan.items.every((item) => item.done);
}

/* ------------------------------------------------------------------ */
/* Player adjustments to the plan (R23, R33, R35, R38)                 */
/* ------------------------------------------------------------------ */

export type PlanEditResult = { ok: true; state: PersistedState } | { ok: false; error: string };

/** Add a drill to a chosen day, optionally rotating Mon/Wed/Fri from that day onward. Never touches logs. */
export function addDrillToWeek(
  state: PersistedState,
  drills: readonly Drill[],
  args: { drillId: string; date: string; repeat?: PlanPinRepeat; id: string; now: Date },
): PlanEditResult {
  if (!isValidDateKey(args.date)) return { ok: false, error: 'Pick a valid day.' };
  if (!drills.some((d) => d.id === args.drillId)) return { ok: false, error: 'That drill is not in this drill list.' };
  const repeat: PlanPinRepeat = args.repeat === 'mwf' ? 'mwf' : 'none';
  if (state.planPins.some((p) => p.drillId === args.drillId && p.date === args.date && p.repeat === repeat)) {
    return { ok: false, error: 'That drill is already pinned to this day.' };
  }
  const pin: PlanPin = { id: args.id, date: args.date, drillId: args.drillId, repeat, createdAt: args.now.toISOString() };
  return { ok: true, state: { ...state, planPins: [...state.planPins, pin] } };
}

export function removePlanPin(state: PersistedState, pinId: string): PersistedState {
  return { ...state, planPins: state.planPins.filter((p) => p.id !== pinId) };
}

/** Skip a planned drill on a day, or move it to another day (movedTo). */
export function skipPlanDrill(
  state: PersistedState,
  args: { date: string; drillId: string; movedTo: string | null; id: string; now: Date },
): PlanEditResult {
  if (!isValidDateKey(args.date)) return { ok: false, error: 'The day to skip is not valid.' };
  if (args.movedTo !== null) {
    if (!isValidDateKey(args.movedTo)) return { ok: false, error: 'Pick a valid day to move it to.' };
    if (args.movedTo === args.date) return { ok: false, error: 'Pick a different day to move it to.' };
  }
  if (state.planSkips.some((s) => s.date === args.date && s.drillId === args.drillId && s.movedTo === args.movedTo)) {
    return { ok: false, error: 'That change is already on the plan.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      planSkips: [...state.planSkips, { id: args.id, date: args.date, drillId: args.drillId, movedTo: args.movedTo, createdAt: args.now.toISOString() }],
    },
  };
}

export function removePlanSkip(state: PersistedState, skipId: string): PersistedState {
  return { ...state, planSkips: state.planSkips.filter((s) => s.id !== skipId) };
}

/** Mark or clear a local date as a rest day. */
export function setRestDay(state: PersistedState, date: string, rest: boolean): PlanEditResult {
  if (!isValidDateKey(date)) return { ok: false, error: 'Pick a valid day.' };
  const without = state.restDays.filter((d) => d !== date);
  if (!rest) return { ok: true, state: { ...state, restDays: without } };
  return { ok: true, state: { ...state, restDays: [...without, date].sort() } };
}
