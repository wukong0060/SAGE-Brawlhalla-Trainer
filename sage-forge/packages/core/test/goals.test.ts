import { describe, expect, it } from 'vitest';
import {
  GOAL_TARGET_LIMITS,
  buildTrainingGoal,
  daysUntil,
  goalProgress,
  goalTitle,
  migrateState,
  sortTrainingGoals,
  summariseGoals,
  validateTrainingGoal,
  type Assessment,
  type BrawlhallaSync,
  type Dimension,
  type PersistedState,
  type RankedSet,
  type ReplayNote,
  type TrainingGoal,
  type TrainingGoalDraft,
} from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

const ZERO_SCORES: Record<Dimension, number> = {
  movement: 3,
  recovery: 3,
  neutral: 3,
  composure: 3,
  review: 3,
  consistency: 3,
};

function assessment(id: string, day: number, scores: Partial<Record<Dimension, number>> = {}): Assessment {
  return {
    id,
    takenAt: at(day, 9).toISOString(),
    answers: {},
    scores: { ...ZERO_SCORES, ...scores },
    priority: 'movement',
    runnerUp: 'recovery',
    order: ['movement', 'recovery', 'neutral', 'composure', 'review', 'consistency'],
    focusNote: 'f',
  };
}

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

function rankedSet(id: string, day: number): RankedSet {
  return {
    id,
    sessionId: 's',
    playedAt: at(day, 15).toISOString(),
    result: 'win',
    legendId: null,
    opponentLegendId: null,
    opponentTag: '',
    scoreLine: '',
    tilt: 3,
    note: '',
  };
}

function sync(id: string, day: number, rating: number | null): BrawlhallaSync {
  return {
    id,
    at: at(day, 12).toISOString(),
    snapshot: {
      brawlhallaId: 1,
      name: 'Tester',
      mode: 'ranked_1v1',
      games: 10,
      wins: 5,
      rating,
      peakRating: rating,
      tier: null,
      region: null,
      globalRank: null,
      level: null,
      legends: [],
    },
  };
}

function draft(over: Partial<TrainingGoalDraft> = {}): TrainingGoalDraft {
  return { metric: 'sessions-week', target: 3, dimension: null, deadline: null, ...over };
}

function goal(over: Partial<TrainingGoal> = {}): TrainingGoal {
  return {
    id: 'g1',
    metric: 'sessions-week',
    target: 3,
    dimension: null,
    deadline: null,
    createdAt: NOW.toISOString(),
    ...over,
  };
}

/** Two drills inside the current week (Mon 21, Thu 24) and one in the previous week (Sun 20). */
const busy: PersistedState = {
  ...withResults(baseState(), [
    result({ id: 'r-sun', drillId: 'mv-dash-lines', dimension: 'movement', at: at(20, 9), quality: 4 }),
    result({ id: 'r-mon', drillId: 'mv-dash-lines', dimension: 'movement', at: at(21, 9), quality: 4 }),
    result({ id: 'r-thu', drillId: 'rc-plan-before', dimension: 'recovery', at: at(24, 9), quality: 3 }),
  ]),
  rankedSets: [rankedSet('s-sun', 20), rankedSet('s-thu', 24)],
  replayNotes: [note('n-sun', 20), note('n-mon', 21)],
};
const MINUTES = { 'mv-dash-lines': 6, 'rc-plan-before': 5 };

