import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STOPPING_RULE,
  openRankedSession,
  rankedRecord,
  rankedSetsByDay,
  rankedStatus,
  ruleTiming,
  sanitizeStoppingRule,
  type RankedSession,
  type RankedSet,
} from '../src/index';
import { at } from './helpers';

function session(partial: Partial<RankedSession> = {}): RankedSession {
  return {
    id: 's1',
    startedAt: at(24, 10).toISOString(),
    endedAt: null,
    mode: 'ranked-1v1',
    intention: '',
    rule: { maxSets: 4, maxConsecutiveLosses: 2, maxMinutes: 60 },
    endedReason: null,
    ...partial,
  };
}

function set(id: string, sessionId: string, minute: number, result: 'win' | 'loss', day = 24): RankedSet {
  return {
    id,
    sessionId,
    playedAt: at(day, 10, minute).toISOString(),
    result,
    legendId: null,
    opponentLegendId: null,
    opponentTag: '',
    scoreLine: '',
    tilt: 3,
    note: '',
  };
}

function sets(sessionId: string, results: Array<'win' | 'loss'>, startMinute = 5): RankedSet[] {
  return results.map((r, i) => set(`${sessionId}-${i}`, sessionId, startMinute + i * 4, r));
}

describe('rankedStatus', () => {
  it('fires the loss-streak rule after two consecutive losses', () => {
    const s = session();
    const status = rankedStatus(s, sets('s1', ['win', 'loss', 'loss']), at(24, 10, 30));
    expect(status).toMatchObject({ setsPlayed: 3, wins: 1, losses: 2, lossStreak: 2 });
    expect(status.shouldStop?.reason).toBe('loss-streak');
  });

  it('resets the loss streak on a win', () => {
    const status = rankedStatus(session(), sets('s1', ['loss', 'win', 'loss']), at(24, 10, 30));
    expect(status.lossStreak).toBe(1);
    expect(status.shouldStop).toBeNull();
  });

  it('fires max-sets before the other rules', () => {
    const status = rankedStatus(session(), sets('s1', ['win', 'win', 'loss', 'loss']), at(24, 10, 30));
    expect(status.shouldStop?.reason).toBe('max-sets');
  });

  it('fires max-minutes for an open session that has run too long', () => {
    const status = rankedStatus(session(), sets('s1', ['win']), at(24, 11, 5));
    expect(status.minutes).toBe(65);
    expect(status.shouldStop?.reason).toBe('max-minutes');
  });

  it('uses endedAt for a finished session and does not apply the minutes rule to it', () => {
    const s = session({ endedAt: at(24, 11, 0).toISOString(), endedReason: 'manual' });
    const status = rankedStatus(s, sets('s1', ['win', 'win']), at(24, 18));
    expect(status.minutes).toBe(60);
    expect(status.shouldStop).toBeNull();
  });

  it('ignores sets from other sessions', () => {
    const status = rankedStatus(session(), sets('other', ['loss', 'loss', 'loss']), at(24, 10, 30));
    expect(status.setsPlayed).toBe(0);
    expect(status.shouldStop).toBeNull();
  });
});

describe('ruleTiming', () => {
  it('detects a rule ignored in the same session', () => {
    const s = session({ endedAt: at(24, 10, 40).toISOString(), endedReason: 'manual' });
    const timing = ruleTiming(s, sets('s1', ['loss', 'loss', 'loss', 'win']));
    expect(timing).toEqual({ firedAtSet: 2, reason: 'loss-streak', setsPastRule: 2, ruleIgnored: true });
  });

  it('does not flag a player who stopped when the rule fired', () => {
    const s = session({ endedAt: at(24, 10, 20).toISOString(), endedReason: 'loss-streak' });
    const timing = ruleTiming(s, sets('s1', ['loss', 'loss']));
    expect(timing).toEqual({ firedAtSet: 2, reason: 'loss-streak', setsPastRule: 0, ruleIgnored: false });
  });

  it('does not flag a session where no rule fired', () => {
    const s = session({ endedAt: at(24, 10, 20).toISOString(), endedReason: 'manual' });
    expect(ruleTiming(s, sets('s1', ['win', 'loss', 'win']))).toEqual({ firedAtSet: null, reason: null, setsPastRule: 0, ruleIgnored: false });
    expect(ruleTiming(s, [])).toEqual({ firedAtSet: null, reason: null, setsPastRule: 0, ruleIgnored: false });
  });
});

