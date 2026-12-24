import { useMemo, useState, type FormEvent } from 'react';
import {
  DIMENSION_LABELS,
  REMINDER_REPEAT_LABELS,
  addDays,
  isReminderDoneOn,
  localDateKey,
  remindersForDate,
  startOfWeek,
  validateReminder,
  weekOverview,
  type ReminderRepeat,
} from '@sage-forge/core';
import { DRILLS, minutesByDrill } from '@sage-forge/content';
import { useForge } from '../state/store';
import { Button, Card, Field, Pill } from '../shared/ui';
import { IconCalendar, IconChevronRight } from '../shared/icons';
import { dateKeyLabel, formatMinutes, pluralize, weekdayShort } from '../shared/format';

const MINUTES = minutesByDrill();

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
export function WeekCalendarCard() {
  const { state, addReminder, toggleReminder, deleteReminder } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const todayKey = localDateKey(now);
  const [weekOffset, setWeekOffset] = useState(0);
  const anchor = useMemo(() => shiftWeek(now, weekOffset), [now, weekOffset]);
  const overview = useMemo(() => weekOverview(state, DRILLS, anchor, MINUTES), [state, anchor]);

  const [label, setLabel] = useState('');
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState('18:00');
  const [repeat, setRepeat] = useState<ReminderRepeat>('none');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const draft = { date, time, label, repeat };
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
    setNotice(`Reminder saved for ${dayLabel(date)} at ${time}. It will show here and on Home on the day — Forge sends no notifications.`);
  };

  const weekTitle = weekOffset === 0 ? 'This week' : weekOffset === -1 ? 'Last week' : weekOffset === 1 ? 'Next week' : `Week of ${dateKeyLabel(overview.startKey)}`;
  const weekReminders = overview.days.flatMap((d) => d.reminders.map((r) => ({ day: d, ...r })));

  return (
    <Card
      className="span-12 calendar-card"
      eyebrow="Weekly calendar"
      title={weekTitle}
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
            <li key={day.key} className={cls} aria-current={day.isToday ? 'date' : undefined}>
              <div className="cal-day-head">
                <span className="cal-weekday">{weekdayShort(day.key)}</span>
                <span className="cal-date">{dateKeyLabel(day.key, now)}</span>
                {day.isToday && <span className="cal-today-tag">Today</span>}
              </div>

              {day.plan ? (
                <div className="cal-block cal-plan">
                  <span className="cal-kicker">Plan · {DIMENSION_LABELS[day.plan.focus]}</span>
                  <span className="cal-main">
                    {day.plan.done}/{day.plan.items} blocks · {formatMinutes(day.plan.minutes)}
                  </span>
                </div>
              ) : (
                <div className="cal-block cal-muted">
                  <span className="cal-kicker">Plan</span>
                  <span className="cal-main">Past day</span>
                </div>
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
          counts for that day only, and weekly reminders come back the following week.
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
                    {reminder.label} <span className="muted small">· {dateKeyLabel(day.key, now)}{reminder.repeat === 'weekly' ? ' · weekly' : ''}</span>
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
    </Card>
  );
}

/** Small Home card: today's unticked reminders, or a nudge to add one. */
export function TodayReminders({ onOpenCalendar }: { onOpenCalendar: () => void }) {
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
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
