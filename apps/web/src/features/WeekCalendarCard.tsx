import { useMemo, useState, type FormEvent } from 'react';
import {
  DIMENSION_LABELS,
  REMINDER_REPEAT_LABELS,
  addDays,
  buildPlanShare,
  buildPlanShareJson,
  generateDailyPlan,
  isReminderDoneOn,
  localDateKey,
  parsePlanShare,
  planShareText,
  remindersForDate,
  startOfWeek,
  validateReminder,
  weekOverview,
  type PlanShareParseResult,
  type ReminderRepeat,
} from '@sage-forge/core';
import { DRILLS, minutesByDrill } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, Field, FileDrop, FoldCard, Pill } from '../shared/ui';
import { IconCalendar, IconChevronRight } from '../shared/icons';
import { dateKeyLabel, downloadTextFile, formatMinutes, pluralize, weekdayShort } from '../shared/format';

const MINUTES = minutesByDrill();
const DRILL_BY_ID = new Map(DRILLS.map((d) => [d.id, d]));

interface PlanImportView {
  fileName: string;
  result: PlanShareParseResult;
}

function shiftWeek(anchor: Date, weeks: number): Date {
  const start = startOfWeek(anchor);
  return addDays(start, weeks * 7);
}

/** Full date label: "Mon 21 Dec". */
function dayLabel(key: string): string {
  return `${weekdayShort(key)} ${dateKeyLabel(key)}`;
}

/**
 * Weekly calendar: seven days of logged activity and planned blocks, plus the
 * player's own reminders. Reminders are shown inside Forge only — the app never
 * asks for notification permission, runs in the background or sends anything.
 */
/** True when the date key is marked as a rest day. */
function isRest(key: string, restDays: readonly string[]): boolean {
  return restDays.includes(key);
}

