import { useEffect, useMemo, useState } from 'react';
import {
  DIMENSION_LABELS,
  botLadderProgress,
  drillHistory,
  allResults,
  nextBotTier,
  pickRandomItem,
  scoreDrill,
  type Drill,
} from '@sage-forge/core';
import { BOT_TIERS, DRILLS } from '@sage-forge/content';
import { useForge } from '../state/store';
import { Button, Card, ConfirmButton, EmptyState, Field, Pill, ProgressMeter, QualityPicker } from '../shared/ui';
import { formatMinutes, formatTimer, pluralize, qualityLabel, shortDateTime } from '../shared/format';
import { LegendPortrait, LegendStatBars } from '../shared/legend';
import { WeaponList } from '../shared/weapon';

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

  const history = useMemo(() => drillHistory(allResults(state.sessions), drill.id), [state.sessions, drill.id]);
  const target = drill.targetReps ?? 0;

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
        <Field label="Execution quality" htmlFor="quality" hint={quality === null ? 'How cleanly did you execute it this time?' : qualityLabel(quality)}>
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

export function Train({ initialDrillId, go }: { initialDrillId: string | null; go: (view: 'today' | 'review' | 'progress') => void }) {
  const { state, legends: roster } = useForge();
  const [drillId, setDrillId] = useState<string | null>(initialDrillId ?? DRILLS[0]?.id ?? null);
  const [filter, setFilter] = useState<string>('all');
  useEffect(() => {
    if (initialDrillId) setDrillId(initialDrillId);
  }, [initialDrillId]);

  const drill = DRILLS.find((d) => d.id === drillId) ?? DRILLS[0]!;
  const results = allResults(state.sessions);
  const filtered = filter === 'all' ? DRILLS : DRILLS.filter((d) => d.dimension === filter);
  const legends = state.profile?.legendIds.map((id) => roster.find((l) => l.id === id)).filter((l) => l !== undefined) ?? [];
  const [runnerKey, setRunnerKey] = useState(0);
  const [rollNote, setRollNote] = useState<string | null>(null);

  /** "Surprise me": start a random drill from the current area filter, never the one already open. */
  const rollDrill = () => {
    const pick = pickRandomItem(filtered, drill.id);
    if (!pick) {
      setRollNote('No drill in this area yet — switch the filter to All areas.');
      return;
    }
    setDrillId(pick.id);
    setRunnerKey((k) => k + 1);
    setRollNote(`Picked ${pick.title}. Press again for another.`);
  };

  return (
    <div className="bento view-enter">
      <Card className="span-4" eyebrow="Train" title="Pick a drill">
        <Field label="Filter by area" htmlFor="drill-filter">
          <select id="drill-filter" className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All areas</option>
            {(Object.keys(DIMENSION_LABELS) as (keyof typeof DIMENSION_LABELS)[]).map((d) => (
              <option key={d} value={d}>
                {DIMENSION_LABELS[d]}
              </option>
            ))}
          </select>
        </Field>
        <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
          <Button variant="ghost" size="sm" className="drill-random" onClick={rollDrill} disabled={filtered.length === 0}>
            Surprise me
          </Button>
          {rollNote && (
            <span className="small muted" role="status">
              {rollNote}
            </span>
          )}
        </div>
        <ul className="list" style={{ marginTop: 12 }}>
          {filtered.map((d) => {
            const h = drillHistory(results, d.id);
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
                  <span>{d.title}</span>
                  <small>
                    {DIMENSION_LABELS[d.dimension]} · {d.minutes} min · tier {d.tier}
                    {h.attempts > 0 ? ` · done ${h.attempts}×` : ''}
                  </small>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card
        className="span-8"
        eyebrow={`${DIMENSION_LABELS[drill.dimension]} · Tier ${drill.tier} · ${formatMinutes(drill.minutes)}`}
        title={drill.title}
        action={<Pill>Authored drill</Pill>}
      >
        <DrillRunner key={`${drill.id}-${runnerKey}`} drill={drill} onDone={() => go('today')} />
        <p className="small muted" style={{ marginTop: 16 }}>
          Provenance: {drill.provenance.origin} · status {drill.provenance.status} · confidence {drill.provenance.confidence}. {drill.provenance.limitations}
        </p>
      </Card>

      <Card className="span-7" eyebrow="Bot ladder" title="Chosen-bot gates">
        <BotLadder />
      </Card>

      <Card className="span-5" eyebrow="Your roster" title="Legends you play">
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
        </div>
      </Card>
    </div>
  );
}
