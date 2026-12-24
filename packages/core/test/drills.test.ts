import { describe, expect, it } from 'vitest';
import {
  allowedTierFrom,
  appendDrillResult,
  buildDrillResult,
  closeSession,
  drillHistory,
  drillsPassed,
  filterDrills,
  normalizeQuality,
  recentPassRate,
  scoreDrill,
  type Drill,
  type Provenance,
  type TrainingSession,
} from '../src/index';
import { at, result, seqIds, withResults, baseState } from './helpers';

const p: Provenance = {
  origin: 'test',
  status: 'authored',
  patchScope: 'patch-independent',
  evidence: 'test fixture',
  confidence: 'medium',
  limitations: 'none',
  retrievedAt: null,
};

function drill(partial: Partial<Drill>): Drill {
  return {
    id: 'd',
    title: 'Drill',
    dimension: 'movement',
    tier: 1,
    minutes: 5,
    summary: '',
    steps: ['a', 'b'],
    successCriteria: 'done',
    scoring: 'self-rating',
    targetReps: null,
    provenance: p,
    ...partial,
  };
}

const pass = (id: string, day: number) => result({ id, drillId: `d${id}`, dimension: 'movement', at: at(day), passed: true });
const fail = (id: string, day: number) => result({ id, drillId: `d${id}`, dimension: 'movement', at: at(day), passed: false });

describe('scoreDrill', () => {
  it('self-rating: quality × 20, passes at 3+', () => {
    const d = drill({ scoring: 'self-rating' });
    expect(scoreDrill(d, { quality: 5 })).toMatchObject({ score: 100, passed: true });
    expect(scoreDrill(d, { quality: 3 })).toMatchObject({ score: 60, passed: true });
    expect(scoreDrill(d, { quality: 2 })).toMatchObject({ score: 40, passed: false });
  });

  it('reps: completion is 60% of the score, quality 40%; pass needs both', () => {
    const d = drill({ scoring: 'reps', targetReps: 10 });
    expect(scoreDrill(d, { reps: 10, quality: 3 })).toMatchObject({ score: 84, passed: true });
    expect(scoreDrill(d, { reps: 5, quality: 5 })).toMatchObject({ score: 70, passed: false });
    expect(scoreDrill(d, { reps: 15, quality: 4 })).toMatchObject({ score: 92, passed: true });
    expect(scoreDrill(d, { reps: 10, quality: 2 })).toMatchObject({ score: 76, passed: false });
    expect(scoreDrill(d, { reps: null, quality: 4 }).score).toBe(32);
  });

  it('pass-fail: criteria met doubles the quality score and needs quality 3+', () => {
    const d = drill({ scoring: 'pass-fail' });
    expect(scoreDrill(d, { quality: 4, criteriaMet: true })).toMatchObject({ score: 80, passed: true });
    expect(scoreDrill(d, { quality: 5, criteriaMet: false })).toMatchObject({ score: 50, passed: false });
    expect(scoreDrill(d, { quality: 2, criteriaMet: true })).toMatchObject({ score: 40, passed: false });
    expect(scoreDrill(d, { quality: 3 })).toMatchObject({ score: 30, passed: false });
  });

  it('clamps odd quality inputs', () => {
    expect(normalizeQuality(9)).toBe(5);
    expect(normalizeQuality(-2)).toBe(1);
    expect(normalizeQuality(Number.NaN)).toBe(1);
    expect(normalizeQuality(3.6)).toBe(4);
  });
});

