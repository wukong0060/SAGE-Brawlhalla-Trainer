import { describe, expect, it } from 'vitest';
import {
  activityByDay,
  currentStreak,
  dimensionAverages,
  dimensionTrend,
  lastDayKeys,
  longestStreak,
  milestones,
  weeklySummary,
  type PersistedState,
  type RankedSet,
  type ReplayNote,
} from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

function note(id: string, day: number): ReplayNote {
  return {
    id,
    title: 'Note',
    createdAt: at(day, 20).toISOString(),
    updatedAt: at(day, 20).toISOString(),
    legendId: null,
    mode: 'casual',
    outcome: 'loss',
    replayFileName: '',
    tags: [],
    summary: 's',
    markers: [],
    nextAction: '',
    linkedSetId: null,
  };
}

function rankedSet(id: string, day: number, outcome: 'win' | 'loss'): RankedSet {
  return {
    id,
    sessionId: 's',
    playedAt: at(day, 15).toISOString(),
    result: outcome,
    legendId: null,
    opponentLegendId: null,
    opponentTag: '',
    scoreLine: '',
    tilt: 3,
    note: '',
  };
}

const busy: PersistedState = {
  ...withResults(baseState(), [
    result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(22, 9), quality: 4 }),
    result({ id: 'r2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(22, 9, 20), quality: 5 }),
    result({ id: 'r3', drillId: 'rc-plan-before', dimension: 'recovery', at: at(24, 9), quality: 3 }),
  ]),
  rankedSets: [rankedSet('s1', 22, 'win')],
  replayNotes: [note('n1', 23)],
};

describe('activityByDay', () => {
  it('aggregates drills, minutes, ranked sets and notes per local day', () => {
    const days = activityByDay(busy, { 'mv-dash-lines': 6, 'mv-soft-landings': 5 });
    expect(days.map((d) => d.date)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
    expect(days[0]).toMatchObject({ sessions: 2, drills: 2, passed: 2, minutes: 11, rankedSets: 1, wins: 1, notes: 0, active: true });
    expect(days[1]).toMatchObject({ drills: 0, rankedSets: 0, notes: 1, active: true });
    expect(days[2]).toMatchObject({ sessions: 1, drills: 1, passed: 1, minutes: 0, active: true });
    expect(activityByDay(baseState())).toEqual([]);
  });
});

describe('streaks', () => {
  const days = activityByDay(busy);
  it('counts consecutive active days ending today', () => {
    expect(currentStreak(days, at(24, 18))).toBe(3);
  });
  it('keeps the streak alive on a day with no activity yet, counting from yesterday', () => {
    expect(currentStreak(days, at(25, 8))).toBe(3);
  });
  it('returns zero once a full day has been missed', () => {
    expect(currentStreak(days, at(26, 8))).toBe(0);
  });
  it('finds the longest run', () => {
    expect(longestStreak(days)).toBe(3);
    expect(longestStreak([...days, { ...days[0]!, date: '2026-12-10' }])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });
});

describe('weeklySummary', () => {
  it('summarises the rolling seven days', () => {
    const summary = weeklySummary(busy, at(24, 18), { 'mv-dash-lines': 6, 'mv-soft-landings': 5 });
    expect(summary).toMatchObject({
      sessions: 3,
      drills: 3,
      passed: 3,
      minutes: 11,
      rankedSets: 1,
      wins: 1,
      losses: 0,
      notes: 1,
      activeDays: 3,
      streak: 3,
      weeklyTarget: 3,
    });
  });

  it('drops activity older than seven days and uses the profile target', () => {
    const state: PersistedState = {
      ...busy,
      profile: { ...baseState().profile!, id: 'p', tag: 'T', platform: '', region: '', controls: '', legendIds: [], goal: 'all-rounder', weeklySessionTarget: 5, createdAt: at(1).toISOString(), onboardedAt: at(1).toISOString() },
    };
    const summary = weeklySummary(state, at(40, 18));
    expect(summary.sessions).toBe(0);
    expect(summary.weeklyTarget).toBe(5);
    expect(lastDayKeys(at(24), 3)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
  });
});

describe('dimension averages and trends', () => {
  it('averages self-rated quality per dimension over 14 days', () => {
    const state = withResults(baseState(), [
      result({ id: '1', drillId: 'a', dimension: 'movement', at: at(22), quality: 4 }),
      result({ id: '2', drillId: 'a', dimension: 'movement', at: at(23), quality: 2 }),
      result({ id: '3', drillId: 'b', dimension: 'recovery', at: at(24), quality: 5 }),
      result({ id: '4', drillId: 'c', dimension: 'neutral', at: at(1), quality: 1 }),
    ]);
    const averages = dimensionAverages(state, NOW, 14);
    expect(averages.movement).toBe(3);
    expect(averages.recovery).toBe(5);
    expect(averages.neutral).toBeNull();
    expect(averages.composure).toBeNull();
  });

  it('compares the last 14 days with the 14 before', () => {
    const state = withResults(baseState(), [
      result({ id: '1', drillId: 'a', dimension: 'movement', at: at(2), quality: 2 }),
      result({ id: '2', drillId: 'a', dimension: 'movement', at: at(4), quality: 2 }),
      result({ id: '3', drillId: 'a', dimension: 'movement', at: at(21), quality: 4 }),
      result({ id: '4', drillId: 'a', dimension: 'movement', at: at(23), quality: 5 }),
    ]);
    expect(dimensionTrend(state, 'movement', NOW, 14)).toEqual({ current: 4.5, previous: 2, delta: 2.5, currentCount: 2, previousCount: 2 });
    expect(dimensionTrend(state, 'review', NOW, 14)).toEqual({ current: null, previous: null, delta: null, currentCount: 0, previousCount: 0 });
  });
});

describe('milestones', () => {
  it('starts with nothing earned', () => {
    const list = milestones(baseState());
    expect(list.length).toBeGreaterThanOrEqual(6);
    expect(list.every((m) => m.earned === false)).toBe(true);
  });

  it('earns milestones from logged work', () => {
    const state: PersistedState = {
      ...withResults(baseState(), [result({ id: '1', drillId: 'a', dimension: 'movement', at: at(24), quality: 4 })]),
      replayNotes: [note('n1', 20), note('n2', 21), note('n3', 22), note('n4', 23), note('n5', 24)],
      rankedSets: [rankedSet('s1', 24, 'win')],
    };
    const earned = Object.fromEntries(milestones(state).map((m) => [m.id, m.earned]));
    expect(earned['first-session']).toBe(true);
    expect(earned['five-sessions']).toBe(false);
    expect(earned['first-note']).toBe(true);
    expect(earned['five-notes']).toBe(true);
    expect(earned['first-ranked']).toBe(true);
    expect(earned['streak-7']).toBe(false);
  });
});
