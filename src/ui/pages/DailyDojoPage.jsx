// SAGE FORGE — Daily Dojo (R4): deterministic warmup + boss trial, honest
// quiz mini-games, pre-queue readiness, and the 60-second tilt reset.
import React, { useMemo, useState } from "react";
import {
  loadGamificationState, saveGamificationState, awardPractice, bumpCounter,
  buildDailyDojo, buildQuiz, scoreQuiz, startTiltReset, completeTiltReset,
  gamificationSummary, medalForScore, TITLES,
} from "../../gamification.js";
import { loadPlayerModel, setReadiness, flagTilt, READINESS_LEVELS } from "../../player-model.js";
import { openStaticView, openR4Workspace } from "../bridge.js";

function Quiz({ kind, title, onComplete }) {
  const [item, setItem] = useState(() => buildQuiz(kind));
  const [chosen, setChosen] = useState(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [result, setResult] = useState(null);

  const answer = (index) => {
    if (chosen !== null) return;
    setChosen(index);
    const state = loadGamificationState();
    const scored = scoreQuiz(state, item, index, (Date.now() - startedAt) / 1000);
    saveGamificationState(scored.state);
    setResult(scored);
    onComplete?.(scored.correct);
  };

  const next = () => { setItem(buildQuiz(kind)); setChosen(null); setResult(null); setStartedAt(Date.now()); };

  return (
    <div className="fui-entry">
      <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
        <strong>{title}</strong>
        <span className="fui-shotclock">{chosen === null ? "⏱" : result?.correct ? "+XP" : "×"}</span>
      </div>
      <p className="fui-note">{item.scenario ?? item.question}</p>
      {item.options.map((option, index) => (
        <button
          key={option} type="button"
          className={`fui-quiz-option${chosen === null ? "" : index === item.correctIndex ? " correct" : chosen === index ? " wrong" : ""}`}
          onClick={() => answer(index)}
        >
          {option}
        </button>
      ))}
      {chosen !== null && (
        <div>
          <p className="fui-note"><strong>{result?.correct ? "Correct." : "Not this time."}</strong> {item.explain}</p>
          <p className="fui-prov">provenance: {item.provenance}</p>
          <button type="button" className="fui-btn" onClick={next}>Next question</button>
        </div>
      )}
    </div>
  );
}

export default function DailyDojoPage() {
  const [model, setModel] = useState(() => loadPlayerModel());
  const [gamification, setGamification] = useState(() => loadGamificationState());
  const [stageDone, setStageDone] = useState({});
  const [tilt, setTilt] = useState(null);
  const [tiltSecondsLeft, setTiltSecondsLeft] = useState(0);

  const dojo = useMemo(() => buildDailyDojo(model), [model]);
  const summary = useMemo(() => gamificationSummary(gamification), [gamification]);

  const completeStage = (stage) => {
    setStageDone((done) => ({ ...done, [stage.id]: true }));
    const result = awardPractice(gamification, stage.kind === "quiz" ? "quiz" : "simulator-challenge", { detail: stage.id });
    saveGamificationState(result.state);
    setGamification(result.state);
    if (stage.kind !== "quiz") {
      openR4Workspace(stage.view === "simulator" ? "forge-arena" : "weapon-lab");
    } else {
      openStaticView("watch");
    }
  };

  const beginTilt = () => {
    const protocol = startTiltReset(gamification, "manual-trigger");
    setTilt(protocol);
    setTiltSecondsLeft(protocol.totalSeconds);
    const timer = setInterval(() => {
      setTiltSecondsLeft((seconds) => {
        if (seconds <= 1) { clearInterval(timer); return 0; }
        return seconds - 1;
      });
    }, 1000);
  };

  const finishTilt = () => {
    const result = completeTiltReset(gamification);
    saveGamificationState(result.state);
    setGamification(result.state);
    setTilt(null);
    setModel(flagTilt(model, "manual-reset"));
    savePlayerModel(flagTilt(model, "manual-reset"));
  };

  const setReadinessLevel = (level) => {
    const next = setReadiness(model, level, "");
    savePlayerModel(next);
    setModel(next);
  };

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">DAILY DOJO · {dojo.day}</div>
        <h3>Boss trial: {dojo.boss.name} <span className="fui-badge fui-badge-gold">{dojo.boss.difficulty}</span></h3>
        <p className="fui-note">{dojo.note}</p>
        <div className="fui-entry-meta" style={{ marginTop: 10 }}>
          <span className="fui-badge fui-badge-cyan">Level {summary.level} · {summary.levelName}</span>
          <span className="fui-badge">{summary.xp} XP</span>
          <span className="fui-badge">{summary.streakDays}-day streak</span>
          {summary.titles.map((title) => <span key={title} className="fui-badge fui-badge-gold">{title}</span>)}
        </div>
        {dojo.stages.map((stage) => (
          <div key={stage.id} className={`fui-dojo-stage${stageDone[stage.id] ? " done" : ""}`}>
            <div style={{ flex: 1 }}>
              <strong>{stage.title}</strong>
              <div className="fui-note">{stage.minutes} min · {stage.kind}{stage.kind === "simulator-challenge" ? ` · ${stage.ref}` : ""}</div>
            </div>
            <button type="button" className="fui-btn fui-btn-primary" onClick={() => completeStage(stage)}>
              {stageDone[stage.id] ? "Re-run" : "Start stage"}
            </button>
          </div>
        ))}
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">READ THE REPLAY / PRO IQ MINI-GAMES</div>
        <h3>Shot-clock quizzes built from honest data</h3>
        <Quiz kind="guess-the-punish" title="Guess the Punish — dodge-read quiz" />
        <Quiz kind="spot-the-habit" title="Spot the Habit — replay detective" />
        <Quiz kind="stage-strike-speedrun" title="Stage-Strike Speedrun" />
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">PRE-QUEUE WARMUP &amp; POST-MATCH TILT GUARD</div>
        <h3>Ready for ranked?</h3>
        <p className="fui-note">Set your readiness honestly — the adaptive coach scales intensity: tilted/tired → low-stress movement blocks; fresh → full intensity.</p>
        <div className="fui-entry-meta">
          {READINESS_LEVELS.map((level) => (
            <button
              key={level} type="button"
              className={`fui-btn${model.readiness.level === level ? " fui-btn-primary" : ""}`}
              onClick={() => setReadinessLevel(level)}
            >{level}</button>
          ))}
        </div>
        <div style={{ marginTop: 14 }}>
          {tilt ? (
            <div className="fui-entry">
              <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
                <strong>60-second tactical reset</strong>
                <span className="fui-shotclock">{tiltSecondsLeft}s</span>
              </div>
              {tilt.steps.map((step) => (
                <p key={step.id} className="fui-note"><strong>{step.seconds}s:</strong> {step.instruction}</p>
              ))}
              <button type="button" className="fui-btn fui-btn-primary" disabled={tiltSecondsLeft > 0} onClick={finishTilt}>
                Log the reset
              </button>
            </div>
          ) : (
            <button type="button" className="fui-btn fui-btn-gold" onClick={beginTilt}>Start tilt reset protocol</button>
          )}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">TACTICAL TITLES</div>
        <div className="fui-entry-meta">
          {TITLES.map((title) => (
            <span key={title.id} className={`fui-badge${summary.titles.includes(title.label) ? " fui-badge-gold" : ""}`} title={title.requirement}>
              {title.label}
            </span>
          ))}
        </div>
        <p className="fui-note" style={{ marginTop: 8 }}>{summary.honestyNote}</p>
      </div>
    </div>
  );
}
