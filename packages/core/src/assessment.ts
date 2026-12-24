import {
  DIMENSIONS,
  DIMENSION_BLURB,
  DIMENSION_LABELS,
  DIMENSION_WEIGHT,
  type Assessment,
  type AssessmentAnswers,
  type Dimension,
} from './types';
import { round1 } from './ids';

export interface AssessmentItem {
  id: string;
  dimension: Dimension;
  prompt: string;
}

/**
 * The guided self-assessment: 12 statements, two per dimension.
 * Answers are self-report ("reported" evidence), not measured performance.
 */
export const ASSESSMENT_ITEMS: readonly AssessmentItem[] = [
  { id: 'm1', dimension: 'movement', prompt: 'I move around the stage without having to think about my hands.' },
  { id: 'm2', dimension: 'movement', prompt: 'I can reposition to centre stage or back to a platform without hesitating.' },
  { id: 'r1', dimension: 'recovery', prompt: 'I get back to the stage from deep offstage more often than not.' },
  { id: 'r2', dimension: 'recovery', prompt: 'When I am knocked offstage, I pick a plan before I act.' },
  { id: 'n1', dimension: 'neutral', prompt: 'I keep a consistent gap between me and my opponent.' },
  { id: 'n2', dimension: 'neutral', prompt: 'I notice my opponent has missed before I try to punish.' },
  { id: 'c1', dimension: 'composure', prompt: 'I stop queueing after a losing streak instead of chasing the next win.' },
  { id: 'c2', dimension: 'composure', prompt: 'My decisions in ranked feel the same as my decisions in casual.' },
  { id: 'v1', dimension: 'review', prompt: 'I write down at least one specific mistake after a session.' },
  { id: 'v2', dimension: 'review', prompt: 'I re-read my notes before I play again.' },
  { id: 's1', dimension: 'consistency', prompt: 'I train on most of the days I planned to.' },
  { id: 's2', dimension: 'consistency', prompt: 'I warm up before I queue for ranked.' },
];

export const ASSESSMENT_SCALE = [
  { value: 1, label: 'Not yet' },
  { value: 2, label: 'Rarely' },
  { value: 3, label: 'Sometimes' },
  { value: 4, label: 'Usually' },
  { value: 5, label: 'Almost always' },
] as const;

export function isValidAnswer(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

export function missingAssessmentItems(answers: AssessmentAnswers): string[] {
  return ASSESSMENT_ITEMS.filter((item) => !isValidAnswer(answers[item.id])).map((item) => item.id);
}

export interface AssessmentDraftCheck {
  complete: boolean;
  missing: string[];
}

export function checkAssessmentDraft(answers: AssessmentAnswers): AssessmentDraftCheck {
  const missing = missingAssessmentItems(answers);
  return { complete: missing.length === 0, missing };
}

/**
 * Turn raw answers into scored dimensions and a priority order.
 * Priority = weakest weighted score; ties fall to the higher-weighted dimension.
 */
export function scoreAssessment(answers: AssessmentAnswers, opts: { id: string; now: Date }): Assessment {
  const missing = missingAssessmentItems(answers);
  if (missing.length > 0) {
    throw new Error(`Assessment is incomplete: missing ${missing.join(', ')}`);
  }

  const scores = {} as Record<Dimension, number>;
  for (const dimension of DIMENSIONS) {
    const items = ASSESSMENT_ITEMS.filter((item) => item.dimension === dimension);
    const total = items.reduce((sum, item) => sum + answers[item.id]!, 0);
    scores[dimension] = round1(total / items.length);
  }

  const order = [...DIMENSIONS].sort((a, b) => {
    const wa = scores[a] * DIMENSION_WEIGHT[a];
    const wb = scores[b] * DIMENSION_WEIGHT[b];
    if (wa !== wb) return wa - wb;
    return DIMENSION_WEIGHT[b] - DIMENSION_WEIGHT[a];
  });

  const priority = order[0]!;
  const runnerUp = order[1]!;
  const focusNote =
    `Lowest-rated area: ${DIMENSION_LABELS[priority]} (${scores[priority]}/5). ` +
    `${DIMENSION_BLURB[priority]} ` +
    `Next focus after that: ${DIMENSION_LABELS[runnerUp]}.`;

  return {
    id: opts.id,
    takenAt: opts.now.toISOString(),
    answers: { ...answers },
    scores,
    priority,
    runnerUp,
    order,
    focusNote,
  };
}

export function latestAssessment(assessments: readonly Assessment[]): Assessment | null {
  let latest: Assessment | null = null;
  for (const a of assessments) {
    if (!latest || a.takenAt > latest.takenAt) latest = a;
  }
  return latest;
}

/** Average of all answers; useful as a one-line "self-rated baseline" figure. */
export function overallSelfRating(assessment: Assessment): number {
  const values = Object.values(assessment.answers);
  if (values.length === 0) return 0;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}
