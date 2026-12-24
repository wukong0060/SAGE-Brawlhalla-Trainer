import { isValidDateKey, weekKeys } from './calendar';
import { activityByDay } from './progress';
import { localDateKey, round1 } from './ids';
import {
  DIMENSIONS,
  DIMENSION_LABELS,
  TRAINING_GOAL_METRICS,
  WEEKLY_GOAL_METRICS,
  type Dimension,
  type PersistedState,
  type TrainingGoal,
  type TrainingGoalMetric,
} from './types';

export interface TrainingGoalDraft {
  metric: TrainingGoalMetric;
  target: number;
  /** Required for the `dimension` metric, ignored otherwise. */
  dimension: Dimension | null;
  /** Local date key YYYY-MM-DD, or null for "no deadline". */
  deadline: string | null;
}

export interface GoalTargetLimits {
  min: number;
  max: number;
  /** Targets must be a whole multiple of this offset from `min`. */
  step: number;
}

/**
 * What a sensible target looks like per metric. Weekly counts are capped at
 * what a person could plausibly log in a week; the area score uses the 1–5
 * check-in scale; a rating target accepts any value the API could report.
 */
export const GOAL_TARGET_LIMITS: Record<TrainingGoalMetric, GoalTargetLimits> = {
  'sessions-week': { min: 1, max: 21, step: 1 },
  'minutes-week': { min: 10, max: 1260, step: 10 },
  'drills-week': { min: 1, max: 100, step: 1 },
  'ranked-sets-week': { min: 1, max: 200, step: 1 },
  'reviews-week': { min: 1, max: 50, step: 1 },
  dimension: { min: 1, max: 5, step: 0.5 },
  elo: { min: 100, max: 4000, step: 1 },
};

export const GOAL_DEADLINE_NONE = '';

export function isWeeklyGoalMetric(metric: TrainingGoalMetric): boolean {
  return WEEKLY_GOAL_METRICS.includes(metric);
}

