import { describe, expect, it } from 'vitest';
import { DRILLS } from '@sage-forge/content';
import {
  practiceOutcomeHint,
  practiceSuggestions,
  TIME_BUCKETS,
  timeBucketOf,
  timeOfDayPatterns,
  type PersistedState,
  type RankedSession,
  type RankedSet,
  type ReplayMarker,
  type ReplayNote,
} from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

function rankedSets(when: Date, results: Array<'win' | 'loss'>): RankedSet[] {
  return results.map((res, i) => ({
    id: `set-${when.toISOString()}-${i}`,
    sessionId: 's-ranked',
    playedAt: new Date(when.getTime() + i * 4 * 60_000).toISOString(),
    result: res,
    legendId: null,
    opponentLegendId: null,
    opponentTag: '',
    scoreLine: '',
    tilt: 3,
    note: '',
  }));
}

function rankedSession(day: number, hour: number): RankedSession {
  return {
    id: 's-ranked',
    startedAt: at(day, hour).toISOString(),
    endedAt: at(day, hour + 1).toISOString(),
    mode: 'ranked-1v1',
    intention: '',
    rule: { maxSets: 8, maxConsecutiveLosses: 2, maxMinutes: 180 },
    endedReason: 'manual',
  };
}

function marker(tag: ReplayMarker['tag'], text: string, id = 'm1'): ReplayMarker {
  return { id, atSec: 12, tag, text };
}

function note(args: {
  id: string;
  createdAt: Date;
  updatedAt?: Date;
  tags?: ReplayNote['tags'];
  nextAction?: string;
  markers?: ReplayMarker[];
}): ReplayNote {
  return {
    id: args.id,
    title: `Note ${args.id}`,
    createdAt: args.createdAt.toISOString(),
    updatedAt: (args.updatedAt ?? args.createdAt).toISOString(),
    legendId: null,
    mode: 'ranked-1v1',
    outcome: 'loss',
    replayFileName: 'match.replay',
    tags: args.tags ?? [],
    summary: 'Summary',
    markers: args.markers ?? [],
    nextAction: args.nextAction ?? '',
    linkedSetId: null,
  };
}

describe('time of day', () => {
  it('maps local clock hours to four buckets with a night wrap', () => {
    expect(timeBucketOf(4)).toBe('night');
    expect(timeBucketOf(5)).toBe('morning');
    expect(timeBucketOf(11)).toBe('morning');
    expect(timeBucketOf(12)).toBe('afternoon');
    expect(timeBucketOf(16)).toBe('afternoon');
    expect(timeBucketOf(17)).toBe('evening');
    expect(timeBucketOf(21)).toBe('evening');
    expect(timeBucketOf(22)).toBe('night');
    expect(timeBucketOf(0)).toBe('night');
    expect(timeBucketOf(23)).toBe('night');
    expect(timeBucketOf(-1)).toBe('night');
    expect(timeBucketOf(29)).toBe('morning');
  });

  it('counts drills and ranked sets per bucket and leaves unplayed buckets without a rate', () => {
    let state = withResults(baseState(), [
      result({ id: 'r1', drillId: 'd', dimension: 'neutral', at: at(20, 7, 30) }),
      result({ id: 'r2', drillId: 'd', dimension: 'neutral', at: at(20, 14, 0) }),
      result({ id: 'r3', drillId: 'd', dimension: 'recovery', at: at(20, 19, 0) }),
      result({ id: 'r4', drillId: 'd', dimension: 'recovery', at: at(21, 23, 30) }),
      result({ id: 'r5', drillId: 'd', dimension: 'movement', at: at(21, 1, 0) }),
    ]);
    state = {
      ...state,
      rankedSessions: [rankedSession(22, 10), rankedSession(22, 19)],
      rankedSets: [...rankedSets(at(22, 10), ['win']), ...rankedSets(at(22, 19), ['win', 'loss'])],
    };

    const buckets = timeOfDayPatterns(state);
    expect(buckets.map((b) => b.id)).toEqual(TIME_BUCKETS.map((b) => b.id));

    const byId = Object.fromEntries(buckets.map((b) => [b.id, b]));
    expect(byId.morning).toMatchObject({ drills: 1, rankedSets: 1, wins: 1 });
    expect(byId.morning!.winRate).toBe(1);
    expect(byId.afternoon).toMatchObject({ drills: 1, rankedSets: 0, wins: 0, winRate: null });
    expect(byId.evening).toMatchObject({ drills: 1, rankedSets: 2, wins: 1 });
    expect(byId.evening!.winRate).toBe(0.5);
    expect(byId.night).toMatchObject({ drills: 2, rankedSets: 0, wins: 0, winRate: null });
  });

  it('returns four zeroed buckets for an empty state', () => {
    const buckets = timeOfDayPatterns(baseState());
    expect(buckets).toHaveLength(4);
    for (const bucket of buckets) {
      expect(bucket.drills).toBe(0);
      expect(bucket.rankedSets).toBe(0);
      expect(bucket.winRate).toBeNull();
      expect(bucket.hours.length).toBeGreaterThan(5);
    }
  });
});