export function WeekCalendarCard() {
  const { state, addReminder, toggleReminder, deleteReminder, planSkipDrill, planRemoveSkip, planSetRestDay, planRemovePin } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const todayKey = localDateKey(now);
  /** The last day of the week after this one: "Adjust day" shows for the current week and the next. */
  const lastWeekKey = localDateKey(addDays(startOfWeek(now), 13));
  const [weekOffset, setWeekOffset] = useState(0);
  const anchor = useMemo(() => shiftWeek(now, weekOffset), [now, weekOffset]);
  const overview = useMemo(() => weekOverview(state, DRILLS, anchor, MINUTES), [state, anchor]);
  const share = useMemo(() => buildPlanShare(state, DRILLS, anchor), [state, anchor]);
  const shareText = useMemo(() => planShareText(share, DRILLS), [share]);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [planImport, setPlanImport] = useState<PlanImportView | null>(null);

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setShareNote('Plan text copied to the clipboard.');
    } catch {
      setShareNote('Copying is not available here — select the text in the box and copy it by hand.');
    }
  };

  const downloadShare = () => {
    const fileName = `sage-forge-week-plan-${share.weekStart}.json`;
    downloadTextFile(fileName, buildPlanShareJson(share), 'application/json');
    setShareNote(`Plan file downloaded as ${fileName}.`);
  };

  const [label, setLabel] = useState('');
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState('18:00');
  const [repeat, setRepeat] = useState<ReminderRepeat>('none');
  const [drillId, setDrillId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const draft = { date, time, label, repeat, drillId: drillId === '' ? null : drillId };
    const problem = validateReminder(draft);
    if (problem) {
      setError(problem);
      setNotice(null);
      return;
    }
    const result = addReminder(draft);
    if (!result.ok) {
      setError(result.error);
      setNotice(null);
      return;
    }
    setError(null);
    setLabel('');
    setDrillId('');
    setNotice(`Reminder saved for ${dayLabel(date)} at ${time}. It will show here and on Home on the day — Forge sends no notifications.`);
  };

  const weekTitle = weekOffset === 0 ? 'This week' : weekOffset === -1 ? 'Last week' : weekOffset === 1 ? 'Next week' : `Week of ${dateKeyLabel(overview.startKey)}`;
  const weekReminders = overview.days.flatMap((d) => d.reminders.map((r) => ({ day: d, ...r })));

  return (
    <FoldCard
      className="span-12 calendar-card"
      eyebrow="Weekly calendar"
      title={weekTitle}
      summary="Plan rest days, reminders and pinned drills across the week."
      action={
        <div className="row calendar-nav" role="group" aria-label="Change week">
          <Button variant="ghost" size="sm" onClick={() => setWeekOffset((w) => w - 1)}>
            ← Previous
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
            This week
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setWeekOffset((w) => w + 1)}>
            Next <IconChevronRight size={14} />
          </Button>
        </div>
      }
    >
      <div className="calendar-summary">
        <span className="small muted">
          {dateKeyLabel(overview.startKey, now)} – {dateKeyLabel(overview.endKey, now)} · {formatMinutes(overview.minutes)} logged ·{' '}
          {pluralize(overview.activeDays, 'active day')}
          {overview.plannedRemaining > 0 ? ` · ${pluralize(overview.plannedRemaining, 'planned session')} still open` : ''}
          {overview.dueToday > 0 ? ` · ${pluralize(overview.dueToday, 'reminder')} due today` : ''}
        </span>
      </div>

      <ol className="cal-grid" aria-label={`Week of ${dayLabel(overview.startKey)}`}>
        {overview.days.map((day) => {
          const cls = ['cal-day', day.isToday ? 'cal-today' : '', day.isPast ? 'cal-past' : '', day.active ? 'cal-active' : ''].filter(Boolean).join(' ');
          return (
            <li key={day.key} className={cls} tabIndex={0} aria-current={day.isToday ? 'date' : undefined}>
              <div className="cal-day-head">
                <span className="cal-weekday">{weekdayShort(day.key)}</span>
                <span className="cal-date">{dateKeyLabel(day.key, now)}</span>
                {day.isToday && <span className="cal-today-tag">Today</span>}
              </div>

              {(() => {
                const isRest = state.restDays.includes(day.key);
                if (!day.isPast) {
                  return (
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 4 }}>
                      {isRest && <Pill tone="info">Rest day</Pill>}
                      <Button
                        variant="quiet"
                        size="sm"
                        aria-pressed={isRest}
                        onClick={() => planSetRestDay(day.key, !isRest)}
                        title={isRest ? 'Unmark this rest day' : 'Mark this day as a rest day'}
                      >
                        {isRest ? 'Unmark rest' : 'Rest day'}
                      </Button>
                    </div>
                  );
                }
                return null;
              })()}

              {day.plan ? (
                isRest(day.key, state.restDays) ? (
                  <div className="cal-block cal-muted">
                    <span className="cal-kicker">Plan</span>
                    <span className="cal-main">Rest day</span>
                  </div>
                ) : (
                  <div className="cal-block cal-plan">
                    <span className="cal-kicker">Plan · {DIMENSION_LABELS[day.plan.focus]}</span>
                    <span className="cal-main">
                      {day.plan.done}/{day.plan.items} blocks · {formatMinutes(day.plan.minutes)}
                    </span>
                  </div>
                )
              ) : (
                <div className="cal-block cal-muted">
                  <span className="cal-kicker">Plan</span>
                  <span className="cal-main">Past day</span>
                </div>
              )}

              {!day.isPast && !isRest(day.key, state.restDays) && day.key <= lastWeekKey && (
                <details className="cal-adjust">
                  <summary className="small muted">Adjust day</summary>
                  {(() => {
                    const [y, m, d] = day.key.split('-').map(Number);
                    const plan = generateDailyPlan(state, DRILLS, new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12));
                    const nextKey = localDateKey(addDays(new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12), 1));
                    const skipsHere = state.planSkips.filter((sk) => sk.date === day.key);
                    const pinsHere = state.planPins.filter((pin) => pin.date === day.key);
                    return (
                      <ul className="list cal-adjust-list">
                        {plan.items.map((item) => (
                          <li key={item.id} className="item" style={{ padding: '4px 0' }}>
                            <span className="small grow">{item.title}</span>
                            <Button
                              variant="quiet"
                              size="sm"
                              title="Remove this block from the plan for this day (logs stay)"
                              onClick={() => planSkipDrill(day.key, item.drillId, null)}
                            >
                              Skip
                            </Button>
                            <Button
                              variant="quiet"
                              size="sm"
                              title={`Move this block to ${dayLabel(nextKey)}`}
                              onClick={() => planSkipDrill(day.key, item.drillId, nextKey)}
                            >
                              Move → {weekdayShort(nextKey)}
                            </Button>
                          </li>
                        ))}
                        {skipsHere.map((sk) => (
                          <li key={sk.id} className="item" style={{ padding: '4px 0' }}>
                            <span className="small muted grow">
                              {sk.movedTo ? `Moved to ${dateKeyLabel(sk.movedTo, now)}: ` : 'Skipped: '}
                              {DRILL_BY_ID.get(sk.drillId)?.title ?? sk.drillId}
                            </span>
                            <Button variant="ghost" size="sm" onClick={() => planRemoveSkip(sk.id)}>
                              Undo
                            </Button>
                          </li>
                        ))}
                        {pinsHere.map((pin) => (
                          <li key={pin.id} className="item" style={{ padding: '4px 0' }}>
                            <span className="small muted grow">
                              Pinned{pin.repeat === 'mwf' ? ' (Mon/Wed/Fri)' : ''}: {DRILL_BY_ID.get(pin.drillId)?.title ?? pin.drillId}
                            </span>
                            <Button variant="ghost" size="sm" onClick={() => planRemovePin(pin.id)}>
                              Remove pin
                            </Button>
                          </li>
                        ))}
                        {plan.items.length === 0 && skipsHere.length === 0 && pinsHere.length === 0 && <li className="small muted">Nothing planned to adjust.</li>}
                      </ul>
                    );
                  })()}
                </details>
              )}

              {(day.drills > 0 || day.rankedSets > 0 || day.notes > 0) && (
                <div className="cal-block cal-logged">
                  {day.drills > 0 && <span className="cal-chip">{pluralize(day.drills, 'drill')}</span>}
                  {day.rankedSets > 0 && (
                    <span className="cal-chip">
                      {day.rankedSets} ranked · {day.rankedWins}W
                    </span>
                  )}
                  {day.notes > 0 && <span className="cal-chip">{pluralize(day.notes, 'note')}</span>}
                  {day.minutes > 0 && <span className="cal-chip cal-chip-quiet">{formatMinutes(day.minutes)}</span>}
                </div>
              )}

              {day.reminders.length > 0 && (
                <ul className="cal-reminders" aria-label={`Reminders on ${dayLabel(day.key)}`}>
                  {day.reminders.map(({ reminder, done }) => (
                    <li key={reminder.id} className={`cal-reminder ${done ? 'cal-reminder-done' : ''}`}>
                      <label className="cal-reminder-main">
                        <input
                          type="checkbox"
                          checked={done}
                          disabled={day.isPast}
                          onChange={() => toggleReminder(reminder.id)}
                          aria-label={`${done ? 'Untick' : 'Tick off'} reminder: ${reminder.label} (${reminder.time})`}
                        />
                        <span className="cal-reminder-body">
                          <span className="mono cal-reminder-time">{reminder.time}</span>
                          <span className="cal-reminder-label">
                            {reminder.label}
                            {reminder.repeat === 'weekly' && <span className="cal-repeat" title="Repeats every week"> · weekly</span>}
                            {reminder.drillId && (
                              <span className="cal-repeat" title="Opening this reminder opens the drill">
                                {' '}
                                · drill: {DRILL_BY_ID.get(reminder.drillId)?.title ?? reminder.drillId}
                              </span>
                            )}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {day.reminders.length === 0 && day.plan === null && !day.active && <span className="cal-empty small muted">Nothing logged</span>}
            </li>
          );
        })}
      </ol>

      <div className="cal-reminder-area">
        <div className="cal-reminder-form-head">
          <IconCalendar size={16} />
          <h3>Your reminders</h3>
          <Pill tone="info">In-app only</Pill>
        </div>
        <p className="small muted cal-help">
          Write a reminder for a session, a review or a warm-up. It appears on its day in this calendar and on Home, where you can tick it off too. A tick
          counts for that day only, and weekly reminders come back the following week. If you switch on the chime in Settings, Forge plays a short synthesised
          tone in-app when a reminder time passes while the app is open. Forge never sends system notifications.
        </p>
        <form className="cal-form" onSubmit={submit} noValidate>
          <Field label="Reminder" htmlFor="cal-label" className="cal-form-label">
            <input
              id="cal-label"
              className="input"
              value={label}
              maxLength={80}
              placeholder="e.g. Review yesterday’s set before ranked"
              onChange={(e) => {
                setLabel(e.target.value);
                setError(null);
              }}
            />
          </Field>
          <Field label="Day" htmlFor="cal-date" hint="Weekday follows the date — weekly reminders repeat on that day.">
            <input id="cal-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Time" htmlFor="cal-time" hint="24-hour clock, HH:MM">
            <input
              id="cal-time"
              className="input"
              type="time"
              value={time}
              onChange={(e) => {
                setTime(e.target.value);
                setError(null);
              }}
            />
          </Field>
          <Field label="Repeat" htmlFor="cal-repeat">
            <select id="cal-repeat" className="select" value={repeat} onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}>
              {(Object.keys(REMINDER_REPEAT_LABELS) as ReminderRepeat[]).map((r) => (
                <option key={r} value={r}>
                  {REMINDER_REPEAT_LABELS[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Linked drill (optional)" htmlFor="cal-drill" hint="Opening the reminder can open this drill in Train.">
            <select id="cal-drill" className="select" value={drillId} onChange={(e) => setDrillId(e.target.value)}>
              <option value="">No drill</option>
              {DRILLS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </Field>
          <Button variant="primary" type="submit" className="cal-form-submit">
            Add reminder
          </Button>
        </form>
        {error && (
          <div className="error-text" role="alert" style={{ marginTop: 8 }}>
            {error}
          </div>
        )}
        {notice && !error && (
          <p className="small muted" role="status" style={{ marginTop: 8 }}>
            {notice}
          </p>
        )}

        {weekReminders.length > 0 && (
          <div className="cal-manage">
            <span className="eyebrow">Reminders in this week — remove one</span>
            <ul className="cal-manage-list">
              {weekReminders.map(({ day, reminder }) => (
                <li key={`${day.key}:${reminder.id}`} className="cal-manage-item">
                  <span className="mono small">{reminder.time}</span>
                  <span className="grow">
                    {reminder.label} <span className="muted small">· {dateKeyLabel(day.key, now)}{reminder.repeat === 'weekly' ? ' · weekly' : ''}{reminder.drillId ? ` · drill: ${DRILL_BY_ID.get(reminder.drillId)?.title ?? reminder.drillId}` : ''}</span>
                  </span>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => deleteReminder(reminder.id)}
                    aria-label={`Delete reminder: ${reminder.label} (${dateKeyLabel(day.key, now)} ${reminder.time})`}
                  >
                    Delete
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <details className="cal-share" style={{ marginTop: 16 }}>
        <summary className="label" style={{ cursor: 'pointer' }}>
          Share this week (text summary or small JSON file)
        </summary>
        <div className="stack" style={{ gap: 8, marginTop: 8 }}>
          <p className="small muted" style={{ margin: 0 }}>
            A share holds only this week’s focus areas and drill ids — no player card, logs, notes or ratings. Paste the text into a chat, or send the small
            JSON file; whoever previews it sees a read-only week and their own plan is not changed. Nothing is uploaded by Forge.
          </p>
          <label className="label" htmlFor="cal-share-text">
            Text summary for this week
          </label>
          <textarea id="cal-share-text" className="input mono" rows={9} readOnly value={shareText} />
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Button variant="ghost" size="sm" onClick={() => void copyShare()}>
              Copy text
            </Button>
            <Button variant="ghost" size="sm" onClick={downloadShare}>
              Download plan (.json)
            </Button>
          </div>
          {shareNote && (
            <p className="small muted" role="status" style={{ margin: 0 }}>
              {shareNote}
            </p>
          )}
          <Field
            label="Preview a shared week plan (.json)"
            htmlFor="cal-plan-import"
            hint="Read-only preview: nothing is applied, and your own plan, drills and saved data are not changed."
          >
            <FileDrop
              id="cal-plan-import"
              accept=".json,application/json"
              title="Drop a shared week plan here"
              hint="A sage-forge-week-plan .json file — previewed only, never applied."
              cta="Choose file"
              onFiles={(files) => {
                const file = files[0];
                if (file) void file.text().then((text) => setPlanImport({ fileName: file.name, result: parsePlanShare(text, DRILLS) }));
              }}
            />
          </Field>
          {planImport && planImport.result.ok && (
            <div className="banner banner-info" role="region" aria-label="Shared plan preview">
              <div className="stack" style={{ gap: 6 }}>
                <div>
                  <strong>Shared plan:</strong> {planImport.fileName} · {planImport.result.value.share.weekStart} to {planImport.result.value.share.weekEnd} ·{' '}
                  {pluralize(planImport.result.value.share.days.length, 'planned day')}
                </div>
                {planImport.result.value.share.days.map((day) => (
                  <div key={day.date} className="small">
                    <strong>
                      {weekdayShort(day.date)} {day.date} — {DIMENSION_LABELS[day.focus]}
                    </strong>
                    :{' '}
                    {day.drillIds
                      .map((id) => {
                        const drill = DRILL_BY_ID.get(id);
                        return drill ? `${drill.title} (${drill.minutes} min)` : id;
                      })
                      .join(', ')}
                  </div>
                ))}
                {planImport.result.value.share.days.length === 0 && <div className="small">No planned days in this share.</div>}
                {planImport.result.value.unknownDrillIds.length > 0 && (
                  <div className="small">
                    Not in this drill library, so skipped: {planImport.result.value.unknownDrillIds.join(', ')}.
                  </div>
                )}
                {planImport.result.value.droppedDates.length > 0 && (
                  <div className="small">Left out because no known drills were listed: {planImport.result.value.droppedDates.join(', ')}.</div>
                )}
                {planImport.result.value.warnings.map((w, i) => (
                  <div key={i} className="small">
                    {w}
                  </div>
                ))}
                <div className="small muted">Read-only preview. Your own plan and saved data were not changed.</div>
              </div>
            </div>
          )}
          {planImport && !planImport.result.ok && (
            <div className="error-text" role="alert">
              Could not read a plan from {planImport.fileName}: {planImport.result.error}
            </div>
          )}
        </div>
      </details>
    </FoldCard>
  );
}

/** Small Home card: today's unticked reminders, or a nudge to add one. */
export function TodayReminders({ onOpenCalendar, go }: { onOpenCalendar: () => void; go: Go }) {
  const { state, toggleReminder } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const today = localDateKey(now);
  const due = useMemo(() => remindersForDate(state.reminders, today), [state.reminders, today]);
  const sorted = [...due].sort((a, b) => Number(isReminderDoneOn(a, today)) - Number(isReminderDoneOn(b, today)) || a.time.localeCompare(b.time));
  const open = sorted.filter((r) => !isReminderDoneOn(r, today)).length;

  return (
    <Card
      className="span-12 reminders-today"
      eyebrow="Reminders · in-app only"
      title={sorted.length === 0 ? 'Nothing written for today' : open === 0 ? 'All reminders ticked off' : `${pluralize(open, 'reminder')} for today`}
    >
      {sorted.length === 0 ? (
        <p className="small muted">
          Want a nudge for today’s session or review waiting here? Write it in the weekly calendar, and it will show up on its day.{' '}
          <Button variant="ghost" size="sm" onClick={onOpenCalendar}>
            Write one in Progress
          </Button>
        </p>
      ) : (
        <ul className="today-reminder-list">
          {sorted.map((r) => {
            const done = isReminderDoneOn(r, today);
            return (
              <li key={r.id} className={done ? 'today-reminder-done' : ''}>
                <label>
                  <input type="checkbox" checked={done} onChange={() => toggleReminder(r.id)} aria-label={`${done ? 'Untick' : 'Tick off'} reminder: ${r.label}`} />
                  <span className="mono">{r.time}</span>
                  <span>{r.label}</span>
                </label>
                {r.drillId && DRILL_BY_ID.has(r.drillId) && (
                  <Button variant="ghost" size="sm" onClick={() => go('train', r.drillId!)}>
                    Open drill: {DRILL_BY_ID.get(r.drillId)?.title}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
