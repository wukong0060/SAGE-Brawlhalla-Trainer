import { describe, expect, it } from 'vitest';
import { BOT_TIERS, DRILLS } from '@sage-forge/content';
import {
  ASSESSMENT_ITEMS,
  buildInsights,
  scoreAssessment,
  type Assessment,
  type PersistedState,
  type RankedSession,
  type RankedSet,
  type ReplayNote,
} from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

const content = { drills: DRILLS, botTiers: BOT_TIERS };

function assessmentWith(overrides: Record<string, number>): Assessment {
  const answers: Record<string, number> = {};
  for (const item of ASSESSMENT_ITEMS) answers[item.id] = overrides[item.id] ?? 4;
  return scoreAssessment(answers, { id: 'a1', now: NOW });
}

function note(id: string, atDate: Date): ReplayNote {
  return {
    id,
    title: `Note ${id}`,
    createdAt: atDate.toISOString(),
    updatedAt: atDate.toISOString(),
    legendId: null,
    mode: 'ranked-1v1',
    outcome: 'loss',
    replayFileName: 'match.replay',
    tags: ['review'],
    summary: 'Summary',
    markers: [],
    nextAction: 'Next',
    linkedSetId: null,
  };
}

function rankedSession(id: string, day: number, intention = ''): RankedSession {
  return {
    id,
    startedAt: at(day, 10).toISOString(),
    endedAt: at(day, 11).toISOString(),
    mode: 'ranked-1v1',
    intention,
    rule: { maxSets: 8, maxConsecutiveLosses: 2, maxMinutes: 180 },
    endedReason: 'manual',
  };
}

function rankedSets(sessionId: string, day: number, results: Array<'win' | 'loss'>): RankedSet[] {
  return results.map((result, i) => ({
    id: `${sessionId}-${i}`,
    sessionId,
    playedAt: at(day, 10, 5 + i * 4).toISOString(),
    result,
    legendId: null,
    opponentLegendId: null,
    opponentTag: '',
    scoreLine: '',
    tilt: 3,
    note: '',
  }));
}

const ids = (state: PersistedState) => buildInsights(state, content, NOW).map((i) => i.id);