describe('filterDrills', () => {
  const drills = [
    drill({ id: 'd1', title: 'Dash lines', dimension: 'movement', tier: 1, summary: 'Cross the stage with dashes.', steps: ['Start at the edge', 'Stop dead'], successCriteria: 'Twelve clean crossings' }),
    drill({ id: 'd2', title: 'Edge guard hold', dimension: 'recovery', tier: 2, summary: 'Hold the ledge without chasing.', steps: ['Wait for the jump'], successCriteria: 'Three holds in a row' }),
    drill({ id: 'd3', title: 'Mode reset', dimension: 'composure', tier: 3, summary: 'Reset between sets.', steps: ['Breathe', 'Write one line'], successCriteria: 'Calm start next set' }),
  ];

  it('returns every drill for blank or empty filters', () => {
    expect(filterDrills(drills).map((d) => d.id)).toEqual(['d1', 'd2', 'd3']);
    expect(filterDrills(drills, { query: '   ', dimension: 'all', tier: 'all' }).map((d) => d.id)).toEqual(['d1', 'd2', 'd3']);
  });

  it('matches title, summary, steps and success criteria case-insensitively', () => {
    expect(filterDrills(drills, { query: 'DASH' }).map((d) => d.id)).toEqual(['d1']);
    expect(filterDrills(drills, { query: 'ledge' }).map((d) => d.id)).toEqual(['d2']);
    expect(filterDrills(drills, { query: 'breathe' }).map((d) => d.id)).toEqual(['d3']);
    expect(filterDrills(drills, { query: 'twelve clean' }).map((d) => d.id)).toEqual(['d1']);
  });

  it('requires every word of a multi-word query', () => {
    expect(filterDrills(drills, { query: 'dash clean' }).map((d) => d.id)).toEqual(['d1']);
    expect(filterDrills(drills, { query: 'dash ledge' })).toEqual([]);
  });

  it('filters by dimension and tier, alone and combined with a query', () => {
    expect(filterDrills(drills, { dimension: 'recovery' }).map((d) => d.id)).toEqual(['d2']);
    expect(filterDrills(drills, { tier: 3 }).map((d) => d.id)).toEqual(['d3']);
    expect(filterDrills(drills, { dimension: 'movement', tier: 2 })).toEqual([]);
    expect(filterDrills(drills, { query: 'the', dimension: 'movement', tier: 1 }).map((d) => d.id)).toEqual(['d1']);
  });

  it('returns a new array and leaves the input alone', () => {
    const out = filterDrills(drills, { query: 'nope' });
    expect(out).toEqual([]);
    expect(drills).toHaveLength(3);
  });
});

describe('buildDrillResult', () => {
  it('records reps only for reps drills and criteria only for pass-fail drills', () => {
    const reps = drill({ id: 'r', scoring: 'reps', targetReps: 4 });
    const built = buildDrillResult({ id: 'x', drill: reps, outcome: { reps: 4, quality: 4, criteriaMet: true }, note: '  good  ', at: at(24) });
    expect(built).toMatchObject({ drillId: 'r', reps: 4, criteriaMet: null, passed: true, note: 'good' });
    expect(built.score).toBe(92);

    const pf = drill({ id: 'p', scoring: 'pass-fail' });
    const built2 = buildDrillResult({ id: 'y', drill: pf, outcome: { reps: 9, quality: 4, criteriaMet: true }, note: '', at: at(24) });
    expect(built2).toMatchObject({ reps: null, criteriaMet: true, passed: true });
  });
});

