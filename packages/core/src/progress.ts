import { allResults, drillsPassed, localKey } from './drills';
import { addDays, localDateKey, round1 } from './ids';
import {
  DIMENSIONS,
  type Dimension,
  type DrillResult,
  type PersistedState,
} from './types';

export interface DayActivity {
  date: string;
  sessions: number;
  drills: number;
  passed: number;
  minutes: number;
  rankedSets: number;
  wins: number;
  notes: number;
  /** A day counts as active when at least one drill, ranked set or review note was logged. */
  active: boolean;
}

function minutesOfResult(r: DrillResult, minutesByDrill: Readonly<Record<string, number>> | undefined): number {
  return minutesByDrill?.[r.drillId] ?? 0;
}

/** Per-day activity for every day that has any logged event, sorted ascending by date. */
export function activityByDay(
  state: PersistedState,
  minutesByDrill?: Readonly<Record<string, number>>,
): DayActivity[] {
  const map = new Map<string, DayActivity>();
  const get = (date: string): DayActivity => {
    let day = map.get(date);
    if (!day) {
      day = { date, sessions: 0, drills: 0, passed: 0, minutes: 0, rankedSets: 0, wins: 0, notes: 0, active: false };
      map.set(date, day);
    }
    return day;
  };

  for (const session of state.sessions) {
    const day = get(localKey(session.startedAt));
    day.sessions += 1;
    for (const r of session.results) {
      const d = get(localKey(r.at));
      d.drills += 1;
      if (r.passed) d.passed += 1;
      d.minutes += minutesOfResult(r, minutesByDrill);
    }
  }
  for (const set of state.rankedSets) {
    const d = get(localKey(set.playedAt));
    d.rankedSets += 1;
    if (set.result === 'win') d.wins += 1;
  }
  for (const note of state.replayNotes) {
    const d = get(localKey(note.createdAt));
    d.notes += 1;
  }
  for (const day of map.values()) {
    day.active = day.drills > 0 || day.rankedSets > 0 || day.notes > 0;
    day.minutes = Math.round(day.minutes);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Consecutive active days ending today (or yesterday, if today has no activity yet). */
export function currentStreak(days: readonly DayActivity[], now: Date): number {
  const active = new Set(days.filter((d) => d.active).map((d) => d.date));
  const today = localDateKey(now);
  const yesterday = localDateKey(addDays(now, -1));
  let cursor = active.has(today) ? now : active.has(yesterday) ? addDays(now, -1) : null;
  if (!cursor) return 0;
  let streak = 0;
  while (active.has(localDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(days: readonly DayActivity[]): number {
  const dates = [...new Set(days.filter((d) => d.active).map((d) => d.date))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const date of dates) {
    if (prev !== null && localDateKey(addDays(new Date(`${prev}T12:00:00`), 1)) === date) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = date;
  }
  return best;
}

/** Keys of the last `count` local days, oldest first, ending with today. */
export function lastDayKeys(now: Date, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) keys.push(localDateKey(addDays(now, -i)));
  return keys;
}

export interface WeeklySummary {
  sessions: number;
  drills: number;
  passed: number;
  minutes: number;
  rankedSets: number;
  wins: number;
  losses: number;
  notes: number;
  activeDays: number;
  streak: number;
  weeklyTarget: number;
}

/** Totals for the rolling 7 days ending today. */
export function weeklySummary(
  state: PersistedState,
  now: Date,
  minutesByDrill?: Readonly<Record<string, number>>,
): WeeklySummary {
  const keys = new Set(lastDayKeys(now, 7));
  const days = activityByDay(state, minutesByDrill).filter((d) => keys.has(d.date));
  const sum = (pick: (d: DayActivity) => number) => days.reduce((total, d) => total + pick(d), 0);
  return {
    sessions: sum((d) => d.sessions),
    drills: sum((d) => d.drills),
    passed: sum((d) => d.passed),
    minutes: sum((d) => d.minutes),
    rankedSets: sum((d) => d.rankedSets),
    wins: sum((d) => d.wins),
    losses: sum((d) => d.rankedSets - d.wins),
    notes: sum((d) => d.notes),
    activeDays: days.filter((d) => d.active).length,
    streak: currentStreak(activityByDay(state), now),
    weeklyTarget: state.profile?.weeklySessionTarget ?? 3,
  };
}

function averageQuality(results: readonly DrillResult[]): number | null {
  if (results.length === 0) return null;
  return round1(results.reduce((sum, r) => sum + r.quality, 0) / results.length);
}

export type DimensionAverages = Record<Dimension, number | null>;

/** Average self-rated quality per dimension over the last `days` days (inclusive of today). */
export function dimensionAverages(
  state: PersistedState,
  now: Date,
  days = 14,
): DimensionAverages {
  const since = addDays(now, -(days - 1));
  const sinceKey = localDateKey(since);
  const results = allResults(state.sessions).filter((r) => localKey(r.at) >= sinceKey);
  const out = {} as DimensionAverages;
  for (const dimension of DIMENSIONS) {
    out[dimension] = averageQuality(results.filter((r) => r.dimension === dimension));
  }
  return out;
}

export interface Trend {
  current: number | null;
  previous: number | null;
  delta: number | null;
  currentCount: number;
  previousCount: number;
}

/** Compare the last `days` days with the `days` before that for one dimension. */
export function dimensionTrend(
  state: PersistedState,
  dimension: Dimension,
  now: Date,
  days = 14,
): Trend {
  const results = allResults(state.sessions).filter((r) => r.dimension === dimension);
  const nowKey = localDateKey(now);
  const startCurrent = localDateKey(addDays(now, -(days - 1)));
  const startPrevious = localDateKey(addDays(now, -(2 * days - 1)));
  const day = (r: DrillResult) => localKey(r.at);
  const current = results.filter((r) => day(r) >= startCurrent && day(r) <= nowKey);
  const previous = results.filter((r) => day(r) >= startPrevious && day(r) < startCurrent);
  const c = averageQuality(current);
  const p = averageQuality(previous);
  return {
    current: c,
    previous: p,
    delta: c !== null && p !== null ? round1(c - p) : null,
    currentCount: current.length,
    previousCount: previous.length,
  };
}

export interface Milestone {
  id: string;
  label: string;
  detail: string;
  earned: boolean;
}

/** Milestones are derived from logged state; nothing here is stored separately. */
export function milestones(state: PersistedState): Milestone[] {
  const results = allResults(state.sessions);
  const sessions = state.sessions.length;
  const notes = state.replayNotes.length;
  const ranked = state.rankedSets.length;
  const passedDrills = drillsPassed(results);
  const best = longestStreak(activityByDay(state));

  const make = (id: string, label: string, detail: string, earned: boolean): Milestone => ({ id, label, detail, earned });
  return [
    make('first-session', 'First block logged', 'Complete one training block.', sessions >= 1),
    make('five-sessions', 'Five sessions', 'Log five training sessions.', sessions >= 5),
    make('twenty-sessions', 'Twenty sessions', 'Log twenty training sessions.', sessions >= 20),
    make('ten-drills', 'Ten drills passed', 'Pass ten different drills.', passedDrills >= 10),
    make('first-ranked', 'First ranked set logged', 'Log one ranked set.', ranked >= 1),
    make('first-note', 'First review note', 'Write one replay note.', notes >= 1),
    make('five-notes', 'Five review notes', 'Write five replay notes.', notes >= 5),
    make('ten-notes', 'Ten review notes', 'Write ten replay notes.', notes >= 10),
    make('first-event', 'First event debrief', 'Write up one tournament or event.', state.events.length >= 1),
    make('streak-7', 'Seven-day streak', 'Log something useful seven days in a row.', best >= 7),
  ];
}

/**
 * Colour-blind-safe direction cue for a numeric change (R76): ▲ for up,
 * ▼ for down, nothing for zero or no data. Always shown beside green/red colour.
 */
export function trendGlyph(delta: number | null): '▲' | '▼' | '' {
  if (delta === null || !Number.isFinite(delta) || delta === 0) return '';
  return delta > 0 ? '▲' : '▼';
}