describe('buildInsights', () => {
  it('asks a brand-new player to log a first block, with an actionable drill', () => {
    const insights = buildInsights(baseState(), content, NOW);
    expect(insights[0]).toMatchObject({ id: 'start-block', tone: 'next', confidence: 'observed' });
    expect(insights[0]!.action?.drillId).toBe('cs-ten-minute-block');
    expect(insights[0]!.evidence.length).toBeGreaterThan(0);
  });

  it('points at the assessment focus area when it has no work this week', () => {
    const state = withResults(
      { ...baseState(), assessments: [assessmentWith({ r1: 1, r2: 1 })] },
      [result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 4 })],
    );
    const insights = buildInsights(state, content, NOW);
    const focus = insights.find((i) => i.id === 'untrained-focus');
    expect(focus).toBeDefined();
    expect(focus!.title).toContain('Recovery');
    expect(focus!.action?.drillId).toBe('rc-plan-before');
    expect(focus!.evidence[0]!.kind).toBe('assessment');
  });

  it('flags ranked sessions played past the stopping rule (observed)', () => {
    const state: PersistedState = {
      ...baseState(),
      rankedSessions: [rankedSession('s1', 20, 'Play slow')],
      rankedSets: rankedSets('s1', 20, ['loss', 'loss', 'loss']),
    };
    const insight = buildInsights(state, content, NOW).find((i) => i.id === 'rule-ignored');
    expect(insight).toMatchObject({ tone: 'watch', confidence: 'observed' });
    expect(insight!.body).toContain('1 extra set');
    expect(insight!.evidence[0]!.id).toBe('s1');
  });

  it('does not flag a player who stopped when the rule fired', () => {
    const state: PersistedState = {
      ...baseState(),
      rankedSessions: [{ ...rankedSession('s1', 20, 'Play slow'), endedReason: 'loss-streak' }],
      rankedSets: rankedSets('s1', 20, ['loss', 'loss']),
    };
    expect(ids(state)).not.toContain('rule-ignored');
  });

  it('flags a tilt window after two-loss runs (inferred)', () => {
    const state: PersistedState = {
      ...baseState(),
      rankedSessions: [rankedSession('s1', 20, 'Play slow')],
      rankedSets: rankedSets('s1', 20, ['loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss']),
    };
    const insight = buildInsights(state, content, NOW).find((i) => i.id === 'tilt-window');
    expect(insight).toMatchObject({ tone: 'watch', confidence: 'inferred' });
    expect(insight!.body).toContain('6 sets');
  });

  it('reports a self-rated upward trend with both averages', () => {
    const state = withResults(baseState(), [
      result({ id: 'p1', drillId: 'mv-soft-landings', dimension: 'movement', at: at(2), quality: 2 }),
      result({ id: 'p2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(3), quality: 2 }),
      result({ id: 'p3', drillId: 'mv-soft-landings', dimension: 'movement', at: at(4), quality: 2 }),
      result({ id: 'c1', drillId: 'mv-soft-landings', dimension: 'movement', at: at(21), quality: 4 }),
      result({ id: 'c2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(22), quality: 4 }),
      result({ id: 'c3', drillId: 'mv-soft-landings', dimension: 'movement', at: at(23), quality: 4 }),
    ]);
    const insight = buildInsights(state, content, NOW).find((i) => i.id === 'trend-up-movement');
    expect(insight).toMatchObject({ tone: 'strength', confidence: 'reported' });
    expect(insight!.body).toContain('from 2/5 to 4/5');
  });

  it('does not claim a trend from too few results', () => {
    const state = withResults(baseState(), [
      result({ id: 'p1', drillId: 'd', dimension: 'movement', at: at(2), quality: 2 }),
      result({ id: 'c1', drillId: 'd', dimension: 'movement', at: at(23), quality: 5 }),
    ]);
    expect(ids(state).some((id) => id.startsWith('trend-'))).toBe(false);
  });

  it('nudges a player who practises but never writes notes', () => {
    const state = withResults(baseState(), [
      result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 4 }),
      result({ id: 'r2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(24, 9), quality: 4 }),
    ]);
    const insight = buildInsights(state, content, NOW).find((i) => i.id === 'review-empty');
    expect(insight).toMatchObject({ tone: 'next', confidence: 'observed' });
    expect(insight!.action?.drillId).toBe('rv-note-three');
  });

  it('recognises a holding review habit', () => {
    const state: PersistedState = { ...baseState(), replayNotes: [note('n1', at(18)), note('n2', at(20)), note('n3', at(22))] };
    expect(buildInsights(state, content, NOW).find((i) => i.id === 'review-strong')).toMatchObject({ tone: 'strength' });
  });

  it('notes ranked sessions logged without an intention', () => {
    const state: PersistedState = {
      ...baseState(),
      rankedSessions: [rankedSession('s1', 20), rankedSession('s2', 22)],
      rankedSets: [...rankedSets('s1', 20, ['win', 'win']), ...rankedSets('s2', 22, ['win', 'loss'])],
    };
    const found = ids(state);
    expect(found).toContain('intention-missing');
    expect(found).not.toContain('rule-ignored');
  });

  it('surfaces the next untouched bot gate', () => {
    const fresh = buildInsights(baseState(), content, NOW).find((i) => i.id === 'bot-next');
    expect(fresh?.title).toContain('Gate 1');
    expect(fresh?.body).toContain('Not attempted yet');

    const passedTierOne = withResults(
      { ...baseState(), botAttempts: [{ id: 'b1', tierId: 'bot-still', at: at(20).toISOString(), passed: true, note: '' }, { id: 'b2', tierId: 'bot-still', at: at(21).toISOString(), passed: true, note: '' }] },
      [result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 4 })],
    );
    const next = buildInsights(passedTierOne, content, NOW).find((i) => i.id === 'bot-next');
    expect(next?.title).toContain('Gate 2');
  });

  it('orders next → watch → strength, caps at five, and gives every insight evidence', () => {
    const state: PersistedState = {
      ...withResults({ ...baseState(), assessments: [assessmentWith({ r1: 1, r2: 1 })], rankedSessions: [rankedSession('s1', 20)], rankedSets: rankedSets('s1', 20, ['loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss']) }, [
        result({ id: 'c1', drillId: 'mv-soft-landings', dimension: 'movement', at: at(21), quality: 5 }),
        result({ id: 'p1', drillId: 'mv-soft-landings', dimension: 'movement', at: at(2), quality: 2 }),
        result({ id: 'p2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(3), quality: 2 }),
        result({ id: 'p3', drillId: 'mv-soft-landings', dimension: 'movement', at: at(4), quality: 2 }),
        result({ id: 'c2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(22), quality: 5 }),
        result({ id: 'c3', drillId: 'mv-soft-landings', dimension: 'movement', at: at(23), quality: 5 }),
      ]),
      replayNotes: [note('n1', at(18)), note('n2', at(20)), note('n3', at(22))],
    };
    const insights = buildInsights(state, content, NOW);
    expect(insights.length).toBeLessThanOrEqual(5);
    const tones = insights.map((i) => i.tone);
    expect(tones).toEqual([...tones].sort((a, b) => ({ next: 0, watch: 1, strength: 2 })[a]! - ({ next: 0, watch: 1, strength: 2 })[b]!));
    expect(new Set(insights.map((i) => i.id)).size).toBe(insights.length);
    for (const insight of insights) {
      expect(insight.evidence.length).toBeGreaterThan(0);
      expect(insight.body.length).toBeGreaterThan(10);
      expect(['observed', 'reported', 'inferred']).toContain(insight.confidence);
    }
  });

  it('is deterministic', () => {
    const state = withResults(baseState(), [result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 4 })]);
    expect(buildInsights(state, content, NOW)).toEqual(buildInsights(state, content, NOW));
  });
});