describe('practice-to-ranked hint', () => {
  it('stays silent until there are two weeks of each kind', () => {
    expect(practiceOutcomeHint(baseState(), NOW)).toBeNull();

    // One practice week and one ranked-only week inside the window.
    let state = withResults(baseState(), [result({ id: 'r1', drillId: 'd', dimension: 'neutral', at: at(22, 10) })]);
    state = {
      ...state,
      rankedSessions: [rankedSession(22, 11), rankedSession(15, 11)],
      rankedSets: [...rankedSets(at(22, 11), ['win']), ...rankedSets(at(15, 11), ['win', 'loss'])],
    };
    expect(practiceOutcomeHint(state, NOW)).toBeNull();
  });

  it('compares Monday–Sunday weeks and counts drill-only weeks as practice weeks', () => {
    // NOW is Thursday 24 Dec 2026. Weeks: 21 Dec, 14 Dec, 7 Dec, 30 Nov, 23 Nov.
    let state = baseState();
    state = withResults(state, [
      result({ id: 'r1', drillId: 'd', dimension: 'neutral', at: at(22, 10) }), // week 21 Dec
      result({ id: 'r2', drillId: 'd', dimension: 'neutral', at: new Date(2026, 10, 30, 10) }), // week 30 Nov
      result({ id: 'r3', drillId: 'd', dimension: 'neutral', at: new Date(2026, 10, 24, 10) }), // week 23 Nov, drills only
    ]);
    state = {
      ...state,
      rankedSessions: [rankedSession(22, 11), rankedSession(15, 11), rankedSession(8, 11)],
      rankedSets: [
        ...rankedSets(at(22, 11), ['win', 'win', 'loss']),
        ...rankedSets(at(1, 11), ['win', 'win', 'loss', 'loss', 'win']),
        ...rankedSets(at(15, 11), ['win', 'loss']),
        ...rankedSets(at(8, 11), ['win', 'win']),
      ],
    };
    // A note-only week (16 Dec) adds nothing to either side.
    state = { ...state, replayNotes: [note({ id: 'n1', createdAt: at(16, 12) })] };

    const hint = practiceOutcomeHint(state, NOW);
    expect(hint).not.toBeNull();
    expect(hint).toEqual({
      weeksCompared: 5,
      practiceWeeks: 3,
      otherWeeks: 2,
      withPractice: 2.7, // (3 + 5 + 0) / 3
      withoutPractice: 2, // (2 + 2) / 2
      deltaSets: 0.7,
    });
  });

  it('honours the window and the week boundary', () => {
    let state = baseState();
    state = withResults(state, [
      result({ id: 'r1', drillId: 'd', dimension: 'neutral', at: at(22, 10) }), // week 21 Dec
      result({ id: 'r2', drillId: 'd', dimension: 'neutral', at: new Date(2026, 10, 30, 10) }), // week 30 Nov
      result({ id: 'r3', drillId: 'd', dimension: 'neutral', at: new Date(2026, 9, 15, 10) }), // October, outside any window
      result({ id: 'r4', drillId: 'd', dimension: 'neutral', at: at(20, 23) }), // Sunday 20 Dec, belongs to week 14 Dec
    ]);
    state = {
      ...state,
      rankedSessions: [rankedSession(22, 11), rankedSession(15, 11), rankedSession(8, 11)],
      rankedSets: [
        ...rankedSets(at(22, 11), ['win', 'loss']), // week 21 Dec: 2
        ...rankedSets(at(1, 11), ['win', 'win']), // week 30 Nov: 2
        ...rankedSets(at(15, 11), ['win', 'loss']), // week 14 Dec: 2
        ...rankedSets(at(8, 11), ['win', 'win', 'win']), // week 7 Dec: 3, ranked only
        ...rankedSets(new Date(2026, 10, 24, 11), ['win', 'win', 'win']), // week 23 Nov: 3, ranked only
      ],
    };

    // Four weeks: week 23 Nov is outside the window, leaving one ranked-only week — not enough for a hint.
    expect(practiceOutcomeHint(state, NOW, 4)).toBeNull();

    // Five weeks: the Sunday drill counts as week 14 Dec, so that week joins the practice side.
    expect(practiceOutcomeHint(state, NOW, 5)).toEqual({
      weeksCompared: 5,
      practiceWeeks: 3, // 21 Dec, 14 Dec, 30 Nov — 2 sets each
      otherWeeks: 2, // 7 Dec, 23 Nov — 3 sets each
      withPractice: 2,
      withoutPractice: 3,
      deltaSets: -1,
    });

    // Two weeks: only 21 Dec and 14 Dec, both with drills — no ranked-only week, so no hint.
    expect(practiceOutcomeHint(state, NOW, 2)).toBeNull();
  });
});

