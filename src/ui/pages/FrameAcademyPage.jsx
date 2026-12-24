// SAGE FORGE — Frame Academy page (R4 tab 16, v9.3.0).
// ForgeGlossary (sourced concept education), the frame-time lab (frames ↔
// milliseconds at the stated rates), a frame-advantage calculator over
// user-supplied numbers, the synthetic timing demo (permanently labelled),
// and deterministic knowledge checks with retention tracking.
import React, { useMemo, useState } from "react";
import {
  getGlossary, framesToMs, msToFrames, frameAdvantage, syntheticTimingDemo,
  SYNTHETIC_DEMO_LABEL, buildQuiz, validateQuizRecord, retentionView,
  FRAME_ACADEMY_PATCH_CONTEXT, REFRESH_PRESETS,
} from "../../frame-academy.js";

const QUIZ_STORE = "forge.frame-quiz-records.v1";

function loadRecords() {
  try {
    const raw = localStorage.getItem(QUIZ_STORE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export default function FrameAcademyPage() {
  const glossary = useMemo(() => getGlossary(), []);
  const [termFilter, setTermFilter] = useState("");
  const [fps, setFps] = useState(60);
  const [frames, setFrames] = useState("10");
  const [advantage, setAdvantage] = useState({ attackerStartup: "7", attackerRecovery: "17", defenderHitstun: "30", provenance: "Training-Mode observation, checked today" });
  const [advantageOut, setAdvantageOut] = useState(null);
  const [demo, setDemo] = useState({ attackStartupFrames: "12", dodgeInvulnFrames: "6" });
  const [demoOut, setDemoOut] = useState(null);
  const [records, setRecords] = useState(loadRecords);
  const [quiz, setQuiz] = useState(() => buildQuiz({ count: 4, seed: 20261124 }));
  const [message, setMessage] = useState(null);

  const terms = glossary.terms.filter((entry) => entry.term.toLowerCase().includes(termFilter.toLowerCase()));
  const retention = retentionView(records);

  const persist = (next) => {
    setRecords(next);
    try { localStorage.setItem(QUIZ_STORE, JSON.stringify(next.slice(-100))); } catch { /* storage full: keep session view */ }
  };

  const computeAdvantage = () => {
    try {
      setAdvantageOut(frameAdvantage({
        attackerStartup: Number(advantage.attackerStartup),
        attackerRecovery: Number(advantage.attackerRecovery),
        defenderHitstun: Number(advantage.defenderHitstun),
        provenance: advantage.provenance,
      }));
      setMessage(null);
    } catch (error) { setAdvantageOut(null); setMessage(`Calculator: ${error.message}`); }
  };

  const computeDemo = () => {
    try {
      setDemoOut(syntheticTimingDemo({ attackStartupFrames: Number(demo.attackStartupFrames), dodgeInvulnFrames: Number(demo.dodgeInvulnFrames) }));
      setMessage(null);
    } catch (error) { setDemoOut(null); setMessage(`Demo: ${error.message}`); }
  };

  const answer = (question, choice) => {
    const record = validateQuizRecord({ term: question.term, correct: choice === question.answer, answeredAt: new Date().toISOString() });
    if (!record.ok) return;
    persist([...records, record.value]);
    setMessage(`${question.term}: ${choice === question.answer ? "correct" : `the answer is "${question.answer}"`}. ${question.explanation}`);
  };

  const convert = Number(frames);

  return (
    <div className="fui-page">
      <p className="fui-note">
        Forge Game Systems Academy: sourced concept education, frame-time arithmetic and
        synthetic timing demonstrations. {FRAME_ACADEMY_PATCH_CONTEXT}. Forge records no
        per-move frame data — specific timings are verified in Training Mode.
      </p>

      <div className="fui-card">
        <div className="fui-eyebrow">FRAME-TIME LAB — REAL ARITHMETIC</div>
        <div className="fui-entry-meta">
          <select aria-label="Rate" value={fps} onChange={(event) => setFps(Number(event.target.value))}>
            {REFRESH_PRESETS.map((preset) => <option key={preset.fps} value={preset.fps}>{preset.label}</option>)}
          </select>
          <input aria-label="Frames" value={frames} onChange={(event) => setFrames(event.target.value)} style={{ maxWidth: 110 }} />
          <span className="fui-badge fui-badge-cyan">
            {Number.isFinite(convert) && convert >= 0
              ? `${convert}f = ${framesToMs(convert, fps)} ms at ${fps} FPS · ${(1000 / fps).toFixed(2)} ms/frame`
              : "enter a frame count"}
          </span>
        </div>
        <p className="fui-note">At 60 FPS one frame lasts about 16.67 ms; at 120 FPS about 8.33 ms. Render rate and simulation rate are related but not automatically the same — that distinction is part of the curriculum.</p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">FRAME ADVANTAGE CALCULATOR — OVER NUMBERS YOU SUPPLY</div>
        <p className="fui-note">Forge does not look up move data. You supply startup/recovery/hitstun numbers and their provenance; Forge computes the arithmetic and labels it.</p>
        <div className="fui-entry-meta">
          <input aria-label="Attack startup" value={advantage.attackerStartup} onChange={(e) => setAdvantage({ ...advantage, attackerStartup: e.target.value })} style={{ maxWidth: 90 }} />
          <input aria-label="Attack recovery" value={advantage.attackerRecovery} onChange={(e) => setAdvantage({ ...advantage, attackerRecovery: e.target.value })} style={{ maxWidth: 90 }} />
          <input aria-label="Defender hitstun" value={advantage.defenderHitstun} onChange={(e) => setAdvantage({ ...advantage, defenderHitstun: e.target.value })} style={{ maxWidth: 90 }} />
          <input aria-label="Provenance" value={advantage.provenance} onChange={(e) => setAdvantage({ ...advantage, provenance: e.target.value })} style={{ maxWidth: 240 }} />
          <button type="button" className="fui-btn fui-btn-primary" onClick={computeAdvantage}>Compute</button>
        </div>
        {advantageOut && (
          <p className="fui-note">
            <span className="fui-badge fui-badge-cyan">{advantageOut.advantageFrames >= 0 ? `+${advantageOut.advantageFrames}` : advantageOut.advantageFrames} frames</span>
            {" "}{advantageOut.band} · {advantageOut.ms} ms at 60 Hz · {advantageOut.label}
          </p>
        )}
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">SYNTHETIC TIMING DEMO — {SYNTHETIC_DEMO_LABEL.toUpperCase()}</div>
        <div className="fui-entry-meta">
          <input aria-label="Attack startup frames" value={demo.attackStartupFrames} onChange={(e) => setDemo({ ...demo, attackStartupFrames: e.target.value })} style={{ maxWidth: 130 }} />
          <input aria-label="Dodge invulnerability frames" value={demo.dodgeInvulnFrames} onChange={(e) => setDemo({ ...demo, dodgeInvulnFrames: e.target.value })} style={{ maxWidth: 130 }} />
          <button type="button" className="fui-btn fui-btn-primary" onClick={computeDemo}>Run demo</button>
        </div>
        {demoOut && (
          <p className="fui-note"><span className="fui-badge fui-badge-gold">SYNTHETIC</span> {demoOut.verdict} {demoOut.note}</p>
        )}
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">KNOWLEDGE CHECKS — {records.length} RECORDED ANSWERS</div>
        {quiz.questions.map((question) => (
          <div key={question.term} className="fui-entry">
            <strong>{question.question}</strong>
            <div className="fui-entry-meta">
              {question.options.map((option) => (
                <button key={option} type="button" className="fui-btn fui-btn-quiet" onClick={() => answer(question, option)}>{option}</button>
              ))}
            </div>
          </div>
        ))}
        <div className="fui-entry-meta">
          <button type="button" className="fui-btn" onClick={() => setQuiz(buildQuiz({ count: 4, seed: Date.now() % 100000 }))}>New round</button>
        </div>
        {message && <p className="fui-note">{message}</p>}
        {retention.length > 0 && (
          <>
            <div className="fui-eyebrow" style={{ marginTop: 10 }}>RETENTION VIEW (TWO CONSECUTIVE MISSES FLAG REVIEW)</div>
            {retention.slice(0, 6).map((row) => (
              <p key={row.term} className="fui-note">
                <span className={row.needsReview ? "fui-badge fui-badge-gold" : "fui-badge fui-badge-emerald"}>{row.needsReview ? "REVIEW" : "OK"}</span>
                {" "}{row.term} · {row.attempts} attempts · {row.totalMisses} misses
              </p>
            ))}
          </>
        )}
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">FORGEGLOSSARY — {glossary.terms.length} SOURCED TERMS</div>
        <input aria-label="Filter terms" placeholder="Filter terms…" value={termFilter} onChange={(event) => setTermFilter(event.target.value)} style={{ maxWidth: 220 }} />
        {terms.map((entry) => (
          <div key={entry.term} className="fui-entry">
            <strong>{entry.term}</strong>
            <p className="fui-note">{entry.simple}</p>
            <p className="fui-note"><em>{entry.advanced}</em></p>
            <p className="fui-note">
              related: {entry.related.join(", ")} · source: {entry.source} · checked {entry.checked}
            </p>
          </div>
        ))}
        <p className="fui-note">{glossary.note}</p>
      </div>
    </div>
  );
}
