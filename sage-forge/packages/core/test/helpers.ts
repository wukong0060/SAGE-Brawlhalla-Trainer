import {
  createEmptyState,
  type Dimension,
  type DrillResult,
  type IdFactory,
  type PersistedState,
  type TrainingSession,
} from '../src/index';

/** Fixed "now": 24 December 2026, 18:00 local time. */
export const NOW = new Date(2026, 11, 24, 18, 0, 0);

/** Local time on a December 2026 day. */
export function at(day: number, hour = 10, minute = 0): Date {
  return new Date(2026, 11, day, hour, minute, 0, 0);
}

export function seqIds(prefix = 'id'): IdFactory {
  let n = 0;
  return (p) => `${prefix}-${p}-${(n += 1)}`;
}

export function baseState(now: Date = NOW): PersistedState {
  return createEmptyState(now);
}

export function result(args: {
  id: string;
  drillId: string;
  dimension: Dimension;
  at: Date;
  quality?: number;
  passed?: boolean;
  score?: number;
}): DrillResult {
  const quality = args.quality ?? 3;
  return {
    id: args.id,
    drillId: args.drillId,
    dimension: args.dimension,
    at: args.at.toISOString(),
    reps: null,
    quality,
    criteriaMet: null,
    score: args.score ?? quality * 20,
    passed: args.passed ?? quality >= 3,
    note: '',
  };
}

/** Put results into sessions of one result each, on the date of the result. */
export function withResults(state: PersistedState, results: DrillResult[]): PersistedState {
  const sessions: TrainingSession[] = results.map((r, index) => ({
    id: `s-${index + 1}`,
    startedAt: r.at,
    closedAt: r.at,
    planDate: r.at.slice(0, 10),
    focus: r.dimension,
    results: [r],
  }));
  return { ...state, sessions: [...state.sessions, ...sessions] };
}
