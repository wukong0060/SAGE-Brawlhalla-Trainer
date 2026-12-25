import { useMemo, useState, type FormEvent } from 'react';
import {
  EVENT_GAMES,
  EVENT_GAME_LABELS,
  EVENT_NAME_MAX,
  eventRecord,
  eventTotals,
  sortEventsNewestFirst,
  validateEventDraft,
  type EventDraft,
  type EventGame,
} from '@sage-forge/core';
import { useForge } from '../state/store';
import { Button, ConfirmButton, EmptyState, Field, FoldCard, Pill, Stat } from '../shared/ui';
import { IconTrophy } from '../shared/icons';
import { dateKeyLabel, formatPercent, pluralize } from '../shared/format';

function emptyDraft(today: string): EventDraft {
  return { name: '', date: today, game: 'brawlhalla-1v1', format: '', placement: '', wins: 0, losses: 0, wentWell: '', toFix: '', nextAction: '' };
}

/**
 * Tournament / event debriefs: write up an event once it is over (result, what
 * worked, what to fix, one next action). Pure record keeping: the totals come
 * from the numbers the player types.
 */
export function EventsCard() {
  const { state, addEvent, deleteEvent } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const today = useMemo(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [now]);
  const [draft, setDraft] = useState<EventDraft>(() => emptyDraft(today));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const events = useMemo(() => sortEventsNewestFirst(state.events), [state.events]);
  const totals = eventTotals(state.events);

  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = validateEventDraft(draft);
    if (problem) {
      setError(problem);
      setNotice(null);
      return;
    }
    const result = addEvent(draft);
    if (!result.ok) {
      setError(result.error);
      setNotice(null);
      return;
    }
    setError(null);
    setDraft(emptyDraft(today));
    setNotice('Debrief saved. It is kept with your other events and travels with your backup.');
  };

  return (
    <FoldCard
      className="span-12 events-card"
      eyebrow="Events & tournaments"
      title="Write up an event while it is fresh"
      summary="A short debrief: how you did, what held up and the one thing to fix next time."
      action={
        <Pill tone={totals.events > 0 ? 'good' : 'default'}>
          {totals.events > 0 ? `${totals.wins}W–${totals.losses}L across ${pluralize(totals.events, 'event')}` : 'No events yet'}
        </Pill>
      }
    >
      <p className="small muted" style={{ maxWidth: '78ch', marginBottom: 14 }}>
        A debrief is your own record of an event: how you did, what held up under bracket pressure and the one thing to fix before the next one. Keep it short
        and honest — the record and the totals come from what you type here.
      </p>

      {totals.events > 0 && (
        <div className="stat-grid" style={{ marginBottom: 18 }}>
          <Stat label="Events logged" value={totals.events} />
          <Stat label="Sets played" value={totals.played} hint={`${totals.wins} won · ${totals.losses} lost`} />
          <Stat label="Set win rate" value={formatPercent(totals.winRate)} hint="across all events" />
        </div>
      )}

      <form className="events-form" onSubmit={submit} noValidate>
        <div className="events-form-grid">
          <Field label="Event name" htmlFor="ev-name" className="events-col-6">
            <input
              id="ev-name"
              className="input"
              value={draft.name}
              maxLength={EVENT_NAME_MAX}
              placeholder="e.g. Friday Night Brawl #12"
              onChange={(e) => set('name', e.target.value)}
            />
          </Field>
          <Field label="Date" htmlFor="ev-date" className="events-col-3">
            <input id="ev-date" className="input" type="date" value={draft.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label="Event type" htmlFor="ev-game" className="events-col-3">
            <select id="ev-game" className="select" value={draft.game} onChange={(e) => set('game', e.target.value as EventGame)}>
              {EVENT_GAMES.map((g) => (
                <option key={g} value={g}>
                  {EVENT_GAME_LABELS[g]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Format (optional)" htmlFor="ev-format" className="events-col-4" hint="e.g. Double elimination, BO3">
            <input id="ev-format" className="input" value={draft.format} maxLength={80} onChange={(e) => set('format', e.target.value)} />
          </Field>
          <Field label="Placement (optional)" htmlFor="ev-placement" className="events-col-4" hint="e.g. 2nd of 16, Top 8">
            <input id="ev-placement" className="input" value={draft.placement} maxLength={40} onChange={(e) => set('placement', e.target.value)} />
          </Field>
          <Field label="Sets won" htmlFor="ev-wins" className="events-col-2">
            <input
              id="ev-wins"
              className="input"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={draft.wins}
              onChange={(e) => set('wins', e.target.value === '' ? 0 : Number(e.target.value))}
            />
          </Field>
          <Field label="Sets lost" htmlFor="ev-losses" className="events-col-2">
            <input
              id="ev-losses"
              className="input"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={draft.losses}
              onChange={(e) => set('losses', e.target.value === '' ? 0 : Number(e.target.value))}
            />
          </Field>
        </div>

        <div className="events-form-grid events-form-notes">
          <Field label="What held up" htmlFor="ev-well" className="events-col-6" hint="Under bracket pressure, what worked the way you wanted?">
            <textarea id="ev-well" className="input events-textarea" rows={3} maxLength={600} value={draft.wentWell} onChange={(e) => set('wentWell', e.target.value)} />
          </Field>
          <Field label="What to fix" htmlFor="ev-fix" className="events-col-6" hint="The repeated mistake that cost you the most.">
            <textarea id="ev-fix" className="input events-textarea" rows={3} maxLength={600} value={draft.toFix} onChange={(e) => set('toFix', e.target.value)} />
          </Field>
          <Field label="One next action" htmlFor="ev-next" hint="Specific enough to practise before the next event." className="events-col-12">
            <input
              id="ev-next"
              className="input"
              value={draft.nextAction}
              maxLength={200}
              placeholder="e.g. Ten minutes of recovery practice before every session this week"
              onChange={(e) => set('nextAction', e.target.value)}
            />
          </Field>
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          <Button variant="primary" type="submit">
            <IconTrophy size={16} />
            Save debrief
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              setDraft(emptyDraft(today));
              setError(null);
              setNotice(null);
            }}
          >
            Clear form
          </Button>
        </div>
        {error && (
          <div className="error-text" role="alert" style={{ marginTop: 10 }}>
            {error}
          </div>
        )}
        {notice && !error && (
          <p className="small muted" role="status" style={{ marginTop: 10 }}>
            {notice}
          </p>
        )}
      </form>

      <div className="events-history">
        <span className="eyebrow">Debriefs</span>
        {events.length === 0 ? (
          <EmptyState title="No event debriefs yet">
            The next time you play a tournament, crew battle or community event, come back here and write it up. It takes two minutes and gives your next
            training week a clear target.
          </EmptyState>
        ) : (
          <ul className="events-list">
            {events.map((ev) => {
              const rec = eventRecord(ev);
              return (
                <li key={ev.id} className="event-item">
                  <div className="event-head">
                    <div>
                      <strong className="event-name">{ev.name}</strong>
                      <div className="small muted">
                        {dateKeyLabel(ev.date, now)} · {EVENT_GAME_LABELS[ev.game]}
                        {ev.format ? ` · ${ev.format}` : ''}
                      </div>
                    </div>
                    <div className="row event-head-right">
                      {ev.placement && <Pill tone="accent">{ev.placement}</Pill>}
                      <Pill tone={rec.winRate !== null && rec.winRate >= 0.5 ? 'good' : 'default'}>
                        {rec.wins}W–{rec.losses}L{rec.winRate !== null ? ` · ${formatPercent(rec.winRate)}` : ''}
                      </Pill>
                      <ConfirmButton confirmLabel="Delete this debrief?" onConfirm={() => deleteEvent(ev.id)}>
                        Delete
                      </ConfirmButton>
                    </div>
                  </div>
                  {(ev.wentWell || ev.toFix || ev.nextAction) && (
                    <dl className="event-notes">
                      {ev.wentWell && (
                        <>
                          <dt>What held up</dt>
                          <dd>{ev.wentWell}</dd>
                        </>
                      )}
                      {ev.toFix && (
                        <>
                          <dt>What to fix</dt>
                          <dd>{ev.toFix}</dd>
                        </>
                      )}
                      {ev.nextAction && (
                        <>
                          <dt>Next action</dt>
                          <dd className="event-next">{ev.nextAction}</dd>
                        </>
                      )}
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </FoldCard>
  );
}
