import { describe, expect, it } from 'vitest';
import {
  clampText,
  dateKeyLabel,
  dateKeyWithWeekday,
  formatBytes,
  formatMinutes,
  formatPercent,
  formatTimer,
  initials,
  lastNDayKeys,
  pluralize,
  qualityLabel,
  relativeDay,
  shortDateTime,
} from './format';

const NOW = new Date(2026, 11, 24, 18, 0, 0);

describe('format helpers', () => {
  it('formats minutes', () => {
    expect(formatMinutes(0)).toBe('0m');
    expect(formatMinutes(45)).toBe('45m');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(125)).toBe('2h 05m');
    expect(formatMinutes(-3)).toBe('0m');
    expect(formatMinutes(Number.NaN)).toBe('0m');
  });

  it('formats percentages with a dash for missing data', () => {
    expect(formatPercent(0.5)).toBe('50%');
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(1)).toBe('100%');
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(undefined)).toBe('—');
  });

  it('pluralizes', () => {
    expect(pluralize(1, 'set')).toBe('1 set');
    expect(pluralize(0, 'set')).toBe('0 sets');
    expect(pluralize(2, 'session')).toBe('2 sessions');
    expect(pluralize(2, 'loss', 'losses')).toBe('2 losses');
  });

  it('formats byte sizes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10240)).toBe('10 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(formatBytes(-50)).toBe('0 B');
  });

  it('labels date keys and relative days', () => {
    expect(dateKeyLabel('2026-12-24')).toBe('24 Dec');
    expect(dateKeyLabel('2025-01-03', NOW)).toBe('3 Jan 2025');
    expect(dateKeyWithWeekday('2026-12-24')).toBe('Thu 24 Dec');
    expect(relativeDay(new Date(2026, 11, 24, 9).toISOString(), NOW)).toBe('Today');
    expect(relativeDay(new Date(2026, 11, 23, 23).toISOString(), NOW)).toBe('Yesterday');
    expect(relativeDay(new Date(2026, 11, 21, 9).toISOString(), NOW)).toBe('3 days ago');
    expect(relativeDay(new Date(2026, 11, 1, 9).toISOString(), NOW)).toBe('1 Dec');
    expect(relativeDay('garbage', NOW)).toBe('—');
  });

  it('formats timers and date-times', () => {
    expect(formatTimer(0)).toBe('00:00');
    expect(formatTimer(65)).toBe('01:05');
    expect(formatTimer(3723)).toBe('1:02:03');
    expect(formatTimer(-5)).toBe('00:00');
    expect(shortDateTime(new Date(2026, 11, 24, 9, 5).toISOString())).toBe('24 Dec, 09:05');
    expect(shortDateTime('nope')).toBe('—');
  });

  it('clamps text and labels quality', () => {
    expect(clampText('  hello  ', 10)).toBe('hello');
    expect(clampText('abcdefghij', 5)).toBe('abcd…');
    expect(qualityLabel(1)).toBe('Rough');
    expect(qualityLabel(3)).toBe('Solid');
    expect(qualityLabel(5)).toBe('Sharp');
    expect(qualityLabel(9)).toBe('Sharp');
    expect(initials('night warden')).toBe('NW');
    expect(initials('warden')).toBe('W');
    expect(initials('   ')).toBe('?');
  });

  it('lists the last N day keys ending today', () => {
    expect(lastNDayKeys(NOW, 3)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
  });
});
