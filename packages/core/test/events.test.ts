import { describe, expect, it } from 'vitest';
import { buildEventDebrief, emptyEventDraft, eventRecord, eventTotals, latestEventFocus, sortEventsNewestFirst, validateEventDraft, type EventDebrief } from '../src/index';
import { NOW } from './helpers';

function draft(over: Partial<ReturnType<typeof emptyEventDraft>> = {}) {
  return { ...emptyEventDraft(NOW), name: 'Friday Night Brawl #12', ...over };
}

function stored(over: Partial<EventDebrief> = {}): EventDebrief {
  return {
    id: 'e1',
    name: 'Event',
    date: '2026-12-20',
    game: 'brawlhalla-1v1',
    format: '',
    placement: '',
    wins: 0,
    losses: 0,
    wentWell: '',
    toFix: '',
    nextAction: '',
    createdAt: NOW.toISOString(),
    ...over,
  };
}

describe('event debrief drafts', () => {
  it('starts from today with an empty name and no sets', () => {
    const d = emptyEventDraft(NOW);
    expect(d.date).toBe('2026-12-24');
    expect(d.game).toBe('brawlhalla-1v1');
    expect(d.wins).toBe(0);
    expect(d.losses).toBe(0);
    expect(validateEventDraft(d)).toMatch(/name/i);
  });

  it('requires a name, a real date and a known event type', () => {
    expect(validateEventDraft(draft())).toBeNull();
    expect(validateEventDraft(draft({ name: '   ' }))).toMatch(/name/i);
    expect(validateEventDraft(draft({ name: 'x'.repeat(61) }))).toMatch(/60/);
    expect(validateEventDraft(draft({ date: '2026-02-30' }))).toMatch(/date/i);
    expect(validateEventDraft(draft({ game: 'chess' as never }))).toMatch(/type/i);
    expect(validateEventDraft(draft({ wins: Number.NaN }))).toMatch(/numbers/i);
  });

  it('normalises text, clamps set counts and keeps an ISO createdAt', () => {
    const built = buildEventDebrief(
      draft({
        name: '  Friday   Night Brawl  ',
        format: 'Double elimination',
        placement: '2nd of 16',
        wins: 3.4,
        losses: -2,
        wentWell: '  Reset neutral well.  ',
        toFix: 'Recovery choices',
        nextAction: 'Practise recovery for 10 minutes before the next session',
      }),
      'evt-1',
      NOW,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.event).toMatchObject({
      id: 'evt-1',
      name: 'Friday Night Brawl',
      date: '2026-12-24',
      game: 'brawlhalla-1v1',
      format: 'Double elimination',
      placement: '2nd of 16',
      wins: 3,
      losses: 0,
      wentWell: 'Reset neutral well.',
      toFix: 'Recovery choices',
      createdAt: NOW.toISOString(),
    });
    const huge = buildEventDebrief(draft({ wins: 500, losses: 500, toFix: 'x'.repeat(900) }), 'evt-2', NOW);
    expect(huge.ok && huge.event.wins).toBe(99);
    expect(huge.ok && huge.event.losses).toBe(99);
    expect(huge.ok && huge.event.toFix.length).toBe(600);
    expect(buildEventDebrief(draft({ name: '' }), 'evt-3', NOW).ok).toBe(false);
  });
});

describe('event records and totals', () => {
  it('computes a record and leaves the win rate empty when nothing was played', () => {
    expect(eventRecord({ wins: 3, losses: 1 })).toEqual({ wins: 3, losses: 1, played: 4, winRate: 0.75 });
    expect(eventRecord({ wins: 0, losses: 0 })).toEqual({ wins: 0, losses: 0, played: 0, winRate: null });
    // Junk counts are clamped rather than producing negative or fractional sets.
    expect(eventRecord({ wins: -5, losses: 2.6 })).toEqual({ wins: 0, losses: 3, played: 3, winRate: 0 });
  });

  it('totals every saved debrief', () => {
    expect(eventTotals([])).toEqual({ events: 0, wins: 0, losses: 0, played: 0, winRate: null });
    const totals = eventTotals([stored({ id: 'a', wins: 3, losses: 1 }), stored({ id: 'b', wins: 1, losses: 2 }), stored({ id: 'c' })]);
    expect(totals).toEqual({ events: 3, wins: 4, losses: 3, played: 7, winRate: 4 / 7 });
  });

  it('sorts newest event date first and keeps the list untouched', () => {
    const events = [
      stored({ id: 'old', date: '2026-11-02', createdAt: '2026-11-02T20:00:00.000Z' }),
      stored({ id: 'new', date: '2026-12-20', createdAt: '2026-12-20T20:00:00.000Z' }),
      stored({ id: 'same-day-later', date: '2026-12-20', createdAt: '2026-12-20T22:00:00.000Z' }),
    ];
    expect(sortEventsNewestFirst(events).map((e) => e.id)).toEqual(['same-day-later', 'new', 'old']);
    expect(events.map((e) => e.id)).toEqual(['old', 'new', 'same-day-later']);
  });
});

describe('latest event focus', () => {
  it('returns null when there are no events or none wrote a next action', () => {
    expect(latestEventFocus([])).toBeNull();
    expect(latestEventFocus([stored({ nextAction: '   ' })])).toBeNull();
  });

  it('takes the next action from the newest debrief that wrote one', () => {
    const events = [
      stored({ id: 'old', name: 'Old cup', date: '2026-11-02', nextAction: 'Earlier plan', createdAt: '2026-11-02T20:00:00.000Z' }),
      stored({ id: 'new', name: 'Friday Night Brawl #12', date: '2026-12-20', nextAction: '  Practise ledge recovery  ', createdAt: '2026-12-20T20:00:00.000Z' }),
      stored({ id: 'newer-empty', name: 'Newer, no action', date: '2026-12-22', nextAction: '', createdAt: '2026-12-22T20:00:00.000Z' }),
    ];
    expect(latestEventFocus(events)).toEqual({
      eventId: 'new',
      name: 'Friday Night Brawl #12',
      date: '2026-12-20',
      nextAction: 'Practise ledge recovery',
    });
    // Same-day events use the most recently written first, like the list.
    const sameDay = [
      stored({ id: 'first', date: '2026-12-20', nextAction: 'First', createdAt: '2026-12-20T20:00:00.000Z' }),
      stored({ id: 'second', date: '2026-12-20', nextAction: 'Second', createdAt: '2026-12-20T22:00:00.000Z' }),
    ];
    expect(latestEventFocus(sameDay)?.nextAction).toBe('Second');
    expect(sameDay.map((e) => e.id)).toEqual(['first', 'second']);
  });
});
