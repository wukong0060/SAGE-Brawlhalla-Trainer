// SAGE FORGE v15.0.0 — Live Companion (R4): EAC-safe screen capture with the
// repaired single-coordinate-system sampler, a WORKING region-selection
// editor (drag to move, corner handles to resize, arrow keys to nudge), the
// adaptive capture pipeline (measured effective rate, quality tiers,
// backpressure, interruption recovery) and persisted session debriefs.
// 100% client-side: getDisplayMedia, canvas pixel sampling and Web Audio
// only — no game hooks, no uploads, frames never leave this page.
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  createCompanionSession, processSampleTick, validateZone,
  buildMetronomeSchedule, DEFAULT_CUES, validateCue,
  collectZoneSignatures, beginZoneDrag, dragZoneTo, nudgeZone,
  saveCompanionSettings, loadCompanionSettings,
  saveCompanionCaptureSession, loadCompanionCaptureSessions, buildCaptureDebrief,
} from "../../live-companion.js";
import { createCapturePipeline, QUALITY_TIERS } from "../../live-capture.js";
import { createDodgeCoachLimiter, buildDodgeCoachCard } from "../../dodge-coaching.js";

const inputStyle = { background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "7px 10px", color: "var(--fui-text)", fontFamily: "inherit" };

export default function LiveCompanionPage() {
  const [captureActive, setCaptureActive] = useState(false);
  const [captureError, setCaptureError] = useState(null);
  const [zones, setZones] = useState(() => loadCompanionSettings()?.zones ?? []);
  const [newZone, setNewZone] = useState({ id: "", kind: "stocks" });
  const [session, setSession] = useState(null);
  const [events, setEvents] = useState([]);
  const [muted, setMuted] = useState(false);
  const [targetFps, setTargetFps] = useState(60);
  const [pipelineStats, setPipelineStats] = useState(null);
  const [debriefs, setDebriefs] = useState(() => loadCompanionCaptureSessions());
  const [dragState, setDragState] = useState(null);
  const [metronome, setMetronome] = useState(() => buildMetronomeSchedule(9, 8));
  const [metronomeRunning, setMetronomeRunning] = useState(false);
  const [status, setStatus] = useState("Idle — capture is off and nothing is sampled.");

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const streamRef = useRef(null);
  const sampleTimerRef = useRef(null);
  const pipelineRef = useRef(null);
  const sessionRef = useRef(null);
  const coachLimiterRef = useRef(createDodgeCoachLimiter({ settings: { minIntervalMs: 12000, maxPerMinute: 3 } }));
  const zonesRef = useRef(zones);
  const mutedRef = useRef(muted);
  const audioCtxRef = useRef(null);
  const metronomeTimerRef = useRef(null);
  const gapStartRef = useRef(null);

  useEffect(() => { zonesRef.current = zones; }, [zones]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => () => stopCapture(), []);
  useEffect(() => () => stopMetronome(), []);

  const playCue = (cue) => {
    if (mutedRef.current || !cue) return;
    try {
      audioCtxRef.current ??= new (window.AudioContext ?? window.webkitAudioContext)();
      const ctx = audioCtxRef.current;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.frequency.value = cue.frequencyHz ?? 880;
      oscillator.type = "sine";
      gain.gain.value = (cue.volume ?? 0.5) * 0.35;
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + (cue.durationMs ?? 180) / 1000);
    } catch { /* audio unavailable: cues stay silent, never crash */ }
  };

  const speakCue = (text) => {
    if (mutedRef.current || !text) return;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.volume = 0.8;
      window.speechSynthesis.speak(utterance);
    } catch { /* speech unavailable */ }
  };

  const persistSession = useCallback((extra = {}) => {
    const pipeline = pipelineRef.current;
    if (!sessionRef.current) return;
    const stats = pipeline?.stats?.() ?? {};
    const saved = saveCompanionCaptureSession({
      sessionId: sessionRef.current.startedAt,
      startedAt: sessionRef.current.startedAt,
      zoneCount: zonesRef.current.length,
      events: eventsRef.current,
      gaps: gapLogRef.current,
      effectiveFps: stats.effectiveFps ?? null,
      qualityTier: stats.qualityTier ?? "balanced",
      droppedFrames: stats.droppedFrames ?? 0,
      admittedFrames: stats.admittedFrames ?? 0,
      ...extra,
    });
    setDebriefs(loadCompanionCaptureSessions());
    return saved;
  }, []);

  const eventsRef = useRef([]);
  const gapLogRef = useRef([]);

  const stopCapture = () => {
    if (sampleTimerRef.current) clearInterval(sampleTimerRef.current);
    sampleTimerRef.current = null;
    const pipeline = pipelineRef.current;
    if (pipeline && pipeline.state === "capturing") {
      const finalStats = pipeline.close();
      setPipelineStats(finalStats);
      persistSession({ endedAt: new Date().toISOString() });
    }
    pipelineRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCaptureActive(false);
    setStatus("Idle — capture is off and nothing is sampled.");
  };

  const startCapture = async () => {
    setCaptureError(null);
    if (!zones.length) {
      setCaptureError("Calibrate at least one zone first (stock icons or the damage indicator).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { width: 1280 }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play().catch(() => {});
      const activeSession = createCompanionSession({ zones, cues: DEFAULT_CUES, sampleIntervalMs: Math.max(34, Math.round(1000 / targetFps)) });
      sessionRef.current = activeSession;
      setSession(activeSession);
      eventsRef.current = [];
      setEvents([]);
      gapLogRef.current = [];
      const pipeline = createCapturePipeline({ sessionId: activeSession.startedAt, config: { targetFps } });
      pipelineRef.current = pipeline;
      pipeline.start();
      setCaptureActive(true);
      setStatus(`Sampling calibrated zones from the FULL captured frame — targeting ${targetFps} fps; the displayed rate is the measured one. Approximate HUD heuristics, never game telemetry.`);
      const track = stream.getVideoTracks()[0];
      track.addEventListener("ended", () => {
        gapLogRef.current.push({ startMs: Date.now(), endMs: Date.now(), kind: "track-ended" });
        stopCapture();
      });

      let lastTickAt = performance.now();
      sampleTimerRef.current = setInterval(async () => {
        const canvas = canvasRef.current;
        const pipelineLive = pipelineRef.current;
        if (!canvas || !video.videoWidth || !pipelineLive) return;
        // Frame timestamps from the video clock, monotonic through the pipeline.
        const timestampMs = video.currentTime * 1000;
        if (pipelineLive.state === "recovering") pipelineLive.markStreaming();
        if (pipelineLive.state === "interrupted") return;
        pipelineLive.admitFrame({ timestampMs, width: video.videoWidth, height: video.videoHeight });
        const frame = pipelineLive.takeFrame();
        if (!frame) return;

        const startedAt = performance.now();
        // Resolution scaling from the pipeline's quality tier — the sampler
        // runs on the scaled frame; HUD zones are normalized so they hold.
        const scale = pipelineLive.scale();
        const sampleWidth = Math.max(2, Math.floor(video.videoWidth * scale));
        const sampleHeight = Math.max(2, Math.floor(video.videoHeight * scale));
        canvas.width = sampleWidth;
        canvas.height = sampleHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, sampleWidth, sampleHeight);
        // THE v15 FIX: one coordinate system. The full (scaled) frame's buffer,
        // its dimensions, zones normalized against that frame —
        // collectZoneSignatures fails loudly if they ever disagree.
        const full = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { signatures, failures } = collectZoneSignatures(full.data, canvas.width, canvas.height, zonesRef.current);
        const adaptation = pipelineLive.recordProcessingDuration(performance.now() - startedAt);
        setPipelineStats(pipelineLive.stats());
        if (Object.keys(failures).length && zonesRef.current.length) {
          // Zone drift or a resolution change: say so instead of sampling garbage.
          setStatus(`Some zones failed to sample this tick (${Object.keys(failures).join(", ")}) — the capture resolution may have changed; recalibrate.`);
        }
        const tick = processSampleTick(sessionRef.current, signatures, Date.now());
        sessionRef.current = tick.session;
        for (const event of tick.events) {
          eventsRef.current = [...eventsRef.current, { type: event.type, tier: event.tier ?? null, at: new Date().toLocaleTimeString() }].slice(-50);
          setEvents(eventsRef.current);
          const cue = DEFAULT_CUES.find((entry) => entry.label === event.cueLabel);
          if (cue) {
            playCue(cue);
            speakCue(cue.text);
            // The unified coach gets ONE rate-limited dodge card per event family.
            const verdict = coachLimiterRef.current.admit(event.type === "stock-lost" ? "correction-tip" : "missed-punish", Date.now());
            if (verdict.allowed) {
              buildDodgeCoachCard(event.type === "stock-lost" ? "correction-tip" : "missed-punish", {
                tip: event.type === "stock-lost" ? "Stock down — reset neutral, watch your dodge spending." : "Damage escalated — look for the kill confirm.",
              });
            }
          }
        }
        const now = performance.now();
        if (now - lastTickAt > 3000) {
          gapLogRef.current.push({ startMs: lastTickAt, endMs: now, kind: "sample-gap" });
          pipelineLive.handleInterruption({ kind: "sample-gap" });
          const resumed = pipelineLive.resume();
          if (resumed.recovered) pipelineLive.markStreaming();
          lastTickAt = now;
        } else {
          lastTickAt = now;
        }
      }, Math.max(34, Math.round(1000 / targetFps)));
    } catch (error) {
      setCaptureError(`Screen capture unavailable or denied: ${error?.message ?? "unknown"}. The page never uploads frames; without capture the module stays idle.`);
    }
  };

  const startMetronome = () => {
    stopMetronome();
    setMetronomeRunning(true);
    const ctx = audioCtxRef.current ??= new (window.AudioContext ?? window.webkitAudioContext)();
    metronome.schedule.forEach((tick) => {
      metronomeTimerRef.current = setTimeout(() => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.frequency.value = 1318;
        oscillator.type = "square";
        gain.gain.value = 0.12;
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.06);
      }, tick.offsetMs);
    });
    setTimeout(() => setMetronomeRunning(false), metronome.totalMs + 60);
  };

  const stopMetronome = () => {
    if (metronomeTimerRef.current) clearTimeout(metronomeTimerRef.current);
    metronomeTimerRef.current = null;
    setMetronomeRunning(false);
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.key.toLowerCase() === "m" && event.altKey) {
        setMuted((value) => !value);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const addZone = () => {
    const candidate = { id: newZone.id.trim() || `${newZone.kind}-zone-${zones.length + 1}`, kind: newZone.kind, x: 0.85, y: 0.06, width: 0.1, height: 0.06 };
    const validated = validateZone(candidate);
    if (!validated.ok) { setCaptureError(validated.errors.join("; ")); return; }
    const next = [...zones, validated.value];
    setZones(next);
    saveCompanionSettings({ zones: next });
    setNewZone({ id: "", kind: "stocks" });
  };

  const updateZone = (nextZone) => {
    const next = zones.map((zone) => (zone.id === nextZone.id ? nextZone : zone));
    setZones(next);
    saveCompanionSettings({ zones: next });
  };

  const removeZone = (zoneId) => {
    const next = zones.filter((zone) => zone.id !== zoneId);
    setZones(next);
    saveCompanionSettings({ zones: next });
  };

  /* --- region-selection editor: REAL pointer interaction on the overlay --- */
  const editorPointer = (event) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    if (event.type === "pointerdown") {
      // Topmost (last) zone wins the pick.
      for (let index = zones.length - 1; index >= 0; index -= 1) {
        const drag = beginZoneDrag(zones[index], nx, ny);
        if (drag) { setDragState(drag); overlay.setPointerCapture(event.pointerId); return; }
      }
    } else if (event.type === "pointermove" && dragState) {
      updateZone(dragZoneTo(dragState, nx, ny));
    } else if (event.type === "pointerup" && dragState) {
      setDragState(null);
    }
  };

  const zoneKeyDown = (event, zone) => {
    const step = event.shiftKey ? 0.02 : 0.005;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) {
      event.preventDefault();
      updateZone(nudgeZone(zone, moves[event.key][0], moves[event.key][1]));
    }
  };

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">EAC-SAFE LIVE COMPANION</div>
        <h3>Zero game hooks · 100% client-side</h3>
        <p className="fui-note">
          Uses only <code>navigator.mediaDevices.getDisplayMedia</code> + local canvas pixel sampling + Web Audio cues.
          No game memory, no DLLs, no input injection, no uploads — frames never leave this page. HUD detections are
          nearest-match heuristics on YOUR calibrated zones and are labelled approximate by design.
          Since v15 the sampler reads ONE coordinate system (the full frame) and the capture rate ADAPTS to this machine —
          the rate shown below is measured, not promised.
        </p>
        <div className="fui-entry-meta">
          <span className="fui-badge fui-badge-emerald">{captureActive ? "SAMPLING (local only)" : "idle"}</span>
          <span className="fui-badge">{muted ? "muted (Alt+M)" : "audio on (Alt+M mutes)"}</span>
          <span className="fui-badge">{zones.length} calibrated zone(s)</span>
          {pipelineStats && (
            <>
              <span className="fui-badge" title="measured from admitted frames">{pipelineStats.effectiveFps ?? "—"} fps measured</span>
              <span className="fui-badge">{pipelineStats.qualityTier} tier · {QUALITY_TIERS[pipelineStats.qualityTier]?.note ?? ""}</span>
              <span className="fui-badge">{pipelineStats.droppedFrames} dropped</span>
              <span className="fui-badge">{pipelineStats.interruptionsRecovered} recoveries</span>
            </>
          )}
        </div>
        <div className="fui-entry-meta" style={{ marginTop: 8 }}>
          <label className="fui-note">target rate {targetFps} fps</label>
          <input type="range" min="15" max="60" step="5" value={targetFps} onChange={(event) => setTargetFps(Number(event.target.value))} />
        </div>
        <video ref={videoRef} style={{ display: "none" }} playsInline muted />
        <canvas ref={canvasRef} style={{ display: "none" }} />
        <div className="fui-entry-meta" style={{ marginTop: 12 }}>
          {!captureActive
            ? <button type="button" className="fui-btn fui-btn-primary" onClick={startCapture}>Start screen capture</button>
            : <button type="button" className="fui-btn" onClick={stopCapture}>Stop capture & save session</button>}
          <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setMuted((value) => !value)}>{muted ? "Unmute" : "Mute (Alt+M)"}</button>
        </div>
        {captureError && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)", marginTop: 8 }}>{captureError}</p>}
        <p className="fui-note" style={{ marginTop: 8 }}>{status}</p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">HUD ZONE CALIBRATION — DRAG TO PLACE</div>
        <h3>The region editor is real: drag, corner-resize, arrow-nudge</h3>
        <p className="fui-note">
          Drag inside the overlay to MOVE a zone; grab a corner to RESIZE it; focus a zone row and use the arrow keys
          (Shift for bigger steps) for pixel-precise placement. Zones are normalized fractions of the captured frame and
          persist across sessions.
        </p>
        <div
          ref={overlayRef}
          className="fui-zone-overlay"
          onPointerDown={editorPointer}
          onPointerMove={editorPointer}
          onPointerUp={editorPointer}
          role="application"
          aria-label="Zone placement overlay — drag zones to move, drag corners to resize"
        >
          {zones.map((zone) => (
            <div
              key={zone.id}
              className={`fui-zone-box${dragState?.zoneId === zone.id ? " is-dragging" : ""}`}
              style={{ left: `${zone.x * 100}%`, top: `${zone.y * 100}%`, width: `${zone.width * 100}%`, height: `${zone.height * 100}%` }}
              data-zone-kind={zone.kind}
            >
              <span className="fui-zone-label">{zone.id}</span>
              <span className="fui-zone-handle" data-handle="nw" /><span className="fui-zone-handle" data-handle="ne" />
              <span className="fui-zone-handle" data-handle="sw" /><span className="fui-zone-handle" data-handle="se" />
            </div>
          ))}
          {!zones.length && <div className="fui-zone-empty">Add a zone below, then drag it over your HUD here.</div>}
        </div>
        <div className="fui-entry-meta" style={{ marginTop: 10 }}>
          <input type="text" placeholder="zone id (optional)" value={newZone.id} onChange={(event) => setNewZone((z) => ({ ...z, id: event.target.value }))} style={inputStyle} />
          <select value={newZone.kind} onChange={(event) => setNewZone((z) => ({ ...z, kind: event.target.value }))} style={inputStyle}>
            <option value="stocks">Stock icons</option>
            <option value="damage">Damage indicator</option>
            <option value="clock">Match clock</option>
          </select>
          <button type="button" className="fui-btn" onClick={addZone}>Add zone</button>
        </div>
        {zones.map((zone) => (
          <div key={zone.id} className="fui-entry">
            <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
              <span tabIndex={0} onKeyDown={(event) => zoneKeyDown(event, zone)} style={{ outline: "none" }}>
                <strong>{zone.id}</strong> · {zone.kind} · x {zone.x.toFixed(3)} · y {zone.y.toFixed(3)} · w {zone.width.toFixed(3)} · h {zone.height.toFixed(3)} <span className="fui-badge">arrow keys nudge</span>
              </span>
              <button type="button" className="fui-btn fui-btn-quiet" onClick={() => removeZone(zone.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">WEB AUDIO CUE COACH</div>
        <h3>Mid-match tactical callouts</h3>
        {DEFAULT_CUES.map((cue) => (
          <div key={cue.id} className="fui-entry">
            <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
              <span>{cue.label} <span className="fui-badge">{cue.kind}</span></span>
              <button type="button" className="fui-btn fui-btn-quiet" onClick={() => { playCue(cue); speakCue(cue.text); }}>Preview</button>
            </div>
          </div>
        ))}
        <p className="fui-note">Cues fire from your calibrated zones' transitions (stock loss, damage tier escalation) and feed the unified Hattori coach's rate limiter — never constant commentary. Volume, voice/tone and the mute hotkey live in Settings; cues are synths + local speech — no cloud voices.</p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">TRAINING ROOM FRAME METRONOME</div>
        <h3>60 Hz cadence clicks for the real client</h3>
        <div className="fui-entry-meta">
          <label className="fui-note">{metronome.frameInterval} frames · {metronome.reps} clicks · {metronome.totalMs} ms total</label>
          <input type="range" min="2" max="30" value={metronome.frameInterval} onChange={(event) => setMetronome(buildMetronomeSchedule(Number(event.target.value), metronome.reps))} />
          <button type="button" className="fui-btn fui-btn-primary" onClick={metronomeRunning ? stopMetronome : startMetronome}>
            {metronomeRunning ? "Stop" : "Play cadence"}
          </button>
        </div>
        <p className="fui-note">{metronome.note}</p>
      </div>

      {events.length > 0 && (
        <div className="fui-card">
          <div className="fui-eyebrow">DETECTED TRANSITIONS (LOCAL, APPROXIMATE)</div>
          {events.slice().reverse().map((event, index) => (
            <p key={index} className="fui-note">{event.at} · {event.type}{event.tier ? ` → ${event.tier}` : ""}</p>
          ))}
        </div>
      )}

      {debriefs.length > 0 && (
        <div className="fui-card" id="companion-debriefs">
          <div className="fui-eyebrow">SESSION DEBRIEFS (PERSISTED, BOUNDED TO 20)</div>
          {(() => {
            const latest = buildCaptureDebrief(debriefs[debriefs.length - 1], debriefs.length > 1 ? debriefs[debriefs.length - 2] : null);
            return (
              <div className="fui-entry">
                <p className="fui-note"><strong>Latest session:</strong> {latest.summary}</p>
                {latest.uncertainObservations.map((row, index) => <p key={index} className="fui-note" style={{ color: "var(--fui-accent-gold)" }}>Uncertain: {row}</p>)}
                <p className="fui-note">{latest.comparison.note}{latest.comparison.previousSessionId ? ` (events ${latest.comparison.previousEvents} → ${latest.comparison.previousEvents + latest.comparison.delta})` : ""}</p>
                <p className="fui-note">{latest.evidenceNote}</p>
              </div>
            );
          })()}
          {debriefs.slice(0, -1).slice(-3).reverse().map((record) => (
            <div key={record.sessionId} className="fui-entry">
              <p className="fui-note">{record.sessionId} · {record.events?.length ?? 0} event(s) · {record.capture?.effectiveFps ?? "—"} fps · {record.capture?.droppedFrames ?? 0} dropped</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
