import { describe, expect, it } from 'vitest';
import { DRILLS } from '@sage-forge/content';
import { isPlanComplete } from '../src/plan';
import { ASSESSMENT_ITEMS, generateDailyPlan, scoreAssessment, type Assessment } from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

const TITLE_OF = new Map(DRILLS.map((d) => [d.id, d.title]));

function assessmentWith(overrides: Record<string, number>, id = 'a1', now = NOW): Assessment {
  const answers: Record<string, number> = {};
  for (const item of ASSESSMENT_ITEMS) answers[item.id] = overrides[item.id] ?? 4;
  return scoreAssessment(answers, { id, now });
}

describe('generateDailyPlan', () => {
  it('gives a fresh profile a starter movement plan that fits the time budget', () => {
    const plan = generateDailyPlan(baseState(), DRILLS, NOW);
    expect(plan.date).toBe('2026-12-24');
    expect(plan.focus).toBe('movement');
    expect(plan.focusSource).toBe('starter');
    expect(plan.allowedTier).toBe(1);
    expect(plan.items.map((i) => i.drillId)).toEqual(['mv-dash-lines', 'mv-soft-landings']);
    expect(plan.items.every((i) => i.role === 'focus' && i.done === false)).toBe(true);
    expect(plan.totalMinutes).toBe(11);
    for (const item of plan.items) expect(item.title).toBe(TITLE_OF.get(item.drillId));
    expect(plan.focusReason).toContain('Starter plan');
  });

  it('follows the assessment priority and adds one support block from the runner-up', () => {
    const state = { ...baseState(), assessments: [assessmentWith({ v1: 1, v2: 1, c1: 2, c2: 2 })] };
    const plan = generateDailyPlan(state, DRILLS, NOW);
    expect(plan.focus).toBe('review');
    expect(plan.focusSource).toBe('assessment');
    // Equal "never practised" → tier, then id: rv-note-three before rv-one-marker-now.
    expect(plan.items.map((i) => [i.drillId, i.role])).toEqual([
      ['rv-note-three', 'focus'],
      ['rv-one-marker-now', 'focus'],
      ['cp-intention-set', 'support'],
    ]);
    expect(plan.totalMinutes).toBe(14);
    expect(plan.focusReason).toContain('Review habit');
    expect(plan.focusReason).toContain('1/5');
    expect(plan.items[2]!.reason).toContain('Ranked composure');
  });

  it('stays stable while you tick items off, and marks them done', () => {
    const state = { ...baseState(), assessments: [assessmentWith({ v1: 1, v2: 1, c1: 2, c2: 2 })] };
    const before = generateDailyPlan(state, DRILLS, at(24, 8));
    const afterOne = withResults(state, [result({ id: 'r1', drillId: 'rv-note-three', dimension: 'review', at: at(24, 9), quality: 4 })]);
    const plan = generateDailyPlan(afterOne, DRILLS, at(24, 9, 30));
    expect(plan.items.map((i) => i.drillId)).toEqual(before.items.map((i) => i.drillId));
    expect(plan.items[0]!.done).toBe(true);
    expect(plan.items[1]!.done).toBe(false);
    expect(plan.items[2]!.done).toBe(false);
    expect(isPlanComplete(plan)).toBe(false);

    const afterAll = withResults(afterOne, [
      result({ id: 'r2', drillId: 'rv-one-marker-now', dimension: 'review', at: at(24, 10), quality: 4 }),
      result({ id: 'r3', drillId: 'cp-intention-set', dimension: 'composure', at: at(24, 10, 30), quality: 3 }),
    ]);
    expect(isPlanComplete(generateDailyPlan(afterAll, DRILLS, at(24, 11)))).toBe(true);
  });

  it('orders drills least-recently practised first, ignoring results from today', () => {
    const state = withResults(
      { ...baseState(), assessments: [assessmentWith({ m1: 1, m2: 1 })] },
      [result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(20), quality: 4 })],
    );
    const plan = generateDailyPlan(state, DRILLS, at(24, 9));
    expect(plan.focus).toBe('movement');
    expect(plan.items.slice(0, 2).map((i) => i.drillId)).toEqual(['mv-soft-landings', 'mv-platform-ladder']);
    expect(plan.allowedTier).toBe(2);

    // A result logged today must not reshuffle today's picks.
    const todayResult = withResults(state, [result({ id: 'r2', drillId: 'mv-soft-landings', dimension: 'movement', at: at(24, 9, 5), quality: 4 })]);
    expect(generateDailyPlan(todayResult, DRILLS, at(24, 9, 10)).items.slice(0, 2).map((i) => i.drillId)).toEqual([
      'mv-soft-landings',
      'mv-platform-ladder',
    ]);
  });

  it('unlocks higher tiers only from work done before today', () => {
    const five = [at(10), at(11), at(12), at(13), at(14)];
    const passed = withResults(baseState(), five.map((d, i) => result({ id: `p${i}`, drillId: `x${i}`, dimension: 'movement', at: d, quality: 4, passed: true })));
    expect(generateDailyPlan(passed, DRILLS, NOW).allowedTier).toBe(3);

    const today = withResults(baseState(), five.map((d, i) => result({ id: `p${i}`, drillId: `x${i}`, dimension: 'movement', at: at(24, 8, i), quality: 4, passed: true })));
    expect(generateDailyPlan(today, DRILLS, NOW).allowedTier).toBe(1);
  });

  it('never exceeds the time budget and always includes at least one focus block', () => {
    const variants = [
      baseState(),
      { ...baseState(), assessments: [assessmentWith({})] },
      { ...baseState(), assessments: [assessmentWith({ s1: 1, s2: 1 })] },
      { ...baseState(), assessments: [assessmentWith({ r1: 1, r2: 1 })] },
      { ...baseState(), assessments: [assessmentWith({ n1: 1, n2: 1 })] },
      { ...baseState(), assessments: [assessmentWith({ c1: 1, c2: 1 })] },
    ];
    for (const state of variants) {
      const plan = generateDailyPlan(state, DRILLS, NOW);
      expect(plan.items.length).toBeGreaterThan(0);
      expect(plan.items.length).toBeLessThanOrEqual(3);
      expect(plan.totalMinutes).toBeLessThanOrEqual(30);
      expect(plan.items.filter((i) => i.role === 'focus').length).toBeGreaterThan(0);
      for (const item of plan.items) {
        const drill = DRILLS.find((d) => d.id === item.drillId)!;
        expect(drill.dimension).toBe(item.dimension);
        expect(drill.tier).toBeLessThanOrEqual(plan.allowedTier);
      }
    }
  });

  it('is deterministic for the same state and time', () => {
    const state = { ...baseState(), assessments: [assessmentWith({ n1: 2, n2: 2 })] };
    expect(generateDailyPlan(state, DRILLS, NOW)).toEqual(generateDailyPlan(state, DRILLS, NOW));
  });
});