function isOnStep(target: number, limits: GoalTargetLimits): boolean {
  const steps = (target - limits.min) / limits.step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

/** Returns a player-facing problem, or null when the draft can be saved. */
export function validateTrainingGoal(draft: TrainingGoalDraft): string | null {
  if (!TRAINING_GOAL_METRICS.includes(draft.metric)) return 'Pick what the goal should track.';
  const limits = GOAL_TARGET_LIMITS[draft.metric];
  if (!Number.isFinite(draft.target)) return 'Enter a target number.';
  if (draft.target < limits.min || draft.target > limits.max) {
    const stepHint = limits.step !== 1 ? ` in steps of ${limits.step}` : '';
    return `Set a target between ${limits.min} and ${limits.max}${stepHint}.`;
  }
  if (!isOnStep(draft.target, limits)) {
    return `Targets for this goal go up in steps of ${limits.step}.`;
  }
  if (draft.metric === 'dimension' && (!draft.dimension || !DIMENSIONS.includes(draft.dimension))) {
    return 'Pick which area the goal is for.';
  }
  if (draft.deadline !== null && draft.deadline !== GOAL_DEADLINE_NONE && !isValidDateKey(draft.deadline)) {
    return 'Pick a valid deadline date, or leave it empty.';
  }
  return null;
}

/** Build the stored goal from a validated draft. Throws only on invalid input. */
export function buildTrainingGoal(draft: TrainingGoalDraft, opts: { id: string; now: Date }): TrainingGoal {
  const problem = validateTrainingGoal(draft);
  if (problem) throw new Error(problem);
  const limits = GOAL_TARGET_LIMITS[draft.metric];
  const steps = Math.round((draft.target - limits.min) / limits.step);
  const target = round1(limits.min + steps * limits.step);
  return {
    id: opts.id,
    metric: draft.metric,
    target,
    dimension: draft.metric === 'dimension' ? draft.dimension : null,
    deadline: draft.deadline && draft.deadline !== GOAL_DEADLINE_NONE ? draft.deadline : null,
    createdAt: opts.now.toISOString(),
  };
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** A short plain-language title, e.g. "3 practice sessions this week". */
export function goalTitle(goal: TrainingGoal): string {
  const n = goal.target;
  switch (goal.metric) {
    case 'sessions-week':
      return `${n} practice ${plural(n, 'session', 'sessions')} this week`;
    case 'minutes-week':
      return `${n} practice minutes this week`;
    case 'drills-week':
      return `${n} logged ${plural(n, 'drill', 'drills')} this week`;
    case 'ranked-sets-week':
      return `${n} ranked ${plural(n, 'set', 'sets')} this week`;
    case 'reviews-week':
      return `${n} replay ${plural(n, 'note', 'notes')} this week`;
    case 'dimension':
      return `Check-in score of ${n} in ${goal.dimension ? DIMENSION_LABELS[goal.dimension] : 'one area'}`;
    case 'elo':
      return `Reach a ranked rating of ${n}`;
  }
}

export interface TrainingGoalProgress {
  /** What the goal reads right now (0 when there is no data yet). */
  current: number;
  target: number;
  /** 0–1, clamped; what a progress bar should show. */
  ratio: number;
  met: boolean;
  /** True when the goal reads a source that has no data yet (no check-in or no synced rating). */
  hasData: boolean;
  /** Plain sentence: "2 of 3 sessions so far this week", "Latest check-in: 3.5/5", … */
  detail: string;
  /** Whole days until the deadline (0 = due today); null when there is no deadline. */
  daysLeft: number | null;
  /** True when a deadline was set and it is before today. */
  expired: boolean;
  title: string;
}

/** Whole days from the local day of `now` to a date key; negative when the key is in the past. */
export function daysUntil(dateKey: string, now: Date): number {
  const today = localDateKey(now);
  const from = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  const to = Date.UTC(Number(dateKey.slice(0, 4)), Number(dateKey.slice(5, 7)) - 1, Number(dateKey.slice(8, 10)));
  return Math.round((to - from) / 86_400_000);
}

/**
 * Measure one goal against local state. Weekly goals count the current
 * Monday–Sunday week (matching the weekly calendar); `dimension` reads the
 * latest check-in; `elo` reads the latest synced rating. Pure — no clock
 * access beyond `now`.
 */
export function goalProgress(
  goal: TrainingGoal,
  state: PersistedState,
  now: Date,
  minutesByDrill: Readonly<Record<string, number>> = {},
): TrainingGoalProgress {
  let current = 0;
  let hasData = true;
  let detail = '';
  const n = goal.target;

  if (isWeeklyGoalMetric(goal.metric)) {
    const keys = new Set(weekKeys(now, 1));
    const days = activityByDay(state, minutesByDrill).filter((d) => keys.has(d.date));
    const sum = (pick: (d: (typeof days)[number]) => number) => days.reduce((total, d) => total + pick(d), 0);
    let unit = '';
    switch (goal.metric) {
      case 'sessions-week':
        current = sum((d) => d.sessions);
        unit = plural(n, 'session', 'sessions');
        break;
      case 'minutes-week':
        current = sum((d) => d.minutes);
        unit = 'minutes';
        break;
      case 'drills-week':
        current = sum((d) => d.drills);
        unit = plural(n, 'drill', 'drills');
        break;
      case 'ranked-sets-week':
        current = sum((d) => d.rankedSets);
        unit = plural(n, 'ranked set', 'ranked sets');
        break;
      case 'reviews-week':
        current = sum((d) => d.notes);
        unit = plural(n, 'replay note', 'replay notes');
        break;
      default:
        break;
    }
    detail = `${Math.min(current, n)} of ${n} ${unit} so far this week`;
    if (current > n) detail = `${current} of ${n} ${unit} this week — target passed`;
  } else if (goal.metric === 'dimension') {
    const dimension = goal.dimension;
    const latest = [...state.assessments].sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
    if (!dimension || !latest) {
      hasData = false;
      current = 0;
      detail = 'No check-in yet — take the two-minute check-in on Home';
    } else {
      current = latest.scores[dimension] ?? 0;
      detail = `Latest check-in: ${current}/5`;
    }
  } else if (goal.metric === 'elo') {
    const rated = [...state.statsSyncs]
      .filter((s) => typeof s.snapshot.rating === 'number' && Number.isFinite(s.snapshot.rating))
      .sort((a, b) => b.at.localeCompare(a.at))[0];
    if (!rated || rated.snapshot.rating === null) {
      hasData = false;
      current = 0;
      detail = 'No synced rating yet — connect a Brawlhalla ID in Settings';
    } else {
      current = rated.snapshot.rating;
      detail = `Latest synced rating: ${current}`;
    }
  }

  const daysLeft = goal.deadline ? daysUntil(goal.deadline, now) : null;
  const expired = daysLeft !== null && daysLeft < 0;
  const ratio = n > 0 ? Math.min(1, Math.max(0, current / n)) : 0;
  return {
    current,
    target: n,
    ratio,
    met: hasData && current >= n,
    hasData,
    detail,
    daysLeft,
    expired,
    title: goalTitle(goal),
  };
}

/** Oldest goal first, so the list reads in the order goals were set. */
export function sortTrainingGoals(goals: readonly TrainingGoal[]): TrainingGoal[] {
  return [...goals].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export interface TrainingGoalSummary {
  total: number;
  met: number;
  /** Goals whose deadline has passed without being met. */
  missed: number;
  open: number;
}

/** Count goals in one pass over the same inputs the Progress card shows. */
export function summariseGoals(
  goals: readonly TrainingGoal[],
  state: PersistedState,
  now: Date,
  minutesByDrill: Readonly<Record<string, number>> = {},
): TrainingGoalSummary {
  let met = 0;
  let missed = 0;
  for (const goal of goals) {
    const p = goalProgress(goal, state, now, minutesByDrill);
    if (p.met) met += 1;
    else if (p.expired) missed += 1;
  }
  return { total: goals.length, met, missed, open: goals.length - met - missed };
}
