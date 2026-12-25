import { useMemo } from 'react';
import { practiceOutcomeHint, timeOfDayPatterns } from '@sage-forge/core';
import { useForge } from '../state/store';
import { EmptyState, FoldCard } from '../shared/ui';
import { formatPercent, pluralize } from '../shared/format';

/**
 * Patterns from the player's own logs: when drills and ranked sets were
 * logged, and whether practice weeks line up with more or fewer ranked sets.
 * Both are shown as patterns in the log, never as proof of cause.
 */
export function PatternsCard() {
  const { state } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const buckets = useMemo(() => timeOfDayPatterns(state), [state]);
  const hint = useMemo(() => practiceOutcomeHint(state, now), [state, now]);
  const totalDrills = buckets.reduce((sum, b) => sum + b.drills, 0);
  const totalSets = buckets.reduce((sum, b) => sum + b.rankedSets, 0);

  return (
    <FoldCard
      className="span-12"
      eyebrow="Habits · from your own logs"
      title="Patterns in your log"
      summary="When you practise, and how practice weeks line up with ranked sets."
    >
      {totalDrills === 0 && totalSets === 0 ? (
        <EmptyState title="Nothing to compare yet">
          Log a few drill blocks and ranked sets and Forge will show when you practise and how practice weeks line up with ranked sets. It only
          reads the entries you logged — it never watches the game.
        </EmptyState>
      ) : (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Time of day</th>
                  <th>Hours</th>
                  <th>Drills</th>
                  <th>Ranked sets</th>
                  <th>Win rate</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((b) => (
                  <tr key={b.id}>
                    <td>{b.label}</td>
                    <td className="mono">{b.hours}</td>
                    <td className="mono">{b.drills}</td>
                    <td className="mono">{b.rankedSets}</td>
                    <td className="mono">{b.rankedSets > 0 ? formatPercent(b.winRate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            Grouped by the local clock time on this device, from the entries you logged. Self-logged times only — Forge does not know when you were
            online, and a difference between rows is a pattern in your log, not proof that one time of day plays better.
          </p>

          <div style={{ marginTop: 14 }}>
            <div className="label">Practice weeks and ranked sets</div>
            {hint ? (
              <p className="small" style={{ color: 'var(--text-2)', marginTop: 4, marginBottom: 0 }}>
                Across {pluralize(hint.weeksCompared, 'Monday–Sunday week')} of your log, weeks with logged drills averaged{' '}
                <strong>{hint.withPractice.toFixed(1)}</strong> ranked sets, and weeks with ranked sets and no drills averaged{' '}
                <strong>{hint.withoutPractice.toFixed(1)}</strong> ({pluralize(hint.practiceWeeks, 'week')} against {pluralize(hint.otherWeeks, 'week')}). That
                is a hint from your own log, not evidence of cause.
              </p>
            ) : (
              <p className="small muted" style={{ marginTop: 4, marginBottom: 0 }}>
                Once there are at least two weeks with logged drills and two weeks with ranked sets only, this compares how many sets were logged in each.
                Right now there is not enough in the log to compare.
              </p>
            )}
          </div>
        </>
      )}
    </FoldCard>
  );
}
