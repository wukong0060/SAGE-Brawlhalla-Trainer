import { describe, expect, it } from 'vitest';
import {
  ASSESSMENT_ITEMS,
  checkAssessmentDraft,
  latestAssessment,
  missingAssessmentItems,
  overallSelfRating,
  scoreAssessment,
  type Assessment,
} from '../src/index';
import { NOW } from './helpers';

function answersWith(fill: number, overrides: Record<string, number> = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of ASSESSMENT_ITEMS) out[item.id] = overrides[item.id] ?? fill;
  return out;
}

describe('assessment', () => {
  it('has 12 items, two per dimension, with unique ids', () => {
    expect(ASSESSMENT_ITEMS).toHaveLength(12);
    expect(new Set(ASSESSMENT_ITEMS.map((i) => i.id)).size).toBe(12);
    for (const dimension of ['movement', 'recovery', 'neutral', 'composure', 'review', 'consistency']) {
      expect(ASSESSMENT_ITEMS.filter((i) => i.dimension === dimension)).toHaveLength(2);
    }
  });

  it('reports missing and invalid answers', () => {
    const answers = answersWith(3);
    delete answers.m1;
    answers.r1 = 7;
    answers.n2 = 2.5;
    expect(missingAssessmentItems(answers).sort()).toEqual(['m1', 'n2', 'r1']);
    const check = checkAssessmentDraft(answers);
    expect(check.complete).toBe(false);
    expect(check.missing).toHaveLength(3);
  });

  it('throws rather than scoring an incomplete assessment', () => {
    const answers = answersWith(3);
    delete answers.v1;
    expect(() => scoreAssessment(answers, { id: 'a1', now: NOW })).toThrow(/incomplete/i);
  });

  it('scores each dimension as the mean of its two items', () => {
    const a = scoreAssessment(answersWith(3, { m1: 5, m2: 1, r1: 4, r2: 4 }), { id: 'a1', now: NOW });
    expect(a.scores.movement).toBe(3);
    expect(a.scores.recovery).toBe(4);
    expect(a.scores.neutral).toBe(3);
    expect(a.id).toBe('a1');
    expect(a.takenAt).toBe(NOW.toISOString());
  });

  it('breaks an all-tie by dimension weight (consistency lowest, recovery highest)', () => {
    const a = scoreAssessment(answersWith(3), { id: 'a1', now: NOW });
    expect(a.priority).toBe('consistency');
    expect(a.runnerUp).toBe('review');
    expect(a.order).toEqual(['consistency', 'review', 'composure', 'neutral', 'movement', 'recovery']);
  });

  it('weights a weak recovery score above an equally weak consistency score', () => {
    // recovery = 2 (weight 1.15 → 2.3), movement = 2 (1.1 → 2.2), neutral = 2 (1.05 → 2.1), composure = 2 (2.0)
    const a = scoreAssessment(
      answersWith(5, { m1: 2, m2: 2, r1: 2, r2: 2, n1: 2, n2: 2, c1: 2, c2: 2, v1: 4, v2: 4, s1: 5, s2: 5 }),
      { id: 'a1', now: NOW },
    );
    expect(a.priority).toBe('composure');
    expect(a.runnerUp).toBe('neutral');
    expect(a.scores.review).toBe(4);
    expect(a.scores.consistency).toBe(5);
  });

  it('priorities the weakest area and explains why', () => {
    const a = scoreAssessment(answersWith(4, { v1: 1, v2: 2 }), { id: 'a1', now: NOW });
    expect(a.priority).toBe('review');
    expect(a.focusNote).toContain('Review habit');
    expect(a.focusNote).toContain('1.5/5');
    expect(a.focusNote).toContain('Next focus after that');
  });

  it('latestAssessment returns the newest by timestamp', () => {
    const older = { ...scoreAssessment(answersWith(2), { id: 'old', now: new Date(2026, 10, 1) }) };
    const newer = { ...scoreAssessment(answersWith(4), { id: 'new', now: NOW }) };
    const list: Assessment[] = [newer, older];
    expect(latestAssessment(list)?.id).toBe('new');
    expect(latestAssessment([])).toBeNull();
  });

  it('overall self rating is the mean of the answers', () => {
    const a = scoreAssessment(answersWith(3, { m1: 5 }), { id: 'a1', now: NOW });
    expect(overallSelfRating(a)).toBe(3.2);
  });
});
