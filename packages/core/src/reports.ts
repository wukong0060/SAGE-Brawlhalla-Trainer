import { latestSync } from './brawlhalla';
import { eventTotals } from './events';
import { goalProgress, sortTrainingGoals } from './goals';
import {
  APP_NAME,
  APP_VERSION,
  DIMENSION_LABELS,
  DIMENSIONS,
  EVENT_GAME_LABELS,
  GOAL_LABELS,
  PLAY_MODE_LABELS,
  REMINDER_REPEAT_LABELS,
  SCHEMA_VERSION,
  TRAINING_GOAL_METRIC_LABELS,
  type DrillResult,
  type EventDebrief,
  type PersistedState,
  type RankedSet,
  type Reminder,
  type TrainingSession,
} from './types';

/**
 * Read-only exports of the player's own logs. These are the formats
 * Forge writes besides its own JSON backup and the planner files: Markdown,
 * CSV and JSON Lines. Nothing here is ever imported back into the app, and
 * nothing leaves the device unless the player downloads the file.
 */
export interface ExportFile {
  fileName: string;
  mime: string;
  text: string;
}

/** Local calendar date as YYYY-MM-DD, used in export file names. */
export function exportDateStamp(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const byTime = (a: string, b: string) => a.localeCompare(b);

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

/**
 * One CSV cell.
 * - Numbers and booleans are written bare; null/undefined as empty.
 * - Text is always quoted with internal quotes doubled.
 * - Text that a spreadsheet would treat as a formula (= + - @ tab CR) is
 *   prefixed with an apostrophe so exported notes cannot execute in Excel or
 *   Sheets (CSV injection).
 */
export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  let text = value.replace(/\r\n?/g, '\n');
  if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  return `${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export function drillLogRows(state: PersistedState): (string | number | boolean | null)[][] {
  const rows: (string | number | boolean | null)[][] = [
    ['session_started_at', 'result_at', 'drill_id', 'dimension', 'reps', 'quality', 'criteria_met', 'score', 'passed', 'note'],
  ];
  for (const session of [...state.sessions].sort((a, b) => byTime(a.startedAt, b.startedAt))) {
    for (const r of session.results) {
      rows.push([session.startedAt, r.at, r.drillId, r.dimension, r.reps, r.quality, r.criteriaMet, r.score, r.passed, r.note]);
    }
  }
  return rows;
}

/** Drill results, one row per result. */
export function buildDrillLogCsv(state: PersistedState, now: Date): ExportFile {
  return {
    fileName: `sage-forge-drill-log-${exportDateStamp(now)}.csv`,
    mime: 'text/csv',
    text: toCsv(drillLogRows(state)),
  };
}

export function rankedSetRows(state: PersistedState): (string | number | null)[][] {
  const modeBySession = new Map(state.rankedSessions.map((s) => [s.id, s.mode]));
  // Column `archetype` was added in 3.0.0-remake.15 (R14); existing columns keep their order.
  const rows: (string | number | null)[][] = [
    ['played_at', 'session_id', 'session_mode', 'result', 'legend_id', 'opponent_legend_id', 'opponent_tag', 'score_line', 'focus', 'note', 'archetype'],
  ];
  for (const set of [...state.rankedSets].sort((a, b) => byTime(a.playedAt, b.playedAt))) {
    const archetype = Array.isArray(set.archetype) && set.archetype.length > 0 ? set.archetype.join('; ') : '';
    rows.push([set.playedAt, set.sessionId, modeBySession.get(set.sessionId) ?? '', set.result, set.legendId, set.opponentLegendId, set.opponentTag, set.scoreLine, set.tilt, set.note, archetype]);
  }
  return rows;
}

/** Ranked sets, one row per set. */
export function buildRankedSetsCsv(state: PersistedState, now: Date): ExportFile {
  return {
    fileName: `sage-forge-ranked-sets-${exportDateStamp(now)}.csv`,
    mime: 'text/csv',
    text: toCsv(rankedSetRows(state)),
  };
}

export function eventDebriefRows(state: PersistedState): (string | number | null)[][] {
  const rows: (string | number | null)[][] = [
    [
      'event_date',
      'name',
      'game',
      'format',
      'placement',
      'wins',
      'losses',
      'went_well',
      'to_fix',
      'next_action',
      'created_at',
    ],
  ];
  const sorted = [...state.events].sort((a, b) => byTime(a.date, b.date) || byTime(a.createdAt, b.createdAt));
  for (const e of sorted) {
    rows.push([e.date, e.name, e.game, e.format, e.placement, e.wins, e.losses, e.wentWell, e.toFix, e.nextAction, e.createdAt]);
  }
  return rows;
}

/** Tournament / event debriefs, one row per event. */
export function buildEventsCsv(state: PersistedState, now: Date): ExportFile {
  return {
    fileName: `sage-forge-event-debriefs-${exportDateStamp(now)}.csv`,
    mime: 'text/csv',
    text: toCsv(eventDebriefRows(state)),
  };
}

export function reminderRows(state: PersistedState): (string | number | null)[][] {
  // Column `drill_id` was added in 3.0.0-remake.15 (R36); existing columns keep their order.
  const rows: (string | number | null)[][] = [['date', 'time', 'label', 'repeat', 'done', 'done_at', 'drill_id']];
  const sorted = [...state.reminders].sort((a, b) => byTime(a.date, b.date) || byTime(a.time, b.time) || byTime(a.id, b.id));
  for (const r of sorted) {
    rows.push([r.date, r.time, r.label, REMINDER_REPEAT_LABELS[r.repeat], r.doneAt ? 'yes' : 'no', r.doneAt ?? '', r.drillId ?? '']);
  }
  return rows;
}

/** In-app reminders, one row per reminder. */
export function buildRemindersCsv(state: PersistedState, now: Date): ExportFile {
  return {
    fileName: `sage-forge-reminders-${exportDateStamp(now)}.csv`,
    mime: 'text/csv',
    text: toCsv(reminderRows(state)),
  };
}

export interface GoalExportOptions {
  /** Minutes per drill id, from the content bundle; only used in the sentence for minute goals. */
  minutesByDrill?: Readonly<Record<string, number>>;
}

export function goalRows(state: PersistedState, now: Date, options: GoalExportOptions = {}): (string | number | boolean | null)[][] {
  const rows: (string | number | boolean | null)[][] = [['goal', 'metric', 'metric_label', 'target', 'current', 'progress', 'status', 'has_data', 'deadline', 'created_at']];
  const minutes = options.minutesByDrill ?? {};
  for (const g of sortTrainingGoals(state.goals)) {
    const p = goalProgress(g, state, now, minutes);
    rows.push([
      p.title,
      g.metric,
      TRAINING_GOAL_METRIC_LABELS[g.metric],
      g.target,
      p.current,
      p.detail,
      p.met ? 'met' : p.expired ? 'missed' : 'in progress',
      p.hasData,
      g.deadline ?? '',
      g.createdAt,
    ]);
  }
  return rows;
}

/** Training goals with their progress as measured at export time, one row per goal. */
export function buildGoalsCsv(state: PersistedState, now: Date, options: GoalExportOptions = {}): ExportFile {
  return {
    fileName: `sage-forge-goals-${exportDateStamp(now)}.csv`,
    mime: 'text/csv',
    text: toCsv(goalRows(state, now, options)),
  };
}

/* ------------------------------------------------------------------ */
/* JSON Lines                                                          */
/* ------------------------------------------------------------------ */

/**
 * Every log record as one JSON object per line, each tagged with a `type`.
 * Handy for data tools; JSON Lines is exported only, never imported.
 */
export function eventLogLines(state: PersistedState): string[] {
  const lines: string[] = [];
  const add = (type: string, record: unknown) => lines.push(JSON.stringify({ type, ...(record as Record<string, unknown>) }));
  for (const session of state.sessions) {
    for (const r of session.results) add('drill_result', { sessionId: session.id, sessionStartedAt: session.startedAt, ...r });
  }
  for (const s of state.rankedSessions) add('ranked_session', s);
  for (const s of state.rankedSets) add('ranked_set', s);
  for (const n of state.replayNotes) add('replay_note', n);
  for (const b of state.botAttempts) add('bot_attempt', b);
  for (const r of state.reminders) add('reminder', r);
  for (const e of state.events) add('event_debrief', e);
  for (const g of state.goals) add('goal', g);
  return lines;
}

export function buildEventLogJsonl(state: PersistedState, now: Date): ExportFile {
  const lines = eventLogLines(state);
  return {
    fileName: `sage-forge-events-${exportDateStamp(now)}.jsonl`,
    mime: 'application/x-ndjson',
    text: lines.length === 0 ? '' : `${lines.join('\n')}\n`,
  };
}

/* ------------------------------------------------------------------ */
/* Markdown analysis report                                            */
/* ------------------------------------------------------------------ */

function mdCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function mdTable(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const head = `| ${headers.join(' | ')} |`;
  const rule = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${r.map(mdCell).join(' | ')} |`);
  return [head, rule, ...body].join('\n');
}

