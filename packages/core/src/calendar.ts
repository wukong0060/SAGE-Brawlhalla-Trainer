import { activityByDay } from './progress';
import { addDays, localDateKey, startOfLocalDay } from './ids';
import { generateDailyPlan } from './plan';
import type { Dimension, Drill, PersistedState, Reminder, ReminderRepeat } from './types';

/** Weekday names, index 0 = Sunday (matches Date.getDay()). */
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Local noon for a YYYY-MM-DD key; afternoon avoids DST edge cases. Returns null for junk. */
export function dateFromKey(key: string): Date | null {
  if (!DATE_KEY_RE.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== (m ?? 1) - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function isValidDateKey(key: string): boolean {
  return dateFromKey(key) !== null;
}

/** "2026-12-24" → 4 (Thursday). Returns 0 for junk; check with isValidDateKey first. */
export function weekdayOfKey(key: string): number {
  return dateFromKey(key)?.getDay() ?? 0;
}

/** True for "HH:MM" on a 24-hour clock (00:00–23:59). */
export function isValidReminderTime(time: string): boolean {
  return TIME_RE.test(time);
}

/** Local midnight on the first day of the week containing `anchor`. weekStartsOn: 0 = Sunday, 1 = Monday. */
export function startOfWeek(anchor: Date, weekStartsOn = 1): Date {
  const day = startOfLocalDay(anchor);
  const diff = (day.getDay() - weekStartsOn + 7) % 7;
  return addDays(day, -diff);
}

/** The seven local date keys of the week containing `anchor`, oldest first. */
export function weekKeys(anchor: Date, weekStartsOn = 1): string[] {
  const start = startOfWeek(anchor, weekStartsOn);
  const keys: string[] = [];
  for (let i = 0; i < 7; i += 1) keys.push(localDateKey(addDays(start, i)));
  return keys;
}

/* ------------------------------------------------------------------ */
/* Reminders                                                           */
/* ------------------------------------------------------------------ */

export interface ReminderInput {
  date: string;
  time: string;
  label: string;
  repeat?: ReminderRepeat;
  /** Optional drill the reminder is tied to (R36); opening the reminder opens that drill. */
  drillId?: string | null;
}

export const REMINDER_LABEL_MAX = 80;

/** Message for the first problem with a reminder draft, or null when it is valid. */
export function validateReminder(input: ReminderInput): string | null {
  if (!isValidDateKey(input.date)) return 'Pick a valid date.';
  if (!isValidReminderTime(input.time)) return 'Pick a time as HH:MM (24-hour).';
  const label = input.label.trim();
  if (label.length === 0) return 'Write a short reminder label.';
  if (label.length > REMINDER_LABEL_MAX) return `Keep the label under ${REMINDER_LABEL_MAX} characters.`;
  if (input.drillId !== undefined && input.drillId !== null && (typeof input.drillId !== 'string' || input.drillId.length > 80)) {
    return 'That drill link is not valid.';
  }
  return null;
}

export function buildReminder(
  input: ReminderInput,
  id: string,
  now: Date,
): { ok: true; reminder: Reminder } | { ok: false; error: string } {
  const error = validateReminder(input);
  if (error) return { ok: false, error };
  void now;
  return {
    ok: true,
    reminder: {
      id,
      date: input.date,
      time: input.time,
      label: input.label.trim(),
      repeat: input.repeat === 'weekly' ? 'weekly' : 'none',
      doneAt: null,
      drillId: typeof input.drillId === 'string' && input.drillId !== '' ? input.drillId : null,
    },
  };
}

/** True when the reminder is due on the given local date key. */
export function reminderOccursOn(reminder: Reminder, dateKey: string): boolean {
  if (reminder.repeat === 'weekly') {
    return dateKey >= reminder.date && weekdayOfKey(dateKey) === weekdayOfKey(reminder.date);
  }
  return reminder.date === dateKey;
}

/** Ticking a reminder counts for that local day only, so weekly reminders come back next week. */
export function isReminderDoneOn(reminder: Reminder, dateKey: string): boolean {
  if (!reminder.doneAt) return false;
  const at = new Date(reminder.doneAt);
  return !Number.isNaN(at.getTime()) && localDateKey(at) === dateKey;
}

/** Reminders due on a date, earliest time first. */
export function remindersForDate(reminders: readonly Reminder[], dateKey: string): Reminder[] {
  return reminders
    .filter((r) => reminderOccursOn(r, dateKey))
    .sort((a, b) => a.time.localeCompare(b.time) || a.label.localeCompare(b.label));
}

/** Reminders due on today's date that are not ticked off yet. */
export function dueRemindersToday(reminders: readonly Reminder[], now: Date): Reminder[] {
  const today = localDateKey(now);
  return remindersForDate(reminders, today).filter((r) => !isReminderDoneOn(r, today));
}

export interface UpcomingReminder {
  date: string;
  reminder: Reminder;
}

/** The next `days` days of reminders starting today (inclusive), earliest first. */
export function upcomingReminders(reminders: readonly Reminder[], now: Date, days = 7): UpcomingReminder[] {
  const today = localDateKey(now);
  const out: UpcomingReminder[] = [];
  for (let i = 0; i < Math.max(0, days); i += 1) {
    const key = localDateKey(addDays(now, i));
    for (const reminder of remindersForDate(reminders, key)) {
      if (key === today && isReminderDoneOn(reminder, today)) continue;
      out.push({ date: key, reminder });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Weekly overview                                                     */
/* ------------------------------------------------------------------ */

export interface WeekDayPlan {
  focus: Dimension;
  items: number;
  done: number;
  minutes: number;
}

export interface WeekDayReminder {
  reminder: Reminder;
  done: boolean;
}

export interface WeekDay {
  key: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  isToday: boolean;
  isPast: boolean;
  /** Planned blocks for this day; null for days before today. */
  plan: WeekDayPlan | null;
  // Logged activity, same definitions as activityByDay().
  minutes: number;
  drills: number;
  rankedSets: number;
  rankedWins: number;
  notes: number;
  active: boolean;
  reminders: WeekDayReminder[];
}

export interface WeekOverview {
  startKey: string;
  endKey: string;
  days: WeekDay[];
  /** Sessions planned from today to the end of the week that have no logged activity yet. */
  plannedRemaining: number;
  /** Reminders due today that are still unticked. */
  dueToday: number;
  minutes: number;
  activeDays: number;
}

/**
 * Seven-day calendar for the week containing `anchor`: what was logged, what is
 * planned for today and later this week, and which in-app reminders fall on each day.
 */
export function weekOverview(
  state: PersistedState,
  drills: readonly Drill[],
  anchor: Date,
  minutesByDrill: Readonly<Record<string, number>> = {},
  weekStartsOn = 1,
): WeekOverview {
  const keys = weekKeys(anchor, weekStartsOn);
  const todayKey = localDateKey(anchor);
  const activity = new Map(activityByDay(state, minutesByDrill).map((day) => [day.date, day]));

  let plannedRemaining = 0;
  const days: WeekDay[] = keys.map((key) => {
    const date = dateFromKey(key) ?? anchor;
    const act = activity.get(key);
    const isToday = key === todayKey;
    const isPast = key < todayKey;
    let plan: WeekDayPlan | null = null;
    if (key >= todayKey) {
      const generated = generateDailyPlan(state, drills, date);
      plan = {
        focus: generated.focus,
        items: generated.items.length,
        done: generated.items.filter((item) => item.done).length,
        minutes: generated.totalMinutes,
      };
      if (plan.items > 0 && (!act || !act.active)) plannedRemaining += 1;
    }
    return {
      key,
      weekday: weekdayOfKey(key),
      isToday,
      isPast,
      plan,
      minutes: act?.minutes ?? 0,
      drills: act?.drills ?? 0,
      rankedSets: act?.rankedSets ?? 0,
      rankedWins: act?.wins ?? 0,
      notes: act?.notes ?? 0,
      active: act?.active ?? false,
      reminders: remindersForDate(state.reminders, key).map((reminder) => ({ reminder, done: isReminderDoneOn(reminder, key) })),
    };
  });

  return {
    startKey: keys[0] ?? todayKey,
    endKey: keys[6] ?? todayKey,
    days,
    plannedRemaining,
    dueToday: dueRemindersToday(state.reminders, anchor).length,
    minutes: days.reduce((sum, day) => sum + day.minutes, 0),
    activeDays: days.filter((day) => day.active).length,
  };
}
