// SAGE FORGE — Workout Builder (R4): custom drill playlists + portable
// forge.drillpack.v1 export/import (strict schema, zero executable code).
import React, { useEffect, useRef, useState } from "react";
import {
  loadWorkouts, saveWorkouts, exportDrillPack, importDrillPack, starterWorkouts,
  totalWorkoutSeconds, WEAPON_LAB_DRILLS,
} from "../../workout-builder.js";
import { awardPractice } from "../../gamification.js";
import { loadGamificationState, saveGamificationState } from "../../gamification.js";
import { recordPractice, loadPlayerModel, savePlayerModel } from "../../player-model.js";
import { openR4Workspace, openStaticView } from "../bridge.js";

const inputStyle = { background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "7px 10px", color: "var(--fui-text)", fontFamily: "inherit" };

function RunMode({ workout, onExit }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(workout.steps[0]?.seconds ?? 30);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    setSecondsLeft(workout.steps[stepIndex]?.seconds ?? 30);
    setRunning(true);
  }, [stepIndex, workout]);

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [running, stepIndex]);

  const step = workout.steps[stepIndex];

  const advance = () => {
    if (stepIndex + 1 < workout.steps.length) {
      setStepIndex(stepIndex + 1);
    } else {
      const result = awardPractice(loadGamificationState(), "drill-session", { detail: workout.id });
      saveGamificationState(result.state);
      savePlayerModel(recordPractice(loadPlayerModel(), { kind: "foundation", ref: workout.id, label: workout.name }));
      onExit();
    }
  };

  return (
    <div className="fui-card">
      <div className="fui-eyebrow">RUNNING · {workout.name}</div>
      <h3>{step.title}</h3>
      <p className="fui-note">{step.detail}</p>
      <div className="fui-shotclock" style={{ fontSize: 42 }}>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}</div>
      <div className="fui-entry-meta">
        {step.kind === "weapon-lab" && <button type="button" className="fui-btn fui-btn-primary" onClick={() => openR4Workspace("weapon-lab")}>Open Weapon Lab drill</button>}
        {step.kind === "simulator-challenge" && <button type="button" className="fui-btn fui-btn-primary" onClick={() => openStaticView("simulator")}>Open the Simulator</button>}
        {step.kind === "replay-review" && <button type="button" className="fui-btn fui-btn-primary" onClick={() => openStaticView("watch")}>Open Replay Studio</button>}
        <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setRunning((value) => !value)}>{running ? "Pause" : "Resume"}</button>
        <button type="button" className="fui-btn fui-btn-gold" onClick={advance}>{stepIndex + 1 < workout.steps.length ? "Next step →" : "Complete workout ✓"}</button>
        <button type="button" className="fui-btn" onClick={onExit}>Exit run</button>
      </div>
      <p className="fui-note">Step {stepIndex + 1} of {workout.steps.length} · completion logs to the Progress Centre with an honest checklist confirmation.</p>
    </div>
  );
}

export default function WorkoutBuilderPage() {
  const [workouts, setWorkouts] = useState(() => loadWorkouts());
  const [running, setRunning] = useState(null);
  const [importMessage, setImportMessage] = useState(null);
  const fileRef = useRef(null);

  const downloadPack = (workout) => {
    try {
      const pack = exportDrillPack(workout);
      const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `forge-drillpack-${workout.id}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setImportMessage(`Export refused: ${error.message}`);
    }
  };

  const importPack = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const result = importDrillPack(payload);
      if (!result.ok) {
        setImportMessage(`Import rejected (fail-closed): ${result.errors.join("; ")}`);
        return;
      }
      const next = [...workouts, result.value];
      const saved = saveWorkouts(next);
      setWorkouts(loadWorkouts());
      setImportMessage(`Imported "${result.value.name}" (${saved.saved} workout(s) stored; ${saved.rejected.length} rejected).`);
    } catch (error) {
      setImportMessage(`Import failed: ${error.message}`);
    }
  };

  if (running) return <div className="fui-page"><RunMode workout={running} onExit={() => setRunning(null)} /></div>;

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">CUSTOM DRILL &amp; COMBO WORKOUT BUILDER</div>
        <h3>Training playlists ({workouts.length} stored)</h3>
        <p className="fui-note">
          Chain Weapon Lab drills, Simulator challenges, quizzes and replay-review tasks with rest timers, rep targets
          and timing thresholds. Starter playlists ship authored; imported packs validate fail-closed with zero executable code.
        </p>
        {workouts.map((workout) => (
          <div key={workout.id} className="fui-entry">
            <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
              <span><strong>{workout.name}</strong> <span className="fui-badge">{workout.steps.length} steps · {Math.round(totalWorkoutSeconds(workout) / 60)} min</span></span>
              <span className="fui-entry-meta">
                <button type="button" className="fui-btn fui-btn-primary" onClick={() => setRunning(workout)}>Run</button>
                <button type="button" className="fui-btn" onClick={() => downloadPack(workout)}>Export pack</button>
                <button type="button" className="fui-btn fui-btn-quiet" onClick={() => { const next = workouts.filter((w) => w.id !== workout.id); saveWorkouts(next); setWorkouts(next); }}>Remove</button>
              </span>
            </div>
            <p className="fui-note">{workout.focusStatement}</p>
            {workout.steps.map((step) => (
              <p key={step.id} className="fui-note">▸ {step.title} — {step.seconds}s{step.targetReps ? ` · ${step.targetReps} reps` : ""}{step.timingThresholdPct ? ` · ${step.timingThresholdPct}% threshold` : ""}</p>
            ))}
          </div>
        ))}
        <div className="fui-entry-meta" style={{ marginTop: 10 }}>
          <button type="button" className="fui-btn" onClick={() => { const next = [...workouts, ...starterWorkouts().filter((s) => !workouts.some((w) => w.id === s.id))]; saveWorkouts(next); setWorkouts(loadWorkouts()); }}>Restore starter playlists</button>
          <label className="fui-btn">Import drill pack<input ref={fileRef} type="file" accept=".json" onChange={importPack} style={{ display: "none" }} /></label>
        </div>
        {importMessage && <p className="fui-note" style={{ marginTop: 8 }}>{importMessage}</p>}
        <div className="fui-entry" style={{ marginTop: 12 }}>
          <strong>Available Weapon Lab drill refs</strong>
          {WEAPON_LAB_DRILLS.map((drill) => <p key={drill.ref} className="fui-note"><code>{drill.ref}</code> — {drill.label}</p>)}
        </div>
      </div>
    </div>
  );
}