describe('goal drafts', () => {
  it('accepts a sensible draft for every metric', () => {
    expect(validateTrainingGoal(draft())).toBeNull();
    expect(validateTrainingGoal(draft({ metric: 'minutes-week', target: 120 }))).toBeNull();
    expect(validateTrainingGoal(draft({ metric: 'drills-week', target: 12 }))).toBeNull();
    expect(validateTrainingGoal(draft({ metric: 'ranked-sets-week', target: 20 }))).toBeNull();
    expect(validateTrainingGoal(draft({ metric: 'reviews-week', target: 3 }))).toBeNull();
    expect(validateTrainingGoal(draft({ metric: 'dimension', target: 3.5, dimension: 'recovery' }))).toBeNull();
    expect(validateTrainingGoal(draft({ metric: 'elo', target: 1680 }))).toBeNull();
    expect(validateTrainingGoal(draft({ deadline: '2027-01-15' }))).toBeNull();
    expect(validateTrainingGoal(draft({ deadline: '' }))).toBeNull();
  });

  it('rejects out-of-range, off-step and malformed drafts with a readable reason', () => {
    expect(validateTrainingGoal(draft({ target: 0 }))).toMatch(/between 1 and 21/);
    expect(validateTrainingGoal(draft({ target: 30 }))).toMatch(/between 1 and 21/);
    expect(validateTrainingGoal(draft({ target: Number.NaN }))).toMatch(/target number/);
    expect(validateTrainingGoal(draft({ metric: 'minutes-week', target: 5 }))).toMatch(/between 10 and 1260 in steps of 10/);
    expect(validateTrainingGoal(draft({ metric: 'minutes-week', target: 15 }))).toMatch(/steps of 10/);
    expect(validateTrainingGoal(draft({ metric: 'elo', target: 50 }))).toMatch(/between 100 and 4000/);
    expect(validateTrainingGoal(draft({ metric: 'dimension', target: 6, dimension: 'movement' }))).toMatch(/between 1 and 5 in steps of 0\.5/);
    expect(validateTrainingGoal(draft({ metric: 'dimension', target: 3.3, dimension: 'movement' }))).toMatch(/steps of 0\.5/);
    expect(validateTrainingGoal(draft({ metric: 'dimension', target: 4, dimension: null }))).toMatch(/which area/);
    expect(validateTrainingGoal(draft({ deadline: '2026-02-30' }))).toMatch(/valid deadline/);
    expect(validateTrainingGoal(draft({ metric: 'nope' as TrainingGoalDraft['metric'] }))).toMatch(/what the goal/);
  });

  it('builds a stored goal, nulling fields the metric does not use and snapping to the step', () => {
    const ok = buildTrainingGoal(draft({ metric: 'minutes-week', target: 130, deadline: '2027-01-10' }), { id: 'g1', now: NOW });
    expect(ok).toEqual({
      id: 'g1',
      metric: 'minutes-week',
      target: 130,
      dimension: null,
      deadline: '2027-01-10',
      createdAt: NOW.toISOString(),
    });
    const area = buildTrainingGoal(draft({ metric: 'dimension', target: 4.5, dimension: 'neutral', deadline: '' }), { id: 'g2', now: NOW });
    expect(area.dimension).toBe('neutral');
    expect(area.deadline).toBeNull();
    expect(GOAL_TARGET_LIMITS.elo.max).toBe(4000);
  });

  it('refuses to build from an invalid draft', () => {
    expect(() => buildTrainingGoal(draft({ target: 99 }), { id: 'g', now: NOW })).toThrow(/between 1 and 21/);
  });

  it('writes plain-language titles', () => {
    expect(goalTitle(goal())).toBe('3 practice sessions this week');
    expect(goalTitle(goal({ metric: 'sessions-week', target: 1 }))).toBe('1 practice session this week');
    expect(goalTitle(goal({ metric: 'minutes-week', target: 90 }))).toBe('90 practice minutes this week');
    expect(goalTitle(goal({ metric: 'reviews-week', target: 1 }))).toBe('1 replay note this week');
    expect(goalTitle(goal({ metric: 'dimension', target: 3.5, dimension: 'recovery' }))).toBe('Check-in score of 3.5 in Recovery & stage');
    expect(goalTitle(goal({ metric: 'elo', target: 1680 }))).toBe('Reach a ranked rating of 1680');
  });
});

describe('weekly goal progress', () => {
  it('counts only the current Monday–Sunday week for sessions, drills and minutes', () => {
    const sessions = goalProgress(goal(), busy, NOW, MINUTES);
    expect(sessions).toMatchObject({ current: 2, target: 3, met: false, hasData: true, expired: false, daysLeft: null });
    expect(sessions.ratio).toBeCloseTo(2 / 3, 5);
    expect(sessions.detail).toBe('2 of 3 sessions so far this week');

    const drills = goalProgress(goal({ metric: 'drills-week', target: 2 }), busy, NOW, MINUTES);
    expect(drills).toMatchObject({ current: 2, met: true, ratio: 1 });
    expect(drills.detail).toBe('2 of 2 drills so far this week');

    const minutes = goalProgress(goal({ metric: 'minutes-week', target: 10 }), busy, NOW, MINUTES);
    expect(minutes.current).toBe(11); // 6 on Monday + 5 on Thursday; Sunday's drill is last week
    expect(minutes.met).toBe(true);
    expect(minutes.detail).toBe('11 of 10 minutes this week — target passed');
  });

  it('counts ranked sets and replay notes in the same week', () => {
    const sets = goalProgress(goal({ metric: 'ranked-sets-week', target: 1 }), busy, NOW);
    expect(sets).toMatchObject({ current: 1, met: true });
    expect(sets.detail).toBe('1 of 1 ranked set so far this week');

    const notes = goalProgress(goal({ metric: 'reviews-week', target: 2 }), busy, NOW);
    expect(notes).toMatchObject({ current: 1, met: false });
    expect(notes.ratio).toBe(0.5);
    expect(notes.detail).toBe('1 of 2 replay notes so far this week');
  });

  it('resets on Monday: Sunday evening the same activity no longer counts towards the new week', () => {
    const sunday = at(27, 20);
    const minutes = goalProgress(goal({ metric: 'minutes-week', target: 30 }), busy, sunday, MINUTES);
    expect(minutes.current).toBe(11);
    const monday = at(28, 8);
    const nextWeek = goalProgress(goal({ metric: 'minutes-week', target: 30 }), busy, monday, MINUTES);
    expect(nextWeek.current).toBe(0);
    expect(nextWeek.met).toBe(false);
  });
});

