import { useMemo, useState, type FormEvent } from 'react';
import {
  DIMENSIONS,
  DIMENSION_LABELS,
  GOAL_TARGET_LIMITS,
  TRAINING_GOAL_METRICS,
  TRAINING_GOAL_METRIC_LABELS,
  goalProgress,
  sortTrainingGoals,
  summariseGoals,
  validateTrainingGoal,
  type Dimension,
  type TrainingGoalDraft,
  type TrainingGoalMetric,
} from '@sage-forge/core';
import { minutesByDrill } from '@sage-forge/content';
import { useForge } from '../state/store';
import { Button, ConfirmButton, Field, FoldCard, Pill, ProgressMeter } from '../shared/ui';
import { IconTarget } from '../shared/icons';
import { pluralize } from '../shared/format';

const MINUTES = minutesByDrill();

const DEFAULT_TARGET: Record<TrainingGoalMetric, string> = {
  'sessions-week': '3',
  'minutes-week': '60',
  'drills-week': '10',
  'ranked-sets-week': '10',
  'reviews-week': '2',
  dimension: '3.5',
  elo: '1400',
};

const METRIC_HINTS: Record<TrainingGoalMetric, string> = {
  'sessions-week': 'A session is one visit to a drill in Train.',
  'minutes-week': 'Counted from the planned minutes of each logged drill block.',
  'drills-week': 'Each drill result you log in Train counts once.',
  'ranked-sets-week': 'Sets logged during ranked sessions in Ranked.',
  'reviews-week': 'Replay notes written in Review with that date.',
  dimension: 'From 1 to 5 in steps of 0.5 — compared with your latest check-in.',
  elo: 'Your latest synced ranked rating is compared with this number.',
};

function deadlineText(daysLeft: number | null, met: boolean): string | null {
  if (daysLeft === null) return null;
  if (daysLeft < 0) return met ? 'Deadline passed, but the target was reached' : `Deadline passed ${pluralize(-daysLeft, 'day')} ago`;
  if (daysLeft === 0) return 'Due today';
  return `${pluralize(daysLeft, 'day')} left`;
}

/**
 * Goals & targets: the player writes their own targets (weekly counts, an area
 * check-in score or a ranked rating). Forge measures each one from what is
 * already logged — it never edits the plan or the data because of a goal.
 */
