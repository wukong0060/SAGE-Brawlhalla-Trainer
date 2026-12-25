import { describe, expect, it } from 'vitest';
import {
  APP_VERSION,
  BUNDLE_VERSION,
  CLEAR_SECTIONS,
  STORAGE_KEY,
  DIMENSIONS,
  NOTE_TAG_SUGGESTIONS,
  OPPONENT_TAG_HINTS,
  SHORTCUT_DEFS,
  SIDECAR_FORMAT,
  SIDECAR_VERSION,
  WHATS_NEW,
  addDrillToWeek,
  allDimensionTrends,
  archiveSeason,
  backupToText,
  botGatePassDates,
  buildAllExports,
  buildGuidePrintText,
  buildNoteBundle,
  buildPracticeSheet,
  buildReminder,
  buildScrim,
  buildSessionTemplate,
  buildSidecar,
  checklistComplete,
  checklistForDate,
  compareNotes,
  compareWeeks,
  createBackup,
  createEmptyState,
  createMemoryStore,
  diffRoster,
  dimensionTrendSeries,
  dismissWhatsNew,
  eloMilestones,
  generateDailyPlan,
  hasMarkerRange,
  isPlanComplete,
  loadState,
  lossRunWarning,
  markerClock,
  markerLoopRange,
  markerRangeLabel,
  markTourSeen,
  markWeeklyReviewSeen,
  migrateState,
  milestones,
  parseNoteBundle,
  parseSidecar,
  previousNoteForFile,
  printableText,
  rampSuggestion,
  removePlanPin,
  removePlanSkip,
  resolveShortcuts,
  restWeekSummary,
  restoreFromText,
  reviewStreak,
  sanitizeArchetypeTags,
  saveState,
  sessionDurationMinutes,
  setChecklistItem,
  setRestDay,
  shortcutForPressed,
  skipPlanDrill,
  trendGlyph,
  validateReminder,
  whatsNewFor,
  weeklyDigest,
  type BrawlhallaSync,
  type BotAttempt,
  type BotTier,
  type Dimension,
  type Drill,
  type GuideBlock,
  type HelpGuide,
  type LiveLegend,
  type PersistedState,
  type Provenance,
  type ReplayMarker,
  type ReplayNote,
  type RankedSession,
  type RankedSet,
  type TrainingSession,
} from '../src/index';
import { DRILLS, GUIDES, searchContent as contentSearch } from '@sage-forge/content';
import { NOW, at, baseState, result } from './helpers';

const PROVENANCE: Provenance = {
  origin: 'Forge test fixture',
  status: 'authored',
  patchScope: 'Patch-independent test fixture',
  evidence: 'synthetic fixture data',
  confidence: 'medium',
  limitations: 'synthetic test data',
  retrievedAt: null,
};

function drill(id: string, dimension: Dimension, tier: 1 | 2 | 3, minutes: number, variant?: 'warm-up' | 'short'): Drill {
  return {
    id,
    title: `Drill ${id}`,
    dimension,
    tier,
    minutes,
    summary: 'Synthetic test drill.',
    steps: ['Step one is long enough.', 'Step two is long enough.', 'Step three is long enough.'],
    successCriteria: 'Clean repetitions.',
    scoring: 'self-rating',
    targetReps: null,
    provenance: PROVENANCE,
    ...(variant ? { variant } : {}),
  };
}

const TEST_DRILLS: Drill[] = [
  drill('mv-1', 'movement', 1, 6),
  drill('mv-2', 'movement', 1, 5),
  drill('mv-3', 'movement', 2, 8),
  drill('mv-short', 'movement', 1, 4, 'short'),
  drill('rc-1', 'recovery', 1, 5),
  drill('rc-short', 'recovery', 1, 4, 'short'),
  drill('nt-1', 'neutral', 2, 7),
];

function session(id: string, startedAt: string, endedAt: string | null, overrides: Partial<RankedSession> = {}): RankedSession {
  return {
    id,
    startedAt,
    endedAt,
    mode: 'ranked-1v1',
    intention: 'Play patient',
    rule: { maxSets: 5, maxConsecutiveLosses: 3, maxMinutes: 45 },
    endedReason: null,
    ...overrides,
  };
}

function rankedSet(id: string, sessionId: string, playedAt: string, outcome: 'win' | 'loss', overrides: Partial<RankedSet> = {}): RankedSet {
  return {
    id,
    sessionId,
    playedAt,
    result: outcome,
    legendId: null,
    opponentLegendId: null,
    opponentTag: '',
    scoreLine: '3-1',
    tilt: 3,
    note: '',
    ...overrides,
  };
}

function note(id: string, overrides: Partial<ReplayNote> = {}): ReplayNote {
  return {
    id,
    title: `Note ${id}`,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    legendId: null,
    mode: 'ranked-1v1',
    outcome: 'loss',
    replayFileName: 'match-0001.bhreplay',
    tags: ['recovery'],
    summary: 'First review.',
    markers: [],
    nextAction: 'Save the jump.',
    linkedSetId: null,
    ...overrides,
  };
}

function sync(id: string, iso: string, rating: number | null, overrides: Partial<BrawlhallaSync['snapshot']> = {}): BrawlhallaSync {
  return {
    id,
    at: iso,
    snapshot: {
      brawlhallaId: 12345,
      name: 'Tester',
      mode: 'ranked_1v1',
      games: 50,
      wins: 25,
      rating,
      peakRating: rating,
      tier: 'Gold',
      region: 'us-e',
      globalRank: null,
      level: null,
      legends: [],
      ...overrides,
    },
  };
}

function trainingSession(id: string, startedAt: string, results: TrainingSession['results']): TrainingSession {
  return { id, startedAt, closedAt: startedAt, planDate: startedAt.slice(0, 10), focus: null, results };
}

/* ------------------------------------------------------------------ */
/* Plan pins, skips, moves, rest days (R23, R33, R35, R38)             */
/* ------------------------------------------------------------------ */