describe('check-in and rating goals', () => {
  it('reads the latest check-in score for an area and says so when there is no check-in', () => {
    const g = goal({ metric: 'dimension', target: 3.5, dimension: 'recovery' });
    const none = goalProgress(g, baseState(), NOW);
    expect(none).toMatchObject({ current: 0, met: false, hasData: false, ratio: 0 });
    expect(none.detail).toMatch(/No check-in yet/);

    const state: PersistedState = {
      ...baseState(),
      assessments: [assessment('a1', 20, { recovery: 4.5 }), assessment('a2', 24, { recovery: 3 })],
    };
    const earlier = goalProgress({ ...g, target: 4.5 }, state, NOW);
    expect(earlier).toMatchObject({ current: 3, hasData: true, met: false });
    expect(earlier.detail).toBe('Latest check-in: 3/5');
    // 3.5 is not met by the latest check-in (3), but 3.0 is.
    expect(goalProgress(g, state, NOW).met).toBe(false);
    expect(goalProgress({ ...g, target: 3 }, state, NOW).met).toBe(true);
  });

  it('reads the latest synced rating and ignores snapshots without a rating', () => {
    const g = goal({ metric: 'elo', target: 1600 });
    const none = goalProgress(g, baseState(), NOW);
    expect(none).toMatchObject({ current: 0, met: false, hasData: false });
    expect(none.detail).toMatch(/No synced rating yet/);

    const state: PersistedState = {
      ...baseState(),
      statsSyncs: [sync('b1', 20, 1550), sync('b2', 23, 1650), sync('b3', 24, null)],
    };
    const p = goalProgress(g, state, NOW);
    expect(p).toMatchObject({ current: 1650, hasData: true, met: true, ratio: 1 });
    expect(p.detail).toBe('Latest synced rating: 1650');
    expect(goalProgress({ ...g, target: 1700 }, state, NOW).met).toBe(false);
  });
});

describe('deadlines', () => {
  it('counts whole days to a deadline across month and year boundaries', () => {
    expect(daysUntil('2026-12-24', NOW)).toBe(0);
    expect(daysUntil('2026-12-26', NOW)).toBe(2);
    expect(daysUntil('2026-12-20', NOW)).toBe(-4);
    expect(daysUntil('2027-01-02', NOW)).toBe(9);
  });

  it('marks a goal expired only once its deadline day has passed, and never for goals without one', () => {
    const met = goalProgress(goal({ deadline: '2026-12-24' }), busy, NOW);
    expect(met.daysLeft).toBe(0);
    expect(met.expired).toBe(false);

    const missed = goalProgress(goal({ target: 5, deadline: '2026-12-23' }), busy, NOW);
    expect(missed.daysLeft).toBe(-1);
    expect(missed.expired).toBe(true);
    expect(missed.met).toBe(false);

    // Still met even though the deadline is in the past — the target was reached.
    const metLate = goalProgress(goal({ metric: 'drills-week', target: 2, deadline: '2026-12-23' }), busy, NOW, MINUTES);
    expect(metLate.met).toBe(true);
    expect(metLate.expired).toBe(true);
  });
});

describe('goal lists', () => {
  it('sorts oldest first and summarises met, missed and open goals', () => {
    const list: TrainingGoal[] = [
      goal({ id: 'g3', createdAt: at(23).toISOString(), metric: 'drills-week', target: 2 }),
      goal({ id: 'g1', createdAt: at(21).toISOString(), metric: 'drills-week', target: 2 }),
      goal({ id: 'g2', createdAt: at(22).toISOString(), target: 5, deadline: '2026-12-22' }),
    ];
    expect(sortTrainingGoals(list).map((g) => g.id)).toEqual(['g1', 'g2', 'g3']);
    const summary = summariseGoals(list, busy, NOW, MINUTES);
    // g1 and g3 both read 2 of 2 drills → met; g2 wants 5 sessions and its deadline passed → missed.
    expect(summary).toEqual({ total: 3, met: 2, missed: 1, open: 0 });
    expect(summariseGoals([], busy, NOW)).toEqual({ total: 0, met: 0, missed: 0, open: 0 });
  });
});

describe('goals in saved data', () => {
  it('gives state saved before goals existed an empty list without flagging damage', () => {
    const old = { ...baseState(NOW), schemaVersion: 3 } as Record<string, unknown>;
    delete old.goals;
    const result = migrateState(old, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.goals).toEqual([]);
    expect(result.repaired).toBe(false);
    expect(result.migrated).toBe(false);
  });

  it('repairs a goals value that is not a list', () => {
    const bad = { ...baseState(NOW), goals: 'soon' } as Record<string, unknown>;
    const result = migrateState(bad, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.goals).toEqual([]);
    expect(result.repaired).toBe(true);
  });
});
