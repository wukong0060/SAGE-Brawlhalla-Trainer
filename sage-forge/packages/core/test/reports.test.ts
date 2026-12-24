import { describe, expect, it } from 'vitest';
import {
  buildAnalysisReport,
  buildDrillLogCsv,
  buildEventLogJsonl,
  buildEventsCsv,
  buildRankedSetsCsv,
  createEmptyState,
  csvCell,
  drillLogRows,
  eventDebriefRows,
  eventLogLines,
  exportDateStamp,
  rankedSetRows,
  type PersistedState,
} from '../src/index';
import { NOW } from './helpers';

function sampleState(): PersistedState {
  const state = createEmptyState(NOW);
  return {
    ...state,
    profile: {
      id: 'p1',
      tag: 'TestPlayer',
      platform: 'PC',
      region: '',
      controls: 'keyboard',
      legendIds: ['bodvar', 'hattori'],
      goal: 'all-rounder',
      weeklySessionTarget: 3,
      createdAt: '2026-12-01T10:00:00.000Z',
      onboardedAt: '2026-12-01T10:00:00.000Z',
    },
    assessments: [
      {
        id: 'a1',
        takenAt: '2026-12-01T10:05:00.000Z',
        answers: {},
        scores: { movement: 3, recovery: 4, neutral: 5, composure: 6, review: 4, consistency: 5 },
        priority: 'movement',
        runnerUp: 'recovery',
        order: ['movement', 'recovery', 'review', 'neutral', 'consistency', 'composure'],
        focusNote: '',
      },
    ],
    sessions: [
      {
        id: 's1',
        startedAt: '2026-12-20T18:00:00.000Z',
        closedAt: '2026-12-20T18:20:00.000Z',
        planDate: '2026-12-20',
        focus: 'movement',
        results: [
          {
            id: 'r1',
            drillId: 'mv-dash-lines',
            dimension: 'movement',
            at: '2026-12-20T18:10:00.000Z',
            reps: 6,
            quality: 4,
            criteriaMet: true,
            score: 0.8,
            passed: true,
            note: '=1+1, with "quotes"\nand a newline',
          },
          {
            id: 'r2',
            drillId: 'rv-one-question',
            dimension: 'review',
            at: '2026-12-21T18:10:00.000Z',
            reps: null,
            quality: 3,
            criteriaMet: null,
            score: 0.5,
            passed: false,
            note: '',
          },
        ],
      },
    ],
    rankedSessions: [
      {
        id: 'rs1',
        startedAt: '2026-12-22T18:00:00.000Z',
        endedAt: '2026-12-22T18:40:00.000Z',
        mode: 'ranked-1v1',
        intention: 'stay calm',
        rule: { maxSets: 5, maxConsecutiveLosses: 2, maxMinutes: 45 },
        endedReason: 'max-sets',
      },
    ],
    rankedSets: [
      {
        id: 'set1',
        sessionId: 'rs1',
        playedAt: '2026-12-22T18:10:00.000Z',
        result: 'win',
        legendId: 'bodvar',
        opponentLegendId: 'hattori',
        opponentTag: '+Opp | one',
        scoreLine: '3-1',
        tilt: 4,
        note: '',
      },
      {
        id: 'set2',
        sessionId: 'rs1',
        playedAt: '2026-12-22T18:20:00.000Z',
        result: 'loss',
        legendId: 'bodvar',
        opponentLegendId: null,
        opponentTag: '',
        scoreLine: '1-3',
        tilt: 2,
        note: '@SUM(A1)',
      },
    ],
    replayNotes: [
      {
        id: 'n1',
        title: 'Recovery | set 2',
        createdAt: '2026-12-22T20:00:00.000Z',
        updatedAt: '2026-12-23T09:00:00.000Z',
        legendId: 'bodvar',
        mode: 'ranked-1v1',
        outcome: 'loss',
        replayFileName: 'C:/Users/someone/secret-match.bhreplay',
        tags: ['recovery'],
        summary: 'Kept drifting under the stage.',
        markers: [{ id: 'm1', atSec: 42, tag: 'recovery', text: 'early dodge' }],
        nextAction: 'jump sooner',
        linkedSetId: 'set2',
      },
    ],
    botAttempts: [{ id: 'b1', tierId: 'tin', at: '2026-12-19T12:00:00.000Z', passed: true, note: '' }],
    statsSyncs: [
      {
        id: 'sync1',
        at: '2026-12-23T12:00:00.000Z',
        snapshot: {
          brawlhallaId: 1234567,
          name: 'TestPlayer',
          mode: 'ranked_1v1',
          games: 120,
          wins: 66,
          rating: 1245,
          peakRating: 1310,
          tier: 'Silver',
          region: 'US-E',
          globalRank: 51234,
          level: 42,
          legends: [
            { legendId: 35, games: 40, wins: 24, rating: 1260, peakRating: 1310, tier: 'Silver' },
            { legendId: 3, games: 30, wins: 14, rating: 1230, peakRating: 1240, tier: 'Silver' },
          ],
        },
      },
    ],
    reminders: [
      {
        id: 'rem1',
        date: '2026-12-24',
        time: '19:00',
        label: 'Warm-up: 10 minutes of movement',
        repeat: 'weekly',
        doneAt: null,
      },
    ],
    events: [
      {
        id: 'ev1',
        name: 'Friday Night Brawl',
        date: '2026-12-18',
        game: 'brawlhalla-1v1',
        format: 'Double elimination, BO3',
        placement: '2nd of 16',
        wins: 5,
        losses: 2,
        wentWell: 'Held stage control',
        toFix: '=panic recovery',
        nextAction: 'Practise recovery',
        createdAt: '2026-12-19T09:00:00.000Z',
      },
    ],
    goals: [
      { id: 'g1', metric: 'sessions-week', target: 3, dimension: null, deadline: '2026-12-27', createdAt: '2026-12-21T09:00:00.000Z' },
      { id: 'g2', metric: 'elo', target: 1300, dimension: null, deadline: null, createdAt: '2026-12-21T09:05:00.000Z' },
    ],
    settings: { reduceMotion: true, brawlhallaId: 1234567, theme: 'noir' },
  };
}

