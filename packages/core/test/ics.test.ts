import { describe, expect, it } from 'vitest';
import { DRILLS } from '@sage-forge/content';
import {
  ICS_DEFAULT_PLAN_DAYS,
  ICS_MAX_PLAN_DAYS,
  ICS_MIME,
  buildCalendarIcs,
  foldIcsLine,
  icsEscapeText,
  icsUtcStamp,
  type PersistedState,
  type Reminder,
} from '../src/index';
import { NOW, baseState } from './helpers';

function octets(line: string): number {
  let n = 0;
  for (const ch of line) {
    const cp = ch.codePointAt(0)!;
    n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return n;
}

function withReminders(...reminders: Reminder[]): PersistedState {
  return { ...baseState(), reminders };
}

const reminder = (over: Partial<Reminder> = {}): Reminder => ({
  id: 'r-1',
  date: '2026-12-24',
  time: '23:50',
  label: 'Play, watch; review',
  repeat: 'weekly',
  doneAt: null,
  ...over,
});

describe('iCalendar line folding and escaping', () => {
  it('leaves short lines alone and folds long ASCII lines at 75 octets with CRLF + space', () => {
    const short = 'SUMMARY:short line';
    expect(foldIcsLine(short)).toBe(short);
    const exact = 'a'.repeat(75);
    expect(foldIcsLine(exact)).toBe(exact);
    const long = 'b'.repeat(80);
    const folded = foldIcsLine(long);
    expect(folded).toBe(`${'b'.repeat(75)}\r\n ${'b'.repeat(5)}`);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });

  it('never splits a multi-byte character and keeps every folded line within 75 octets', () => {
    const samples = ['é'.repeat(60), 'a' + '😀'.repeat(30), 'x'.repeat(70) + 'ü' + 'y'.repeat(20), 'Mixed text — with an em dash and ünïcödé, repeated. '.repeat(3)];
    for (const sample of samples) {
      const folded = foldIcsLine(sample);
      const parts = folded.split('\r\n');
      for (const part of parts) expect(octets(part)).toBeLessThanOrEqual(75);
      for (const part of parts.slice(1)) expect(part.startsWith(' ')).toBe(true);
      expect(folded.replace(/\r\n /g, '')).toBe(sample);
    }
  });

  it('escapes backslash, semicolon, comma and line breaks for TEXT values', () => {
    expect(icsEscapeText('plain')).toBe('plain');
    expect(icsEscapeText('a\\b;c,d')).toBe('a\\\\b\\;c\\,d');
    expect(icsEscapeText('one\r\ntwo\nthree\rfour')).toBe('one\\ntwo\\nthree\\nfour');
  });

  it('formats UTC stamps as YYYYMMDDTHHMMSSZ', () => {
    expect(icsUtcStamp(new Date(Date.UTC(2026, 11, 24, 18, 5, 9)))).toBe('20261224T180509Z');
    expect(icsUtcStamp(new Date(Date.UTC(2027, 0, 2, 3, 4, 5)))).toBe('20270102T030405Z');
  });
});

describe('buildCalendarIcs', () => {
  it('writes a CRLF-terminated VCALENDAR with no VALARM and one all-day event per planned day', () => {
    const out = buildCalendarIcs(baseState(), DRILLS, NOW);
    expect(out.fileName).toBe('sage-forge-calendar-2026-12-24.ics');
    expect(out.mime).toBe(ICS_MIME);
    expect(out.text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(out.text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(out.text).not.toMatch(/[^\r]\n/);
    expect(out.text).toContain('VERSION:2.0\r\n');
    expect(out.text).toContain('METHOD:PUBLISH\r\n');
    for (const line of out.text.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);

    expect(out.text).not.toContain('VALARM');
    expect(out.text.match(/BEGIN:VEVENT/g)).toHaveLength(ICS_DEFAULT_PLAN_DAYS);
    expect(out.text).toContain(`UID:2026-12-24:plan@sage-forge.local\r\n`);
    expect(out.text).toContain(`DTSTAMP:${icsUtcStamp(NOW)}\r\n`);
    expect(out.text).toContain('DTSTART;VALUE=DATE:20261224\r\n');
    expect(out.text).toContain('DTEND;VALUE=DATE:20261225\r\n');
    expect(out.text).toContain('SUMMARY:SAGE FORGE practice — Movement\r\n');
    const unfolded = out.text.replace(/\r\n /g, '');
    expect(unfolded).toContain(
      'DESCRIPTION:Planned blocks for 2026-12-24 (for this session\\; a suggestion\\, not a debt):\\n- Dash lines (6 min)\\n- Soft landings (5 min)\\n',
    );
    expect(out.text).toContain('TRANSP:TRANSPARENT\r\n');
  });

  it('rolls the all-day DTEND across month and year boundaries', () => {
    const out = buildCalendarIcs(baseState(), DRILLS, new Date(2026, 11, 31, 9, 0, 0), { days: 2 });
    expect(out.text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(out.text).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n');
    expect(out.text).toContain('DTSTART;VALUE=DATE:20270101\r\nDTEND;VALUE=DATE:20270102\r\n');
    expect(out.fileName).toBe('sage-forge-calendar-2026-12-31.ics');
  });

  it('clamps the day count to 1–60', () => {
    expect(buildCalendarIcs(baseState(), DRILLS, NOW, { days: 3 }).text.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(buildCalendarIcs(baseState(), DRILLS, NOW, { days: 0 }).text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(buildCalendarIcs(baseState(), DRILLS, NOW, { days: 500 }).text.match(/BEGIN:VEVENT/g)).toHaveLength(ICS_MAX_PLAN_DAYS);
  });

  it('writes no plan events when the drill library is empty', () => {
    const out = buildCalendarIcs(baseState(), [], NOW, { days: 5 });
    expect(out.text).not.toContain('BEGIN:VEVENT');
  });

  it('writes reminders as floating local events, weekly ones repeating, without alarms', () => {
    const out = buildCalendarIcs(withReminders(reminder()), DRILLS, NOW, { days: 1 });
    expect(out.text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(out.text).toContain('UID:r-1@sage-forge.local\r\n');
    expect(out.text).toContain('DTSTART:20261224T235000\r\n');
    expect(out.text).toContain('DTEND:20261225T000500\r\n');
    expect(out.text).toContain('RRULE:FREQ=WEEKLY\r\n');
    expect(out.text).toContain('SUMMARY:SAGE FORGE reminder — Play\\, watch\\; review\r\n');
    expect(out.text).not.toContain('VALARM');
  });

  it('omits RRULE for one-off reminders and rolls a late end time into the next day', () => {
    const out = buildCalendarIcs(withReminders(reminder({ repeat: 'none', time: '00:05', date: '2026-12-31', label: 'One off' })), [], NOW);
    expect(out.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(out.text).toContain('DTSTART:20261231T000500\r\nDTEND:20261231T002000\r\n');
    expect(out.text).not.toContain('RRULE');
  });

  it('skips reminders with an invalid date, time, id or blank label', () => {
    const state = withReminders(
      reminder({ id: 'ok' }),
      reminder({ id: 'bad-date', date: '2026-02-30' }),
      reminder({ id: 'bad-time', time: '24:00' }),
      reminder({ id: 'blank', label: '   ' }),
      reminder({ id: '', label: 'no id' }),
    );
    const out = buildCalendarIcs(state, [], NOW);
    expect(out.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(out.text).toContain('UID:ok@sage-forge.local');
  });

  it('sanitises reminder ids used in UIDs', () => {
    const out = buildCalendarIcs(withReminders(reminder({ id: 'a b/c:d' })), [], NOW);
    expect(out.text).toContain('UID:a-b-c-d@sage-forge.local\r\n');
  });

  it('folds very long descriptions so no content line exceeds 75 octets', () => {
    const long = reminder({ id: 'long', label: 'Practice '.repeat(20).trim() });
    const out = buildCalendarIcs(withReminders(long), DRILLS, NOW, { days: 2 });
    for (const line of out.text.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
    expect(out.text.replace(/\r\n /g, '')).toContain(icsEscapeText(long.label));
  });
});
