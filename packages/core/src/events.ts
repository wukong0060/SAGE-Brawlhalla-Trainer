import { isValidDateKey } from './calendar';
import { localDateKey } from './ids';
import { EVENT_GAMES, type EventDebrief, type EventGame } from './types';

export const EVENT_NAME_MAX = 60;
export const EVENT_TEXT_MAX = 600;
export const EVENT_SETS_MAX = 99;

/** What the player types into the debrief form. */
export interface EventDraft {
  name: string;
  date: string;
  game: EventGame;
  format: string;
  placement: string;
  wins: number;
  losses: number;
  wentWell: string;
  toFix: string;
  nextAction: string;
}

export function emptyEventDraft(now: Date): EventDraft {
  return {
    name: '',
    date: localDateKey(now),
    game: 'brawlhalla-1v1',
    format: '',
    placement: '',
    wins: 0,
    losses: 0,
    wentWell: '',
    toFix: '',
    nextAction: '',
  };
}

function cleanText(value: string, max: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function cleanSetCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(EVENT_SETS_MAX, Math.max(0, Math.round(value)));
}

/** Message for the first problem with a draft, or null when it can be saved. */
export function validateEventDraft(draft: EventDraft): string | null {
  const name = cleanText(draft.name, EVENT_NAME_MAX + 1);
  if (name.length === 0) return 'Give the event a name, e.g. “Friday Night Brawl #12”.';
  if (name.length > EVENT_NAME_MAX) return `Keep the event name under ${EVENT_NAME_MAX} characters.`;
  if (!isValidDateKey(draft.date)) return 'Pick the date the event took place.';
  if (!(EVENT_GAMES as readonly string[]).includes(draft.game)) return 'Pick an event type.';
  if (!Number.isFinite(draft.wins) || !Number.isFinite(draft.losses)) return 'Wins and losses must be numbers.';
  return null;
}

/** Validate and normalise a draft into a stored debrief. */
export function buildEventDebrief(
  draft: EventDraft,
  id: string,
  now: Date,
): { ok: true; event: EventDebrief } | { ok: false; error: string } {
  const error = validateEventDraft(draft);
  if (error) return { ok: false, error };
  return {
    ok: true,
    event: {
      id,
      name: cleanText(draft.name, EVENT_NAME_MAX),
      date: draft.date,
      game: draft.game,
      format: cleanText(draft.format, 80),
      placement: cleanText(draft.placement, 40),
      wins: cleanSetCount(draft.wins),
      losses: cleanSetCount(draft.losses),
      wentWell: draft.wentWell.trim().slice(0, EVENT_TEXT_MAX),
      toFix: draft.toFix.trim().slice(0, EVENT_TEXT_MAX),
      nextAction: draft.nextAction.trim().slice(0, 200),
      createdAt: now.toISOString(),
    },
  };
}

export interface EventRecord {
  wins: number;
  losses: number;
  played: number;
  /** Wins / played, or null when nothing was played. */
  winRate: number | null;
}

export function eventRecord(event: Pick<EventDebrief, 'wins' | 'losses'>): EventRecord {
  const wins = cleanSetCount(event.wins);
  const losses = cleanSetCount(event.losses);
  const played = wins + losses;
  return { wins, losses, played, winRate: played > 0 ? wins / played : null };
}

export interface EventTotals extends EventRecord {
  events: number;
}

/** Totals across every saved debrief. */
export function eventTotals(events: readonly EventDebrief[]): EventTotals {
  let wins = 0;
  let losses = 0;
  for (const event of events) {
    wins += cleanSetCount(event.wins);
    losses += cleanSetCount(event.losses);
  }
  const played = wins + losses;
  return { events: events.length, wins, losses, played, winRate: played > 0 ? wins / played : null };
}

/** Newest event date first; events on the same day keep the most recently written first. */
export function sortEventsNewestFirst(events: readonly EventDebrief[]): EventDebrief[] {
  return [...events].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

/** The one next action from the newest debrief that wrote one, ready to carry into a ranked session. */
export interface EventFocus {
  eventId: string;
  name: string;
  date: string;
  nextAction: string;
}

export function latestEventFocus(events: readonly EventDebrief[]): EventFocus | null {
  const found = sortEventsNewestFirst(events).find((e) => e.nextAction.trim() !== '');
  if (!found) return null;
  return { eventId: found.id, name: found.name, date: found.date, nextAction: found.nextAction.trim() };
}