describe('CSV cells', () => {
  it('writes numbers bare and text quoted', () => {
    expect(csvCell(42)).toBe('42');
    expect(csvCell(0.5)).toBe('0.5');
    expect(csvCell(true)).toBe('true');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell('plain')).toBe('"plain"');
  });

  it('doubles quotes and normalises line endings', () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\r\nb\rc')).toBe('"a\nb\nc"');
  });

  it('neutralises spreadsheet formula injection', () => {
    expect(csvCell('=1+1')).toBe('"\'=1+1"');
    expect(csvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(csvCell('-2+3')).toBe('"\'-2+3"');
    expect(csvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(csvCell('\tcmd')).toBe('"\'\tcmd"');
    // Ordinary text that merely contains those characters is untouched.
    expect(csvCell('a=b')).toBe('"a=b"');
  });
});

describe('drill log CSV', () => {
  it('has a header, one row per result, and neutralised notes', () => {
    const state = sampleState();
    const rows = drillLogRows(state);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual(['session_started_at', 'result_at', 'drill_id', 'dimension', 'reps', 'quality', 'criteria_met', 'score', 'passed', 'note']);

    const out = buildDrillLogCsv(state, NOW);
    expect(out.fileName).toBe('sage-forge-drill-log-2026-12-24.csv');
    expect(out.mime).toBe('text/csv');
    const lines = out.text.split('\r\n');
    expect(lines[0]).toBe('"session_started_at","result_at","drill_id","dimension","reps","quality","criteria_met","score","passed","note"');
    // The formula note is prefixed and quoted; embedded newline and quotes survive inside one cell.
    expect(out.text).toContain('"\'=1+1, with ""quotes""\nand a newline"');
    expect(lines[lines.length - 1]).toBe('');
  });

  it('handles a state with no sessions', () => {
    const out = buildDrillLogCsv(createEmptyState(NOW), NOW);
    expect(out.text.trim().split('\r\n')).toHaveLength(1);
  });
});

describe('ranked sets CSV', () => {
  it('joins the session mode and neutralises opponent tags and notes', () => {
    const state = sampleState();
    const rows = rankedSetRows(state);
    expect(rows).toHaveLength(3);
    expect(rows[1]).toEqual(['2026-12-22T18:10:00.000Z', 'rs1', 'ranked-1v1', 'win', 'bodvar', 'hattori', '+Opp | one', '3-1', 4, '']);
    const out = buildRankedSetsCsv(state, NOW);
    expect(out.fileName).toBe('sage-forge-ranked-sets-2026-12-24.csv');
    expect(out.text).toContain('"\'+Opp | one"');
    expect(out.text).toContain('"\'@SUM(A1)"');
    expect(out.text).toContain(',"\'@SUM(A1)"\r\n');
  });
});

describe('JSON Lines event log', () => {
  it('emits one parseable JSON object per line, tagged by type', () => {
    const state = sampleState();
    const lines = eventLogLines(state);
    expect(lines).toHaveLength(2 + 1 + 2 + 1 + 1 + 1 + 1 + 2);
    const parsed = lines.map((l) => JSON.parse(l) as { type: string });
    expect(parsed.map((p) => p.type)).toEqual([
      'drill_result',
      'drill_result',
      'ranked_session',
      'ranked_set',
      'ranked_set',
      'replay_note',
      'bot_attempt',
      'reminder',
      'event_debrief',
      'goal',
      'goal',
    ]);
    expect(lines.some((l) => l.includes('\n'))).toBe(false);

    const out = buildEventLogJsonl(state, NOW);
    expect(out.fileName).toBe('sage-forge-events-2026-12-24.jsonl');
    expect(out.text.endsWith('\n')).toBe(true);
    expect(out.text.trim().split('\n')).toHaveLength(lines.length);
  });

  it('is empty for an empty state', () => {
    expect(buildEventLogJsonl(createEmptyState(NOW), NOW).text).toBe('');
  });
});