describe('review notes to drill suggestions', () => {
  it('returns nothing without a usable note', () => {
    expect(practiceSuggestions(baseState(), DRILLS, NOW)).toEqual([]);
    const state: PersistedState = {
      ...baseState(),
      replayNotes: [
        note({ id: 'no-area', createdAt: at(20, 10), nextAction: 'Do better' }),
        note({ id: 'no-text', createdAt: at(21, 10), tags: ['recovery'] }),
      ],
    };
    expect(practiceSuggestions(state, DRILLS, NOW)).toEqual([]);
  });

  it('suggests the first tier-1 drill for the note area, newest note first', () => {
    const state: PersistedState = {
      ...baseState(),
      replayNotes: [
        note({ id: 'older', createdAt: at(10, 10), tags: ['neutral'], nextAction: 'Hold centre longer' }),
        note({ id: 'newer', createdAt: at(18, 10), tags: ['recovery'], nextAction: 'Save the jump' }),
      ],
    };
    const expectedNeutral = DRILLS.find((d) => d.dimension === 'neutral' && d.tier === 1)!;
    const expectedRecovery = DRILLS.find((d) => d.dimension === 'recovery' && d.tier === 1)!;

    const suggestions = practiceSuggestions(state, DRILLS, NOW);
    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]).toMatchObject({
      noteId: 'newer',
      noteTitle: 'Note newer',
      text: 'Save the jump',
      source: 'next-action',
      dimension: 'recovery',
    });
    expect(suggestions[0]!.drill.id).toBe(expectedRecovery.id);
    expect(suggestions[1]!.drill.id).toBe(expectedNeutral.id);
  });

  it('falls back to a mistake marker and to a marker area when the note has no tags', () => {
    const state: PersistedState = {
      ...baseState(),
      replayNotes: [
        note({
          id: 'm',
          createdAt: at(20, 10),
          markers: [marker('recovery', 'jumped into the ledge', 'm1'), marker('mistake', 'dodged early off stage', 'm2')],
        }),
      ],
    };
    const [suggestion] = practiceSuggestions(state, DRILLS, NOW);
    expect(suggestion).toMatchObject({
      noteId: 'm',
      text: 'dodged early off stage',
      source: 'mistake-marker',
      dimension: 'recovery',
    });
    expect(suggestion!.drill.dimension).toBe('recovery');
  });

  it('ignores old notes, dedupes drills and caps the list at three', () => {
    const old = new Date(2026, 9, 20, 10); // more than 30 days before NOW
    const state: PersistedState = {
      ...baseState(),
      replayNotes: [
        note({ id: 'old', createdAt: old, tags: ['recovery'], nextAction: 'Too old' }),
        note({ id: 'a', createdAt: at(20, 10), tags: ['recovery'], nextAction: 'Recover' }),
        note({ id: 'b', createdAt: at(21, 10), tags: ['recovery'], nextAction: 'Recover again' }),
        note({ id: 'c', createdAt: at(22, 10), tags: ['neutral'], nextAction: 'Spacing' }),
        note({ id: 'd', createdAt: at(23, 10), tags: ['movement'], nextAction: 'Dashes' }),
        note({ id: 'e', createdAt: at(23, 12), tags: ['consistency'], nextAction: 'Show up' }),
      ],
    };
    const suggestions = practiceSuggestions(state, DRILLS, NOW);
    expect(suggestions.map((s) => s.noteId)).toEqual(['e', 'd', 'c']);
    expect(new Set(suggestions.map((s) => s.drill.id)).size).toBe(3);
  });

  it('uses the last-edited time for the window and the order', () => {
    const state: PersistedState = {
      ...baseState(),
      replayNotes: [
        note({ id: 'edited', createdAt: at(1, 10), updatedAt: at(23, 10), tags: ['neutral'], nextAction: 'Fresh edit' }),
        note({ id: 'stale', createdAt: new Date(2026, 9, 1, 10), updatedAt: new Date(2026, 9, 1, 10), tags: ['recovery'], nextAction: 'Stale' }),
        note({ id: 'middle', createdAt: at(15, 10), tags: ['movement'], nextAction: 'Middle' }),
      ],
    };
    const suggestions = practiceSuggestions(state, DRILLS, NOW);
    expect(suggestions.map((s) => s.noteId)).toEqual(['edited', 'middle']);
  });
});
