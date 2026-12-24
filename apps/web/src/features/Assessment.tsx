import { useState } from 'react';
import {
  ASSESSMENT_ITEMS,
  ASSESSMENT_SCALE,
  DIMENSIONS,
  DIMENSION_BLURB,
  DIMENSION_LABELS,
  checkAssessmentDraft,
  type AssessmentAnswers,
} from '@sage-forge/core';
import { useForge } from '../state/store';
import { Button } from '../shared/ui';

/**
 * The guided check-in: 12 self-report statements, two per dimension.
 * Answers are stored as "reported" evidence — the coach labels them that way.
 */
export function AssessmentForm({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const { saveAssessment } = useForge();
  const [answers, setAnswers] = useState<AssessmentAnswers>({});
  const [showMissing, setShowMissing] = useState(false);
  const check = checkAssessmentDraft(answers);

  const answer = (id: string, value: number) => setAnswers((a) => ({ ...a, [id]: value }));

  const submit = () => {
    if (!check.complete) {
      setShowMissing(true);
      return;
    }
    saveAssessment(answers);
    onDone();
  };

  return (
    <div className="stack">
      <p className="muted">
        Rate each statement 1–5. Answer for the player you are this week, not the player you want to be. This is self-report: Forge labels it that way
        wherever it uses it.
      </p>
      {DIMENSIONS.map((dimension) => (
        <fieldset key={dimension} style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius-m)', padding: '14px 16px', margin: 0 }}>
          <legend className="eyebrow" style={{ padding: '0 6px' }}>
            {DIMENSION_LABELS[dimension]}
          </legend>
          <p className="small muted" style={{ marginBottom: 10 }}>
            {DIMENSION_BLURB[dimension]}
          </p>
          <div className="stack">
            {ASSESSMENT_ITEMS.filter((item) => item.dimension === dimension).map((item) => {
              const missing = showMissing && !check.complete && answers[item.id] === undefined;
              const groupId = `assess-${item.id}`;
              return (
                <div key={item.id}>
                  <div id={groupId} style={{ marginBottom: 6, color: 'var(--text-2)' }}>
                    {item.prompt}
                  </div>
                  <div className="quality" role="group" aria-labelledby={groupId}>
                    {ASSESSMENT_SCALE.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        aria-pressed={answers[item.id] === s.value}
                        aria-label={`${s.value} — ${s.label}`}
                        title={s.label}
                        onClick={() => answer(item.id, s.value)}
                      >
                        {s.value}
                      </button>
                    ))}
                    <span className="small muted" style={{ alignSelf: 'center', marginLeft: 4 }}>
                      {answers[item.id] === undefined ? 'Not yet · Rarely · Sometimes · Usually · Almost always' : ASSESSMENT_SCALE.find((s) => s.value === answers[item.id])?.label}
                    </span>
                  </div>
                  {missing && (
                    <div className="error-text" role="alert">
                      Pick a number for this statement.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="row-between">
        <span className="small muted" aria-live="polite">
          {check.complete ? 'All 12 answered. Ready when you are.' : `${12 - check.missing.length} of 12 answered.`}
        </span>
        <div className="row">
          {onCancel && (
            <Button variant="quiet" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button variant="primary" onClick={submit} disabled={!check.complete && showMissing}>
            Save check-in
          </Button>
        </div>
      </div>
    </div>
  );
}