describe('plan adjustments (R23, R33, R35, R38)', () => {
  it('builds a starter movement plan from base drills and leaves variants out', () => {
    const plan = generateDailyPlan(baseState(), TEST_DRILLS, at(24, 9));
    expect(plan.focus).toBe('movement');
    expect(plan.items.map((i) => i.drillId)).toEqual(['mv-1', 'mv-2']);
    expect(plan.items.every((i) => i.role === 'focus' && !i.done)).toBe(true);
    expect(plan.totalMinutes).toBe(11);
    expect(plan.restDay).toBe(false);
    expect(isPlanComplete(plan)).toBe(false);
  });

  it('pins a drill to one day or rotating Mon/Wed/Fri from that day onward', () => {
    const once = addDrillToWeek(baseState(), TEST_DRILLS, { drillId: 'rc-1', date: '2026-12-25', id: 'p1', now: NOW });
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    const mwf = addDrillToWeek(once.state, TEST_DRILLS, { drillId: 'nt-1', date: '2026-12-24', repeat: 'mwf', id: 'p2', now: NOW });
    expect(mwf.ok).toBe(true);
    if (!mwf.ok) return;

    const ids = (day: Date) => generateDailyPlan(mwf.state, TEST_DRILLS, day).items.map((i) => `${i.drillId}:${i.role}`);
    expect(ids(at(23, 9)).includes('nt-1:pinned')).toBe(false); // before the pin date
    expect(ids(at(24, 9)).includes('nt-1:pinned')).toBe(false); // Thursday is not an mwf day
    expect(ids(at(24, 9)).includes('rc-1:pinned')).toBe(false);
    expect(ids(at(25, 9)).includes('rc-1:pinned')).toBe(true); // one-off Friday
    expect(ids(at(25, 9)).includes('nt-1:pinned')).toBe(true); // first mwf day after the pin date
    expect(ids(at(26, 9)).includes('nt-1:pinned')).toBe(false); // Saturday
    expect(ids(at(28, 9)).includes('nt-1:pinned')).toBe(true); // next Monday
    expect(ids(at(28, 9)).includes('rc-1:pinned')).toBe(false);

    const pinned = generateDailyPlan(mwf.state, TEST_DRILLS, at(25, 9)).items.find((i) => i.drillId === 'nt-1');
    expect(pinned?.reason).toMatch(/Monday, Wednesday and Friday/);
    const oneOff = generateDailyPlan(mwf.state, TEST_DRILLS, at(25, 9)).items.find((i) => i.drillId === 'rc-1');
    expect(oneOff?.reason).toMatch(/Pinned to this day/);
    expect(removePlanPin(mwf.state, 'p1').planPins.map((p) => p.id)).toEqual(['p2']);
  });

  it('rejects invalid pins and duplicates', () => {
    const base = baseState();
    expect(addDrillToWeek(base, TEST_DRILLS, { drillId: 'rc-1', date: 'nope', id: 'p', now: NOW })).toEqual({ ok: false, error: 'Pick a valid day.' });
    expect(addDrillToWeek(base, TEST_DRILLS, { drillId: 'missing', date: '2026-12-24', id: 'p', now: NOW })).toEqual({ ok: false, error: 'That drill is not in this drill list.' });
    const first = addDrillToWeek(base, TEST_DRILLS, { drillId: 'rc-1', date: '2026-12-24', id: 'p', now: NOW });
    if (!first.ok) throw new Error('expected ok');
    expect(addDrillToWeek(first.state, TEST_DRILLS, { drillId: 'rc-1', date: '2026-12-24', id: 'q', now: NOW })).toEqual({ ok: false, error: 'That drill is already pinned to this day.' });
  });

  it('skips a planned drill today and moves another to a later day', () => {
    const pinned = addDrillToWeek(baseState(), TEST_DRILLS, { drillId: 'rc-1', date: '2026-12-24', id: 'p1', now: NOW });
    if (!pinned.ok) throw new Error('expected ok');
    const skipped = skipPlanDrill(pinned.state, { date: '2026-12-24', drillId: 'mv-1', movedTo: null, id: 's1', now: NOW });
    expect(skipped.ok).toBe(true);
    if (!skipped.ok) return;
    const moved = skipPlanDrill(skipped.state, { date: '2026-12-24', drillId: 'rc-1', movedTo: '2026-12-25', id: 's2', now: NOW });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;

    const today = generateDailyPlan(moved.state, TEST_DRILLS, at(24, 9));
    expect(today.items.map((i) => i.drillId)).toEqual(['mv-2']);
    expect(today.totalMinutes).toBe(5);

    const tomorrow = generateDailyPlan(moved.state, TEST_DRILLS, at(25, 9));
    const movedItem = tomorrow.items.find((i) => i.drillId === 'rc-1');
    expect(movedItem?.role).toBe('moved');
    expect(movedItem?.reason).toBe('Moved here from 2026-12-24.');
    expect(tomorrow.items.filter((i) => i.drillId === 'rc-1')).toHaveLength(1);

    expect(removePlanSkip(moved.state, 's1').planSkips.map((s) => s.id)).toEqual(['s2']);
    expect(skipPlanDrill(baseState(), { date: '2026-12-24', drillId: 'mv-1', movedTo: '2026-12-24', id: 's', now: NOW })).toEqual({ ok: false, error: 'Pick a different day to move it to.' });
    expect(skipPlanDrill(baseState(), { date: 'bad', drillId: 'mv-1', movedTo: null, id: 's', now: NOW })).toEqual({ ok: false, error: 'The day to skip is not valid.' });
  });

  it('keeps the plan stable while ticking items off and marks it complete', () => {
    const r = result({ id: 'r1', drillId: 'mv-1', dimension: 'movement', at: at(24, 9) });
    const state: PersistedState = { ...baseState(), sessions: [trainingSession('s1', r.at, [r])] };
    const plan = generateDailyPlan(state, TEST_DRILLS, at(24, 10));
    expect(plan.items.map((i) => i.drillId)).toEqual(['mv-1', 'mv-2']);
    expect(plan.items[0]!.done).toBe(true);
    expect(plan.items[1]!.done).toBe(false);
    expect(isPlanComplete(plan)).toBe(false);

    const r2 = result({ id: 'r2', drillId: 'mv-2', dimension: 'movement', at: at(24, 9, 30) });
    const done: PersistedState = { ...state, sessions: [{ ...state.sessions[0]!, results: [r, r2] }] };
    expect(isPlanComplete(generateDailyPlan(done, TEST_DRILLS, at(24, 10)))).toBe(true);
  });

  it('empties the plan on a rest day and clears it again', () => {
    const pinned = addDrillToWeek(baseState(), TEST_DRILLS, { drillId: 'rc-1', date: '2026-12-24', id: 'p', now: NOW });
    if (!pinned.ok) throw new Error('expected ok');
    const rest = setRestDay(pinned.state, '2026-12-24', true);
    expect(rest.ok).toBe(true);
    if (!rest.ok) return;
    const plan = generateDailyPlan(rest.state, TEST_DRILLS, at(24, 9));
    expect(plan.restDay).toBe(true);
    expect(plan.items).toEqual([]);
    expect(plan.totalMinutes).toBe(0);
    expect(isPlanComplete(plan)).toBe(false);

    const cleared = setRestDay(rest.state, '2026-12-24', false);
    if (!cleared.ok) throw new Error('expected ok');
    expect(cleared.state.restDays).toEqual([]);
    expect(generateDailyPlan(cleared.state, TEST_DRILLS, at(24, 9)).items.map((i) => i.drillId)).toContain('rc-1');
    expect(setRestDay(baseState(), 'bad', true).ok).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Ranked session helpers (R13, R14, R15, R16)                         */
/* ------------------------------------------------------------------ */

describe('ranked warnings, duration, archetype tags and Elo milestones (R13–R16)', () => {
  const open = session('rs1', at(24, 17).toISOString(), null);
  const sets = [
    rankedSet('a', 'rs1', at(24, 17, 10).toISOString(), 'loss'),
    rankedSet('b', 'rs1', at(24, 17, 20).toISOString(), 'loss'),
  ];

  it('warns after two losses in a row without blocking play', () => {
    const warning = lossRunWarning(open, sets, at(24, 17, 30));
    expect(warning?.kind).toBe('loss-run');
    expect(warning?.lossStreak).toBe(2);
    expect(warning?.message).toMatch(/playing on is your call/);
    expect(lossRunWarning(open, sets.slice(0, 1), at(24, 17, 30))).toBeNull();
    expect(lossRunWarning({ ...open, endedAt: at(24, 17, 30).toISOString() }, sets, at(24, 18))).toBeNull();
  });

  it('warns at the chosen set or minute limit', () => {
    const fiveWins = Array.from({ length: 5 }, (_, i) => rankedSet(`w${i}`, 'rs1', at(24, 17, 10 + i).toISOString(), 'win'));
    expect(lossRunWarning(open, fiveWins, at(24, 17, 30))?.kind).toBe('max-sets');
    expect(lossRunWarning(open, [], at(24, 18, 10))?.kind).toBe('max-minutes');
  });

  it('measures session duration from local timestamps', () => {
    expect(sessionDurationMinutes({ startedAt: at(24, 17).toISOString(), endedAt: at(24, 17, 45).toISOString() }, NOW)).toBe(45);
    expect(sessionDurationMinutes({ startedAt: at(24, 17).toISOString(), endedAt: null }, at(24, 17, 30))).toBe(30);
    expect(sessionDurationMinutes({ startedAt: at(24, 18).toISOString(), endedAt: at(24, 17).toISOString() }, NOW)).toBe(0);
  });

  it('normalises player-described opponent tags', () => {
    expect(sanitizeArchetypeTags([' Aggressive ', 'aggressive', 'Zone\u0007-Control', '', 'A'.repeat(40), 'rushdown', 'passive', 'counter'])).toEqual([
      'aggressive',
      'zone-control',
      'aaaaaaaaaaaaaaaaaaaaaaaa',
      'rushdown',
    ]);
    expect(sanitizeArchetypeTags([' ', ''])).toEqual([]);
    expect(OPPONENT_TAG_HINTS).toContain('aggressive');
    expect(OPPONENT_TAG_HINTS.length).toBe(6);
  });

  it('marks Elo milestones crossed between synced snapshots only', () => {
    const syncs = [
      sync('s1', at(20, 12).toISOString(), 1540),
      sync('s2', at(21, 12).toISOString(), 1610),
      sync('s3', at(22, 12).toISOString(), 1580),
      sync('other', at(22, 13).toISOString(), 1800, { brawlhallaId: 999 }),
      sync('all', at(22, 14).toISOString(), 1700, { mode: 'all' }),
    ];
    const marks = eloMilestones(syncs, 12345, 100);
    expect(marks.map((m) => [m.threshold, m.direction, m.rating, m.at])).toEqual([
      [1600, 'up', 1610, at(21, 12).toISOString()],
      [1600, 'down', 1580, at(22, 12).toISOString()],
    ]);
    expect(eloMilestones(syncs, 12345, 0)).toEqual([]);
    expect(eloMilestones([syncs[0]!], 12345)).toEqual([]);
    expect(eloMilestones([sync('n', at(20, 12).toISOString(), null)], 12345)).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Replay markers, tags, comparisons and loop ranges (R21, R22, R24, R30) */
/* ------------------------------------------------------------------ */

describe('replay review additions (R21, R22, R24, R30)', () => {
  const marker = (id: string, atSec: number | null, endSec?: number | null, text = `Marker ${id}`): ReplayMarker => ({
    id,
    atSec,
    tag: 'recovery',
    text,
    ...(endSec !== undefined ? { endSec } : {}),
  });

  it('labels marker ranges and clocks', () => {
    expect(markerClock(42)).toBe('0:42');
    expect(markerClock(125)).toBe('2:05');
    expect(markerRangeLabel(marker('a', 42, 51))).toBe('0:42–0:51');
    expect(markerRangeLabel(marker('b', 83, 125))).toBe('1:23–2:05');
    expect(markerRangeLabel(marker('c', 42))).toBe('0:42');
    expect(markerRangeLabel(marker('d', null))).toBe('—');
    expect(markerRangeLabel(marker('e', 42, 41))).toBe('0:42');
    expect(hasMarkerRange(marker('a', 42, 51))).toBe(true);
    expect(hasMarkerRange(marker('c', 42))).toBe(false);
    expect(hasMarkerRange(marker('d', null, 10))).toBe(false);
  });

  it('writes version 2 sidecars with marker ranges and still reads version 1 sidecars', () => {
    expect(SIDECAR_VERSION).toBe(2);
    const current = note('n2', {
      markers: [marker('m1', 42, 51), marker('m2', 10)],
      tags: ['recovery', 'review'],
    });
    const sidecar = buildSidecar(current, NOW);
    expect(sidecar.version).toBe(2);
    const parsed = parseSidecar(JSON.stringify(sidecar));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.value.note.markers[0]).toMatchObject({ atSec: 42, endSec: 51 });
    expect(parsed.value.note.markers[1]!.endSec).toBeUndefined();

    const legacy = { ...sidecar, version: 1, note: { ...sidecar.note, markers: [{ id: 'm1', atSec: 42, tag: 'recovery', text: 'Old marker' }] } };
    const old = parseSidecar(JSON.stringify(legacy));
    expect(old.ok).toBe(true);
    if (old.ok) {
      expect(old.value.version).toBe(1);
      expect(old.value.note.markers[0]!.endSec).toBeUndefined();
    }
  });

  it('rejects an invalid range end', () => {
    const sidecar = buildSidecar(note('n2', { markers: [marker('m1', 42, 51)] }), NOW);
    const tooEarly = { ...sidecar, note: { ...sidecar.note, markers: [{ id: 'm1', atSec: 42, endSec: 30, tag: 'recovery', text: 'x' }] } };
    expect(parseSidecar(JSON.stringify(tooEarly))).toEqual({ ok: false, error: 'Invalid note: markers[0].endSec must not be before atSec' });
    const withoutStart = { ...sidecar, note: { ...sidecar.note, markers: [{ id: 'm1', atSec: null, endSec: 30, tag: 'recovery', text: 'x' }] } };
    expect(parseSidecar(JSON.stringify(withoutStart))).toEqual({ ok: false, error: 'Invalid note: markers[0].endSec needs an atSec start time' });
    const negative = { ...sidecar, note: { ...sidecar.note, markers: [{ id: 'm1', atSec: 42, endSec: -1, tag: 'recovery', text: 'x' }] } };
    expect(parseSidecar(JSON.stringify(negative))).toEqual({ ok: false, error: 'Invalid note: markers[0].endSec must be a non-negative number or null' });
  });

  it('bundles notes at version 2 and still accepts a version 1 bundle', () => {
    expect(BUNDLE_VERSION).toBe(2);
    const notes = [note('n1', { markers: [marker('m1', 42, 51)] })];
    const bundle = buildNoteBundle(notes, NOW);
    expect(bundle.version).toBe(2);
    const parsed = parseNoteBundle(JSON.stringify(bundle));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.value.notes[0]!.markers[0]).toMatchObject({ atSec: 42, endSec: 51 });

    const legacy = { ...bundle, version: 1, notes: [{ ...notes[0]!, markers: [{ id: 'm1', atSec: 42, tag: 'recovery', text: 'Old' }] }] };
    const old = parseNoteBundle(JSON.stringify(legacy));
    expect(old.ok).toBe(true);
    if (old.ok) expect(old.value.version).toBe(1);
    expect(parseNoteBundle(JSON.stringify({ ...bundle, version: 3 }))).toEqual({
      ok: false,
      error: 'Bundle version 3 was written by a newer Forge. Update the app before importing it.',
    });
  });

  it('suggests tag chips that map to existing dimensions', () => {
    expect(NOTE_TAG_SUGGESTIONS.map((s) => [s.id, s.dimension])).toEqual([
      ['recovery', 'recovery'],
      ['neutral', 'neutral'],
      ['edge-guard', 'recovery'],
      ['mindset', 'composure'],
    ]);
  });

  it('finds the previous review of the same replay file and compares the two', () => {
    const previous = note('n1', {
      title: 'Earlier look',
      createdAt: at(20, 12).toISOString(),
      updatedAt: at(20, 12).toISOString(),
      replayFileName: 'Match-0001.bhreplay',
      tags: ['recovery'],
      summary: 'Returned low.',
      nextAction: 'Save the jump.',
      markers: [marker('m1', 12, undefined, 'Jumped from under the ledge'), marker('m2', 30, undefined, 'Dodged early')],
    });
    const current = note('n2', {
      createdAt: at(24, 12).toISOString(),
      updatedAt: at(24, 12).toISOString(),
      replayFileName: 'match-0001.bhreplay',
      tags: ['recovery', 'review'],
      summary: 'Returned low again.',
      nextAction: 'Jump first, then dodge.',
      markers: [marker('m3', 12, undefined, 'Jumped from under the ledge'), marker('m4', 40, undefined, 'Moved to stage early')],
    });
    const later = note('n3', { createdAt: at(25, 12).toISOString(), updatedAt: at(25, 12).toISOString(), replayFileName: 'match-0001.bhreplay' });
    const otherFile = note('n4', { createdAt: at(23, 12).toISOString(), updatedAt: at(23, 12).toISOString(), replayFileName: 'match-0002.bhreplay' });

    expect(previousNoteForFile([previous, current, later, otherFile], current, current.updatedAt)?.id).toBe('n1');
    expect(previousNoteForFile([previous, later], current, current.updatedAt)?.id).toBe('n1');
    expect(previousNoteForFile([current, otherFile], current, current.updatedAt)).toBeNull();
    expect(previousNoteForFile([previous], note('x', { replayFileName: '' }), NOW.toISOString())).toBeNull();

    const diff = compareNotes(previous, current);
    expect(diff.previous.id).toBe('n1');
    expect(diff.summaryChanged).toBe(true);
    expect(diff.nextActionChanged).toBe(true);
    expect(diff.tagsAdded).toEqual(['review']);
    expect(diff.tagsRemoved).toEqual([]);
    expect(diff.markersAdded.map((m) => m.id)).toEqual(['m4']);
    expect(diff.markersRemoved.map((m) => m.id)).toEqual(['m2']);

    const same = compareNotes(previous, { ...previous });
    expect(same.summaryChanged).toBe(false);
    expect(same.markersAdded).toEqual([]);
    expect(same.markersRemoved).toEqual([]);
  });

  it('returns the loop range of a ranged marker only when a loop has both ends', () => {
    expect(markerLoopRange(marker('a', 42, 51))).toEqual({ from: 42, to: 51 });
    expect(markerLoopRange(marker('b', 42))).toBeNull();
    expect(markerLoopRange(marker('c', null, 51))).toBeNull();
    expect(markerLoopRange(marker('d', 42, 42))).toEqual({ from: 42, to: 42 });
  });
});

/* ------------------------------------------------------------------ */
/* Habit helpers (R09, R26, R41, R43, R44, R50)                        */
/* ------------------------------------------------------------------ */

describe('habit helpers (R09, R26, R41, R43, R44, R50)', () => {
  function withDrillResults(rows: { id: string; day: number; quality: number; dimension?: Dimension; drillId?: string }[]): PersistedState {
    const results = rows.map((row) =>
      result({ id: row.id, drillId: row.drillId ?? 'mv-1', dimension: row.dimension ?? 'movement', at: at(row.day, 10), quality: row.quality }),
    );
    const sessions = results.map((r, i) => trainingSession(`s${i}`, r.at, [r]));
    return { ...baseState(), sessions };
  }

  it('suggests a ramp from the last 14 days without touching the plan', () => {
    expect(rampSuggestion(baseState(), NOW)).toBeNull();
    expect(rampSuggestion(withDrillResults([{ id: 'a', day: 12, quality: 4 }]), NOW)?.kind).toBe('restart');
    expect(
      rampSuggestion(
        withDrillResults([
          { id: 'a', day: 21, quality: 4 },
          { id: 'b', day: 22, quality: 4 },
          { id: 'c', day: 23, quality: 5 },
        ]),
        NOW,
      )?.kind,
    ).toBe('step-up');
    expect(
      rampSuggestion(
        withDrillResults([
          { id: 'a', day: 21, quality: 2 },
          { id: 'b', day: 22, quality: 2 },
          { id: 'c', day: 23, quality: 3 },
          { id: 'd', day: 24, quality: 2 },
        ]),
        NOW,
      )?.kind,
    ).toBe('ease-back');
    expect(
      rampSuggestion(
        withDrillResults([
          { id: 'a', day: 23, quality: 4 },
          { id: 'b', day: 24, quality: 2 },
        ]),
        NOW,
      ),
    ).toBeNull();
  });

  it('counts consecutive weeks with at least one review note', () => {
    const thisWeek = { ...note('n1'), createdAt: at(23, 12).toISOString(), updatedAt: at(23, 12).toISOString() };
    const lastWeek = { ...note('n2'), createdAt: at(16, 12).toISOString(), updatedAt: at(16, 12).toISOString() };
    expect(reviewStreak(baseState(), NOW)).toEqual({ weeks: 0, thisWeek: false });
    expect(reviewStreak({ ...baseState(), replayNotes: [thisWeek, lastWeek] }, NOW)).toEqual({ weeks: 2, thisWeek: true });
    expect(reviewStreak({ ...baseState(), replayNotes: [lastWeek] }, NOW)).toEqual({ weeks: 1, thisWeek: false });
    expect(reviewStreak({ ...baseState(), replayNotes: [{ ...lastWeek, createdAt: at(1, 12).toISOString() }] }, NOW)).toEqual({ weeks: 0, thisWeek: false });
  });

  it('summarises the rolling two-week digest and compares calendar weeks', () => {
    const state = withDrillResults([
      { id: 'a', day: 24, quality: 4 },
      { id: 'b', day: 15, quality: 3 },
      { id: 'c', day: 22, quality: 5 },
    ]);
    const digest = weeklyDigest(state, NOW, { 'mv-1': 5 });
    expect(digest.current.drills).toBe(2);
    expect(digest.current.minutes).toBe(10);
    expect(digest.current.activeDays).toBe(2);
    expect(digest.previous.drills).toBe(1);
    expect(digest.previous.minutes).toBe(5);
    expect(digest.delta).toEqual({ minutes: 5, sessions: 1, activeDays: 1 });

    const withRanked: PersistedState = {
      ...state,
      rankedSessions: [session('rs1', at(22, 17).toISOString(), at(22, 18).toISOString())],
      rankedSets: [rankedSet('set1', 'rs1', at(22, 17, 30).toISOString(), 'win'), rankedSet('set2', 'rs1', at(22, 17, 40).toISOString(), 'loss')],
    };
    const week = compareWeeks(withRanked, at(23, 12), { 'mv-1': 5 });
    expect(week.current.startKey).toBe('2026-12-21');
    expect(week.previous.startKey).toBe('2026-12-14');
    expect(week.current.drills).toBe(2);
    expect(week.current.rankedSets).toBe(2);
    expect(week.current.wins).toBe(1);
    expect(week.current.losses).toBe(1);
    expect(week.previous.drills).toBe(1);
  });

  it('describes an inactive week gently and returns nothing once there is activity', () => {
    const quiet = withDrillResults([{ id: 'a', day: 10, quality: 3 }]);
    const summary = restWeekSummary(quiet, NOW);
    expect(summary?.lastActiveDate).toBe('2026-12-10');
    expect(summary?.message).toMatch(/rest week is fine/);
    expect(summary?.message).not.toMatch(/lost|lazy|streak/i);
    expect(restWeekSummary(withDrillResults([{ id: 'a', day: 24, quality: 3 }]), NOW)).toBeNull();
    expect(restWeekSummary(baseState(), NOW)?.lastActiveDate).toBeNull();
  });

  it('builds daily trend points per area for small multiples', () => {
    const state = withDrillResults([
      { id: 'a', day: 24, quality: 4 },
      { id: 'b', day: 24, quality: 2 },
      { id: 'c', day: 23, quality: 5, dimension: 'recovery', drillId: 'rc-1' },
    ]);
    const series = dimensionTrendSeries(state, 'movement', NOW, 14);
    expect(series).toHaveLength(14);
    expect(series[series.length - 1]).toEqual({ date: '2026-12-24', avg: 3, count: 2 });
    expect(series[series.length - 2]).toEqual({ date: '2026-12-23', avg: null, count: 0 });
    expect(series[0]!.date).toBe('2026-12-11');

    const all = allDimensionTrends(state, NOW, 7);
    expect(all.map((s) => s.dimension)).toEqual([...DIMENSIONS]);
    expect(all.every((s) => s.points.length === 7)).toBe(true);
    expect(all.find((s) => s.dimension === 'recovery')?.points[all[0]!.points.length - 2]).toMatchObject({ avg: 5, count: 1 });
  });
});

/* ------------------------------------------------------------------ */
/* Bot pass dates, milestones, roster diff                             */
/* ------------------------------------------------------------------ */

describe('bot-gate pass dates, milestones and roster diff (R05, R49, R56)', () => {
  const tiers: BotTier[] = [
    { id: 't1', name: 'Tier 1', order: 1, summary: '', criteria: [], passesRequired: 2, drillIds: [], provenance: PROVENANCE },
    { id: 't2', name: 'Tier 2', order: 2, summary: '', criteria: [], passesRequired: 1, drillIds: [], provenance: PROVENANCE },
    { id: 't3', name: 'Tier 3', order: 3, summary: '', criteria: [], passesRequired: 1, drillIds: [], provenance: PROVENANCE },
  ];
  const attempt = (id: string, tierId: string, day: number, passed: boolean): BotAttempt => ({ id, tierId, at: at(day, 12).toISOString(), passed, note: '' });

  it('records the date the required passes were reached, stopping at the first unpassed tier', () => {
    const attempts = [
      attempt('a1', 't1', 20, false),
      attempt('a2', 't1', 21, true),
      attempt('a3', 't1', 23, true),
      attempt('a4', 't2', 24, true),
    ];
    expect(botGatePassDates(attempts, [...tiers].reverse())).toEqual({ t1: at(23, 12).toISOString(), t2: at(24, 12).toISOString() });
    // A pass attempt on tier 3 is counted once tier 2 is passed; an earlier gap stops the ladder.
    expect(botGatePassDates([...attempts, attempt('a5', 't3', 24, true)], tiers)).toEqual({
      t1: at(23, 12).toISOString(),
      t2: at(24, 12).toISOString(),
      t3: at(24, 12).toISOString(),
    });
    expect(botGatePassDates([attempt('a2', 't1', 21, true), attempt('a4', 't2', 24, true)], tiers)).toEqual({});
    expect(botGatePassDates([], tiers)).toEqual({});
  });

  it('adds the ten-notes and first-event milestones and a text direction glyph', () => {
    const empty = milestones(baseState());
    expect(empty.find((m) => m.id === 'ten-notes')?.earned).toBe(false);
    expect(empty.find((m) => m.id === 'first-event')?.earned).toBe(false);

    const notes = Array.from({ length: 10 }, (_, i) => note(`n${i}`));
    const event = {
      id: 'e1',
      name: 'Local bracket',
      date: '2026-12-20',
      game: 'brawlhalla-1v1' as const,
      format: 'Double elimination',
      placement: 'Top 8',
      wins: 1,
      losses: 2,
      wentWell: 'Settled early.',
      toFix: 'Nerves in game one.',
      nextAction: 'Two minutes of breathing before the first set.',
      createdAt: NOW.toISOString(),
    };
    const rich = milestones({ ...baseState(), replayNotes: notes, events: [event] });
    expect(rich.find((m) => m.id === 'ten-notes')?.earned).toBe(true);
    expect(rich.find((m) => m.id === 'first-event')?.earned).toBe(true);

    expect(trendGlyph(3)).toBe('▲');
    expect(trendGlyph(-2)).toBe('▼');
    expect(trendGlyph(0)).toBe('');
    expect(trendGlyph(null)).toBe('');
  });

  const legend = (brawlhallaId: number, name: string, weaponIds: string[], stats: LiveLegend['stats']): LiveLegend => ({ brawlhallaId, id: name.toLowerCase(), name, weaponIds, stats });
  const stats = { strength: 6, dexterity: 6, defense: 5, speed: 5 };

  it('diffs a refreshed roster against the cached one', () => {
    const before = [legend(1, 'Alpha', ['sword', 'hammer'], stats), legend(2, 'Beta', ['bow', 'spear'], stats)];
    const after = [legend(1, 'Alpha', ['sword', 'hammer'], { ...stats, strength: 7 }), legend(3, 'Gamma', ['orb', 'gauntlets'], stats)];
    expect(diffRoster(null, after)).toEqual({ compared: false, added: [], removed: [], changed: [], hasChanges: false });
    const diff = diffRoster(before, after);
    expect(diff.compared).toBe(true);
    expect(diff.hasChanges).toBe(true);
    expect(diff.added).toEqual(['Gamma']);
    expect(diff.removed).toEqual(['Beta']);
    expect(diff.changed).toEqual([{ name: 'Alpha', fields: ['stats.strength'], summary: 'strength 6 → 7' }]);
    expect(diffRoster(before, before)).toEqual({ compared: true, added: [], removed: [], changed: [], hasChanges: false });
  });
});

/* ------------------------------------------------------------------ */
/* Templates, scrims, checklist, season archive, dismissals (R03, R12, R17, R19, R37, R92, R96) */
/* ------------------------------------------------------------------ */

describe('templates, scrims, checklist, season archive and dismissals', () => {
  it('validates a session template', () => {
    const built = buildSessionTemplate({ name: '  Short set  ', drillIds: ['mv-1', 'mv-1', 'rc-1'] }, TEST_DRILLS, 't1', NOW);
    expect(built).toEqual({ ok: true, template: { id: 't1', name: 'Short set', drillIds: ['mv-1', 'rc-1'], createdAt: NOW.toISOString() } });
    expect(buildSessionTemplate({ name: '   ', drillIds: ['mv-1'] }, TEST_DRILLS, 't', NOW)).toEqual({ ok: false, error: 'Give the template a short name.' });
    expect(buildSessionTemplate({ name: 'x'.repeat(61), drillIds: ['mv-1'] }, TEST_DRILLS, 't', NOW).ok).toBe(false);
    expect(buildSessionTemplate({ name: 'Set', drillIds: ['missing'] }, TEST_DRILLS, 't', NOW)).toEqual({ ok: false, error: 'A drill in this template is not in the drill list.' });
    expect(buildSessionTemplate({ name: 'Set', drillIds: [] }, TEST_DRILLS, 't', NOW)).toEqual({ ok: false, error: 'Pick at least one drill for the template.' });
    const tooMany = Array.from({ length: 13 }, (_, i) => drill(`d${i}`, 'movement', 1, 3));
    expect(buildSessionTemplate({ name: 'Set', drillIds: tooMany.map((d) => d.id) }, tooMany, 't', NOW).ok).toBe(false);
  });

  it('validates a crew / scrim entry', () => {
    const built = buildScrim({ opponent: '  Crew-mate  ', score: ' 2-1 ', note: ' Close sets. ' }, 's1', NOW);
    expect(built).toEqual({ ok: true, scrim: { id: 's1', at: NOW.toISOString(), opponent: 'Crew-mate', score: '2-1', note: 'Close sets.' } });
    expect(buildScrim({ opponent: '   ', score: '2-1', note: '' }, 's', NOW).ok).toBe(false);
    expect(buildScrim({ opponent: 'Crew', score: '  ', note: '' }, 's', NOW).ok).toBe(false);
  });

  it('tracks the pre-ranked checklist per local day', () => {
    const empty = baseState();
    expect(checklistForDate(empty, '2026-12-24')).toEqual({ warmup: false, 'stopping-rule': false, water: false });
    expect(checklistComplete(checklistForDate(empty, '2026-12-24'))).toBe(false);

    let state = setChecklistItem(empty, '2026-12-24', 'warmup', true);
    state = setChecklistItem(state, '2026-12-24', 'stopping-rule', true);
    expect(checklistComplete(checklistForDate(state, '2026-12-24'))).toBe(false);
    state = setChecklistItem(state, '2026-12-24', 'water', true);
    expect(checklistComplete(checklistForDate(state, '2026-12-24'))).toBe(true);
    expect(checklistForDate(state, '2026-12-25').water).toBe(false);
    expect(state.preRankedChecklists).toHaveLength(1);

    state = setChecklistItem(state, '2026-12-24', 'water', false);
    expect(checklistForDate(state, '2026-12-24').water).toBe(false);
    expect(setChecklistItem(state, 'not-a-day', 'water', true)).toBe(state);
  });

  it('archives the season totals locally without touching the ranked logs', () => {
    const state: PersistedState = {
      ...baseState(),
      settings: { ...baseState().settings, brawlhallaId: 12345 },
      rankedSessions: [session('rs1', at(24, 17).toISOString(), at(24, 18).toISOString())],
      rankedSets: [rankedSet('s1', 'rs1', at(24, 17, 10).toISOString(), 'win'), rankedSet('s2', 'rs1', at(24, 17, 20).toISOString(), 'loss'), rankedSet('s3', 'rs1', at(24, 17, 30).toISOString(), 'loss')],
      statsSyncs: [sync('y1', at(20, 12).toISOString(), 1500), sync('y2', at(24, 12).toISOString(), 1580)],
    };
    const archived = archiveSeason(state, '  Season 12  ', NOW, 'sa1');
    expect(archived.ok).toBe(true);
    if (!archived.ok) return;
    expect(archived.archive).toEqual({ id: 'sa1', label: 'Season 12', archivedAt: NOW.toISOString(), rankedSets: 3, wins: 1, losses: 2, lastRating: 1580 });
    expect(archived.state.seasonArchives).toEqual([archived.archive]);
    expect(archived.state.rankedSets).toHaveLength(3);

    const second = archiveSeason(archived.state, '   ', NOW, 'sa2');
    if (!second.ok) throw new Error('expected ok');
    expect(second.archive.label).toBe('Season archived 2026-12-24');
    expect(second.state.seasonArchives.map((a) => a.id)).toEqual(['sa2', 'sa1']);
    expect(archiveSeason(baseState(), 'S', NOW, 'sa').ok && (archiveSeason(baseState(), 'S', NOW, 'sa') as { archive: { lastRating: number | null } }).archive.lastRating).toBeNull();
  });

  it('remembers tour, weekly-review and what’s-new dismissals', () => {
    const base = baseState();
    const seen = markTourSeen(base, 'train');
    expect(seen.toursSeen).toEqual(['train']);
    expect(markTourSeen(seen, 'train')).toBe(seen);
    expect(markWeeklyReviewSeen(base, '2026-12-21').weeklyReviewSeen).toBe('2026-12-21');
    expect(dismissWhatsNew(base, APP_VERSION).seenWhatsNew).toBe(APP_VERSION);
  });
});

/* ------------------------------------------------------------------ */
/* Print builders and export-everything (R60, R63, R79)                */
/* ------------------------------------------------------------------ */

describe('print builders and export-everything (R60, R63, R79)', () => {
  it('builds a one-page practice sheet for the week', () => {
    const state = setRestDay(baseState(), '2026-12-26', true);
    if (!state.ok) throw new Error('expected ok');
    const doc = buildPracticeSheet(state.state, TEST_DRILLS, NOW);
    expect(doc.title).toBe('Practice sheet 2026-12-21 to 2026-12-27');
    const text = doc.lines.join('\n');
    expect(text).toContain('Mon 2026-12-21 — Movement (11 min)');
    expect(text).toContain('  [ ] Drill mv-1 · 6 min · tier 1');
    expect(text).toContain('Sat 2026-12-26 — rest day');
    expect(text).toContain('Planned: 12 blocks, 66 minutes.');
    expect(printableText(doc).endsWith('\n')).toBe(true);
  });

  it('renders a guide as printable text with its source and status', () => {
    const blocks: GuideBlock[] = [
      { kind: 'paragraph', text: 'A plain paragraph.' },
      { kind: 'list', items: ['One', 'Two'] },
      { kind: 'steps', items: ['First', 'Second'] },
      { kind: 'callout', tone: 'important', title: 'Careful', text: 'State the limit here.' },
      { kind: 'table', columns: ['A', 'B'], rows: [['1', '2']] },
    ];
    const guide: HelpGuide = {
      id: 'g1',
      title: 'Test guide',
      summary: 'Short summary.',
      minutes: 4,
      source: 'Forge-authored test guide',
      provenance: PROVENANCE,
      sections: [{ id: 's1', heading: 'First section', lead: 'A lead line.', blocks, drillIds: ['mv-1'] }],
    };
    const doc = buildGuidePrintText(guide);
    expect(doc.title).toBe('Test guide');
    const text = doc.lines.join('\n');
    expect(text).toContain('Status: authored · confidence: medium. synthetic test data');
    expect(text).toContain('FIRST SECTION');
    expect(text).toContain('  - One');
    expect(text).toContain('  1. First');
    expect(text).toContain('[IMPORTANT] Careful: State the limit here.');
    expect(text).toContain('A | B');
    expect(text).toContain('1 | 2');
  });

  it('builds every export in one call, keeping the backup restorable', () => {
    const state = setRestDay(baseState(), '2026-12-26', true);
    if (!state.ok) throw new Error('expected ok');
    const files = buildAllExports(state.state, TEST_DRILLS, NOW);
    expect(files).toHaveLength(10);
    expect(files.map((f) => f.mime).slice(0, 2)).toEqual(['application/json', 'text/csv']);
    expect(files.map((f) => f.fileName)).toContain('sage-forge-practice-sheet-2026-12-24.txt');
    expect(new Set(files.map((f) => f.fileName)).size).toBe(10);
    const backupFile = files[0]!;
    const restored = restoreFromText(backupFile.text, NOW);
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.state.restDays).toEqual(['2026-12-26']);
    expect(files[9]!.text).toContain('Sat 2026-12-26 — rest day');
  });
});

/* ------------------------------------------------------------------ */
/* What’s-new, shortcuts and content version (R90, R92, R99)           */
/* ------------------------------------------------------------------ */

describe('what’s-new card and keyboard shortcuts (R90, R92, R99)', () => {
  it('shows the what’s-new entry for the current version until dismissed', () => {
    expect(APP_VERSION).toBe('3.0.0-remake.20');
    expect(WHATS_NEW[0]!.version).toBe(APP_VERSION);
    expect(whatsNewFor(null)?.version).toBe(APP_VERSION);
    expect(whatsNewFor(APP_VERSION)).toBeNull();
    expect(whatsNewFor('3.0.0-remake.15')?.version).toBe(APP_VERSION);
    expect(whatsNewFor('3.0.0-remake.15')?.items.length).toBeGreaterThan(0);
  });

  it('resolves shortcut overrides and finds the pressed shortcut', () => {
    expect(SHORTCUT_DEFS.map((d) => d.defaultKey).join('')).toBe('?1234567m89hs');
    expect(new Set(SHORTCUT_DEFS.map((d) => d.defaultKey)).size).toBe(SHORTCUT_DEFS.length);
    const defaults = resolveShortcuts({});
    expect(defaults.train).toBe('2');
    expect(resolveShortcuts({ train: 't', home: 'q' })).toMatchObject({ train: 't', home: 'q', lab: '3' });
    // An invalid key falls back to the default.
    expect(resolveShortcuts({ train: '!!' }).train).toBe('2');
    // A duplicate keeps the earlier shortcut and the later one falls back to its default.
    expect(resolveShortcuts({ home: 'x', train: 'x' })).toMatchObject({ home: 'x', train: '2', lab: '3' });

    expect(shortcutForPressed(defaults, '?')?.id).toBe('sheet');
    expect(shortcutForPressed(defaults, '2')?.view).toBe('train');
    expect(shortcutForPressed(defaults, 'H')?.view).toBe('help');
    expect(shortcutForPressed({ ...defaults, train: 't' }, 'T')?.id).toBe('train');
    expect(shortcutForPressed(defaults, 'z')).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Storage: new state fields, repairs, backup round trip, reminders    */
/* ------------------------------------------------------------------ */

describe('storage for the 3.0.0-remake.15 additions', () => {
  const full = (): PersistedState => ({
    ...baseState(),
    planPins: [{ id: 'p1', date: '2026-12-24', drillId: 'mv-1', repeat: 'mwf', createdAt: NOW.toISOString() }],
    planSkips: [{ id: 'k1', date: '2026-12-24', drillId: 'mv-2', movedTo: '2026-12-25', createdAt: NOW.toISOString() }],
    restDays: ['2026-12-26'],
    sessionTemplates: [{ id: 't1', name: 'Short', drillIds: ['mv-1', 'rc-1'], createdAt: NOW.toISOString() }],
    scrims: [{ id: 'c1', at: NOW.toISOString(), opponent: 'Crew', score: '2-1', note: '' }],
    seasonArchives: [{ id: 'sa1', label: 'Season 12', archivedAt: NOW.toISOString(), rankedSets: 2, wins: 1, losses: 1, lastRating: 1500 }],
    preRankedChecklists: [{ date: '2026-12-24', items: { warmup: true, 'stopping-rule': false, water: true } }],
    weeklyReviewSeen: '2026-12-21',
    toursSeen: ['train', 'ranked'],
    seenWhatsNew: '3.0.0-remake.15',
    reminders: [{ id: 'r1', date: '2026-12-24', time: '18:00', label: 'Review', repeat: 'none', doneAt: null, drillId: 'mv-1' }],
    settings: { reduceMotion: false, brawlhallaId: null, theme: 'contrast', fontSize: 'large', plainLanguage: true, largeTargets: true, chime: true, eventThemes: false, shortcuts: { train: 't' } },
  });

  it('keeps the new fields through the backup round trip', () => {
    const state = full();
    const restored = restoreFromText(backupToText(createBackup(state, NOW)), NOW);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.state.planPins).toEqual(state.planPins);
    expect(restored.state.planSkips).toEqual(state.planSkips);
    expect(restored.state.restDays).toEqual(state.restDays);
    expect(restored.state.sessionTemplates).toEqual(state.sessionTemplates);
    expect(restored.state.scrims).toEqual(state.scrims);
    expect(restored.state.seasonArchives).toEqual(state.seasonArchives);
    expect(restored.state.preRankedChecklists).toEqual(state.preRankedChecklists);
    expect(restored.state.weeklyReviewSeen).toBe('2026-12-21');
    expect(restored.state.toursSeen).toEqual(['train', 'ranked']);
    expect(restored.state.seenWhatsNew).toBe('3.0.0-remake.15');
    expect(restored.state.settings).toEqual(state.settings);
    expect(restored.state.reminders[0]!.drillId).toBe('mv-1');
  });

  it('accepts a saved state that predates the new fields without flagging damage', () => {
    const old = JSON.parse(JSON.stringify(baseState())) as Record<string, unknown>;
    for (const key of ['planPins', 'planSkips', 'restDays', 'sessionTemplates', 'scrims', 'seasonArchives', 'preRankedChecklists', 'toursSeen', 'weeklyReviewSeen', 'seenWhatsNew']) delete old[key];
    const kept = migrateState(old, NOW);
    expect(kept).toMatchObject({ ok: true, migrated: false, repaired: false });
    if (!kept.ok) return;
    expect(kept.repairs).toEqual([]);
    expect(kept.state.planPins).toEqual([]);
    expect(kept.state.restDays).toEqual([]);
    expect(kept.state.weeklyReviewSeen).toBeNull();
    expect(kept.state.seenWhatsNew).toBeNull();
  });

  it('sanitises damaged additions and lists each repair for the player', () => {
    const raw = JSON.parse(JSON.stringify(full())) as Record<string, unknown>;
    raw.planPins = [raw.planPins instanceof Array ? raw.planPins[0] : {}, 'broken', 7];
    raw.restDays = ['2026-12-26', 'nope', '2026-12-26'];
    raw.toursSeen = ['train', '', 42];
    raw.weeklyReviewSeen = 'not-a-date';
    raw.seenWhatsNew = 99;
    raw.scrims = { not: 'a list' };
    raw.rosterCache = { fetchedAt: 'bad', legends: [{ brawlhallaId: 1 }] };
    raw.settings = { ...(raw.settings as object), theme: 'neon', fontSize: 'huge', eventThemes: 'sometimes', shortcuts: { train: 't', home: '!!', lab: 5 } };

    const out = migrateState(raw, NOW);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.repaired).toBe(true);
    expect(out.state.planPins.map((p) => p.id)).toEqual(['p1']);
    expect(out.state.restDays).toEqual(['2026-12-26']);
    expect(out.state.toursSeen).toEqual(['train']);
    expect(out.state.weeklyReviewSeen).toBeNull();
    expect(out.state.seenWhatsNew).toBeNull();
    expect(out.state.scrims).toEqual([]);
    expect(out.state.seasonArchives).toHaveLength(1);
    expect(out.state.rosterCache).toBeNull();
    expect(out.state.settings.theme).toBe('midnight');
    expect(out.state.settings.fontSize).toBe('comfortable');
    expect(out.state.settings.eventThemes).toBe(true);
    expect(out.state.settings.shortcuts).toEqual({ train: 't' });
    expect(out.repairs).toEqual(
      expect.arrayContaining([
        'planPins: 2 invalid entries were removed.',
        'restDays: 1 invalid date entry was removed.',
        'toursSeen: 2 invalid entries were removed.',
        'weeklyReviewSeen: invalid date was reset to none.',
        'seenWhatsNew: invalid value was reset to none.',
        'scrims: the saved value was not a list and was reset to empty.',
        'rosterCache: damaged legend cache was dropped; the bundled roster is used.',
        'settings.theme: unknown theme was reset to Midnight.',
        'settings.fontSize: unknown text size was reset to Comfortable.',
        'settings.eventThemes: invalid value was reset to on.',
        'settings.shortcuts: 2 invalid bindings were removed.',
      ]),
    );
    expect(out.repairs.length).toBeGreaterThanOrEqual(10);
    expect(out.warning).toMatch(/reset to defaults/);
  });

  it('returns the repair list from loadState after a reload', () => {
    const raw = JSON.parse(JSON.stringify(full())) as Record<string, unknown>;
    raw.seenWhatsNew = 99;
    const store = createMemoryStore({ [STORAGE_KEY]: JSON.stringify(raw) });
    const outcome = loadState(store, NOW);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.status).toBe('repaired');
    expect(outcome.repairs).toEqual(['seenWhatsNew: invalid value was reset to none.']);
    expect(outcome.warning).toMatch(/reset to defaults/);

    saveState(store, full());
    const clean = loadState(store, NOW);
    if (!clean.ok) throw new Error('expected ok');
    expect(clean.repairs).toEqual([]);
  });

  it('validates and stores an optional reminder drill link', () => {
    expect(validateReminder({ date: '2026-12-24', time: '18:00', label: 'x', drillId: 7 as unknown as string })).toBe('That drill link is not valid.');
    expect(validateReminder({ date: '2026-12-24', time: '18:00', label: 'x', drillId: 'd'.repeat(81) })).toBe('That drill link is not valid.');
    expect(validateReminder({ date: '2026-12-24', time: '18:00', label: 'x', drillId: 'mv-1' })).toBeNull();
    const linked = buildReminder({ date: '2026-12-24', time: '18:00', label: 'Warm-up', drillId: 'mv-1' }, 'r1', NOW);
    expect(linked.ok && linked.reminder.drillId).toBe('mv-1');
    const blank = buildReminder({ date: '2026-12-24', time: '18:00', label: 'Warm-up', drillId: '' }, 'r2', NOW);
    expect(blank.ok && blank.reminder.drillId).toBeNull();
  });

  it('labels the new clearable sections', () => {
    expect(CLEAR_SECTIONS).toContain('scrims');
    expect(CLEAR_SECTIONS).toContain('season-archives');
  });
});

/* ------------------------------------------------------------------ */
/* Content additions (R01, R52, R53, R54)                              */
/* ------------------------------------------------------------------ */

describe('content additions for 3.0.0-remake.15', () => {
  it('ships drill variants and two new practice guides with drill links', () => {
    const variants = DRILLS.filter((d) => d.variant);
    expect(variants).toHaveLength(6);
    expect(variants.every((d) => d.provenance.status === 'authored')).toBe(true);
    expect(DRILLS.length).toBe(26);
    expect(GUIDES.length).toBe(7);
    const fresh = GUIDES.filter((g) => g.id === 'guide-building-a-warmup' || g.id === 'guide-reviewing-a-loss');
    expect(fresh).toHaveLength(2);
    for (const guide of fresh) {
      expect(guide.provenance.status).toBe('authored');
      const linked = guide.sections.flatMap((s) => s.drillIds ?? []);
      expect(linked.length).toBeGreaterThan(0);
      for (const id of linked) expect(DRILLS.some((d) => d.id === id), `${guide.id} links ${id}`).toBe(true);
    }
  });

  it('searches guides, library entries and file types with every query word required', () => {
    expect(contentSearch('')).toEqual([]);
    expect(contentSearch('   ')).toEqual([]);
    const warm = contentSearch('warm-up');
    expect(warm.some((r) => r.kind === 'guide' && r.id === 'guide-building-a-warmup' && typeof r.sectionId === 'string')).toBe(true);
    const mp4 = contentSearch('mp4');
    expect(mp4.some((r) => r.kind === 'file-type' && r.id === 'mp4' && r.title.startsWith('.mp4'))).toBe(true);
    const library = contentSearch('ranked');
    expect(library.some((r) => r.kind === 'library')).toBe(true);
    expect(contentSearch('warm-up\x00 zzz')).toEqual([]);
    expect(contentSearch('recovery', 2).length).toBeLessThanOrEqual(2);
  });
});