export function GoalsCard() {
  const { state, addTrainingGoal, deleteTrainingGoal } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const [metric, setMetric] = useState<TrainingGoalMetric>('sessions-week');
  const [target, setTarget] = useState(DEFAULT_TARGET['sessions-week']);
  const [dimension, setDimension] = useState<Dimension>('movement');
  const [deadline, setDeadline] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const goals = useMemo(() => sortTrainingGoals(state.goals), [state.goals]);
  const rows = useMemo(
    () => goals.map((goal) => ({ goal, progress: goalProgress(goal, state, now, MINUTES) })),
    [goals, state, now],
  );
  const summary = useMemo(() => summariseGoals(state.goals, state, now, MINUTES), [state.goals, state, now]);
  const limits = GOAL_TARGET_LIMITS[metric];
  const stepHint = limits.step > 1 ? ` ${limits.min}–${limits.max}, steps of ${limits.step}.` : ` ${limits.min}–${limits.max}.`;

  const changeMetric = (next: TrainingGoalMetric) => {
    setMetric(next);
    setTarget(DEFAULT_TARGET[next]);
    setError(null);
    setNotice(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (target.trim() === '') {
      setError('Enter a target number.');
      setNotice(null);
      return;
    }
    const input: TrainingGoalDraft = {
      metric,
      target: Number(target),
      dimension: metric === 'dimension' ? dimension : null,
      deadline: deadline === '' ? null : deadline,
    };
    const problem = validateTrainingGoal(input);
    if (problem) {
      setError(problem);
      setNotice(null);
      return;
    }
    const result = addTrainingGoal(input);
    if (!result.ok) {
      setError(result.error);
      setNotice(null);
      return;
    }
    setError(null);
    setNotice('Goal added. Weekly goals reset every Monday.');
    setTarget(DEFAULT_TARGET[metric]);
    setDeadline('');
  };

  return (
    <FoldCard
      className="span-12 goals-card"
      eyebrow="Goals & targets"
      title="What you are working towards"
      summary={
        summary.total === 0
          ? 'Set weekly session, minute, rating or check-in targets and Forge measures them from your logs.'
          : `${summary.met} of ${summary.total} met — open to see each goal and add another.`
      }
      action={
        <Pill tone={summary.total > 0 && summary.open === 0 && summary.missed === 0 ? 'good' : 'default'}>
          {summary.total === 0 ? 'No goals yet' : `${summary.met} of ${summary.total} met`}
        </Pill>
      }
    >
      <p className="small muted" style={{ maxWidth: '78ch', marginBottom: 16 }}>
        Set your own targets: how many sessions, minutes or replay notes you want in a week, a check-in score to reach in one area, or a ranked rating. Forge
        measures them from what you already log. Weekly goals start again every Monday.
      </p>

      {rows.length === 0 ? (
        <p className="guide-p" style={{ marginBottom: 4 }}>
          No goals yet. Start small and specific — three practice sessions a week, or a check-in score of 3.5 in your weakest area — and add another when the
          first one feels routine.
        </p>
      ) : (
        <ul className="goals-list">
          {rows.map(({ goal, progress }) => {
            const missed = !progress.met && progress.expired;
            const deadlineLine = deadlineText(progress.daysLeft, progress.met);
            return (
              <li key={goal.id} className={`goal-item ${progress.met ? 'goal-met' : ''} ${missed ? 'goal-missed' : ''}`}>
                <div className="goal-head">
                  <div className="goal-title-wrap">
                    <strong className="goal-title">{progress.title}</strong>
                    {progress.met && <Pill tone="good">Met</Pill>}
                    {missed && <Pill>Deadline passed</Pill>}
                  </div>
                  <ConfirmButton variant="quiet" confirmLabel="Delete this goal?" onConfirm={() => deleteTrainingGoal(goal.id)}>
                    Delete
                  </ConfirmButton>
                </div>
                <ProgressMeter
                  value={Math.min(progress.current, progress.target)}
                  max={progress.target}
                  good={progress.met}
                  label={progress.title}
                />
                <div className="goal-foot small muted">
                  <span>{progress.detail}</span>
                  {deadlineLine && <span className="goal-deadline">{deadlineLine}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {summary.missed > 0 && (
        <p className="small muted" style={{ marginTop: 10 }}>
          {pluralize(summary.missed, 'goal')} passed {summary.missed === 1 ? 'its' : 'their'} deadline without being reached. They stay listed until you delete
          them, or add them again for a new date.
        </p>
      )}

      <form className="goals-form" onSubmit={submit} noValidate>
        <div className="goals-form-head">
          <IconTarget size={16} />
          <h3>Add a goal</h3>
        </div>
        <div className="goals-form-grid">
          <Field label="Track" htmlFor="goal-metric" className="goals-col-4">
            <select id="goal-metric" className="select" value={metric} onChange={(e) => changeMetric(e.target.value as TrainingGoalMetric)}>
              {TRAINING_GOAL_METRICS.map((m) => (
                <option key={m} value={m}>
                  {TRAINING_GOAL_METRIC_LABELS[m]}
                </option>
              ))}
            </select>
          </Field>
          {metric === 'dimension' && (
            <Field label="Area" htmlFor="goal-dimension" className="goals-col-2">
              <select id="goal-dimension" className="select" value={dimension} onChange={(e) => setDimension(e.target.value as Dimension)}>
                {DIMENSIONS.map((d) => (
                  <option key={d} value={d}>
                    {DIMENSION_LABELS[d]}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Target" htmlFor="goal-target" hint={`Range:${stepHint}`} className="goals-col-2">
            <input
              id="goal-target"
              className="input"
              type="number"
              inputMode="decimal"
              min={limits.min}
              max={limits.max}
              step={limits.step}
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setError(null);
              }}
            />
          </Field>
          <Field label="Deadline (optional)" htmlFor="goal-deadline" hint="Leave empty for no end date." className="goals-col-2">
            <input
              id="goal-deadline"
              className="input"
              type="date"
              value={deadline}
              onChange={(e) => {
                setDeadline(e.target.value);
                setError(null);
              }}
            />
          </Field>
          <Button variant="primary" type="submit" className="goals-form-submit">
            <IconTarget size={16} />
            Add goal
          </Button>
        </div>
        <p className="small muted goals-form-note">{METRIC_HINTS[metric]}</p>
        {error && (
          <div className="error-text" role="alert" style={{ marginTop: 8 }}>
            {error}
          </div>
        )}
        {notice && !error && (
          <p className="small muted" role="status" style={{ marginTop: 10 }}>
            {notice}
          </p>
        )}
      </form>
    </FoldCard>
  );
}
