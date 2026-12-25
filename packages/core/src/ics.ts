import { dateFromKey, isValidDateKey, isValidReminderTime } from './calendar';
import { addDays, localDateKey } from './ids';
import { generateDailyPlan } from './plan';
import { exportDateStamp, type ExportFile } from './reports';
import { DIMENSION_LABELS, type Drill, type PersistedState, type Reminder } from './types';

/**
 * Calendar (iCalendar / .ics) export of planned sessions and reminders (R34, ADR 0010).
 * Export only, no two-way sync: the file is built on this device from local state and
 * downloaded by an explicit press. Forge never reads a calendar back and never sends
 * the file anywhere. No VALARM components are written — the file carries no alarms of
 * its own; a calendar app may show the event at its time according to its own settings.
 */

export const ICS_MIME = 'text/calendar';
export const ICS_PRODID = '-//SAGE FORGE//Training Calendar 1.0//EN';
export const ICS_DEFAULT_PLAN_DAYS = 14;
export const ICS_MAX_PLAN_DAYS = 60;
/** Length of the reminder event block written for each reminder, in minutes. */
export const ICS_REMINDER_MINUTES = 15;

/* ------------------------------------------------------------------ */
/* Line folding and TEXT escaping                                      */
/* ------------------------------------------------------------------ */

function utf8Octets(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

/**
 * RFC 5545 line folding: content lines longer than 75 octets (UTF-8) are split with
 * CRLF + one space before the overflow. A character is never split across lines.
 */
export function foldIcsLine(line: string): string {
  let total = 0;
  for (const ch of line) total += utf8Octets(ch.codePointAt(0)!);
  if (total <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentOctets = 0;
  for (const ch of line) {
    const size = utf8Octets(ch.codePointAt(0)!);
    if (currentOctets + size > 75) {
      parts.push(current);
      current = ` ${ch}`;
      currentOctets = 1 + size;
    } else {
      current += ch;
      currentOctets += size;
    }
  }
  if (current !== '') parts.push(current);
  return parts.join('\r\n');
}

/** Escape a TEXT value for iCalendar: backslash, semicolon, comma and line breaks. */
export function icsEscapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/* ------------------------------------------------------------------ */
/* Date and time stamps                                                */
/* ------------------------------------------------------------------ */

function compactDate(key: string): string {
  return key.replace(/-/g, '');
}

/** UTC stamp as YYYYMMDDTHHMMSSZ. */
export function icsUtcStamp(date: Date): string {
  const p = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${p(date.getUTCFullYear(), 4)}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}T${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`;
}

/** Floating local stamp for a local date key and HH:MM time: YYYYMMDDTHHMMSS (no zone). */
function localStamp(dateKey: string, time: string): string {
  return `${compactDate(dateKey)}T${time.replace(':', '')}00`;
}

function nextDateKey(key: string): string {
  const date = dateFromKey(key);
  return date ? localDateKey(addDays(date, 1)) : key;
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

function event(lines: string[]): string[] {
  return ['BEGIN:VEVENT', ...lines, 'END:VEVENT'];
}

function planEvent(state: PersistedState, drills: readonly Drill[], dateKey: string, stamp: string): string[] | null {
  const date = dateFromKey(dateKey);
  if (!date) return null;
  const plan = generateDailyPlan(state, drills, date);
  if (plan.items.length === 0) return null;
  const description = [
    `Planned blocks for ${dateKey} (for this session; a suggestion, not a debt):`,
    ...plan.items.map((item) => `- ${item.title} (${item.minutes} min)`),
    'Forge makes no claim that these drills are needed; you choose what to practise.',
  ].join('\n');
  return event([
    `UID:${dateKey}:plan@sage-forge.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compactDate(dateKey)}`,
    `DTEND;VALUE=DATE:${compactDate(nextDateKey(dateKey))}`,
    `SUMMARY:${icsEscapeText(`SAGE FORGE practice — ${DIMENSION_LABELS[plan.focus]}`)}`,
    `DESCRIPTION:${icsEscapeText(description)}`,
    'TRANSP:TRANSPARENT',
  ]);
}

function reminderEvent(reminder: Reminder, stamp: string): string[] | null {
  if (!isValidDateKey(reminder.date) || !isValidReminderTime(reminder.time)) return null;
  if (reminder.id === '' || reminder.label.trim() === '') return null;
  // DTEND is DTSTART plus ICS_REMINDER_MINUTES, computed on the local wall clock.
  const [hh, mm] = reminder.time.split(':').map(Number);
  const startMinutes = (hh ?? 0) * 60 + (mm ?? 0);
  const endMinutes = startMinutes + ICS_REMINDER_MINUTES;
  const endTime = `${String(Math.floor(endMinutes / 60) % 24).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
  const endKey = endMinutes >= 24 * 60 ? nextDateKey(reminder.date) : reminder.date;
  const lines = [
    `UID:${reminder.id.replace(/[^A-Za-z0-9_.@-]/g, '-')}@sage-forge.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${localStamp(reminder.date, reminder.time)}`,
    `DTEND:${localStamp(endKey, endTime)}`,
    `SUMMARY:${icsEscapeText(`SAGE FORGE reminder — ${reminder.label}`)}`,
    `DESCRIPTION:${icsEscapeText('Written in Forge. Forge sends no notifications itself; this is a copy you exported for your own calendar.')}`,
  ];
  if (reminder.repeat === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
  lines.push('TRANSP:TRANSPARENT');
  return event(lines);
}

export interface CalendarIcsOptions {
  /** Days of planned sessions counted from today (inclusive); default 14, clamped to 1–60. */
  days?: number;
}

/**
 * Build a read-only .ics file of upcoming planned sessions and the player's reminders.
 * Times for reminders are floating local time so the player's calendar app places them
 * in their own zone; all-day entries are used for planned sessions. Nothing is sent
 * anywhere and no alarm component is included.
 */
export function buildCalendarIcs(state: PersistedState, drills: readonly Drill[], now: Date, options: CalendarIcsOptions = {}): ExportFile {
  const days = Math.min(ICS_MAX_PLAN_DAYS, Math.max(1, Math.floor(options.days ?? ICS_DEFAULT_PLAN_DAYS)));
  const stamp = icsUtcStamp(now);
  const todayKey = localDateKey(now);
  const today = dateFromKey(todayKey);
  const events: string[][] = [];

  if (today) {
    for (let i = 0; i < days; i += 1) {
      const key = localDateKey(addDays(today, i));
      const plan = planEvent(state, drills, key, stamp);
      if (plan) events.push(plan);
    }
  }

  const reminders = [...state.reminders].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  for (const reminder of reminders) {
    const ev = reminderEvent(reminder, stamp);
    if (ev) events.push(ev);
  }

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${ICS_PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:SAGE FORGE training calendar',
    'X-WR-CALDESC:Exported from SAGE FORGE on this device. Planned sessions and reminders; export only, no sync back.',
    ...events.flat(),
    'END:VCALENDAR',
  ];
  const text = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  return {
    fileName: `sage-forge-calendar-${exportDateStamp(now)}.ics`,
    mime: ICS_MIME,
    text,
  };
}
