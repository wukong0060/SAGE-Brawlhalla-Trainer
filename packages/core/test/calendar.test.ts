import { describe, expect, it } from 'vitest';
import {
  buildReminder,
  dateFromKey,
  dueRemindersToday,
  isReminderDoneOn,
  isValidDateKey,
  isValidReminderTime,
  migrateState,
  reminderOccursOn,
  remindersForDate,
  startOfWeek,
  upcomingReminders,
  validateReminder,
  weekKeys,
  weekOverview,
  weekdayOfKey,
  type Drill,
  type PersistedState,
  type Reminder,
} from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

function reminder(id: string, date: string, time: string, repeat: Reminder['repeat'] = 'none', doneAt: string | null = null): Reminder {
  return { id, date, time, label: 'Warm up', repeat, doneAt };
}

const DRILL: Drill = {
  id: 'd-one',
  title: 'One drill',
  dimension: 'movement',
  tier: 1,
  minutes: 8,
  summary: 's',
  steps: ['a'],
  successCriteria: 'c',
  scoring: 'reps',
  targetReps: 3,
  provenance: {
    origin: 'test',
    status: 'authored',
    patchScope: 'any',
    evidence: 'test evidence',
    confidence: 'high',
    limitations: 'test limitations',
    retrievedAt: null,
  },
};