describe('rankedRecord', () => {
  const sessions: RankedSession[] = [
    session({ id: 'a', startedAt: at(20, 10).toISOString(), endedAt: at(20, 10, 40).toISOString(), endedReason: 'manual', rule: { ...DEFAULT_STOPPING_RULE, maxMinutes: 180 } }),
    session({ id: 'b', startedAt: at(22, 10).toISOString(), endedAt: at(22, 10, 20).toISOString(), endedReason: 'manual', intention: 'Play slow', rule: { ...DEFAULT_STOPPING_RULE, maxMinutes: 180 } }),
  ];
  const rankedSets: RankedSet[] = [
    ...sets('a', ['win', 'loss', 'loss', 'loss', 'win']).map((s, i) => ({ ...s, playedAt: at(20, 10, 5 + i * 4).toISOString() })),
    set('b-0', 'b', 5, 'win', 22),
  ];

  it('aggregates the last 14 days', () => {
    const record = rankedRecord({ rankedSessions: sessions, rankedSets }, at(24, 18), 14);
    expect(record).toEqual({
      sets: 6,
      wins: 3,
      losses: 3,
      winRate: 0.5,
      afterLossRun: { sets: 2, winRate: 0.5 },
      withIntention: { sets: 1, winRate: 1 },
      ruleIgnoredSessions: 1,
      pastRule: { sets: 2, winRate: 0.5 },
    });
  });

  it('excludes sets older than the window', () => {
    // Two days before 22 Dec 12:00 → window opens 20 Dec 12:00: session b is in, session a is out.
    const record = rankedRecord({ rankedSessions: sessions, rankedSets }, at(22, 12), 2);
    expect(record.sets).toBe(1);
    expect(record.wins).toBe(1);
    expect(record.ruleIgnoredSessions).toBe(0);
    expect(record.afterLossRun).toEqual({ sets: 0, winRate: null });
  });

  it('returns null win rates when there is nothing to measure', () => {
    const record = rankedRecord({ rankedSessions: [], rankedSets: [] }, at(24, 18));
    expect(record).toMatchObject({ sets: 0, winRate: null, ruleIgnoredSessions: 0 });
    expect(record.afterLossRun.winRate).toBeNull();
    expect(record.withIntention.winRate).toBeNull();
    expect(record.pastRule.winRate).toBeNull();
  });
});

describe('ranked helpers', () => {
  it('sanitizes stopping-rule input', () => {
    expect(sanitizeStoppingRule(undefined)).toEqual(DEFAULT_STOPPING_RULE);
    expect(sanitizeStoppingRule({ maxSets: 0, maxConsecutiveLosses: 99, maxMinutes: 1 })).toEqual({ maxSets: 1, maxConsecutiveLosses: 10, maxMinutes: 10 });
    expect(sanitizeStoppingRule({ maxSets: 6.4 })).toMatchObject({ maxSets: 6, maxConsecutiveLosses: 2, maxMinutes: 75 });
  });

  it('finds the open ranked session', () => {
    const open = session({ id: 'open' });
    expect(openRankedSession([session({ id: 'closed', endedAt: at(24, 11).toISOString() }), open])?.id).toBe('open');
    expect(openRankedSession([])).toBeNull();
  });

  it('counts sets and wins per local day', () => {
    const map = rankedSetsByDay([set('1', 's', 5, 'win', 22), set('2', 's', 9, 'loss', 22), set('3', 's', 5, 'loss', 23)]);
    expect(map.get('2026-12-22')).toEqual({ sets: 2, wins: 1 });
    expect(map.get('2026-12-23')).toEqual({ sets: 1, wins: 0 });
  });
});
