import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIMENSION_LABELS,
  botGatePassDates,
  botLadderProgress,
  drillHistory,
  allResults,
  buildPracticeSheet,
  filterDrills,
  nextBotTier,
  pickRandomItem,
  practiceSuggestions,
  rampSuggestion,
  scoreDrill,
  type Dimension,
  type Drill,
  type DrillTier,
} from '@sage-forge/core';
import { BOT_TIERS, DRILLS } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, ConfirmButton, EmptyState, Field, FoldCard, Pill, ProgressMeter, QualityPicker } from '../shared/ui';
import { dateKeyLabel, formatMinutes, formatTimer, pluralize, qualityLabel, shortDateTime } from '../shared/format';
import { LegendPortrait, LegendStatBars } from '../shared/legend';
import { WeaponList } from '../shared/weapon';
import { playChime } from '../shared/chime';
import { printDocument } from '../shared/print';
import { ProvenanceBadge } from '../shared/provenance';
import { HelpLink } from '../shared/helpLink';

function useElapsed(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
}

function DrillRunner({ drill, onDone }: { drill: Drill; onDone: () => void }) {
  const { state, logDrill } = useForge();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const elapsed = useElapsed(startedAt);
  const [reps, setReps] = useState(0);
  const [quality, setQuality] = useState<number | null>(null);
  const [criteriaMet, setCriteriaMet] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<ReturnType<typeof logDrill> | null>(null);
  const chimeOn = state.settings.chime;
  const plain = state.settings.plainLanguage;
  const chimedFor = useRef<number | null>(null);

  const history = useMemo(() => drillHistory(allResults(state.sessions), drill.id), [state.sessions, drill.id]);
  const target = drill.targetReps ?? 0;

  /* Optional synthesised chime when the timer reaches the drill's planned minutes (R07). */
  useEffect(() => {
    if (!chimeOn || startedAt === null) return;
    if (elapsed >= drill.minutes * 60 && chimedFor.current !== startedAt) {
      chimedFor.current = startedAt;
      playChime();
    }
  }, [chimeOn, startedAt, elapsed, drill.minutes]);

  const submit = () => {
    if (quality === null) {
      setError('Rate your execution 1–5 before saving.');
      return;
    }
    if (drill.scoring === 'pass-fail' && criteriaMet === null) {
      setError('Mark whether you met the success criteria.');
      return;
    }
    if (drill.scoring === 'reps' && reps <= 0) {
      setError('Add the number of reps you completed.');
      return;
    }
    setError(null);
    const result = logDrill(
      drill,
      {
        quality,
        reps: drill.scoring === 'reps' ? reps : null,
        criteriaMet: drill.scoring === 'pass-fail' ? criteriaMet : null,
      },
      note,
    );
    setLast(result);
    setStartedAt(null);
    setNote('');
    setQuality(null);
    setCriteriaMet(null);
    setReps(0);
  };

  return (
    <div className="stack">
      <p style={{ color: 'var(--text-2)', maxWidth: '68ch' }}>{drill.summary}</p>
      {drill.variant && (
        <div className="banner banner-info" role="note">
          <div>
            <strong>Variant:</strong> an optional alternate take on a base drill. The daily plan uses base drills; pick this one yourself when you want variety.
          </div>
        </div>
      )}
      <div>
        <span className="eyebrow">Steps</span>
        <ol style={{ paddingLeft: 20, marginTop: 8, display: 'grid', gap: 6 }}>
          {drill.steps.map((step, i) => (
            <li key={i} style={{ color: 'var(--text-2)' }}>
              {step}
            </li>
          ))}
        </ol>
      </div>
      <div className="banner banner-info" role="note">
        <div>
          <strong>Success criteria:</strong> {drill.successCriteria}
        </div>
      </div>

      <div className="row-between">
        <div className="row">
          <span className="mono" style={{ fontSize: 22 }} aria-label="Elapsed time">
            {formatTimer(elapsed)}
          </span>
          {startedAt === null ? (
            <Button variant="ghost" size="sm" onClick={() => setStartedAt(Date.now())}>
              Start block timer
            </Button>
          ) : (
            <Button variant="quiet" size="sm" onClick={() => setStartedAt(null)}>
              Pause timer
            </Button>
          )}
        </div>
        <span className="small muted">
          {history.attempts > 0 ? `Done ${pluralize(history.attempts, 'time')} · last ${shortDateTime(history.lastAt!)}` : 'Not logged yet'}
        </span>
      </div>

      <div className="field-row">
        {drill.scoring === 'reps' && (
          <Field label="Reps completed" htmlFor="reps" hint={`Target: ${target}. Use + and − as you go.`}>
            <div className="row">
              <Button variant="ghost" size="sm" aria-label="One rep less" onClick={() => setReps((r) => Math.max(0, r - 1))}>
                −
              </Button>
              <span className="mono" aria-live="polite" style={{ minWidth: 36, textAlign: 'center', fontSize: 18 }}>
                {reps}
              </span>
              <Button variant="ghost" size="sm" aria-label="One rep more" onClick={() => setReps((r) => r + 1)}>
                +
              </Button>
              <Button variant="quiet" size="sm" onClick={() => setReps(target)}>
                Set to target
              </Button>
            </div>
          </Field>
        )}
        <Field
          label={plain ? 'How well did you do it?' : 'Execution quality'}
          htmlFor="quality"
          hint={quality === null ? (plain ? 'Your own 1-5 rating of this block. Nothing is measured automatically.' : 'How cleanly did you execute it this time?') : qualityLabel(quality)}
        >
          <div id="quality">
            <QualityPicker value={quality} onChange={setQuality} name="Execution" />
          </div>
        </Field>
      </div>

      {drill.scoring === 'pass-fail' && (
        <div>
          <div className="label" style={{ marginBottom: 6 }}>
            Did you meet the success criteria?
          </div>
          <div className="row" role="group" aria-label="Criteria met">
            <Button variant={criteriaMet === true ? 'primary' : 'ghost'} size="sm" aria-pressed={criteriaMet === true} onClick={() => setCriteriaMet(true)}>
              Yes, criteria met
            </Button>
            <Button variant={criteriaMet === false ? 'primary' : 'ghost'} size="sm" aria-pressed={criteriaMet === false} onClick={() => setCriteriaMet(false)}>
              Not yet
            </Button>
          </div>
        </div>
      )}

      <Field label="Note (optional)" htmlFor="drill-note" hint="One line about what helped or got in the way. Stays on this device.">
        <textarea id="drill-note" className="input" rows={2} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {error && (
        <div className="error-text" role="alert">
          {error}
        </div>
      )}

      <div className="row-between">
        <span />
        <Button variant="primary" onClick={submit}>
          Save result
        </Button>
      </div>

      {last && (
        <div className="banner" role="status">
          <div>
            <strong>{last.passed ? 'Saved — criteria met.' : 'Saved.'}</strong> {scoreDrill(drill, { quality: last.quality, reps: last.reps, criteriaMet: last.criteriaMet }).detail}
            <div style={{ marginTop: 8 }}>
              <Button variant="quiet" size="sm" onClick={onDone}>
                Done with this block
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BotLadder() {
  const { state, logBotAttempt } = useForge();
  const progress = useMemo(() => botLadderProgress(state.botAttempts, BOT_TIERS), [state.botAttempts]);
  const passDates = useMemo(() => botGatePassDates(state.botAttempts, BOT_TIERS), [state.botAttempts]);
  const next = nextBotTier(progress);
  const [note, setNote] = useState('');
  const [tierId, setTierId] = useState<string | null>(null);

  return (
    <div className="stack">
      <p className="muted">
        A fixed ladder of practice-bot gates. A tier unlocks after the previous gate is passed. Passing is your call — Forge only records it.
      </p>
      <ul className="list">
        {progress.map((p) => (
          <li key={p.tier.id} className="item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div className="row-between">
              <div className="row">
                <span className="item-title">{p.tier.name}</span>
                {p.passed ? <Pill tone="good">Passed</Pill> : p.unlocked ? <Pill tone="accent">Open</Pill> : <Pill>Locked</Pill>}
                {p.passed && passDates[p.tier.id] && (
                  <span className="small muted" title="Local date of the first logged pass">
                    first passed {dateKeyLabel(passDates[p.tier.id]!)}
                  </span>
                )}
              </div>
              <span className="small muted mono">
                {p.passes}/{p.tier.passesRequired} passes · {pluralize(p.attempts, 'attempt')}
              </span>
            </div>
            <div className="small muted">{p.tier.summary}</div>
            <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 3 }}>
              {p.tier.criteria.map((c, i) => (
                <li key={i} className="small" style={{ color: 'var(--text-2)' }}>
                  {c}
                </li>
              ))}
            </ul>
            {p.unlocked && !p.passed && (
              <div>
                <ProgressMeter value={p.passes} max={p.tier.passesRequired} label={`${p.tier.name} passes`} good={p.passes >= p.tier.passesRequired} />
              </div>
            )}
            {!p.unlocked && p.blockedBy && <div className="small muted">Pass the previous gate first.</div>}
            {p.unlocked && !p.passed && tierId === p.tier.id && (
              <div className="stack" style={{ marginTop: 6 }}>
                <Field label="Attempt note (optional)" htmlFor={`bot-note-${p.tier.id}`}>
                  <input id={`bot-note-${p.tier.id}`} className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <div className="row">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      logBotAttempt(p.tier.id, true, note);
                      setNote('');
                      setTierId(null);
                    }}
                  >
                    Log a pass
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      logBotAttempt(p.tier.id, false, note);
                      setNote('');
                      setTierId(null);
                    }}
                  >
                    Log an attempt
                  </Button>
                  <Button variant="quiet" size="sm" onClick={() => setTierId(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {p.unlocked && !p.passed && tierId !== p.tier.id && (
              <div>
                <Button variant="ghost" size="sm" onClick={() => setTierId(p.tier.id)}>
                  Log an attempt
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {!next && <div className="small muted">Every gate passed. Set your own constraint for the next block.</div>}
    </div>
  );
}

const ROTATION_MIN = 3;
const ROTATION_MAX = 5;

/** Rotation mode (R02): runs three to five chosen drills back to back with a timer on each. */
function RotationRunner({ drillIds, onClose }: { drillIds: string[]; onClose: () => void }) {
  const { state } = useForge();
  const [index, setIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const elapsed = useElapsed(startedAt);
  const chimeOn = state.settings.chime;
  const chimedFor = useRef<string | null>(null);
  const drills = drillIds.map((id) => DRILLS.find((d) => d.id === id)).filter((d): d is Drill => d !== undefined);
  const current = drills[Math.min(index, drills.length - 1)];
  useEffect(() => {
    if (!chimeOn || startedAt === null || !current) return;
    const key = `${current.id}:${startedAt}`;
    if (elapsed >= current.minutes * 60 && chimedFor.current !== key) {
      chimedFor.current = key;
      playChime();
    }
  }, [chimeOn, startedAt, elapsed, current]);
  if (!current) return null;
  const isLast = index >= drills.length - 1;
  return (
    <div className="stack" role="region" aria-label="Rotation">
      <div className="row-between">
        <span className="eyebrow" style={{ margin: 0 }}>
          Rotation · {index + 1} of {drills.length}
        </span>
        <Button variant="quiet" size="sm" onClick={onClose}>
          Stop rotation
        </Button>
      </div>
      <ol className="rotation-steps">
        {drills.map((d, i) => (
          <li key={d.id} className={i < index ? 'done' : i === index ? 'current' : ''}>
            {i < index ? '✓ ' : i === index ? '▶ ' : ''}
            {d.title}
          </li>
        ))}
      </ol>
      <div>
        <h3 style={{ margin: '0 0 4px' }}>{current.title}</h3>
        <p style={{ color: 'var(--text-2)', marginBottom: 6 }}>{current.summary}</p>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Success criteria: {current.successCriteria}
        </p>
      </div>
      <div className="row-between">
        <div className="row">
          <span className="mono" style={{ fontSize: 22 }} aria-label="Rotation timer">
            {formatTimer(elapsed)}
          </span>
          {startedAt === null ? (
            <Button variant="ghost" size="sm" onClick={() => setStartedAt(Date.now())}>
              {index === 0 ? 'Start rotation' : 'Start timer'}
            </Button>
          ) : (
            <Button variant="quiet" size="sm" onClick={() => setStartedAt(null)}>
              Pause timer
            </Button>
          )}
        </div>
        <div className="row">
          <Button
            variant="ghost"
            size="sm"
            disabled={index === 0}
            onClick={() => {
              setIndex((i) => Math.max(0, i - 1));
              setStartedAt(null);
            }}
          >
            Previous
          </Button>
          {isLast ? (
            <Button variant="primary" size="sm" onClick={onClose}>
              Finish rotation
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setIndex((i) => Math.min(drills.length - 1, i + 1));
                setStartedAt(null);
              }}
            >
              Next drill
            </Button>
          )}
        </div>
      </div>
      <p className="small muted">
        Each drill runs on its own timer. Log a block on its own page in the drill list below; rotation never logs anything for you.
      </p>
    </div>
  );
}

export function Train({ initialDrillId, go }: { initialDrillId: string | null; go: Go }) {
  const { state, legends: roster, saveSessionTemplate, deleteSessionTemplate } = useForge();
  const [drillId, setDrillId] = useState<string | null>(initialDrillId ?? DRILLS[0]?.id ?? null);
  const [filter, setFilter] = useState<Dimension | 'all'>('all');
  const [tier, setTier] = useState<DrillTier | 'all'>('all');
  const [query, setQuery] = useState('');
  const [showVariants, setShowVariants] = useState(true);
  const [rotation, setRotation] = useState<string[]>([]);
  const [rotating, setRotating] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateMsg, setTemplateMsg] = useState<string | null>(null);
  useEffect(() => {
    if (initialDrillId) setDrillId(initialDrillId);
  }, [initialDrillId]);

  const drill = DRILLS.find((d) => d.id === drillId) ?? DRILLS[0]!;
  const results = allResults(state.sessions);
  const filtered = useMemo(() => filterDrills(DRILLS, { query, dimension: filter, tier }), [query, filter, tier]);
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const suggestions = useMemo(() => practiceSuggestions(state, DRILLS, now), [state, now]);
  const ramp = useMemo(() => rampSuggestion(state, now), [state, now]);
  const lastSessionDrills = useMemo(() => {
    const last = [...state.sessions].filter((s) => s.results.length > 0).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    if (!last) return [];
    return [...new Set(last.results.map((r) => r.drillId))].filter((id) => DRILLS.some((d) => d.id === id));
  }, [state.sessions]);
  const visible = filtered.filter((d) => showVariants || !d.variant);
  const toggleRotation = (id: string) => {
    setRotation((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      if (current.length >= ROTATION_MAX) {
        setTemplateMsg(`A rotation holds up to ${ROTATION_MAX} drills.`);
        return current;
      }
      setTemplateMsg(null);
      return [...current, id];
    });
  };
  const filtersActive = query.trim() !== '' || filter !== 'all' || tier !== 'all';
  const [runnerKey, setRunnerKey] = useState(0);
  const [rollNote, setRollNote] = useState<string | null>(null);
  const clearFilters = () => {
    setQuery('');
    setFilter('all');
    setTier('all');
    setRollNote(null);
  };
  const legends = state.profile?.legendIds.map((id) => roster.find((l) => l.id === id)).filter((l) => l !== undefined) ?? [];

  /** "Surprise me": start a random drill from the current search and filters, never the one already open. */
  const rollDrill = () => {
    const pick = pickRandomItem(filtered, drill.id);
    if (!pick) {
      setRollNote('No drill matches the current search and filters — clear them or widen the area and tier.');
      return;
    }
    setDrillId(pick.id);
    setRunnerKey((k) => k + 1);
    setRollNote(`Picked ${pick.title}. Press again for another.`);
  };

  return (
    <div className="bento view-enter">
      <Card className="span-6" eyebrow="Train" title="Pick a drill" action={<HelpLink go={go} anchor="help-terms" label="What a drill, a tier and a variant mean" />}>
        <Field label="Search drills" htmlFor="drill-search">
          <input
            id="drill-search"
            className="input"
            type="search"
            value={query}
            placeholder="Title, summary or step (e.g. dash, ledge)"
            maxLength={80}
            onChange={(e) => {
              setQuery(e.target.value);
              setRollNote(null);
            }}
          />
        </Field>
        <div className="field-row" style={{ marginTop: 8 }}>
          <Field label="Area" htmlFor="drill-filter">
            <select
              id="drill-filter"
              className="select"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value as Dimension | 'all');
                setRollNote(null);
              }}
            >
              <option value="all">All areas</option>
              {(Object.keys(DIMENSION_LABELS) as (keyof typeof DIMENSION_LABELS)[]).map((d) => (
                <option key={d} value={d}>
                  {DIMENSION_LABELS[d]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tier" htmlFor="drill-tier">
            <select
              id="drill-tier"
              className="select"
              value={tier}
              onChange={(e) => {
                setTier(e.target.value === 'all' ? 'all' : (Number(e.target.value) as DrillTier));
                setRollNote(null);
              }}
            >
              <option value="all">All tiers</option>
              <option value={1}>Tier 1</option>
              <option value={2}>Tier 2</option>
              <option value={3}>Tier 3</option>
            </select>
          </Field>
        </div>
        <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
          <Button variant="ghost" size="sm" className="drill-random" onClick={rollDrill} disabled={visible.length === 0}>
            Surprise me
          </Button>
          <Button variant="quiet" size="sm" aria-pressed={!showVariants} onClick={() => setShowVariants((v) => !v)}>
            {showVariants ? 'Hide variants' : 'Show variants'}
          </Button>
          {filtersActive && (
            <Button variant="quiet" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
          {rollNote && (
            <span className="small muted" role="status">
              {rollNote}
            </span>
          )}
        </div>
        <p className="small muted" role="status" style={{ marginTop: 8, marginBottom: 0 }}>
          {filtersActive || !showVariants ? `${visible.length} of ${DRILLS.length} drills shown` : `${DRILLS.length} drills`}
        </p>
        {suggestions.length > 0 && (
          <div className="review-suggestions" style={{ marginTop: 12 }}>
            <div className="label">From your review notes</div>
            <ul className="list">
              {suggestions.map((s) => (
                <li key={s.noteId} className="item">
                  <div className="item-main">
                    <div className="item-title" style={{ fontSize: 14 }}>
                      {s.drill.title}
                    </div>
                    <div className="small muted">
                      {s.source === 'mistake-marker' ? 'Mistake marker' : 'Next action'} in “{s.noteTitle}”: {s.text}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDrillId(s.drill.id);
                      setRunnerKey((k) => k + 1);
                    }}
                  >
                    Open
                  </Button>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 0 }}>
              Suggested by area from your own notes. Nothing is opened or logged until you press Open.
            </p>
          </div>
        )}
        {visible.length === 0 ? (
          <div className="small muted" style={{ marginTop: 12 }}>
            No drill matches these filters. Clear the search or widen the area and tier.
          </div>
        ) : (
          <ul className="list" style={{ marginTop: 12 }}>
            {visible.map((d) => {
              const h = drillHistory(results, d.id);
              const inRotation = rotation.includes(d.id);
              return (
                <li key={d.id} className={`item ${d.id === drill.id ? 'item-done' : ''}`}>
                  <button
                    type="button"
                    className="option"
                    style={{ width: '100%', textAlign: 'left' }}
                    aria-pressed={d.id === drill.id}
                    onClick={() => {
                      setDrillId(d.id);
                      setRunnerKey((k) => k + 1);
                    }}
                  >
                    <span>
                      {d.title}
                      {d.variant ? ' · variant' : ''}
                    </span>
                    <small>
                      {DIMENSION_LABELS[d.dimension]} · {d.minutes} min · tier {d.tier}
                      {h.attempts > 0 ? ` · done ${h.attempts}×` : ''}
                    </small>
                  </button>
                  <Button
                    variant={inRotation ? 'primary' : 'quiet'}
                    size="sm"
                    aria-pressed={inRotation}
                    title={inRotation ? 'Remove from rotation' : 'Add to rotation'}
                    onClick={() => toggleRotation(d.id)}
                  >
                    {inRotation ? '✓' : '+'}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <FoldCard
        className="span-6"
        eyebrow="Rotation & templates"
        title={rotating ? 'Rotation running' : 'Run a set of drills'}
        summary="Run drills back to back on a timer, or save your own drill sets."
        defaultOpen={rotating}
      >
        {rotating && rotation.length >= ROTATION_MIN ? (
          <RotationRunner
            drillIds={rotation}
            onClose={() => {
              setRotating(false);
              setRunnerKey((k) => k + 1);
            }}
          />
        ) : (
          <div className="stack">
            <p className="small muted">
              Pick {ROTATION_MIN}–{ROTATION_MAX} drills with + in the list, then run them back to back with a timer on each. Variants are optional alternates and
              never added to the daily plan.
            </p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              {rotation.length === 0 ? (
                <span className="small muted">No drills picked yet.</span>
              ) : (
                rotation.map((id, i) => {
                  const d = DRILLS.find((x) => x.id === id);
                  return (
                    <Pill key={id} tone="accent">
                      {i + 1}. {d?.title ?? id}
                    </Pill>
                  );
                })
              )}
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" disabled={rotation.length < ROTATION_MIN || rotation.length > ROTATION_MAX} onClick={() => setRotating(true)}>
                Start rotation ({rotation.length}/{ROTATION_MAX})
              </Button>
              {rotation.length > 0 && (
                <Button variant="quiet" size="sm" onClick={() => setRotation([])}>
                  Clear
                </Button>
              )}
              {lastSessionDrills.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRotation(lastSessionDrills.slice(0, ROTATION_MAX));
                    setTemplateMsg(lastSessionDrills.length > ROTATION_MAX ? `Last session had ${lastSessionDrills.length} drills; the first ${ROTATION_MAX} were added.` : null);
                  }}
                >
                  Repeat last session
                </Button>
              )}
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <input
                className="input grow"
                aria-label="Template name"
                placeholder="Template name"
                maxLength={60}
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
              <Button
                variant="ghost"
                size="sm"
                disabled={rotation.length === 0}
                onClick={() => {
                  const res = saveSessionTemplate({ name: templateName, drillIds: rotation });
                  if (!res.ok) {
                    setTemplateMsg(res.error);
                    return;
                  }
                  setTemplateMsg(`Saved template “${templateName.trim()}”.`);
                  setTemplateName('');
                }}
              >
                Save as template
              </Button>
            </div>
            {templateMsg && (
              <div className="small muted" role="status">
                {templateMsg}
              </div>
            )}
            {state.sessionTemplates.length > 0 && (
              <ul className="list">
                {state.sessionTemplates.map((t) => (
                  <li key={t.id} className="item">
                    <div className="item-main">
                      <div className="item-title" style={{ fontSize: 14 }}>
                        {t.name}
                      </div>
                      <div className="small muted">{pluralize(t.drillIds.length, 'drill')}</div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setRotation(t.drillIds.slice(0, ROTATION_MAX));
                        setTemplateMsg(`Loaded template “${t.name}”.`);
                      }}
                    >
                      Use
                    </Button>
                    <ConfirmButton variant="quiet" size="sm" confirmLabel="Delete?" onConfirm={() => deleteSessionTemplate(t.id)}>
                      Delete
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            )}
            <HelpLink go={go} anchor="help-terms" label="What a rotation and a template are" />
          </div>
        )}
      </FoldCard>

      <Card
        className="span-8"
        eyebrow={`${DIMENSION_LABELS[drill.dimension]} · Tier ${drill.tier} · ${formatMinutes(drill.minutes)}${drill.variant ? ' · Variant' : ''}`}
        title={drill.title}
        action={
          <div className="row" style={{ gap: 6 }}>
            {drill.variant && <Pill tone="info">Variant</Pill>}
            <ProvenanceBadge provenance={drill.provenance} />
          </div>
        }
      >
        <DrillRunner key={`${drill.id}-${runnerKey}`} drill={drill} onDone={() => go('today')} />
        <p className="small muted" style={{ marginTop: 16 }}>
          Provenance: {drill.provenance.origin} · confidence {drill.provenance.confidence}. {drill.provenance.limitations}
        </p>
      </Card>

      {ramp && (
        <Card className="span-4" eyebrow="From your last 14 days" title={ramp.title}>
          <p style={{ color: 'var(--text-2)', marginBottom: 8 }}>{ramp.detail}</p>
          <p className="small muted">A suggestion only — it does not change the plan or open a drill.</p>
        </Card>
      )}

      <FoldCard className="span-7" eyebrow="Bot ladder" title="Chosen-bot gates" summary="Five practice tiers, from Bronze to Valhallan, each with a bot partner.">
        <BotLadder />
      </FoldCard>

      <FoldCard className="span-5" eyebrow="Your roster" title="Legends you play" summary="Your chosen legends, their weapons and a printable practice sheet.">
        {legends.length === 0 ? (
          <EmptyState title="No legends chosen yet">Pick up to three in Settings. Forge is legend-agnostic: drills never mention a legend, and no legend is the default.</EmptyState>
        ) : (
          <ul className="list">
            {legends.map((l) => (
              <li key={l!.id} className="item">
                <div className="item-main" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <LegendPortrait legend={l!} size={52} />
                  <div style={{ minWidth: 0 }}>
                    <div className="item-title">{l!.name}</div>
                    <div className="small muted" style={{ marginTop: 2 }}>
                      <WeaponList ids={l!.weaponIds} size={18} />
                    </div>
                    <LegendStatBars stats={l!.stats} label={`${l!.name} base stats`} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="small muted" style={{ marginTop: 12 }}>
          Names, weapons and base stats come from the Brawlhalla API; stats use the in-game 0–10 scale. Weapons appear as roster tags, and no drill is tied to a
          specific legend.
        </p>
        <div className="row" style={{ marginTop: 10 }}>
          <Button variant="quiet" size="sm" onClick={() => go('review')}>
            Review a match
          </Button>
          <Button variant="quiet" size="sm" onClick={() => go('progress')}>
            See progress
          </Button>
          <Button variant="quiet" size="sm" onClick={() => printDocument(buildPracticeSheet(state, DRILLS, new Date()))}>
            Print practice sheet
          </Button>
        </div>
      </FoldCard>
    </div>
  );
}
