// SAGE FORGE v15.0.0 — Dodge Intelligence page (R4 layer).
// Nine panels over the pure engines: Live Dodge Monitor, Opponent Dodge
// Profile, Hard Read Coach, Soft Read Coach, Dodge Reaction Lab, Dodge
// Prediction Lab, Dodge Execution Lab, Input Accuracy Lab and the Personal
// Defensive Profile. Every number shown is computed from ingested evidence
// in this session — nothing decorative, nothing invented.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createDodgeRecognitionEngine, createOpponentDodgeProfileService,
  DODGE_CLASSIFICATIONS, DODGE_CONTEXTS, attachOpponentRelative, correctRecognitionEvent,
} from "../../dodge-intelligence.js";
import { createHardReadCoach, createSoftReadCoach, normalizeAttackDescriptor } from "../../dodge-reads.js";
import {
  createDodgeReactionLab, createDodgePredictionLab,
  EXECUTION_DRILLS, gradeExecutionAttempt, createPersonalDefensiveProfile,
} from "../../dodge-labs.js";
import { createInputAccuracyEngine, classifyMisinput, DIAGNOSIS_CODES } from "../../input-accuracy.js";
import { createDodgeCoachLimiter, buildDodgeCoachCard, buildPostMatchDodgeDigest, DODGE_CARD_KINDS } from "../../dodge-coaching.js";
import { recognizeDodgeFromFrameSequence, createFrameObservation } from "../../dodge-intelligence.js";

const inputStyle = { background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "7px 10px", color: "var(--fui-text)", fontFamily: "inherit" };

/* A deterministic sample stream (labelled as synthetic) so the monitor and
   labs are drivable before the first real capture session exists. */
const SYNTHETIC_SAMPLES = [
  [1000, 0x0100], [1120, 0x0000],
  [4000, 0x0100 | 0x0008], [4100, 0x0000],
  [7000, 0x0080], [7060, 0x0000], [7300, 0x0100 | 0x0004], [7420, 0x0000],
  [11000, 0x0100 | 0x0004 | 0x0008], [11100, 0x0000],
  [14000, 0x0100 | 0x0010 | 0x0008], [14100, 0x0000],
  [18000, 0x0100 | 0x0001], [18100, 0x0000],
];

export default function DodgeIntelligencePage() {
  const [events, setEvents] = useState([]);
  const handleIngest = useCallback((all) => {
    profileService.replaceEvents(all, {});
  }, []);
  return (
    <div className="fui-page">
      <LiveDodgeMonitor events={events} setEvents={setEvents} onEvents={handleIngest} />
      <OpponentProfilePanel />
      <HardReadPanel events={events} />
      <SoftReadPanel />
      <ReactionLabPanel events={events} />
      <PredictionLabPanel events={events} />
      <ExecutionLabPanel events={events} />
      <InputAccuracyPanel />
      <PersonalDefensivePanel events={events} />
      <CoachCardsPanel />
    </div>
  );
}

/* ---------------- shared session store (module-level singletons) ---------------- */

const monitorEngine = createDodgeRecognitionEngine({ sessionId: "dodge-page" });
const profileService = createOpponentDodgeProfileService({ opponentId: "opponent" });
const hardCoach = createHardReadCoach({});
const softCoach = createSoftReadCoach({});
const reactionLab = createDodgeReactionLab({});
const predictionLab = createDodgePredictionLab({});
const defensiveProfile = createPersonalDefensiveProfile({ playerId: "player" });

/* ---------------------------- 1 · Live Dodge Monitor ---------------------------- */