describe('date keys and weeks', () => {
  it('parses only real calendar dates', () => {
    expect(isValidDateKey('2026-12-24')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('24-12-2026')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
    expect(dateFromKey('2026-13-01')).toBeNull();
    expect(dateFromKey('2026-12-24')?.getDate()).toBe(24);
  });

  it('maps a date key to its weekday (0 = Sunday)', () => {
    expect(weekdayOfKey('2026-12-24')).toBe(4); // Thursday
    expect(weekdayOfKey('2026-12-27')).toBe(0); // Sunday
    expect(weekdayOfKey('not-a-date')).toBe(0);
  });

  it('builds Monday-first weeks by default and can start on Sunday', () => {
    expect(Object.keys(weekKeys(NOW)).length).toBe(7);
    expect(weekKeys(NOW)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(weekKeys(NOW, 0)[0]).toBe('2026-12-20');
    expect(weekKeys(NOW, 0)[6]).toBe('2026-12-26');
    // A Monday is its own week start; a Sunday belongs to the week that began six days earlier.
    expect(weekKeys(at(21))[0]).toBe('2026-12-21');
    expect(weekKeys(at(27))[0]).toBe('2026-12-21');
    expect(startOfWeek(NOW).getHours()).toBe(0);
  });
});

describe('reminders', () => {
  it('validates date, 24-hour time and label', () => {
    expect(isValidReminderTime('09:30')).toBe(true);
    expect(isValidReminderTime('23:59')).toBe(true);
    expect(isValidReminderTime('24:00')).toBe(false);
    expect(isValidReminderTime('9:30')).toBe(false);
    expect(validateReminder({ date: '2026-12-24', time: '18:00', label: 'Ranked session' })).toBeNull();
    expect(validateReminder({ date: 'bad', time: '18:00', label: 'x' })).toMatch(/date/i);
    expect(validateReminder({ date: '2026-12-24', time: '25:00', label: 'x' })).toMatch(/time/i);
    expect(validateReminder({ date: '2026-12-24', time: '18:00', label: '   ' })).toMatch(/label/i);
    expect(validateReminder({ date: '2026-12-24', time: '18:00', label: 'x'.repeat(81) })).toMatch(/80/);
  });

  it('builds a trimmed reminder and defaults repeat to none', () => {
    const built = buildReminder({ date: '2026-12-25', time: '19:00', label: '  Review the set  ' }, 'r1', NOW);
    expect(built).toEqual({
      ok: true,
      reminder: { id: 'r1', date: '2026-12-25', time: '19:00', label: 'Review the set', repeat: 'none', doneAt: null, drillId: null },
    });
    const weekly = buildReminder({ date: '2026-12-25', time: '19:00', label: 'Warm-up', repeat: 'weekly' }, 'r2', NOW);
    expect(weekly.ok && weekly.reminder.repeat).toBe('weekly');
    expect(buildReminder({ date: '', time: '19:00', label: 'x' }, 'r3', NOW).ok).toBe(false);
  });

  it('fires one-off reminders on their date and weekly ones on the same weekday from that date on', () => {
    const once = reminder('a', '2026-12-25', '19:00');
    expect(reminderOccursOn(once, '2026-12-25')).toBe(true);
    expect(reminderOccursOn(once, '2026-12-24')).toBe(false);

    // 2026-12-21 is a Monday; weekly reminders repeat on Mondays, never before the start date.
    const weekly = reminder('b', '2026-12-21', '08:00', 'weekly');
    expect(reminderOccursOn(weekly, '2026-12-14')).toBe(false);
    expect(reminderOccursOn(weekly, '2026-12-21')).toBe(true);
    expect(reminderOccursOn(weekly, '2026-12-28')).toBe(true);
    expect(reminderOccursOn(weekly, '2026-12-29')).toBe(false);
  });

  it('ticking off counts for that local day only', () => {
    const doneToday = reminder('a', '2026-12-24', '09:00', 'weekly', at(24, 9, 5).toISOString());
    expect(isReminderDoneOn(doneToday, '2026-12-24')).toBe(true);
    expect(isReminderDoneOn(doneToday, '2026-12-31')).toBe(false); // next week it is due again
    expect(isReminderDoneOn(reminder('b', '2026-12-24', '09:00'), '2026-12-24')).toBe(false);
    expect(isReminderDoneOn({ ...doneToday, doneAt: 'junk' }, '2026-12-24')).toBe(false);
  });

  it('lists reminders for a day by time and only unticked ones as due today', () => {
    const list = [
      reminder('late', '2026-12-24', '20:00'),
      reminder('early', '2026-12-24', '07:30', 'none', at(24, 7, 40).toISOString()),
      reminder('other-day', '2026-12-25', '09:00'),
    ];
    expect(remindersForDate(list, '2026-12-24').map((r) => r.id)).toEqual(['early', 'late']);
    expect(dueRemindersToday(list, NOW).map((r) => r.id)).toEqual(['late']);
    expect(dueRemindersToday([], NOW)).toEqual([]);
  });

  it('lists upcoming reminders for the next days, skipping ones already ticked today', () => {
    const list = [
      reminder('today-done', '2026-12-24', '08:00', 'none', at(24, 8, 10).toISOString()),
      reminder('today-open', '2026-12-24', '21:00'),
      reminder('tomorrow', '2026-12-25', '10:00'),
      reminder('next-week', '2026-12-31', '10:00'),
      reminder('weekly-today', '2026-12-17', '12:00', 'weekly'),
    ];
    const up = upcomingReminders(list, NOW, 3);
    // Same-day reminders keep their time order (12:00 before 21:00).
    expect(up.map((u) => `${u.date}:${u.reminder.id}`)).toEqual(['2026-12-24:weekly-today', '2026-12-24:today-open', '2026-12-25:tomorrow']);
    expect(upcomingReminders(list, NOW, 0)).toEqual([]);
    expect(upcomingReminders([reminder('d', '2026-12-26', '09:00')], NOW, 7).map((u) => u.date)).toEqual(['2026-12-26']);
  });
});

describe('week overview', () => {
  it('shows logged activity, plans from today on, and reminders per day', () => {
    let state = baseState(NOW);
    state = withResults(state, [
      result({ id: 'r1', drillId: DRILL.id, dimension: 'movement', at: at(22, 10) }),
      result({ id: 'r2', drillId: DRILL.id, dimension: 'movement', at: at(24, 10) }),
    ]);
    state = {
      ...state,
      reminders: [reminder('tomorrow', '2026-12-25', '10:00'), reminder('fri', '2026-12-25', '08:00', 'none', at(25, 8, 5).toISOString())],
    };
    const overview = weekOverview(state, [DRILL], NOW, { [DRILL.id]: 8 });

    expect(overview.startKey).toBe('2026-12-21');
    expect(overview.endKey).toBe('2026-12-27');
    expect(overview.days.length).toBe(7);

    const tue = overview.days[1]!;
    expect(tue.key).toBe('2026-12-22');
    expect(tue.isPast).toBe(true);
    expect(tue.plan).toBeNull(); // plans are only drawn for today and later
    expect(tue.active).toBe(true);
    expect(tue.drills).toBe(1);
    expect(tue.minutes).toBe(8);

    const thu = overview.days[3]!;
    expect(thu.key).toBe('2026-12-24');
    expect(thu.isToday).toBe(true);
    expect(thu.plan).not.toBeNull();
    expect(thu.plan?.items).toBeGreaterThan(0);
    expect(thu.plan?.done).toBe(1); // r2 logged the drill today
    expect(thu.active).toBe(true);

    const fri = overview.days[4]!;
    expect(fri.reminders.map((r) => [r.reminder.id, r.done])).toEqual([
      ['fri', true],
      ['tomorrow', false],
    ]);
    // Every day from today that has plan blocks and nothing logged yet counts as still planned.
    expect(overview.plannedRemaining).toBeGreaterThanOrEqual(1);
    expect(overview.dueToday).toBe(0);
    expect(overview.minutes).toBe(16);
    expect(overview.activeDays).toBe(2);
  });

  it('counts unticked reminders due today', () => {
    const state: PersistedState = {
      ...baseState(NOW),
      reminders: [reminder('a', '2026-12-24', '09:00'), reminder('b', '2026-12-24', '10:00'), reminder('c', '2026-12-25', '09:00')],
    };
    const overview = weekOverview(state, [DRILL], NOW);
    expect(overview.dueToday).toBe(2);
    expect(overview.days[3]?.reminders.length).toBe(2);
  });
});

describe('storage compatibility', () => {
  it('gives state saved before reminders and events existed empty lists without flagging damage', () => {
    const old = { ...baseState(NOW), schemaVersion: 3 } as Record<string, unknown>;
    delete old.reminders;
    delete old.events;
    const result = migrateState(old, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.reminders).toEqual([]);
    expect(result.state.events).toEqual([]);
    expect(result.repaired).toBe(false);
    expect(result.migrated).toBe(false);
  });

  it('repairs a reminders or events value that is not a list', () => {
    const bad = { ...baseState(NOW), reminders: 'soon', events: 42 } as Record<string, unknown>;
    const result = migrateState(bad, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.reminders).toEqual([]);
    expect(result.state.events).toEqual([]);
    expect(result.repaired).toBe(true);
  });
});
