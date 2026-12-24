import { useState } from 'react';
import { GOAL_LABELS, validateProfileDraft, type Goal, type ProfileDraft } from '@sage-forge/core';
import { useForge } from '../state/store';
import { Button, Field, OptionButton } from '../shared/ui';
import { IconArrowRight } from '../shared/icons';
import { LegendOption, legendMatchesQuery } from '../shared/legend';

const PLATFORMS = ['PC', 'PlayStation', 'Xbox', 'Switch', 'Mobile', 'Other'];
const GOALS: Goal[] = ['all-rounder', 'ranked-climb', 'tournament', 'fundamentals'];
const GOAL_HINTS: Record<Goal, string> = {
  'all-rounder': 'Balanced plan across all six areas.',
  'ranked-climb': 'Adds ranked intentions and stopping rules.',
  tournament: 'Bot ladder and review habit come first.',
  fundamentals: 'Movement and recovery before the rest.',
};

/** First-launch setup: three short steps, stored on this device only. */
export function Onboarding() {
  const { completeOnboarding, legends } = useForge();
  const [step, setStep] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft>({
    tag: '',
    platform: 'PC',
    region: '',
    controls: '',
    legendIds: [],
    goal: 'all-rounder',
    weeklySessionTarget: 3,
  });

  const [legendQuery, setLegendQuery] = useState('');
  const filteredLegends = legends.filter((l) => legendMatchesQuery(l, legendQuery));

  const errors = validateProfileDraft(draft);
  const stepFields: string[][] = [['tag'], ['goal', 'weeklySessionTarget'], ['legendIds']];
  const stepErrors = errors.filter((e) => stepFields[step]!.includes(e.field));
  const errorFor = (field: string) => (showErrors ? stepErrors.find((e) => e.field === field)?.message : undefined);

  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const toggleLegend = (id: string) => {
    setDraft((d) => {
      if (d.legendIds.includes(id)) return { ...d, legendIds: d.legendIds.filter((x) => x !== id) };
      if (d.legendIds.length >= 3) return d;
      return { ...d, legendIds: [...d.legendIds, id] };
    });
  };

  const next = () => {
    if (stepErrors.length > 0) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    if (step === 2) {
      completeOnboarding(draft);
      return;
    }
    setStep((s) => s + 1);
  };

  const back = () => {
    setShowErrors(false);
    setStep((s) => Math.max(0, s - 1));
  };

  return (
    <div className="gate">
      <a className="skip-link" href="#gate-main">
        Skip to content
      </a>
      <div className="gate-card card card-hero" id="gate-main">
        <div className="row-between" style={{ marginBottom: 14 }}>
          <div className="brand" style={{ padding: 0 }}>
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <div>
              <div className="brand-name">SAGE FORGE</div>
              <div className="brand-sub">Local-first player development</div>
            </div>
          </div>
          <span className="eyebrow">
            Step {step + 1} of 3
          </span>
        </div>
        <div className="gate-steps" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} data-on={i <= step} />
          ))}
        </div>

        {step === 0 && (
          <>
            <h1>Set up your player card</h1>
            <p className="muted" style={{ marginBottom: 18 }}>
              Forge keeps everything on this device. There is no account and nothing is sent anywhere.
            </p>
            <div className="field-row">
              <Field label="Player tag" htmlFor="ob-tag" error={errorFor('tag')} hint="The name you play under. Shown only in this app.">
                <input
                  id="ob-tag"
                  className="input"
                  value={draft.tag}
                  maxLength={32}
                  autoComplete="off"
                  placeholder="e.g. PracticeFox"
                  onChange={(e) => set('tag', e.target.value)}
                />
              </Field>
              <Field label="Platform" htmlFor="ob-platform">
                <select id="ob-platform" className="select" value={draft.platform} onChange={(e) => set('platform', e.target.value)}>
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div style={{ marginTop: 14 }}>
              <Field label="Region (optional)" htmlFor="ob-region" hint="Free text and stored locally. Used only as a note on your card.">
                <input id="ob-region" className="input" value={draft.region} maxLength={40} autoComplete="off" onChange={(e) => set('region', e.target.value)} />
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1>What are you working towards?</h1>
            <p className="muted" style={{ marginBottom: 18 }}>
              This shapes how the plan explains itself. You can change it any time in Settings.
            </p>
            <div className="option-grid" role="group" aria-label="Goal">
              {GOALS.map((goal) => (
                <OptionButton key={goal} pressed={draft.goal === goal} title={GOAL_LABELS[goal]} sub={GOAL_HINTS[goal]} onClick={() => set('goal', goal)} />
              ))}
            </div>
            {errorFor('goal') && (
              <div className="error-text" role="alert">
                {errorFor('goal')}
              </div>
            )}
            <div style={{ marginTop: 16, maxWidth: 260 }}>
              <Field
                label="Sessions per week"
                htmlFor="ob-target"
                error={errorFor('weeklySessionTarget')}
                hint="Short blocks count. Pick something you would do in a normal week."
              >
                <select
                  id="ob-target"
                  className="select"
                  value={draft.weeklySessionTarget}
                  onChange={(e) => set('weeklySessionTarget', Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'session' : 'sessions'} a week
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1>Pick up to three legends</h1>
            <p className="muted" style={{ marginBottom: 14 }}>
              Forge is multi-legend from the start: no legend is treated as the default. Names, weapons and base stats come from the Brawlhalla API, and the portraits
              are the official artwork — you can change your picks later.
            </p>
            <div style={{ maxWidth: 320, marginBottom: 10 }}>
              <label className="label" htmlFor="ob-legend-search">
                Search legends
              </label>
              <input
                id="ob-legend-search"
                className="input"
                value={legendQuery}
                maxLength={30}
                autoComplete="off"
                placeholder={`Filter all ${legends.length} legends`}
                onChange={(e) => setLegendQuery(e.target.value)}
              />
            </div>
            {filteredLegends.length === 0 && <div className="small muted" style={{ marginBottom: 10 }}>No legend matches “{legendQuery.trim()}”.</div>}
            <div className="option-grid legend-grid" role="group" aria-label="Legends">
              {filteredLegends.map((legend) => {
                const selected = draft.legendIds.includes(legend.id);
                return (
                  <LegendOption
                    key={legend.id}
                    legend={legend}
                    pressed={selected}
                    disabled={!selected && draft.legendIds.length >= 3}
                    onClick={() => toggleLegend(legend.id)}
                  />
                );
              })}
            </div>
            <div className="hint">
              {draft.legendIds.length === 0
                ? 'Optional — you can play whoever you like and choose later.'
                : `${draft.legendIds.length} of 3 selected.`}
            </div>
            <div style={{ marginTop: 14 }}>
              <Field label="Controls (optional)" htmlFor="ob-controls" hint="For your own notes, e.g. keyboard or controller layout.">
                <input id="ob-controls" className="input" value={draft.controls} maxLength={60} autoComplete="off" onChange={(e) => set('controls', e.target.value)} />
              </Field>
            </div>
          </>
        )}

        <div className="row-between" style={{ marginTop: 22 }}>
          {step > 0 ? (
            <Button variant="quiet" onClick={back}>
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button variant="primary" size="lg" onClick={next}>
            {step === 2 ? 'Enter the forge' : 'Continue'}
            <IconArrowRight size={17} />
          </Button>
        </div>

        <hr className="divider" style={{ margin: '20px 0 14px' }} />
        <p className="small muted">
          Everything you enter stays on this device. How the trainer works is explained in Help whenever you need it.
        </p>
      </div>
    </div>
  );
}
