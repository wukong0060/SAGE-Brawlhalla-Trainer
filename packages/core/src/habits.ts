import { startOfWeek } from './calendar';
import { allResults, localKey } from './drills';
import { addDays, localDateKey, round1 } from './ids';
import { activityByDay, lastDayKeys, type DayActivity } from './progress';
import {
  DIMENSION_LABELS,
  DIMENSIONS,
  type Dimension,
  type Drill,
  type MarkerTag,
  type PersistedState,
} from './types';

/* ------------------------------------------------------------------ */
/* Time-of-day patterns (register R45)                                 */
/* ------------------------------------------------------------------ */

export type TimeBucketId = 'morning' | 'afternoon' | 'evening' | 'night';

export interface TimeBucketDef {
  id: TimeBucketId;
  label: string;
  /** Local clock range, 24-hour. Night wraps past midnight. */
  hours: string;
  from: number;
  to: number;
}

export const TIME_BUCKETS: readonly TimeBucketDef[] = [
  { id: 'morning', label: 'Morning', hours: '05:00–11:59', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', hours: '12:00–16:59', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', hours: '17:00–21:59', from: 17, to: 22 },
  { id: 'night', label: 'Night', hours: '22:00–04:59', from: 22, to: 5 },
];

/** Bucket for a local clock hour (0–23). */
export function timeBucketOf(hour: number): TimeBucketId {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

export interface TimeBucketSummary {
  id: TimeBucketId;
  label: string;
  hours: string;
  drills: number;
  rankedSets: number;
  wins: number;
  /** wins / rankedSets for the sets logged in this bucket; null when none were logged. */
  winRate: number | null;
}

/**
 * When logged drills and ranked sets happened, grouped by the local clock time
 * on this device. Self-logged times only: nothing here observes when the
 * player was online, and a difference between buckets is a pattern in the
 * log, not proof that one time of day plays better.
 */
export function timeOfDayPatterns(state: PersistedState): TimeBucketSummary[] {
  const counts = new Map<TimeBucketId, { drills: number; rankedSets: number; wins: number }>();
  for (const bucket of TIME_BUCKETS) counts.set(bucket.id, { drills: 0, rankedSets: 0, wins: 0 });

  for (const r of allResults(state.sessions)) {
    const bucket = timeBucketOf(new Date(r.at).getHours());
    counts.get(bucket)!.drills += 1;
  }
  for (const set of state.rankedSets) {
    const bucket = timeBucketOf(new Date(set.playedAt).getHours());
    const row = counts.get(bucket)!;
    row.rankedSets += 1;
    if (set.result === 'win') row.wins += 1;
  }

  return TIME_BUCKETS.map((bucket) => {
    const row = counts.get(bucket.id)!;
    return {
      id: bucket.id,
      label: bucket.label,
      hours: bucket.hours,
      drills: row.drills,
      rankedSets: row.rankedSets,
      wins: row.wins,
      winRate: row.rankedSets > 0 ? row.wins / row.rankedSets : null,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Practice-to-ranked hint (register R46)                              */
/* ------------------------------------------------------------------ */

export interface PracticeOutcomeHint {
  /** Number of Monday–Sunday weeks with any practice or ranked activity that were compared. */
  weeksCompared: number;
  /** Weeks with at least one logged drill result. */
  practiceWeeks: number;
  /** Weeks with ranked sets logged and no drill results. */
  otherWeeks: number;
  /** Average ranked sets per week in practice weeks. */
  withPractice: number;
  /** Average ranked sets per week in ranked-only weeks. */
  withoutPractice: number;
  /** withPractice − withoutPractice, rounded to one decimal. */
  deltaSets: number;
}

/**
 * Compare how many ranked sets were logged in Monday–Sunday weeks that also
 * had drill results against weeks that had ranked sets only. Returns null
 * until there are at least two weeks of each kind inside the window.
 *
 * This is a hint from the player's own log, not evidence of cause: more or
 * fewer sets in a week can have any number of reasons.
 */
export function practiceOutcomeHint(state: PersistedState, now: Date, weeks = 8): PracticeOutcomeHint | null {
  const windowStarts = new Set<string>();
  for (let i = 0; i < weeks; i += 1) {
    windowStarts.add(localDateKey(startOfWeek(addDays(now, -7 * i))));
  }
  const weekOf = (iso: string): string | null => {
    const start = localDateKey(startOfWeek(new Date(iso)));
    return windowStarts.has(start) ? start : null;
  };

  const drillsByWeek = new Map<string, number>();
  const setsByWeek = new Map<string, number>();
  for (const r of allResults(state.sessions)) {
    const week = weekOf(r.at);
    if (week) drillsByWeek.set(week, (drillsByWeek.get(week) ?? 0) + 1);
  }
  for (const set of state.rankedSets) {
    const week = weekOf(set.playedAt);
    if (week) setsByWeek.set(week, (setsByWeek.get(week) ?? 0) + 1);
  }

  let practiceWeeks = 0;
  let otherWeeks = 0;
  let practiceSets = 0;
  let otherSets = 0;
  for (const week of windowStarts) {
    const drills = drillsByWeek.get(week) ?? 0;
    const sets = setsByWeek.get(week) ?? 0;
    if (drills > 0) {
      practiceWeeks += 1;
      practiceSets += sets;
    } else if (sets > 0) {
      otherWeeks += 1;
      otherSets += sets;
    }
  }
  if (practiceWeeks < 2 || otherWeeks < 2) return null;

  const withPractice = round1(practiceSets / practiceWeeks);
  const withoutPractice = round1(otherSets / otherWeeks);
  return {
    weeksCompared: practiceWeeks + otherWeeks,
    practiceWeeks,
    otherWeeks,
    withPractice,
    withoutPractice,
    deltaSets: round1(withPractice - withoutPractice),
  };
}

/* ------------------------------------------------------------------ */
/* Review notes → next-block drill suggestions                         */
/* ------------------------------------------------------------------ */

export type SuggestionSource = 'next-action' | 'mistake-marker';

export interface PracticeSuggestion {
  noteId: string;
  noteTitle: string;
  /** The player's own next action or mistake marker text. */
  text: string;
  source: SuggestionSource;
  dimension: Dimension;
  drill: Drill;
}

const MAX_SUGGESTIONS = 3;
const SUGGESTION_WINDOW_DAYS = 30;

const MARKER_DIMENSION: Partial<Record<MarkerTag, Dimension>> = {
  recovery: 'recovery',
  neutral: 'neutral',
  decision: 'composure',
};

/**
 * Turn recent replay notes into drill suggestions — the review-to-train loop
 * as a suggestion only. The area comes from the note's own tags (or a
 * recovery / neutral / decision marker when the note has no tags), the text is
 * the player's next action or a "mistake" marker they wrote, and the drill is
 * the first tier-1 drill for that area (lower tiers first). Nothing is logged
 * or opened until the player presses the suggestion's button.
 */
export function practiceSuggestions(state: PersistedState, drills: readonly Drill[], now: Date): PracticeSuggestion[] {
  const sinceKey = localDateKey(addDays(now, -SUGGESTION_WINDOW_DAYS));
  const ordered = [...state.replayNotes]
    .filter((note) => localKey(note.updatedAt) >= sinceKey)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const out: PracticeSuggestion[] = [];
  const usedDrills = new Set<string>();
  for (const note of ordered) {
    const dimension: Dimension | null =
      note.tags[0] ?? note.markers.map((m) => MARKER_DIMENSION[m.tag]).find((d) => d !== undefined) ?? null;
    if (!dimension) continue;

    const nextAction = note.nextAction.trim();
    const mistake = note.markers.find((m) => m.tag === 'mistake' && m.text.trim() !== '');
    let text: string;
    let source: SuggestionSource;
    if (nextAction) {
      text = nextAction;
      source = 'next-action';
    } else if (mistake) {
      text = mistake.text.trim();
      source = 'mistake-marker';
    } else {
      continue;
    }

    const pool = drills.filter((d) => d.dimension === dimension);
    const drill = pool.find((d) => d.tier === 1) ?? pool.find((d) => d.tier === 2) ?? pool[0];
    if (!drill || usedDrills.has(drill.id)) continue;

    usedDrills.add(drill.id);
    out.push({ noteId: note.id, noteTitle: note.title, text, source, dimension, drill });
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Difficulty-ramp suggestion from the last 14 days (R09)              */
/* ------------------------------------------------------------------ */

export interface RampSuggestion {
  kind: 'step-up' | 'ease-back' | 'restart';
  title: string;
  detail: string;
}

/**
 * A suggestion based on the player's own last 14 days of drill results: pass
 * rate and how much was logged in the last 7 days compared with the 7 before.
 * It never edits the plan and never opens a drill — the player chooses.
 */
export function rampSuggestion(state: PersistedState, now: Date): RampSuggestion | null {
  const results = allResults(state.sessions);
  const keys = lastDayKeys(now, 14);
  const last7 = new Set(keys.slice(7));
  const prev7 = new Set(keys.slice(0, 7));
  const recent = results.filter((r) => last7.has(localKey(r.at)));
  const earlier = results.filter((r) => prev7.has(localKey(r.at)));

  if (recent.length === 0) {
    if (earlier.length === 0) return null;
    return {
      kind: 'restart',
      title: 'Start again with one short block',
      detail: `Nothing has been logged in the last 7 days (${earlier.length} ${earlier.length === 1 ? 'result' : 'results'} the week before). One tier-1 drill is enough to restart.`,
    };
  }
  const rate = recent.filter((r) => r.passed).length / recent.length;
  if (recent.length >= 3 && rate <= 0.45) {
    return {
      kind: 'ease-back',
      title: 'Consider dropping a tier for a while',
      detail: `${recent.filter((r) => r.passed).length} of ${recent.length} recent drill results passed. Repeating an easier tier until it feels clean is a fair choice.`,
    };
  }
  if (recent.length >= 3 && rate >= 0.8) {
    return {
      kind: 'step-up',
      title: 'Consider trying a harder tier',
      detail: `${recent.filter((r) => r.passed).length} of ${recent.length} recent drill results passed. A tier-2 or tier-3 drill could be the next step if you want one.`,
    };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Review streak (R26)                                                 */
/* ------------------------------------------------------------------ */

export interface ReviewStreak {
  /** Consecutive Monday–Sunday weeks with at least one replay note. */
  weeks: number;
  /** True when the current week already has a note. */
  thisWeek: boolean;
}

/** Weeks with at least one replay note, counted back from the current (or last) week. */
export function reviewStreak(state: PersistedState, now: Date): ReviewStreak {
  const weeksWithNotes = new Set(state.replayNotes.map((n) => localDateKey(startOfWeek(new Date(n.createdAt)))));
  const thisWeekKey = localDateKey(startOfWeek(now));
  const thisWeek = weeksWithNotes.has(thisWeekKey);
  let cursor = thisWeek ? startOfWeek(now) : startOfWeek(addDays(now, -7));
  let weeks = 0;
  while (weeksWithNotes.has(localDateKey(cursor))) {
    weeks += 1;
    cursor = addDays(cursor, -7);
  }
  return { weeks, thisWeek };
}

/* ------------------------------------------------------------------ */
/* Weekly digest card data (R44, R50)                                  */
/* ------------------------------------------------------------------ */

export interface DigestTotals {
  sessions: number;
  minutes: number;
  drills: number;
  rankedSets: number;
  notes: number;
  activeDays: number;
}

function totalsForDays(days: readonly DayActivity[]): DigestTotals {
  return {
    sessions: days.reduce((n, d) => n + d.sessions, 0),
    minutes: days.reduce((n, d) => n + d.minutes, 0),
    drills: days.reduce((n, d) => n + d.drills, 0),
    rankedSets: days.reduce((n, d) => n + d.rankedSets, 0),
    notes: days.reduce((n, d) => n + d.notes, 0),
    activeDays: days.filter((d) => d.active).length,
  };
}

export interface WeeklyDigest {
  current: DigestTotals;
  previous: DigestTotals;
  /** current − previous for each headline number. */
  delta: { minutes: number; sessions: number; activeDays: number };
}

/** Rolling 7-day digest from local logs, compared with the 7 days before it. */
export function weeklyDigest(state: PersistedState, now: Date, minutesByDrill?: Readonly<Record<string, number>>): WeeklyDigest {
  const activity = new Map(activityByDay(state, minutesByDrill).map((d) => [d.date, d]));
  const keys = lastDayKeys(now, 14);
  const daysFor = (list: string[]) => list.map((k) => activity.get(k)).filter((d): d is DayActivity => d !== undefined);
  const current = totalsForDays(daysFor(keys.slice(7)));
  const previous = totalsForDays(daysFor(keys.slice(0, 7)));
  return {
    current,
    previous,
    delta: {
      minutes: current.minutes - previous.minutes,
      sessions: current.sessions - previous.sessions,
      activeDays: current.activeDays - previous.activeDays,
    },
  };
}

export interface RestWeekSummary {
  /** Local date key of the last day with any activity, or null when nothing was ever logged. */
  lastActiveDate: string | null;
  message: string;
}

/**
 * "Rest week" gentle summary (R50): returned only when the last 7 days have no
 * activity at all. A quiet week is described, never scolded, and nothing is reset.
 */
export function restWeekSummary(state: PersistedState, now: Date): RestWeekSummary | null {
  const activity = activityByDay(state);
  const keys = new Set(lastDayKeys(now, 7));
  if (activity.some((d) => d.active && keys.has(d.date))) return null;
  const active = activity.filter((d) => d.active).map((d) => d.date).sort();
  const lastActiveDate = active.length > 0 ? active[active.length - 1]! : null;
  const daysOff = (() => {
    if (!lastActiveDate) return null;
    const last = new Date(`${lastActiveDate}T12:00:00`);
    return Math.max(0, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime() - last.getTime()) / 86_400_000));
  })();
  const message =
    daysOff === null
      ? 'No activity has been logged yet. When you are ready, one short tier-1 block is an easy way to begin.'
      : `It has been ${daysOff} ${daysOff === 1 ? 'day' : 'days'} since the last logged activity. A rest week is fine; your logs are kept.`;
  return { lastActiveDate, message };
}

/* ------------------------------------------------------------------ */
/* Compare two weeks side by side (R43)                                */
/* ------------------------------------------------------------------ */

export interface WeekStats extends DigestTotals {
  /** Monday–Sunday week start key. */
  startKey: string;
  wins: number;
  losses: number;
}

export interface WeekComparison {
  current: WeekStats;
  previous: WeekStats;
}

/** Monday–Sunday this week and last week from local logs, for the side-by-side comparison. */
export function compareWeeks(state: PersistedState, now: Date, minutesByDrill?: Readonly<Record<string, number>>): WeekComparison {
  const activity = activityByDay(state, minutesByDrill);
  const weekStats = (start: Date): WeekStats => {
    const keys = new Set<string>();
    for (let i = 0; i < 7; i += 1) keys.add(localDateKey(addDays(start, i)));
    const days = activity.filter((d) => keys.has(d.date));
    const wins = days.reduce((n, d) => n + d.wins, 0);
    const losses = days.reduce((n, d) => n + d.rankedSets - d.wins, 0);
    return { ...totalsForDays(days), startKey: localDateKey(start), wins, losses };
  };
  const thisStart = startOfWeek(now);
  return { current: weekStats(thisStart), previous: weekStats(addDays(thisStart, -7)) };
}

/* ------------------------------------------------------------------ */
/* Per-area daily trend points for small multiples (R41)               */
/* ------------------------------------------------------------------ */

export interface TrendPoint {
  date: string;
  /** Average self-rated quality on that day, or null when nothing was logged for the area. */
  avg: number | null;
  count: number;
}

/** Daily average quality per area over the last `days` days, oldest first. */
export function dimensionTrendSeries(state: PersistedState, dimension: Dimension, now: Date, days = 14): TrendPoint[] {
  const keys = lastDayKeys(now, days);
  const buckets = new Map<string, number[]>();
  for (const r of allResults(state.sessions)) {
    if (r.dimension !== dimension) continue;
    const key = localKey(r.at);
    const list = buckets.get(key) ?? [];
    list.push(r.quality);
    buckets.set(key, list);
  }
  return keys.map((date) => {
    const list = buckets.get(date) ?? [];
    return { date, avg: list.length > 0 ? round1(list.reduce((a, b) => a + b, 0) / list.length) : null, count: list.length };
  });
}

/** Every dimension with its trend points, for the small-multiples grid. */
export function allDimensionTrends(state: PersistedState, now: Date, days = 14): { dimension: Dimension; label: string; points: TrendPoint[] }[] {
  return DIMENSIONS.map((dimension) => ({
    dimension,
    label: DIMENSION_LABELS[dimension],
    points: dimensionTrendSeries(state, dimension, now, days),
  }));
}
