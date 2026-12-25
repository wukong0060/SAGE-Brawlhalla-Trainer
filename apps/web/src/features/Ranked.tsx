import { useMemo, useState } from 'react';
import {
  DIMENSION_LABELS,
  MAX_ARCHETYPE_TAGS,
  OPPONENT_TAG_HINTS,
  PLAY_MODE_LABELS,
  PRE_RANKED_CHECKLIST_ITEMS,
  PRE_RANKED_CHECKLIST_LABELS,
  checklistComplete,
  checklistForDate,
  latestEventFocus,
  localDateKey,
  lossRunWarning,
  openRankedSession,
  rankedRecord,
  rankedStatus,
  ruleTiming,
  sanitizeArchetypeTags,
  sanitizeStoppingRule,
  sessionDurationMinutes,
  validateIntention,
  validateRankedSetDraft,
  type EndReason,
  type EventFocus,
  type PlayMode,
  type PreRankedChecklistItem,
  type RankedSession,
} from '@sage-forge/core';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Banner, Button, Card, ConfirmButton, EmptyState, Field, FoldCard, Pill, QualityPicker, Stat } from '../shared/ui';
import { dateKeyLabel, formatMinutes, formatPercent, shortDateTime } from '../shared/format';
import { HelpLink } from '../shared/helpLink';
import { EventsCard } from './EventsCard';

const MODES = Object.keys(PLAY_MODE_LABELS) as PlayMode[];
const END_LABEL: Record<EndReason, string> = {
  manual: 'Ended by you',
  'loss-streak': 'Stopped on the loss rule',
  'max-sets': 'Reached the set limit',
  'max-minutes': 'Reached the time limit',
};

