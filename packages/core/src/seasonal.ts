/**
 * Authored calendar windows for seasonal themes and Home prompts.
 *
 * These follow the calendar (seasons and widely observed holidays) on the
 * player's local date. They are not Brawlhalla events, patch dates or a game
 * schedule, and nothing here is fetched from the network.
 */

export type SeasonalTone = 'gold' | 'rose' | 'bloom' | 'sun' | 'ember' | 'frost';

export interface MonthDay {
  /** 1–12. */
  month: number;
  /** 1–31. */
  day: number;
}

export interface SeasonalEvent {
  id: string;
  name: string;
  tone: SeasonalTone;
  /** Three colours shown as the event swatch in Settings and on Home. */
  swatch: [string, string, string];
  /** First day of the window (inclusive). An end before the start wraps into the next year. */
  start: MonthDay;
  /** Last day of the window (inclusive). */
  end: MonthDay;
  blurb: string;
  prompt: string;
}

export const SEASONAL_NOTE = 'Forge calendar theme — not a game schedule.';

export const SEASONAL_LIMITATIONS =
  'Windows follow the calendar (seasons and widely observed holidays) on this device’s local date. They are not Brawlhalla events, patch dates or a game schedule, and Forge fetches nothing for them.';

export const SEASONAL_EVENTS: readonly SeasonalEvent[] = [
  {
    id: 'new-year',
    name: 'New Year',
    tone: 'gold',
    swatch: ['#1f1707', '#3a2c10', '#f0b23e'],
    start: { month: 12, day: 30 },
    end: { month: 1, day: 5 },
    blurb: 'A fresh calendar page. Keep the habit small and start the year with one honest session.',
    prompt: 'Pick one area from your last check-in and schedule a single short block for it today.',
  },
  {
    id: 'valentines',
    name: 'Valentine’s week',
    tone: 'rose',
    swatch: ['#25101a', '#3c1729', '#f26d95'],
    start: { month: 2, day: 7 },
    end: { month: 2, day: 15 },
    blurb: 'A rose-toned week. Good time to thank a training partner or share a replay note with someone you play with.',
    prompt: 'Send one replay note to a friend you play with and ask what they see first.',
  },
  {
    id: 'spring',
    name: 'Spring',
    tone: 'bloom',
    swatch: ['#0a2014', '#123524', '#5fd08a'],
    start: { month: 3, day: 1 },
    end: { month: 5, day: 31 },
    blurb: 'Lighter evenings and a clean slate. Revisit a drill you skipped earlier in the year.',
    prompt: 'Open a drill you have not logged in the last month and run one short block.',
  },
  {
    id: 'summer',
    name: 'Summer',
    tone: 'sun',
    swatch: ['#26160a', '#3d2410', '#f58a3c'],
    start: { month: 6, day: 1 },
    end: { month: 8, day: 31 },
    blurb: 'Long days, shorter attention. Short blocks count as much as long ones.',
    prompt: 'Try the three-minute short variant of any drill in Train and log it.',
  },
  {
    id: 'halloween',
    name: 'Halloween',
    tone: 'ember',
    swatch: ['#1c1026', '#2c1a3c', '#b06bff'],
    start: { month: 10, day: 25 },
    end: { month: 11, day: 2 },
    blurb: 'A violet late-autumn week. Watch one position you usually avoid and write a note about it.',
    prompt: 'Review one replay note about a position you find awkward and add one marker.',
  },
  {
    id: 'autumn',
    name: 'Autumn',
    tone: 'ember',
    swatch: ['#1c1026', '#2c1a3c', '#b06bff'],
    start: { month: 9, day: 1 },
    end: { month: 11, day: 30 },
    blurb: 'A settling season. Good stretch for steady weekly sessions over big pushes.',
    prompt: 'Check your weekly target in Progress and set a session count you can keep for a month.',
  },
  {
    id: 'winter',
    name: 'Winter',
    tone: 'frost',
    swatch: ['#081a26', '#0f2d40', '#5bb8f0'],
    start: { month: 12, day: 1 },
    end: { month: 12, day: 29 },
    blurb: 'A cool-toned close to the year. Warm up a little longer than usual, then finish on a win.',
    prompt: 'Run a warm-up block before your next session and stop while it still feels good.',
  },
];

const DAY_MS = 86_400_000;

function dayNumber(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** Day index for a local date, independent of time of day and daylight saving shifts. */
export function localDayNumber(date: Date): number {
  return dayNumber(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

interface EventWindow {
  event: SeasonalEvent;
  start: number;
  end: number;
}

function windowsForYear(event: SeasonalEvent, year: number): EventWindow {
  const start = dayNumber(year, event.start.month, event.start.day);
  let end = dayNumber(year, event.end.month, event.end.day);
  if (end < start) end = dayNumber(year + 1, event.end.month, event.end.day);
  return { event, start, end };
}

function nearbyWindows(now: Date): EventWindow[] {
  const year = now.getFullYear();
  const list: EventWindow[] = [];
  for (const event of SEASONAL_EVENTS) {
    for (const y of [year - 1, year, year + 1]) list.push(windowsForYear(event, y));
  }
  return list;
}

export interface ActiveSeasonalEvent {
  event: SeasonalEvent;
  /** 1-based day inside the window. */
  day: number;
  totalDays: number;
  /** Days remaining after today (0 on the last day). */
  daysLeft: number;
}

/** The calendar event active on `now`'s local date. Overlapping windows resolve to the shorter, more specific one. */
export function seasonalEventState(now: Date): ActiveSeasonalEvent | null {
  const today = localDayNumber(now);
  const matches = nearbyWindows(now)
    .filter((w) => today >= w.start && today <= w.end)
    .sort((a, b) => a.end - a.start - (b.end - b.start));
  const current = matches[0];
  if (!current) return null;
  return {
    event: current.event,
    day: today - current.start + 1,
    totalDays: current.end - current.start + 1,
    daysLeft: current.end - today,
  };
}

export function activeSeasonalEvent(now: Date): SeasonalEvent | null {
  return seasonalEventState(now)?.event ?? null;
}

export interface UpcomingSeasonalEvent {
  event: SeasonalEvent;
  /** Day index on which the window starts. */
  startsOn: number;
  /** Days from today until the window starts (at least 1). */
  daysUntil: number;
}

/** The next calendar event that has not started yet, or null when none is known. */
export function nextSeasonalEvent(now: Date): UpcomingSeasonalEvent | null {
  const today = localDayNumber(now);
  const upcoming = nearbyWindows(now)
    .filter((w) => w.start > today)
    .sort((a, b) => a.start - b.start);
  const next = upcoming[0];
  if (!next) return null;
  return { event: next.event, startsOn: next.start, daysUntil: next.start - today };
}

export function seasonalEventById(id: string): SeasonalEvent | null {
  return SEASONAL_EVENTS.find((event) => event.id === id) ?? null;
}