describe('Markdown analysis report', () => {
  it('summarises profile, totals, check-ins, synced snapshot, ranked sets, replay notes and drill results', () => {
    const out = buildAnalysisReport(sampleState(), NOW, { minutesByDrill: { 'mv-dash-lines': 6, 'rv-one-question': 3 } });
    expect(out.fileName).toBe('sage-forge-report-2026-12-24.md');
    expect(out.mime).toBe('text/markdown');
    const md = out.text;
    expect(md).toContain('# SAGE FORGE analysis report');
    for (const heading of [
      '## Profile',
      '## Totals',
      '## Check-ins',
      '## Latest synced ranked 1v1 snapshot',
      '## Ranked sets (last 25, logged by hand)',
      '## Replay notes',
      '## Goals',
      '## Reminders',
      '## Event debriefs',
      '## Recent drill results (last 25)',
    ]) {
      expect(md, heading).toContain(heading);
    }
    expect(md).toContain('| Tag | TestPlayer |');
    // Goals, reminders and event debriefs appear in totals and in their own sections.
    expect(md).toContain('| Event debriefs | 1 |');
    expect(md).toContain('| Event record (logged by hand) | 5–2 |');
    expect(md).toContain('| Reminders written | 1 |');
    expect(md).toContain('| Goals set | 2 |');
    expect(md).toContain('| 3 practice sessions this week | 3 | 0 of 3 sessions so far this week | In progress | 2026-12-27 (3 days left) |');
    expect(md).toContain('| Reach a ranked rating of 1300 | 1300 | Latest synced rating: 1245 | In progress | — |');
    expect(md).toContain('| 2026-12-24 | 19:00 | Warm-up: 10 minutes of movement | Every week on this day | no |');
    expect(md).toContain('| 2026-12-18 | Friday Night Brawl | Brawlhalla 1v1 bracket | 2nd of 16 | 5–2 | Held stage control | =panic recovery | Practise recovery |');
    expect(md).toContain('_Totals across 1 debrief: 5–2 (71% of sets won); the numbers are the ones typed in by hand._');
    expect(md).toContain('| Practice minutes (from drill plan) | 9 |');
    expect(md).toContain('| Ranked sets record (logged by hand) | 1–1 |');
    expect(md).toContain('| Rating | 1245 |');
    expect(md).toContain('| Global rank | 51234 |');
    expect(md).toContain('| 35 | 40 | 24 | 16 | 1260 | 1310 | Silver |');
    // Pipes in user text are escaped so they cannot break table rows.
    expect(md).toContain('Recovery \\| set 2');
    expect(md).toContain('+Opp \\| one');
    // A formula-like note is inert in Markdown but still readable as text.
    expect(md).toContain('@SUM(A1)');
    // Local replay paths are deliberately left out of the report.
    expect(md).not.toContain('secret-match');
    expect(md).not.toContain('.bhreplay');
  });

  it('omits the practice-minute total when drill minutes are not supplied', () => {
    const md = buildAnalysisReport(sampleState(), NOW).text;
    expect(md).not.toContain('Practice minutes');
  });

  it('uses honest placeholders for an empty state', () => {
    const md = buildAnalysisReport(createEmptyState(NOW), NOW).text;
    expect(md).toContain('_No player profile saved._');
    expect(md).toContain('_No check-ins recorded._');
    expect(md).toContain('_No ranked 1v1 stats synced.');
    expect(md).toContain('_No ranked sets logged._');
    expect(md).toContain('_No replay notes written._');
    expect(md).toContain('_No goals set._');
    expect(md).toContain('_No reminders written._');
    expect(md).toContain('_No event debriefs written._');
    expect(md).toContain('_No drill results logged._');
  });
});

describe('event debriefs CSV', () => {
  it('writes one row per debrief with formula-leading text neutralised', () => {
    const state = sampleState();
    const rows = eventDebriefRows(state);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual([
      '2026-12-18',
      'Friday Night Brawl',
      'brawlhalla-1v1',
      'Double elimination, BO3',
      '2nd of 16',
      5,
      2,
      'Held stage control',
      '=panic recovery',
      'Practise recovery',
      '2026-12-19T09:00:00.000Z',
    ]);
    const out = buildEventsCsv(state, NOW);
    expect(out.fileName).toBe('sage-forge-event-debriefs-2026-12-24.csv');
    expect(out.mime).toBe('text/csv');
    const lines = out.text.split('\r\n');
    expect(lines[0]).toBe(
      '"event_date","name","game","format","placement","wins","losses","went_well","to_fix","next_action","created_at"',
    );
    expect(lines[1]).toContain('"\'=panic recovery"');
    expect(lines[1]).toContain(',5,2,"Held stage control",');
  });

  it('handles a state with no debriefs', () => {
    const out = buildEventsCsv(createEmptyState(NOW), NOW);
    expect(out.text.trim().split('\r\n')).toHaveLength(1);
  });
});

describe('export file names', () => {
  it('stamps dates from the local calendar date', () => {
    expect(exportDateStamp(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