describe('training sessions', () => {
  it('creates an open session, then appends to it on the same plan date', () => {
    const ids = seqIds();
    const r1 = result({ id: 'r1', drillId: 'a', dimension: 'movement', at: at(24, 9) });
    const r2 = result({ id: 'r2', drillId: 'b', dimension: 'movement', at: at(24, 9, 20) });
    let sessions = appendDrillResult([], { id: ids('session'), at: at(24, 9), planDate: '2026-12-24', focus: 'movement', result: r1 });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.closedAt).toBeNull();
    sessions = appendDrillResult(sessions, { id: ids('session'), at: at(24, 9, 20), planDate: '2026-12-24', focus: 'movement', result: r2 });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.results.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('starts a new session when the open one is closed or the plan date differs', () => {
    const ids = seqIds();
    const mk = (id: string, day: number) => result({ id, drillId: 'a', dimension: 'movement', at: at(day) });
    let sessions = appendDrillResult([], { id: ids('session'), at: at(24), planDate: '2026-12-24', focus: null, result: mk('r1', 24) });
    sessions = closeSession(sessions, sessions[0]!.id, at(24, 11));
    expect(sessions[0]!.closedAt).toBe(at(24, 11).toISOString());
    sessions = appendDrillResult(sessions, { id: ids('session'), at: at(24, 12), planDate: '2026-12-24', focus: null, result: mk('r2', 24) });
    expect(sessions).toHaveLength(2);
    expect(sessions[1]!.closedAt).toBeNull();
    sessions = appendDrillResult(sessions, { id: ids('session'), at: at(25), planDate: '2026-12-25', focus: null, result: mk('r3', 25) });
    expect(sessions).toHaveLength(3);
  });

  it('does not mutate the input array', () => {
    const original: TrainingSession[] = [];
    const next = appendDrillResult(original, { id: 's', at: at(24), planDate: '2026-12-24', focus: null, result: result({ id: 'r', drillId: 'a', dimension: 'movement', at: at(24) }) });
    expect(original).toHaveLength(0);
    expect(next).toHaveLength(1);
  });
});

describe('history helpers', () => {
  it('summarises a drill history', () => {
    const results = [
      result({ id: '1', drillId: 'a', dimension: 'movement', at: at(20), quality: 2, passed: false, score: 40 }),
      result({ id: '2', drillId: 'a', dimension: 'movement', at: at(22), quality: 4, passed: true, score: 80 }),
      result({ id: '3', drillId: 'b', dimension: 'movement', at: at(23), quality: 5, passed: true, score: 100 }),
    ];
    const h = drillHistory(results, 'a');
    expect(h).toMatchObject({ attempts: 2, passes: 1, lastQuality: 4, avgScore: 60, bestQuality: 4 });
    expect(h.lastAt).toBe(at(22).toISOString());
    expect(drillHistory(results, 'zzz')).toMatchObject({ attempts: 0, avgScore: null, lastAt: null });
  });

  it('recentPassRate uses the most recent N results', () => {
    const results = [
      result({ id: '1', drillId: 'a', dimension: 'movement', at: at(20), passed: false }),
      result({ id: '2', drillId: 'a', dimension: 'movement', at: at(21), passed: false }),
      result({ id: '3', drillId: 'a', dimension: 'movement', at: at(22), passed: true }),
      result({ id: '4', drillId: 'a', dimension: 'movement', at: at(23), passed: true }),
    ];
    expect(recentPassRate(results)).toBe(0.5);
    expect(recentPassRate(results, 2)).toBe(1);
    expect(recentPassRate([])).toBeNull();
  });

  it('drillsPassed counts distinct drills with a passing result', () => {
    const results = [
      result({ id: '1', drillId: 'a', dimension: 'movement', at: at(20), passed: true }),
      result({ id: '2', drillId: 'a', dimension: 'movement', at: at(21), passed: true }),
      result({ id: '3', drillId: 'b', dimension: 'movement', at: at(22), passed: false }),
    ];
    expect(drillsPassed(results)).toBe(1);
  });

  it('unlocks tiers from passing results', () => {
    expect(allowedTierFrom([])).toBe(1);
    expect(allowedTierFrom([fail('1', 20)])).toBe(1);
    expect(allowedTierFrom([fail('1', 20), pass('2', 21)])).toBe(2);
    // 2 of the last 5 passed = 0.4 → still tier 2; 3 of 5 = 0.6 → tier 3.
    expect(allowedTierFrom([pass('1', 10), pass('2', 11), fail('3', 12), fail('4', 13), fail('5', 14)])).toBe(2);
    expect(allowedTierFrom([pass('1', 10), fail('2', 11), pass('3', 12), fail('4', 13), pass('5', 14)])).toBe(3);
    // Earlier passes do not count once the five most recent results average below 0.6.
    expect(allowedTierFrom([pass('0', 9), pass('1', 10), pass('2', 11), fail('3', 12), fail('4', 13), fail('5', 14)])).toBe(2);
  });

  it('allowedTierFrom(beforeDate) ignores results on or after that date', () => {
    const before = [fail('1', 20), fail('2', 21), fail('3', 22), pass('4', 23), fail('5', 23)];
    expect(allowedTierFrom(before)).toBe(2);
    expect(allowedTierFrom(before, '2026-12-23')).toBe(1);
  });

  it('works through the state helpers', () => {
    const state = withResults(baseState(), [result({ id: '1', drillId: 'a', dimension: 'movement', at: at(24), passed: true })]);
    expect(state.sessions).toHaveLength(1);
  });
});