function recent<T>(items: readonly T[], key: (item: T) => string, limit = 25): T[] {
  return [...items].sort((a, b) => byTime(key(b), key(a))).slice(0, limit);
}

function flattenResults(state: PersistedState): { session: TrainingSession; result: DrillResult }[] {
  const out: { session: TrainingSession; result: DrillResult }[] = [];
  for (const session of state.sessions) for (const result of session.results) out.push({ session, result });
  return out;
}

export interface ReportOptions {
  /** Minutes per drill id, from the content bundle; lets the report total practice time. */
  minutesByDrill?: Record<string, number>;
  appVersion?: string;
}

/**
 * A human-readable Markdown report of the player's logged activity. Built
 * only from local state; no network, no legend or drill names beyond ids
 * (those live in the content bundle, which callers may not have).
 */
export function buildAnalysisReport(state: PersistedState, now: Date, options: ReportOptions = {}): ExportFile {
  const appVersion = options.appVersion ?? APP_VERSION;
  const profile = state.profile;
  const results = flattenResults(state);
  const wins = state.rankedSets.filter((s) => s.result === 'win').length;
  const losses = state.rankedSets.filter((s) => s.result === 'loss').length;
  const minutes = options.minutesByDrill ? results.reduce((sum, { result }) => sum + (options.minutesByDrill![result.drillId] ?? 0), 0) : null;

  const out: string[] = [];
  out.push(`# ${APP_NAME} analysis report`, '');
  out.push(`Generated on this device on ${now.toISOString()} · ${APP_NAME} ${appVersion} · schema v${SCHEMA_VERSION}. No network request was made to produce this report.`, '');

  out.push('## Profile', '');
  if (profile) {
    const lines = [
      ['Tag', profile.tag],
      ['Platform', profile.platform],
      ['Goal', GOAL_LABELS[profile.goal]],
      ['Weekly session target', profile.weeklySessionTarget],
      ['Legends', profile.legendIds.length > 0 ? profile.legendIds.join(', ') : 'none chosen'],
    ];
    if (profile.region) lines.push(['Region (free text)', profile.region]);
    if (profile.controls) lines.push(['Controls (free text)', profile.controls]);
    out.push(mdTable(['Field', 'Value'], lines), '');
  } else {
    out.push('_No player profile saved._', '');
  }

  out.push('## Totals', '');
  const totals: (string | number)[][] = [
    ['Training sessions', state.sessions.length],
    ['Drill results', results.length],
  ];
  if (minutes !== null) totals.push(['Practice minutes (from drill plan)', minutes]);
  const eventSum = eventTotals(state.events);
  const minutesMap = options.minutesByDrill ?? {};
  const goalsMet = state.goals.filter((g) => goalProgress(g, state, now, minutesMap).met).length;
  totals.push(
    ['Check-ins', state.assessments.length],
    ['Ranked sessions', state.rankedSessions.length],
    ['Ranked sets logged', state.rankedSets.length],
    ['Ranked sets record (logged by hand)', `${wins}–${losses}`],
    ['Replay notes', state.replayNotes.length],
    ['Bot gate attempts', state.botAttempts.length],
    ['Event debriefs', state.events.length],
    ['Event record (logged by hand)', `${eventSum.wins}–${eventSum.losses}`],
    ['Reminders written', state.reminders.length],
    ['Goals set', state.goals.length],
    ['Goals met', goalsMet],
    ['Stats syncs saved', state.statsSyncs.length],
  );
  out.push(mdTable(['Measure', 'Value'], totals), '');

  out.push('## Check-ins', '');
  if (state.assessments.length === 0) {
    out.push('_No check-ins recorded._', '');
  } else {
    const rows = [...state.assessments]
      .sort((a, b) => byTime(a.takenAt, b.takenAt))
      .map((a) => [a.takenAt, DIMENSION_LABELS[a.priority], DIMENSION_LABELS[a.runnerUp], ...DIMENSIONS.map((d) => a.scores[d])]);
    out.push(mdTable(['Taken at', 'Focus area', 'Runner-up', ...DIMENSIONS.map((d) => DIMENSION_LABELS[d])], rows), '');
  }

  out.push('## Latest synced ranked 1v1 snapshot', '');
  const id = state.settings.brawlhallaId;
  const last = id ? latestSync(state.statsSyncs, id, 'ranked_1v1') : null;
  if (!last) {
    out.push('_No ranked 1v1 stats synced. Stats are only fetched when the player presses Sync._', '');
  } else {
    const snap = last.snapshot;
    const lossesInSnap = Math.max(0, snap.games - snap.wins);
    out.push(
      mdTable(
        ['Field', 'Value'],
        [
          ['Synced at', last.at],
          ['In-game name', snap.name],
          ['Rating', snap.rating],
          ['Peak rating', snap.peakRating],
          ['Tier (as reported by the API)', snap.tier],
          ['Global rank', snap.globalRank],
          ['Games', snap.games],
          ['Record', `${snap.wins}–${lossesInSnap}`],
        ],
      ),
      '',
    );
    if (snap.legends.length > 0) {
      const legendRows = [...snap.legends]
        .sort((a, b) => b.games - a.games)
        .slice(0, 12)
        .map((l) => [l.legendId, l.games, l.wins, l.games - l.wins, l.rating, l.peakRating, l.tier]);
      out.push('Legend record reported by the API (top 12 by games, legend numeric ids):', '');
      out.push(mdTable(['Legend id', 'Games', 'Wins', 'Losses', 'Rating', 'Peak', 'Tier'], legendRows), '');
    }
  }

  out.push('## Ranked sets (last 25, logged by hand)', '');
  if (state.rankedSets.length === 0) {
    out.push('_No ranked sets logged._', '');
  } else {
    const rows = recent(state.rankedSets, (s) => s.playedAt).map((s: RankedSet) => [
      s.playedAt,
      s.result,
      s.legendId,
      s.opponentLegendId,
      s.opponentTag,
      s.scoreLine,
      s.tilt,
      s.note,
    ]);
    out.push(mdTable(['Played at', 'Result', 'Legend', 'Opponent legend', 'Opponent tag', 'Score', 'Focus (1–5)', 'Note'], rows), '');
  }

  out.push('## Replay notes', '');
  if (state.replayNotes.length === 0) {
    out.push('_No replay notes written._', '');
  } else {
    const rows = recent(state.replayNotes, (n) => n.updatedAt).map((n) => [
      n.updatedAt,
      n.title,
      n.legendId,
      PLAY_MODE_LABELS[n.mode],
      n.outcome,
      n.markers.length,
      n.nextAction,
    ]);
    out.push(mdTable(['Updated at', 'Title', 'Legend', 'Mode', 'Outcome', 'Markers', 'Next action'], rows), '');
    out.push('_Replay file names and paths are left out of this report on purpose._', '');
  }

  out.push('## Goals', '');
  if (state.goals.length === 0) {
    out.push('_No goals set._', '');
  } else {
    const rows = sortTrainingGoals(state.goals).map((g) => {
      const p = goalProgress(g, state, now, minutesMap);
      const status = p.met ? 'Met' : p.expired ? 'Missed' : 'In progress';
      let deadline: string = '—';
      if (g.deadline) {
        deadline = g.deadline;
        if (p.daysLeft !== null && !p.met) {
          if (p.expired) deadline += ` (${Math.abs(p.daysLeft)} ${Math.abs(p.daysLeft) === 1 ? 'day' : 'days'} overdue)`;
          else if (p.daysLeft === 0) deadline += ' (due today)';
          else deadline += ` (${p.daysLeft} ${p.daysLeft === 1 ? 'day' : 'days'} left)`;
        }
      }
      return [p.title, p.target, p.detail, status, deadline];
    });
    out.push(mdTable(['Goal', 'Target', 'Progress', 'Status', 'Deadline'], rows), '');
    out.push('_Weekly goals count the current Monday–Sunday week; check-in and rating goals read the latest check-in or sync._', '');
  }

  out.push('## Reminders', '');
  if (state.reminders.length === 0) {
    out.push('_No reminders written._', '');
  } else {
    const rows = [...state.reminders]
      .sort((a, b) => byTime(a.date, b.date) || byTime(a.time, b.time) || byTime(a.id, b.id))
      .map((r: Reminder) => [r.date, r.time, r.label, REMINDER_REPEAT_LABELS[r.repeat], r.doneAt ? 'yes' : 'no']);
    out.push(mdTable(['Date', 'Time', 'Reminder', 'Repeat', 'Ticked off'], rows), '');
    out.push('_Reminders live inside Forge only; they are never sent as notifications._', '');
  }

  out.push('## Event debriefs', '');
  if (state.events.length === 0) {
    out.push('_No event debriefs written._', '');
  } else {
    const rows = [...state.events]
      .sort((a, b) => byTime(a.date, b.date) || byTime(a.createdAt, b.createdAt))
      .map((e: EventDebrief) => [e.date, e.name, EVENT_GAME_LABELS[e.game], e.placement, `${e.wins}–${e.losses}`, e.wentWell, e.toFix, e.nextAction]);
    out.push(mdTable(['Date', 'Event', 'Game', 'Placement', 'Record', 'Went well', 'To fix', 'Next action'], rows), '');
    const wl = `${eventSum.wins}–${eventSum.losses}`;
    const rate = eventSum.winRate === null ? '' : ` (${Math.round(eventSum.winRate * 100)}% of sets won)`;
    out.push(`_Totals across ${eventSum.events} ${eventSum.events === 1 ? 'debrief' : 'debriefs'}: ${wl}${rate}; the numbers are the ones typed in by hand._`, '');
  }

  out.push('## Recent drill results (last 25)', '');
  if (results.length === 0) {
    out.push('_No drill results logged._', '');
  } else {
    const rows = recent(results, (x) => x.result.at).map(({ result }) => [
      result.at,
      result.drillId,
      DIMENSION_LABELS[result.dimension],
      result.reps,
      result.quality,
      result.passed,
      result.note,
    ]);
    out.push(mdTable(['When', 'Drill', 'Dimension', 'Reps', 'Quality (1–5)', 'Passed', 'Note'], rows), '');
  }

  out.push('---', '');
  out.push('_This report describes only what you logged in Forge. It is not medical advice and makes no claim about your rank or skill beyond the records above._', '');

  return {
    fileName: `sage-forge-report-${exportDateStamp(now)}.md`,
    mime: 'text/markdown',
    text: out.join('\n'),
  };
}