function StartForm({
  onStart,
  focus,
}: {
  onStart: (mode: PlayMode, intention: string, rule: { maxSets: number; maxConsecutiveLosses: number; maxMinutes: number }) => void;
  focus: EventFocus | null;
}) {
  const [mode, setMode] = useState<PlayMode>('ranked-1v1');
  const [intention, setIntention] = useState('');
  const [maxSets, setMaxSets] = useState(5);
  const [maxLosses, setMaxLosses] = useState(2);
  const [maxMinutes, setMaxMinutes] = useState(45);
  const { state, setChecklistItem } = useForge();
  const todayKey = localDateKey(new Date());
  const checks = checklistForDate(state, todayKey);
  const intentionErrors = validateIntention(intention);
  const rule = sanitizeStoppingRule({ maxSets, maxConsecutiveLosses: maxLosses, maxMinutes });
  const focusText = focus ? focus.nextAction.slice(0, 160) : '';

  return (
    <div className="stack">
      <p style={{ color: 'var(--text-2)', maxWidth: '66ch' }}>
        Decide how the session ends <em>before</em> you queue. Forge watches the rule for you and flags when it has fired, using only the sets you log
        here.
      </p>
      <div>
        <div className="label" style={{ marginBottom: 6 }}>
          Before you queue {checklistComplete(checks) ? '· ready' : ''}
        </div>
        <div className="row" role="group" aria-label="Pre-ranked checklist" style={{ flexWrap: 'wrap' }}>
          {PRE_RANKED_CHECKLIST_ITEMS.map((item: PreRankedChecklistItem) => (
            <Button
              key={item}
              variant={checks[item] ? 'primary' : 'ghost'}
              size="sm"
              aria-pressed={checks[item]}
              onClick={() => setChecklistItem(todayKey, item, !checks[item])}
            >
              {checks[item] ? '✓ ' : ''}
              {PRE_RANKED_CHECKLIST_LABELS[item]}
            </Button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 6, marginBottom: 0 }}>
          A reminder for today only. Nothing is blocked if a box is unticked.
        </p>
      </div>
      {focus && (
        <div className="banner banner-info" role="note">
          <div>
            <div>
              <strong>From your last event debrief</strong> ({focus.name}, {dateKeyLabel(focus.date)}): {focus.nextAction}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <Button variant="ghost" size="sm" disabled={intention.trim() === focusText} onClick={() => setIntention(focusText)}>
                {intention.trim() === focusText ? 'Set as your intention' : 'Use as intention'}
              </Button>
            </div>
          </div>
        </div>
      )}
      <div className="field-row">
        <Field label="Mode" htmlFor="rk-mode">
          <select id="rk-mode" className="select" value={mode} onChange={(e) => setMode(e.target.value as PlayMode)}>
            {MODES.map((m) => (
              <option key={m} value={m}>
                {PLAY_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Intention for this session" htmlFor="rk-intent" error={intentionErrors[0]?.message} hint="One thing to do well, not a rank goal.">
          <input id="rk-intent" className="input" maxLength={160} value={intention} placeholder="e.g. Recover to ledge before attacking" onChange={(e) => setIntention(e.target.value)} />
        </Field>
      </div>
      <div className="field-row">
        <Field label="Stop after this many sets" htmlFor="rk-sets">
          <input id="rk-sets" className="input" type="number" min={1} max={30} value={maxSets} onChange={(e) => setMaxSets(Number(e.target.value))} />
        </Field>
        <Field label="Stop after this many losses in a row" htmlFor="rk-losses">
          <input id="rk-losses" className="input" type="number" min={1} max={10} value={maxLosses} onChange={(e) => setMaxLosses(Number(e.target.value))} />
        </Field>
        <Field label="Stop after this many minutes" htmlFor="rk-mins">
          <input id="rk-mins" className="input" type="number" min={5} max={240} step={5} value={maxMinutes} onChange={(e) => setMaxMinutes(Number(e.target.value))} />
        </Field>
      </div>
      <div className="small muted">
        Your rule: stop at {rule.maxSets} sets, or {rule.maxConsecutiveLosses} losses in a row, or {rule.maxMinutes} minutes — whichever comes first.
      </div>
      <div>
        <Button variant="primary" onClick={() => onStart(mode, intention, rule)}>
          Start session
        </Button>
      </div>
    </div>
  );
}

function ActiveSession({ session }: { session: RankedSession }) {
  const { state, legends, logRankedSet, endRankedSession } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const status = rankedStatus(session, state.rankedSets, now);
  const [dismissed, setDismissed] = useState(false);

  const [result, setResult] = useState<'win' | 'loss' | ''>('');
  const [legendId, setLegendId] = useState<string>(state.profile?.legendIds[0] ?? '');
  const [opponentLegendId, setOpponentLegendId] = useState<string>('');
  const [opponentTag, setOpponentTag] = useState('');
  const [scoreLine, setScoreLine] = useState('');
  const [tilt, setTilt] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const warning = lossRunWarning(session, state.rankedSets, now);
  const duration = sessionDurationMinutes(session, now);

  const toggleTag = (tag: string) => {
    setTags((current) => (current.includes(tag) ? current.filter((t) => t !== tag) : sanitizeArchetypeTags([...current, tag])));
  };

  const submit = () => {
    const errors = validateRankedSetDraft({ result, tilt: tilt ?? 0 });
    if (errors.length > 0) {
      setError(errors[0]!.message);
      return;
    }
    setError(null);
    logRankedSet(session.id, {
      result: result as 'win' | 'loss',
      legendId: legendId || null,
      opponentLegendId: opponentLegendId || null,
      opponentTag,
      scoreLine,
      tilt: tilt!,
      note,
      archetype: tags,
    });
    setResult('');
    setOpponentTag('');
    setScoreLine('');
    setNote('');
    setTilt(null);
    setTags([]);
    setCustomTag('');
    setDismissed(false);
  };

  return (
    <div className="stack">
      <div className="row" style={{ gap: 8 }}>
        <Pill tone="accent">{PLAY_MODE_LABELS[session.mode]}</Pill>
        <span className="small muted">Started {shortDateTime(session.startedAt)}</span>
      </div>
      {session.intention && (
        <div className="banner banner-info" role="note">
          <div>
            <strong>Intention:</strong> {session.intention}
          </div>
        </div>
      )}
      <div className="stat-grid">
        <Stat label="Sets played" value={status.setsPlayed} hint={`limit ${session.rule.maxSets}`} />
        <Stat label="Record" value={`${status.wins}–${status.losses}`} />
        <Stat label="Loss run" value={status.lossStreak} hint={`stop at ${session.rule.maxConsecutiveLosses}`} />
        <Stat label="Minutes" value={status.minutes} hint={`limit ${session.rule.maxMinutes}`} />
        <Stat label="Session time" value={`${duration} min`} hint="since you pressed Start" />
      </div>

      {warning && !(status.shouldStop && !dismissed) && (
        <Banner tone="info">
          <strong>Check your stopping rule.</strong> {warning.message}
        </Banner>
      )}

      {status.shouldStop && !dismissed && (
        <Banner tone="danger">
          <strong>Stopping rule has fired.</strong> {status.shouldStop.message}
          <div className="row" style={{ marginTop: 10 }}>
            <Button variant="danger" size="sm" onClick={() => endRankedSession(session.id, status.shouldStop!.reason)}>
              End session now
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setDismissed(true)}>
              Keep playing
            </Button>
          </div>
        </Banner>
      )}

      {showForm ? (
        <div className="stack">
          <div className="row" role="group" aria-label="Set result">
            <Button variant={result === 'win' ? 'primary' : 'ghost'} aria-pressed={result === 'win'} onClick={() => setResult('win')}>
              Win
            </Button>
            <Button variant={result === 'loss' ? 'primary' : 'ghost'} aria-pressed={result === 'loss'} onClick={() => setResult('loss')}>
              Loss
            </Button>
          </div>
          <div className="field-row">
            <Field label="Your legend" htmlFor="rk-legend">
              <select id="rk-legend" className="select" value={legendId} onChange={(e) => setLegendId(e.target.value)}>
                <option value="">Not recorded</option>
                {legends.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Opponent legend" htmlFor="rk-opp">
              <select id="rk-opp" className="select" value={opponentLegendId} onChange={(e) => setOpponentLegendId(e.target.value)}>
                <option value="">Not recorded</option>
                {legends.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="field-row">
            <Field label="Opponent tag (optional)" htmlFor="rk-tag">
              <input id="rk-tag" className="input" maxLength={32} value={opponentTag} onChange={(e) => setOpponentTag(e.target.value)} />
            </Field>
            <Field label="Score line (optional)" htmlFor="rk-score" hint="e.g. 3–2">
              <input id="rk-score" className="input" maxLength={16} value={scoreLine} onChange={(e) => setScoreLine(e.target.value)} />
            </Field>
          </div>
          <div>
            <div className="label" style={{ marginBottom: 6 }}>
              How would you describe that opponent? (optional, up to {MAX_ARCHETYPE_TAGS})
            </div>
            <div className="row" role="group" aria-label="Opponent style tags" style={{ flexWrap: 'wrap' }}>
              {OPPONENT_TAG_HINTS.map((tag) => (
                <Button key={tag} variant={tags.includes(tag) ? 'primary' : 'ghost'} size="sm" aria-pressed={tags.includes(tag)} onClick={() => toggleTag(tag)}>
                  {tag}
                </Button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 6 }}>
              <input
                className="input"
                aria-label="Your own style tag"
                placeholder="Add your own tag"
                maxLength={24}
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
              />
              <Button
                variant="ghost"
                size="sm"
                disabled={customTag.trim() === '' || tags.length >= MAX_ARCHETYPE_TAGS}
                onClick={() => {
                  toggleTag(customTag);
                  setCustomTag('');
                }}
              >
                Add tag
              </Button>
            </div>
            {tags.length > 0 && (
              <p className="small muted" style={{ margin: '6px 0 0' }}>
                Selected: {tags.join(', ')}. These are your own words for this set and never identify a person.
              </p>
            )}
          </div>
          <Field label="Focus and calm during the set" htmlFor="rk-tilt">
            <div id="rk-tilt">
              <QualityPicker value={tilt} onChange={setTilt} name="Focus" />
            </div>
          </Field>
          <Field label="Note (optional)" htmlFor="rk-note">
            <input id="rk-note" className="input" maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} placeholder="One line: what decided the set?" />
          </Field>
          {error && (
            <div className="error-text" role="alert">
              {error}
            </div>
          )}
          <div className="row">
            <Button variant="primary" onClick={submit}>
              Log set
            </Button>
            <Button variant="quiet" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="row-between">
          <Button variant="primary" onClick={() => setShowForm(true)}>
            Log a set
          </Button>
          <Button variant="quiet" onClick={() => endRankedSession(session.id, 'manual')}>
            End session
          </Button>
        </div>
      )}
    </div>
  );
}

export function Ranked({ go }: { go: Go }) {
  const { state, legends, startRankedSession, archiveSeason, addScrim, deleteScrim } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const open = openRankedSession(state.rankedSessions);
  const focus = useMemo(() => latestEventFocus(state.events), [state.events]);
  const record = rankedRecord(state, now, 14);
  const finished = [...state.rankedSessions].filter((s) => s.endedAt !== null).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)).slice(0, 8);
  const legendName = (id: string | null) => (id ? legends.find((l) => l.id === id)?.name ?? id : '—');
  const [seasonLabel, setSeasonLabel] = useState('');
  const [seasonMsg, setSeasonMsg] = useState<string | null>(null);
  const [opponent, setOpponent] = useState('');
  const [score, setScore] = useState('');
  const [scrimNote, setScrimNote] = useState('');
  const [scrimMsg, setScrimMsg] = useState<string | null>(null);

  return (
    <div className="bento view-enter">
      <Card className="span-8" eyebrow="Ranked" title={open ? 'Session in progress' : 'Plan a ranked session'}>
        {open ? (
          <ActiveSession key={open.id} session={open} />
        ) : (
          <StartForm
            focus={focus}
            onStart={(mode, intention, rule) => {
              startRankedSession(mode, intention, rule);
            }}
          />
        )}
      </Card>

      <Card className="span-4" eyebrow="Last 14 days" title="Ranked record">
        <div className="stat-grid">
          <Stat label="Sets" value={record.sets} />
          <Stat label="Record" value={`${record.wins}–${record.losses}`} />
          <Stat label="Win rate" value={formatPercent(record.winRate)} />
          <Stat label="Rules kept" value={`${state.rankedSessions.filter((s) => s.endedAt && !ruleTiming(s, state.rankedSets).ruleIgnored).length}/${state.rankedSessions.filter((s) => s.endedAt).length}`} hint="sessions ended before or at the rule" />
        </div>
        <ul className="list" style={{ marginTop: 14 }}>
          <li className="item">
            <div className="item-main">
              <div className="small" style={{ color: 'var(--text-2)' }}>
                After a 2-set losing run
              </div>
            </div>
            <span className="mono small">
              {record.afterLossRun.sets > 0 ? `${formatPercent(record.afterLossRun.winRate)} · ${record.afterLossRun.sets} sets` : 'no data yet'}
            </span>
          </li>
          <li className="item">
            <div className="item-main">
              <div className="small" style={{ color: 'var(--text-2)' }}>
                Sets played after the rule had fired
              </div>
            </div>
            <span className="mono small">{record.pastRule.sets > 0 ? `${formatPercent(record.pastRule.winRate)} · ${record.pastRule.sets} sets` : 'none'}</span>
          </li>
        </ul>
        <p className="small muted" style={{ marginTop: 10 }}>
          These are correlations in your own log, not proof that one thing causes the other. Small samples are noisy.
        </p>
      </Card>

      <FoldCard className="span-12" eyebrow="History" title="Recent sessions" summary="Every ranked session you logged, newest first.">
        {finished.length === 0 ? (
          <EmptyState title="No finished sessions yet">Start a session, set your stopping rule, and log sets as you play.</EmptyState>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Mode</th>
                  <th>Intention</th>
                  <th>Sets</th>
                  <th>Record</th>
                  <th>Rule</th>
                  <th>Duration</th>
                  <th>Ended</th>
                </tr>
              </thead>
              <tbody>
                {finished.map((s) => {
                  const st = rankedStatus(s, state.rankedSets, s.endedAt ? new Date(s.endedAt) : now);
                  const timing = ruleTiming(s, state.rankedSets);
                  return (
                    <tr key={s.id}>
                      <td>{shortDateTime(s.startedAt)}</td>
                      <td>{PLAY_MODE_LABELS[s.mode]}</td>
                      <td style={{ maxWidth: 220 }}>{s.intention || <span className="muted">—</span>}</td>
                      <td className="mono">{st.setsPlayed}</td>
                      <td className="mono">
                        {st.wins}–{st.losses}
                      </td>
                      <td>
                        {timing.firedAtSet === null ? (
                          <Pill tone="good">Kept</Pill>
                        ) : timing.ruleIgnored ? (
                          <Pill tone="danger">Rule ignored · {timing.setsPastRule} sets past</Pill>
                        ) : (
                          <Pill tone="accent">Rule fired at set {timing.firedAtSet}</Pill>
                        )}
                      </td>
                      <td className="mono">{sessionDurationMinutes(s, s.endedAt ? new Date(s.endedAt) : now)} min</td>
                      <td>{s.endedReason ? END_LABEL[s.endedReason] : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ marginTop: 12 }}>
          Logged sets by legend: {legends.map((l) => ({ l, n: state.rankedSets.filter((s) => s.legendId === l.id).length })).filter((x) => x.n > 0).map((x) => `${x.l.name} (${x.n})`).join(', ') || 'none yet'}. Area tags:{' '}
          {Object.values(DIMENSION_LABELS).join(', ')}. Session time total: {formatMinutes(state.rankedSets.length * 4)}.
        </p>
      </FoldCard>

      <FoldCard className="span-6" eyebrow="Season archive" title="Save this season’s totals" summary="Record the numbers so far before a new season starts.">
        <p className="small muted" style={{ marginBottom: 10 }}>
          Before a new season starts, record the numbers so far. Archiving copies the totals into saved state; it never deletes a session or a set.
        </p>
        <div className="row">
          <input
            className="input grow"
            aria-label="Season label"
            placeholder="e.g. Season 12"
            maxLength={60}
            value={seasonLabel}
            onChange={(e) => setSeasonLabel(e.target.value)}
          />
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              const res = archiveSeason(seasonLabel);
              if (!res.ok) {
                setSeasonMsg(res.error);
                return;
              }
              setSeasonMsg(`Archived “${res.label}”.`);
              setSeasonLabel('');
            }}
          >
            Archive season
          </Button>
        </div>
        {seasonMsg && (
          <div className="small muted" role="status" style={{ marginTop: 6 }}>
            {seasonMsg}
          </div>
        )}
        {state.seasonArchives.length > 0 && (
          <ul className="list" style={{ marginTop: 10 }}>
            {state.seasonArchives.map((a) => (
              <li key={a.id} className="item">
                <div className="item-main">
                  <div className="item-title" style={{ fontSize: 14 }}>
                    {a.label}
                  </div>
                  <div className="small muted">
                    {shortDateTime(a.archivedAt)} · {a.rankedSets} sets · {a.wins}–{a.losses}
                    {a.lastRating !== null ? ` · rating ${a.lastRating}` : ''}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </FoldCard>

      <FoldCard className="span-6" eyebrow="Crew / scrim log" title="Scrims and crew battles" summary="Log crew battles and scrims you played, with the score.">
        <p className="small muted" style={{ marginBottom: 10 }}>
          A short local log of who you played and the score. Typed in by you; nothing is looked up or verified.
        </p>
        <div className="field-row">
          <Field label="Opponent" htmlFor="scrim-opp">
            <input id="scrim-opp" className="input" maxLength={48} value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Name or label" />
          </Field>
          <Field label="Score" htmlFor="scrim-score">
            <input id="scrim-score" className="input" maxLength={24} value={score} onChange={(e) => setScore(e.target.value)} placeholder="e.g. 2-1" />
          </Field>
        </div>
        <Field label="Note (optional)" htmlFor="scrim-note">
          <input id="scrim-note" className="input" maxLength={200} value={scrimNote} onChange={(e) => setScrimNote(e.target.value)} />
        </Field>
        {scrimMsg && (
          <div className="small muted" role="status" style={{ marginTop: 6 }}>
            {scrimMsg}
          </div>
        )}
        <div className="row" style={{ marginTop: 8 }}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              const res = addScrim({ opponent, score, note: scrimNote });
              if (!res.ok) {
                setScrimMsg(res.error);
                return;
              }
              setOpponent('');
              setScore('');
              setScrimNote('');
              setScrimMsg('Saved scrim.');
            }}
          >
            Add scrim
          </Button>
        </div>
        {state.scrims.length > 0 && (
          <ul className="list" style={{ marginTop: 10 }}>
            {state.scrims.map((s) => (
              <li key={s.id} className="item">
                <div className="item-main">
                  <div className="item-title" style={{ fontSize: 14 }}>
                    {s.opponent} · <span className="mono">{s.score}</span>
                  </div>
                  <div className="small muted">
                    {dateKeyLabel(localDateKey(new Date(s.at)))} · {s.note || 'No note'}
                  </div>
                </div>
                <ConfirmButton variant="quiet" size="sm" confirmLabel="Delete?" onConfirm={() => deleteScrim(s.id)}>
                  Delete
                </ConfirmButton>
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 8 }}>
          <HelpLink go={go} anchor="help-terms" label="What a stopping rule and an opponent tag are" />
        </div>
      </FoldCard>

      <EventsCard />
    </div>
  );
}
