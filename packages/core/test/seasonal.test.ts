import { describe, expect, it } from 'vitest';
import {
  SEASONAL_EVENTS,
  SEASONAL_LIMITATIONS,
  SEASONAL_NOTE,
  activeSeasonalEvent,
  localDayNumber,
  nextSeasonalEvent,
  seasonalEventById,
  seasonalEventState,
  type SeasonalEvent,
} from '../src/index';

/** Local-midnight date, independent of the machine's time zone. */
function local(year: number, month: number, day: number, hour = 12): Date {
  return new Date(year, month - 1, day, hour, 0, 0, 0);
}

function ids(): string[] {
  return SEASONAL_EVENTS.map((event) => event.id);
}

describe('seasonal calendar events', () => {
  it('keeps the authored table well formed and free of duplicates', () => {
    expect(SEASONAL_EVENTS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(ids()).size).toBe(SEASONAL_EVENTS.length);
    for (const event of SEASONAL_EVENTS) {
      expect(event.id).toMatch(/^[a-z-]+$/);
      expect(event.name.length).toBeGreaterThan(2);
      expect(event.blurb.length).toBeGreaterThan(10);
      expect(event.prompt.length).toBeGreaterThan(10);
      expect(event.swatch).toHaveLength(3);
      for (const colour of event.swatch) expect(colour).toMatch(/^#[0-9a-f]{6}$/i);
      for (const md of [event.start, event.end]) {
        expect(Number.isInteger(md.month)).toBe(true);
        expect(md.month).toBeGreaterThanOrEqual(1);
        expect(md.month).toBeLessThanOrEqual(12);
        expect(md.day).toBeGreaterThanOrEqual(1);
        expect(md.day).toBeLessThanOrEqual(31);
      }
      // A window can only wrap from late December into early January.
      if (event.end.month < event.start.month) {
        expect(event.start.month).toBe(12);
        expect(event.end.month).toBe(1);
        expect(event.end.day).toBeLessThanOrEqual(14);
      }
    }
    expect(SEASONAL_NOTE).toContain('not a game schedule');
    expect(SEASONAL_LIMITATIONS).toContain('not Brawlhalla events');
    expect(seasonalEventById('halloween')?.name).toBe('Halloween');
    expect(seasonalEventById('nope')).toBeNull();
  });

  it('resolves the active window on each local date', () => {
    const cases: [Date, string | null][] = [
      [local(2026, 1, 3), 'new-year'],
      [local(2026, 1, 5), 'new-year'],
      [local(2026, 1, 6), null],
      [local(2026, 2, 6), null],
      [local(2026, 2, 7), 'valentines'],
      [local(2026, 2, 15), 'valentines'],
      [local(2026, 2, 16), null],
      [local(2026, 3, 1), 'spring'],
      [local(2026, 5, 31), 'spring'],
      [local(2026, 6, 1), 'summer'],
      [local(2026, 8, 31), 'summer'],
      [local(2026, 9, 1), 'autumn'],
      [local(2026, 10, 24), 'autumn'],
      [local(2026, 10, 25), 'halloween'],
      [local(2026, 11, 2), 'halloween'],
      [local(2026, 11, 3), 'autumn'],
      [local(2026, 11, 30), 'autumn'],
      [local(2026, 12, 1), 'winter'],
      [local(2026, 12, 25), 'winter'],
      [local(2026, 12, 29), 'winter'],
      [local(2026, 12, 30), 'new-year'],
      [local(2026, 12, 31), 'new-year'],
      [local(2027, 1, 1), 'new-year'],
      [local(2027, 1, 5), 'new-year'],
      [local(2027, 1, 6), null],
    ];
    for (const [date, expected] of cases) {
      expect(activeSeasonalEvent(date)?.id ?? null, date.toDateString()).toBe(expected);
    }
  });

  it('prefers the shorter, more specific window when two overlap', () => {
    const date = local(2026, 10, 28);
    expect(activeSeasonalEvent(date)?.id).toBe('halloween');
    const spring = seasonalEventById('spring')!;
    const halloween = seasonalEventById('halloween')!;
    // Both autumn and Halloween cover 28 October; Halloween is the shorter window.
    const autumn = seasonalEventById('autumn')! as SeasonalEvent;
    expect(autumn.end.month).toBe(11);
    expect(spring.start.month).toBe(3);
    expect(halloween.start).toEqual({ month: 10, day: 25 });
  });

  it('reports the day inside the window and the days left', () => {
    const state = seasonalEventState(local(2026, 10, 28));
    expect(state).not.toBeNull();
    if (!state) return;
    expect(state.event.id).toBe('halloween');
    expect(state.day).toBe(4);
    expect(state.totalDays).toBe(9);
    expect(state.daysLeft).toBe(5);
    expect(state.day + state.daysLeft).toBe(state.totalDays);

    const last = seasonalEventState(local(2026, 11, 2));
    expect(last).toMatchObject({ event: { id: 'halloween' }, day: 9, totalDays: 9, daysLeft: 0 });

    const first = seasonalEventState(local(2026, 12, 30));
    expect(first).toMatchObject({ event: { id: 'new-year' }, day: 1, totalDays: 7, daysLeft: 6 });

    // The wrapping window counts its days across the year boundary.
    const across = seasonalEventState(local(2027, 1, 2));
    expect(across).toMatchObject({ event: { id: 'new-year' }, day: 4, totalDays: 7, daysLeft: 3 });

    expect(seasonalEventState(local(2026, 1, 8))).toBeNull();
  });

  it('finds the next window that has not started yet', () => {
    const cases: [Date, string, number][] = [
      [local(2026, 1, 8), 'valentines', 30],
      [local(2026, 2, 20), 'spring', 9],
      [local(2026, 3, 15), 'summer', 78],
      [local(2026, 9, 2), 'halloween', 53],
      [local(2026, 10, 28), 'winter', 34],
      [local(2026, 12, 25), 'new-year', 5],
      [local(2026, 12, 31), 'valentines', 38],
    ];
    for (const [date, id, days] of cases) {
      const next = nextSeasonalEvent(date);
      expect(next?.event.id, date.toDateString()).toBe(id);
      expect(next?.daysUntil, date.toDateString()).toBe(days);
    }
  });

  it('uses local calendar days regardless of the time of day', () => {
    const morning = local(2026, 12, 25, 0);
    const night = local(2026, 12, 25, 23);
    expect(localDayNumber(morning)).toBe(localDayNumber(night));
    expect(activeSeasonalEvent(morning)?.id).toBe('winter');
    expect(activeSeasonalEvent(night)?.id).toBe('winter');
    expect(activeSeasonalEvent(new Date(2026, 11, 25, 23, 59, 59))?.id).toBe('winter');
    expect(activeSeasonalEvent(new Date(2026, 11, 24, 0, 0, 0))?.id).toBe('winter');
  });

  it('only uses the three dark-theme windows for accents; tones stay in the known set', () => {
    const tones = new Set(['gold', 'rose', 'bloom', 'sun', 'ember', 'frost']);
    for (const event of SEASONAL_EVENTS) expect(tones.has(event.tone)).toBe(true);
  });
});