function LiveDodgeMonitor({ events, setEvents, onEvents }) {
  const [summary, setSummary] = useState(null);
  const [sourceNote, setSourceNote] = useState("No samples ingested yet this session.");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState("");
  const [pasteError, setPasteError] = useState(null);

  const ingest = useCallback((samples, note) => {
    for (const sample of samples) monitorEngine.processInputSample(sample);
    monitorEngine.finalize();
    const all = monitorEngine.events();
    setEvents(all);
    setSummary(monitorEngine.summary());
    setSourceNote(note);
    if (onEvents) onEvents(all);
  }, [setEvents, onEvents]);

  const runSynthetic = () => {
    ingest(
      SYNTHETIC_SAMPLES.map(([timestampMs, state]) => ({ timestampMs, state })),
      "Synthetic labelled sample stream (deterministic fixture — used to drive the labs; never claimed as real capture).",
    );
  };

  const runFrames = () => {
    // Frame-tier demonstration: a synthetic left-drift energy burst sequence.
    const frames = [];
    const rightHeavy = [0.05, 0.2, 0.6, 0.05, 0.2, 0.6, 0.05, 0.2, 0.6];
    const leftHeavy = [0.6, 0.2, 0.05, 0.6, 0.2, 0.05, 0.6, 0.2, 0.05];
    for (let i = 0; i < 8; i++) {
      const cells = i < 5 ? (i < 2 ? rightHeavy : leftHeavy) : new Array(9).fill(0);
      frames.push(createFrameObservation(60000 + i * 33, cells));
    }
    const frameEvents = recognizeDodgeFromFrameSequence(frames, { sessionId: "dodge-page-frame" });
    const merged = [...monitorEngine.events(), ...frameEvents];
    setEvents(merged);
    if (onEvents) onEvents(merged);
    setSourceNote("Frame-tier demo burst added (synthetic motion energy — a capture-session sequence would feed the same detector).");
  };

  const applyPaste = () => {
    setPasteError(null);
    try {
      const parsed = JSON.parse(pasteValue);
      const rows = Array.isArray(parsed) ? parsed : parsed.samples;
      if (!Array.isArray(rows) || !rows.length) throw new Error("Provide an array of {timestampMs, state} rows (the Replay Studio's input export shape).");
      const clean = rows
        .filter((row) => Number.isFinite(row?.timestampMs) && Number.isFinite(row?.state))
        .sort((a, b) => a.timestampMs - b.timestampMs)
        .map((row) => ({ timestampMs: row.timestampMs, state: row.state }));
      if (!clean.length) throw new Error("No rows carried both timestampMs and state — nothing ingested.");
      ingest(clean, `Pasted input samples (${clean.length} rows) — input-derived recognition only.`);
      setPasteOpen(false);
      setPasteValue("");
    } catch (error) {
      setPasteError(String(error.message));
    }
  };

  const exportJson = () => {
    const payload = JSON.stringify({ schema: "forge.dodge-events.v1", events }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `dodge-events-${Date.now()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fui-card" id="dodge-monitor-panel">
      <div className="fui-eyebrow">LIVE DODGE MONITOR</div>
      <h3>Recognise, classify and question every dodge</h3>
      <p className="fui-note">
        Two evidence tiers, kept apart: INPUT-DERIVED (dodge-button presses + held movement keys from replay/capture input states)
        and FRAME-EVIDENCE (motion-energy bursts over capture sequences). Ambiguous windows stay <strong>unknown</strong> — the
        monitor never invents a dodge. Opponent-relative direction needs your annotation; ground/air state needs frame evidence or your confirmation.
      </p>
      <div className="fui-entry-meta">
        <button type="button" className="fui-btn fui-btn-primary" onClick={runSynthetic}>Run labelled sample stream</button>
        <button type="button" className="fui-btn" onClick={runFrames}>Add frame-tier burst</button>
        <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setPasteOpen((value) => !value)}>{pasteOpen ? "Close paste" : "Paste input samples"}</button>
        {events.length > 0 && <button type="button" className="fui-btn fui-btn-quiet" onClick={exportJson}>Export events JSON</button>}
      </div>
      {pasteOpen && (
        <div className="fui-entry">
          <textarea rows={5} style={{ ...inputStyle, width: "100%" }} placeholder='[{"timestampMs":1000,"state":256}, {"timestampMs":1120,"state":0}]' value={pasteValue} onChange={(event) => setPasteValue(event.target.value)} />
          <div className="fui-entry-meta">
            <button type="button" className="fui-btn" onClick={applyPaste}>Ingest samples</button>
            {pasteError && <span className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{pasteError}</span>}
          </div>
        </div>
      )}
      <p className="fui-note">{sourceNote}</p>
      {summary && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge fui-badge-emerald">{summary.totalEvents} events</span>
            <span className="fui-badge">{summary.counts["spot-dodge"]} spot</span>
            <span className="fui-badge">{summary.counts["grounded-directional-dodge"]} directional</span>
            <span className="fui-badge">{summary.counts["dodge-up"] + summary.counts["dodge-down"] + summary.counts["dodge-diagonal"]} vertical/diagonal</span>
            <span className="fui-badge">{summary.counts["chase-dodge"]} chase</span>
            <span className="fui-badge" style={summary.unknownRate > 0 ? { color: "var(--fui-accent-gold)" } : undefined}>{summary.counts.unknown} unknown ({Math.round(summary.unknownRate * 100)}%)</span>
          </div>
          <p className="fui-note">{summary.boundaryNote}</p>
        </div>
      )}
      {events.map((event) => (
        <div key={event.eventId} className="fui-entry">
          <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
            <span><strong>{event.classification}</strong> <span className="fui-badge">{event.evidenceTier}</span> <span className="fui-badge">{event.verificationState}</span></span>
            <span className="fui-note">t {event.timestampMs} ms · conf {event.confidence}{event.worldRelative ? ` · ${event.worldRelative}` : ""}{event.opponentRelative ? ` · opp ${event.opponentRelative}` : ""}</span>
          </div>
          <p className="fui-note">{event.notes}</p>
          {!event.opponentRelative && ["grounded-directional-dodge", "dodge-diagonal", "chase-dodge"].includes(event.classification) && (
            <div className="fui-entry-meta">
              <button type="button" className="fui-btn fui-btn-quiet" onClick={() => {
                const annotated = attachOpponentRelative(event, "toward");
                const next = events.map((row) => (row.eventId === event.eventId ? annotated : row));
                setEvents(next);
                if (onEvents) onEvents(next);
              }}>Annotate: toward opponent</button>
              <button type="button" className="fui-btn fui-btn-quiet" onClick={() => {
                const annotated = attachOpponentRelative(event, "away");
                const next = events.map((row) => (row.eventId === event.eventId ? annotated : row));
                setEvents(next);
                if (onEvents) onEvents(next);
              }}>Annotate: away</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* -------------------------- 2 · Opponent Dodge Profile -------------------------- */

function OpponentProfilePanel() {
  const [context, setContext] = useState("general");
  const [tick, setTick] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [correction, setCorrection] = useState({ eventId: "", reason: "" });
  const [correctionNote, setCorrectionNote] = useState(null);

  const prediction = profileService.predict(context, nowMs);
  const profile = profileService.profile(context, nowMs);

  return (
    <div className="fui-card" id="dodge-profile-panel">
      <div className="fui-eyebrow">OPPONENT DODGE PROFILE</div>
      <h3>Habit evidence by context — never certainty</h3>
      <div className="fui-entry-meta">
        <select style={inputStyle} value={context} onChange={(event) => setContext(event.target.value)}>
          {DODGE_CONTEXTS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
        </select>
        <button type="button" className="fui-btn fui-btn-quiet" onClick={() => { setNowMs(Date.now()); setTick((value) => value + 1); }}>Recompute now (tick {tick})</button>
      </div>
      <div className="fui-entry">
        <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
          <span className="fui-badge fui-badge-emerald">{profile.sampleCount} samples</span>
          <span className="fui-badge">effective n {profile.effectiveSampleSize}</span>
          <span className="fui-badge">{profile.reliability}</span>
          {profile.medianGapMs !== null && <span className="fui-badge">median gap {profile.medianGapMs} ms</span>}
          {profile.correctionsExcluded > 0 && <span className="fui-badge" style={{ color: "var(--fui-accent-gold)" }}>{profile.correctionsExcluded} corrected out</span>}
          {profile.drift && <span className="fui-badge">{profile.drift.changed ? "drift detected" : "drift stable"}</span>}
        </div>
        <p className="fui-note">{profile.methodNote}</p>
      </div>
      <div className="fui-entry">
        <strong>Prediction: {prediction.prediction ?? "no samples"}{prediction.share !== null ? ` (${Math.round(prediction.share * 100)}%)` : ""} · confidence {prediction.confidence}</strong>
        {prediction.alternatives.length > 0 && <p className="fui-note">Alternatives: {prediction.alternatives.map((row) => `${row.classification} ${Math.round(row.share * 100)}%`).join(" · ")}</p>}
        <p className="fui-note">{prediction.disclaimer}</p>
        <p className="fui-note">Evidence: {prediction.evidence.map((row) => `${row.eventId} @ ${row.timestampMs}`).join(", ") || "none yet"}</p>
      </div>
      <div className="fui-entry">
        <strong>Correct a misclassification</strong>
        <div className="fui-entry-meta">
          <input style={inputStyle} placeholder="event id" value={correction.eventId} onChange={(event) => setCorrection((row) => ({ ...row, eventId: event.target.value }))} />
          <input style={{ ...inputStyle, flex: 1 }} placeholder="why it is wrong (min 4 chars)" value={correction.reason} onChange={(event) => setCorrection((row) => ({ ...row, reason: event.target.value }))} />
          <button type="button" className="fui-btn" onClick={() => {
            try {
              profileService.correct(correction.eventId.trim(), correction.reason.trim());
              setCorrectionNote(`Corrected ${correction.eventId} — it now stays in storage, excluded from every statistic.`);
              setCorrection({ eventId: "", reason: "" });
              setNowMs(Date.now());
            } catch (error) {
              setCorrectionNote(String(error.message));
            }
          }}>Apply correction</button>
        </div>
        {correctionNote && <p className="fui-note">{correctionNote}</p>}
      </div>
    </div>
  );
}

/* ----------------------------- 3 · Hard Read Coach ----------------------------- */

function HardReadPanel({ events }) {
  const [predictionClass, setPredictionClass] = useState("grounded-directional-dodge");
  const [attack, setAttack] = useState({ id: "sword-side-light", coverage: "left,right", startup: "", active: "", recovery: "", dataSource: "user-supplied" });
  const [lastRead, setLastRead] = useState(null);
  const [error, setError] = useState(null);
  const [statsTick, setStatsTick] = useState(0);

  const plan = () => {
    setError(null);
    try {
      const descriptor = {
        id: attack.id, coverage: attack.coverage.split(",").map((entry) => entry.trim()).filter(Boolean),
        dataSource: attack.dataSource,
        ...(attack.startup ? { startupFrames: Number(attack.startup) } : {}),
        ...(attack.active ? { activeFrames: Number(attack.active) } : {}),
        ...(attack.recovery ? { recoveryFrames: Number(attack.recovery) } : {}),
      };
      const profilePrediction = profileService.predict("general", Date.now());
      const read = hardCoach.planHardRead({
        prediction: { prediction: predictionClass, worldRelative: null, share: profilePrediction.share, sampleCount: profilePrediction.sampleCount, confidence: profilePrediction.confidence },
        attack: descriptor,
        evidence: events?.slice(0, 6).map((row) => ({ eventId: row.eventId, classification: row.classification, timestampMs: row.timestampMs })) ?? [],
      });
      setLastRead(read);
      setStatsTick((value) => value + 1);
    } catch (planError) {
      setError(String(planError.message));
      setLastRead(null);
    }
  };

  const stats = hardCoach.stats();

  return (
    <div className="fui-card" id="dodge-hard-read-panel">
      <div className="fui-eyebrow">HARD READ COACH</div>
      <h3>Commit to one predicted answer — with the coverage checked first</h3>
      <div className="fui-entry-meta">
        <select style={inputStyle} value={predictionClass} onChange={(event) => setPredictionClass(event.target.value)}>
          {DODGE_CLASSIFICATIONS.filter((entry) => entry !== "none" && entry !== "unknown").map((entry) => <option key={entry} value={entry}>{entry}</option>)}
        </select>
        <input style={inputStyle} placeholder="attack id" value={attack.id} onChange={(event) => setAttack((row) => ({ ...row, id: event.target.value }))} />
        <input style={inputStyle} placeholder="coverage: left,right" value={attack.coverage} onChange={(event) => setAttack((row) => ({ ...row, coverage: event.target.value }))} />
        <input style={inputStyle} placeholder="recovery frames (optional)" value={attack.recovery} onChange={(event) => setAttack((row) => ({ ...row, recovery: event.target.value }))} />
        <button type="button" className="fui-btn fui-btn-primary" onClick={plan}>Plan the read</button>
      </div>
      {error && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{error}</p>}
      {lastRead && (
        <div className="fui-entry">
          <div className="fui-entry-meta"><span className="fui-badge fui-badge-emerald">{lastRead.readId}</span><span>{lastRead.predictedClassification} → {lastRead.attack.id}</span><span className="fui-badge">{lastRead.coverageCheck.reason}</span></div>
          <p className="fui-note">{lastRead.risk.explanation}</p>
          <div className="fui-entry-meta">
            <button type="button" className="fui-btn" onClick={() => { hardCoach.recordHardReadOutcome(lastRead.readId, { succeeded: true }); setLastRead({ ...lastRead, status: "succeeded" }); setStatsTick((value) => value + 1); }}>It landed</button>
            <button type="button" className="fui-btn" onClick={() => { hardCoach.recordHardReadOutcome(lastRead.readId, { succeeded: false, actualClassification: "unknown", note: "marked missed from the dodge page" }); setLastRead({ ...lastRead, status: "missed" }); setStatsTick((value) => value + 1); }}>It missed</button>
            <span className="fui-badge">{lastRead.status}</span>
          </div>
        </div>
      )}
      <div className="fui-entry">
        <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
          <span className="fui-badge">{stats.planned} planned</span>
          <span className="fui-badge fui-badge-emerald">{stats.succeeded} landed</span>
          <span className="fui-badge" style={{ color: "var(--fui-accent-crimson)" }}>{stats.missed} missed</span>
          {stats.successRate !== null && <span className="fui-badge">rate {stats.successRate}</span>}
        </div>
        <p className="fui-note">{stats.sampleNote}</p>
      </div>
    </div>
  );
}

/* ----------------------------- 4 · Soft Read Coach ----------------------------- */

function SoftReadPanel() {
  const [options, setOptions] = useState("spot-dodge,grounded-directional-dodge");
  const [candidates, setCandidates] = useState("sword-dlight:left,right,stationary:14;axe-sair:air,up:26");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const plan = () => {
    setError(null);
    try {
      const plausible = options.split(",").map((entry) => entry.trim()).filter(Boolean);
      const actions = candidates.split(";").map((row) => {
        const [id, coverage, recovery] = row.split(":").map((part) => (part ?? "").trim());
        return { id, coverage: (coverage ?? "").split(",").filter(Boolean), ...(recovery ? { recoveryFrames: Number(recovery) } : {}) };
      }).filter((row) => row.id && row.coverage.length);
      setResult(softCoach.planSoftRead({ plausibleOptions: plausible, candidateActions: actions, spacingAdvice: "hold outside their range while the read resolves" }));
    } catch (planError) {
      setError(String(planError.message));
      setResult(null);
    }
  };

  return (
    <div className="fui-card" id="dodge-soft-read-panel">
      <div className="fui-eyebrow">SOFT READ COACH</div>
      <h3>Cover several plausible answers without selling the punish</h3>
      <div className="fui-entry-meta">
        <input style={inputStyle} placeholder="plausible options (comma separated)" value={options} onChange={(event) => setOptions(event.target.value)} />
        <input style={inputStyle} placeholder="id:coverage:recovery;..." value={candidates} onChange={(event) => setCandidates(event.target.value)} />
        <button type="button" className="fui-btn fui-btn-primary" onClick={plan}>Plan the soft read</button>
      </div>
      {error && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{error}</p>}
      {result && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge fui-badge-emerald">recommended: {result.recommendedAction.id}</span>
            <span className="fui-badge">covers {result.covers.join(", ")}</span>
            <span className="fui-badge" style={{ color: "var(--fui-accent-gold)" }}>uncovered {result.uncoveredOptions.join(", ") || "none"}</span>
          </div>
          <p className="fui-note">{result.riskReward.commitment} — {result.riskReward.versusHardRead}</p>
          <p className="fui-note">{result.preferNote}</p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ 5 · Reaction Lab ------------------------------ */

function ReactionLabPanel({ events }) {
  const [loaded, setLoaded] = useState(false);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialCount, setTrialCount] = useState(0);
  const [call, setCall] = useState("");
  const [delay, setDelay] = useState(300);
  const [stats, setStats] = useState(null);
  const [answered, setAnswered] = useState([]);

  const load = () => {
    if (!events?.length) return;
    const count = reactionLab.loadTrials(events, { aftermathWindowMs: 1500 });
    setLoaded(true);
    setTrialCount(count);
    setTrialIndex(0);
    setStats(reactionLab.stats());
  };

  const currentTrialId = `reaction-${trialIndex + 1}`;
  const answeredCurrent = answered.includes(currentTrialId);

  const submit = () => {
    if (!call) return;
    try {
      reactionLab.submitReaction(currentTrialId, { calledClassification: call, respondedAtMs: 1000 + delay, choseResponse: "punish attempt" });
      setAnswered((list) => [...list, currentTrialId]);
      setStats(reactionLab.stats());
      setCall("");
    } catch { /* one-shot trials cannot be re-answered — the button hides anyway */ }
  };

  return (
    <div className="fui-card" id="dodge-reaction-lab">
      <div className="fui-eyebrow">DODGE REACTION LAB</div>
      <h3>Recognise the visible dodge and answer in its aftermath</h3>
      <div className="fui-entry-meta">
        <button type="button" className="fui-btn fui-btn-primary" onClick={load} disabled={!events?.length}>Load trials from the monitor ({events?.length ?? 0} events)</button>
        {loaded && trialCount > 0 && (
          <>
            <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setTrialIndex((value) => Math.max(0, value - 1))} disabled={trialIndex === 0}>◀ prev</button>
            <span className="fui-badge">trial {trialIndex + 1} / {trialCount}{answeredCurrent ? " · answered" : ""}</span>
            <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setTrialIndex((value) => Math.min(trialCount - 1, value + 1))} disabled={trialIndex >= trialCount - 1}>next ▶</button>
          </>
        )}
      </div>
      {loaded && (
        <div className="fui-entry">
          <p className="fui-note">Trial {currentTrialId} · the answer stays hidden. Call what you recognise, then submit.</p>
          <div className="fui-entry-meta">
            <select style={inputStyle} value={call} onChange={(event) => setCall(event.target.value)} disabled={answeredCurrent}>
              <option value="">— call the classification —</option>
              {DODGE_CLASSIFICATIONS.filter((entry) => entry !== "none").map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
            <label className="fui-note">answer delay {delay} ms</label>
            <input type="range" min="60" max="1200" value={delay} onChange={(event) => setDelay(Number(event.target.value))} disabled={answeredCurrent} />
            <button type="button" className="fui-btn" onClick={submit} disabled={answeredCurrent || !call}>Submit answer</button>
          </div>
        </div>
      )}
      {stats && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge">{stats.trials} trials</span>
            <span className="fui-badge">{stats.answered} answered</span>
            {stats.recognitionAccuracy !== null && <span className="fui-badge fui-badge-emerald">accuracy {stats.recognitionAccuracy}</span>}
            {stats.medianDelayMs !== null && <span className="fui-badge">median delay {stats.medianDelayMs} ms</span>}
          </div>
          <p className="fui-note">{stats.delayFloor.note}</p>
          <p className="fui-note">{stats.evidenceQuality} — prediction scores live in their own lab below.</p>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- 6 · Prediction Lab ----------------------------- */

function PredictionLabPanel({ events }) {
  const [loaded, setLoaded] = useState(false);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialCount, setTrialCount] = useState(0);
  const [prediction, setPrediction] = useState("spot-dodge");
  const [confidence, setConfidence] = useState(0.6);
  const [guaranteed, setGuaranteed] = useState(false);
  const [reveals, setReveals] = useState([]);
  const [stats, setStats] = useState(null);
  const [locked, setLocked] = useState([]);

  const load = () => {
    if (!events?.length) return;
    const count = predictionLab.loadTrials(events, {});
    setLoaded(true);
    setTrialCount(count);
    setTrialIndex(0);
    setStats(predictionLab.stats());
  };

  const currentTrialId = `prediction-${trialIndex + 1}`;
  const lockedCurrent = locked.includes(currentTrialId);

  const submit = () => {
    try {
      predictionLab.submitPrediction(currentTrialId, { classification: prediction, confidence, claimedGuaranteed: guaranteed });
      const reveal = predictionLab.reveal(currentTrialId);
      setReveals((list) => [reveal, ...list].slice(0, 12));
      setLocked((list) => [...list, currentTrialId]);
      setStats(predictionLab.stats());
    } catch (submitError) {
      setReveals((list) => [{ trialId: currentTrialId, error: String(submitError.message) }, ...list].slice(0, 12));
    }
  };

  return (
    <div className="fui-card" id="dodge-prediction-lab">
      <div className="fui-eyebrow">DODGE PREDICTION LAB</div>
      <h3>Predict before the reveal — and get scored on calibration</h3>
      <div className="fui-entry-meta">
        <button type="button" className="fui-btn fui-btn-primary" onClick={load} disabled={!events?.length}>Load trials from the monitor ({events?.length ?? 0} events)</button>
      </div>
      {loaded && (
        <div className="fui-entry">
          <div className="fui-entry-meta">
            <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setTrialIndex((value) => Math.max(0, value - 1))} disabled={trialIndex === 0}>◀ prev</button>
            <span className="fui-badge">trial {trialIndex + 1} / {trialCount}{lockedCurrent ? " · locked" : ""}</span>
            <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setTrialIndex((value) => Math.min(trialCount - 1, value + 1))} disabled={trialIndex >= trialCount - 1}>next ▶</button>
          </div>
          <div className="fui-entry-meta">
            <select style={inputStyle} value={prediction} onChange={(event) => setPrediction(event.target.value)} disabled={lockedCurrent}>
              {DODGE_CLASSIFICATIONS.filter((entry) => entry !== "none").map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
            <label className="fui-note">confidence {Math.round(confidence * 100)}%</label>
            <input type="range" min="0" max="100" value={Math.round(confidence * 100)} onChange={(event) => setConfidence(Number(event.target.value) / 100)} disabled={lockedCurrent} />
            <label className="fui-note"><input type="checkbox" checked={guaranteed} onChange={(event) => setGuaranteed(event.target.checked)} disabled={lockedCurrent} /> claiming it is guaranteed</label>
            <button type="button" className="fui-btn" onClick={submit} disabled={lockedCurrent}>Lock prediction & reveal</button>
          </div>
          {reveals.map((reveal, index) => (
            <p key={index} className="fui-note">{reveal.error ? reveal.error : `${reveal.trialId}: predicted ${reveal.predicted} @ ${Math.round(reveal.confidence * 100)}% — recorded ${reveal.recorded.classification} → ${reveal.correct ? "correct" : "wrong"}`}</p>
          ))}
        </div>
      )}
      {stats && stats.answered > 0 && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge">accuracy {stats.predictionAccuracy}</span>
            <span className="fui-badge">Brier {stats.brierScore}</span>
            <span className="fui-badge" style={{ color: stats.certaintyClaims.count > 0 ? "var(--fui-accent-gold)" : undefined }}>{stats.certaintyClaims.count} certainty claims</span>
          </div>
          <p className="fui-note">{stats.certaintyClaims.note}</p>
          <p className="fui-note">{stats.separationNote}</p>
        </div>
      )}
    </div>
  );
}

/* ---------------------------- 7 · Execution Lab ---------------------------- */

function ExecutionLabPanel({ events }) {
  const [drillId, setDrillId] = useState(EXECUTION_DRILLS[0].id);
  const [threats, setThreats] = useState("");
  const [result, setResult] = useState(null);

  const grade = () => {
    const threatTimestamps = threats.split(",").map((entry) => Number(entry.trim())).filter(Number.isFinite);
    setResult(gradeExecutionAttempt(drillId, {
      dodgePresses: events?.filter((row) => row.evidenceTier === "input-derived").map((row) => row.timestampMs) ?? [],
      dodgeEvents: events ?? [],
      threats: threatTimestamps,
      inputSequence: [],
    }));
  };

  return (
    <div className="fui-card" id="dodge-execution-lab">
      <div className="fui-eyebrow">DODGE EXECUTION LAB</div>
      <h3>Progressive drills with objective completion criteria</h3>
      <p className="fui-note">Ground dash ≠ spot dodge ≠ air directional dodge: the dash repositions and burns nothing; the spot dodge burns the dodge in place; the air directional dodge burns dodge and recovery. The grader counts only real events — a press with no event stays state 4 (unverified), a press inside the cooldown is a game-state restriction.</p>
      <div className="fui-entry-meta">
        <select style={inputStyle} value={drillId} onChange={(event) => setDrillId(event.target.value)}>
          {EXECUTION_DRILLS.map((drill) => <option key={drill.id} value={drill.id}>T{drill.tier} · {drill.title}</option>)}
        </select>
        <input style={inputStyle} placeholder="threat times ms (comma separated)" value={threats} onChange={(event) => setThreats(event.target.value)} />
        <button type="button" className="fui-btn fui-btn-primary" onClick={grade}>Grade attempt from monitor events</button>
      </div>
      {result && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge" style={result.passed ? { color: "var(--fui-accent-emerald)" } : { color: "var(--fui-accent-crimson)" }}>{result.passed ? "PASSED" : "NOT YET"}</span>
            <span className="fui-badge">{result.criteria.metric}: {result.criteria.value} / {result.criteria.threshold} ({result.criteria.comparator})</span>
            <span className="fui-badge">{result.availabilityWarnings.length} availability flag(s)</span>
          </div>
          {result.availabilityWarnings.map((warning, index) => <p key={index} className="fui-note" style={{ color: "var(--fui-accent-gold)" }}>{warning.pressTimestampMs} ms — {warning.reason}</p>)}
          <p className="fui-note">{result.gradingNote}</p>
        </div>
      )}
    </div>
  );
}

/* --------------------------- 8 · Input Accuracy Lab --------------------------- */

const DEFAULT_BINDINGS = {
  dodge: ["space"], jump: ["w"], light: ["j"], heavy: ["k"],
  moveLeft: ["a"], moveRight: ["d"], aimUp: ["r"], drop: ["s"], pickupThrow: ["e"],
};

function InputAccuracyPanel() {
  const [consent, setConsent] = useState(false);
  const [engine, setEngine] = useState(null);
  const [listening, setListening] = useState(false);
  const [expectations, setExpectations] = useState([]);
  const [findings, setFindings] = useState(null);
  const [privacy, setPrivacy] = useState(null);

  useEffect(() => {
    if (!engine || !listening) return undefined;
    const onKey = (event) => {
      if (event.repeat) return;
      engine.feed({ code: event.key.toLowerCase(), type: event.type === "keydown" ? "down" : "up", timestampMs: performance.now(), source: "keyboard" });
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("keyup", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("keyup", onKey);
    };
  }, [engine, listening]);

  const arm = () => {
    if (!consent) return;
    const created = createInputAccuracyEngine({ consent: true, playerInputProfile: { label: "dodge page session", bindings: DEFAULT_BINDINGS, deviceTypes: ["keyboard"] }, sessionId: `input-${Date.now()}` });
    created.registerExpectation({ timestampMs: performance.now() + 2000, action: "dodge", direction: "left", source: "dodge-page-drill", note: "call: dodge left" });
    setExpectations([created.profile ? "registered: one dodge-left expectation 2 s from now" : ""]);
    setEngine(created);
    setListening(true);
  };

  return (
    <div className="fui-card" id="dodge-input-lab">
      <div className="fui-eyebrow">INPUT ACCURACY LAB</div>
      <h3>Separate decision errors from execution, delivery and game-state</h3>
      <p className="fui-note">
        Collection is opt-in and scoped: only the configured game controls inside an armed training session are recorded; every other key is
        dropped and only counted. There is no injection, no automation, no macros. A physical keypress is state 2 (physically observed) —
        the game action stays state 4 (unverified) until a recognition event or capture frame confirms it.
      </p>
      <div className="fui-entry-meta">
        <label className="fui-note"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I consent to local observation of MY game controls for this session only</label>
        <button type="button" className="fui-btn fui-btn-primary" onClick={arm} disabled={!consent}>Arm the session</button>
        {engine && listening && <button type="button" className="fui-btn" onClick={() => { setListening(false); setPrivacy(engine.sessionPrivacyReport()); }}>Stop & report</button>}
        {engine && (
          <button type="button" className="fui-btn" onClick={() => {
            const diagnosis = engine.diagnose({ nowMs: performance.now() });
            const matched = engine.matchExpectations();
            setFindings({ diagnosis, matched, tree: diagnosis.findings.map((row) => classifyMisinput({ intentDeclared: true, physicalObserved: ["physically_observed", "game_action_confirmed"].includes(matched[0]?.state), gameConfirmed: matched[0]?.state === "game_action_confirmed" })) });
          }}>Diagnose now</button>
        )}
      </div>
      {engine && <p className="fui-note">Listening {listening ? "ACTIVE" : "stopped"} — dodge mappings: {Object.entries(DEFAULT_BINDINGS).map(([action, codes]) => `${action}:${codes.join("/")}`).join(" · ")}</p>}
      {findings && (
        <div className="fui-entry">
          {findings.matched.map((row, index) => <p key={`m${index}`} className="fui-note">Expectation {row.expectation.action} @ {Math.round(row.expectation.timestampMs)} → state {row.state} ({row.observation.kind})</p>)}
          {findings.diagnosis.findings.map((row) => (
            <p key={row.diagnosisId} className="fui-note"><strong>{row.code}</strong> <span className="fui-badge">{row.category}</span> conf {row.confidence} — {row.explanation}</p>
          ))}
          {findings.diagnosis.findings.length === 0 && <p className="fui-note">No findings yet — press some keys, then diagnose again.</p>}
          <p className="fui-note">{findings.diagnosis.note}</p>
        </div>
      )}
      {privacy && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge">{privacy.collectedEvents} collected</span>
            <span className="fui-badge" style={{ color: "var(--fui-accent-emerald)" }}>{privacy.ignoredOutOfScope} out-of-scope dropped (not stored)</span>
          </div>
          <p className="fui-note">{privacy.storageNote}</p>
        </div>
      )}
    </div>
  );
}

/* ----------------------- 9 · Personal Defensive Profile ----------------------- */

function PersonalDefensivePanel({ events }) {
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState({ a: null, b: null });
  const [comparison, setComparison] = useState(null);

  const ingestCurrent = () => {
    if (!events?.length) return;
    const sessionId = `session-${sessions.length + 1}-${Date.now().toString(36)}`;
    defensiveProfile.ingestSession({
      sessionId,
      events,
      threats: [],
      outcomes: [],
      presses: events.filter((row) => row.evidenceTier === "input-derived").map((row) => row.timestampMs),
    });
    setSessions((list) => [...list, sessionId]);
  };

  const runComparison = () => {
    if (!selected.a || !selected.b) return;
    try {
      setComparison(defensiveProfile.compareSessions(selected.a, selected.b));
    } catch (error) {
      setComparison({ error: String(error.message) });
    }
  };

  const latest = sessions.length ? defensiveProfile.sessionProfile(sessions[sessions.length - 1]) : null;

  return (
    <div className="fui-card" id="dodge-personal-profile">
      <div className="fui-eyebrow">PERSONAL DEFENSIVE PROFILE</div>
      <h3>Your own habits, compared across sessions — never judged from one match</h3>
      <div className="fui-entry-meta">
        <button type="button" className="fui-btn fui-btn-primary" onClick={ingestCurrent} disabled={!events?.length}>Ingest the monitor's events as a session</button>
        {sessions.length >= 2 && (
          <>
            <select style={inputStyle} value={selected.a ?? ""} onChange={(event) => setSelected((row) => ({ ...row, a: event.target.value }))}>
              <option value="">baseline…</option>
              {sessions.map((id) => <option key={id} value={id}>{id}</option>)}
            </select>
            <select style={inputStyle} value={selected.b ?? ""} onChange={(event) => setSelected((row) => ({ ...row, b: event.target.value }))}>
              <option value="">comparison…</option>
              {sessions.map((id) => <option key={id} value={id}>{id}</option>)}
            </select>
            <button type="button" className="fui-btn" onClick={runComparison}>Compare</button>
          </>
        )}
      </div>
      {latest && (
        <div className="fui-entry">
          <div className="fui-entry-meta" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="fui-badge">{latest.dodgeCount} dodges</span>
            <span className="fui-badge">streak {latest.longestRepetition.length}× {latest.longestRepetition.classification ?? "—"}</span>
            <span className="fui-badge">{latest.unnecessaryDodgeAttempts} without a threat</span>
            <span className="fui-badge">{latest.availabilityAwareness.unverifiedPresses} unverified press(es)</span>
          </div>
          <p className="fui-note">{latest.availabilityAwareness.note}</p>
          <p className="fui-note">{latest.defensiveOutcomes.note}</p>
        </div>
      )}
      {comparison && !comparison.error && (
        <div className="fui-entry">
          <p className="fui-note">{comparison.baseline} → {comparison.comparison}: dodges {comparison.dodgeCount.from} → {comparison.dodgeCount.to}, unnecessary {comparison.unnecessaryDodgeAttempts.from} → {comparison.unnecessaryDodgeAttempts.to}. {comparison.note}</p>
        </div>
      )}
      {comparison?.error && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{comparison.error}</p>}
      {!latest && <p className="fui-note">{defensiveProfile.summary().note}</p>}
    </div>
  );
}

/* ---------------------------- 10 · Coach cards ---------------------------- */

function CoachCardsPanel() {
  const [settings, setSettings] = useState({ enabled: true, quietMode: false });
  const [card, setCard] = useState(null);
  const limiterRef = useRef(createDodgeCoachLimiter({ settings }));
  const [digest, setDigest] = useState(null);

  const update = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    limiterRef.current.updateSettings(patch);
  };

  const preview = (kind) => {
    const verdict = limiterRef.current.admit(kind, Date.now());
    if (!verdict.allowed) {
      setCard({ held: true, reason: verdict.reason });
      return;
    }
    setCard(buildDodgeCoachCard(kind, kind === "habit-repeat"
      ? { streak: { classification: "spot-dodge", length: 3 }, context: "this set" }
      : kind === "predicted-direction"
        ? { prediction: { prediction: "spot-dodge", share: 0.62, sampleCount: 8, confidence: "moderate", disclaimer: "Evidence-based tendency, not certainty — the opponent can always choose differently." }, context: "after a light hit" }
        : { count: 2, windowMs: 1200 }));
  };

  return (
    <div className="fui-card" id="dodge-coach-cards">
      <div className="fui-eyebrow">HATTORI DODGE COACHING</div>
      <h3>Short live cards, rate-limited — detail goes to the digest</h3>
      <div className="fui-entry-meta">
        <label className="fui-note"><input type="checkbox" checked={settings.enabled} onChange={(event) => update({ enabled: event.target.checked })} /> live cards enabled</label>
        <label className="fui-note"><input type="checkbox" checked={settings.quietMode} onChange={(event) => update({ quietMode: event.target.checked })} /> quiet mode</label>
        {DODGE_CARD_KINDS.slice(0, 4).map((kind) => (
          <button key={kind} type="button" className="fui-btn fui-btn-quiet" onClick={() => preview(kind)}>{kind}</button>
        ))}
        <button type="button" className="fui-btn" onClick={() => setDigest(buildPostMatchDodgeDigest({ sessionId: "dodge-page", events: monitorEngine.events(), profileSummary: profileService.summary() }))}>Build post-match digest</button>
      </div>
      {card && (
        <div className="fui-entry">
          {card.held
            ? <p className="fui-note" style={{ color: "var(--fui-accent-gold)" }}>Card held: {card.reason}</p>
            : <><strong>{card.headline}</strong><p className="fui-note">{card.line}</p></>}
        </div>
      )}
      {digest && (
        <div className="fui-entry">
          <strong>Focus: {digest.primaryImprovementFocus.classification ?? digest.primaryImprovementFocus.note}</strong>
          <p className="fui-note">{digest.uncertainObservations.note}</p>
          <p className="fui-note">{digest.evidenceNote}</p>
        </div>
      )}
    </div>
  );
}
