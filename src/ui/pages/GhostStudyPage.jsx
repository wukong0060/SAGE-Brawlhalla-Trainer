// SAGE FORGE — Ghost Study page (R4 tab 15, v9.3.0).
// Ghost Studio: replay / pro-study / past-self / rival / session ghosts over
// evidence you supply, with timelines, comparisons and the experimental
// overlay alignment. Ghost records never invent tendencies; a replay or VOD
// is study material, not a live ghost opponent.
import React, { useMemo, useState } from "react";
import {
  GHOST_TYPES, GHOST_BOUNDARY, GHOST_OVERLAY_NOTE,
  validateGhost, validateGhostEvent, ghostTimeline, ghostComparison,
  ghostOverlayAlignment,
} from "../../ghost-study.js";

const TYPE_LABELS = {
  "replay": "Replay ghost",
  "pro-study": "Pro study ghost",
  "past-self": "Past-self ghost",
  "rival": "Rival ghost",
  "session": "Session ghost"
};

export default function GhostStudyPage() {
  const [ghosts, setGhosts] = useState([]);
  const [events, setEvents] = useState([]);
  const [type, setType] = useState("replay");
  const [subject, setSubject] = useState("");
  const [sourceKind, setSourceKind] = useState("replay");
  const [sourceRef, setSourceRef] = useState("");
  const [habit, setHabit] = useState("");
  const [message, setMessage] = useState(null);
  const [selected, setSelected] = useState(null);
  const [compareId, setCompareId] = useState(null);
  const [anchors, setAnchors] = useState([{ primaryMs: "", secondaryMs: "" }, { primaryMs: "", secondaryMs: "" }]);

  const addGhost = () => {
    try {
      const result = validateGhost({ type, subject, sourceKind, sourceRef });
      if (!result.ok) throw new Error(result.errors.join("; "));
      setGhosts((current) => [...current, result.value]);
      setMessage(`Ghost "${result.value.subject}" added (${TYPE_LABELS[result.value.type]}).`);
    } catch (error) { setMessage(`Rejected: ${error.message}`); }
  };

  const addEvent = (ghostId) => {
    try {
      const result = validateGhostEvent({ ghostId, label: `Bookmark at ${new Date().toLocaleTimeString()}`, timestampMs: Number(eventTime) });
      if (!result.ok) throw new Error(result.errors.join("; "));
      setEvents((current) => [...current, result.value]);
      setMessage(`Event added to ${ghostId} (self-report).`);
    } catch (error) { setMessage(`Rejected: ${error.message}`); }
  };
  const [eventTime, setEventTime] = useState("60000");

  const timeline = useMemo(() => (selected ? ghostTimeline({ ghosts, events }, selected) : null), [selected, ghosts, events]);
  const comparison = useMemo(() => {
    if (!selected || !compareId) return null;
    try { return ghostComparison({ ghosts, events }, selected, compareId); }
    catch (error) { return { error: error.message }; }
  }, [selected, compareId, ghosts, events]);
  const overlay = useMemo(() => {
    const pairs = anchors
      .map((pair) => ({ primaryMs: Number(pair.primaryMs), secondaryMs: Number(pair.secondaryMs) }))
      .filter((pair) => Number.isFinite(pair.primaryMs) && Number.isFinite(pair.secondaryMs));
    return ghostOverlayAlignment(pairs);
  }, [anchors]);

  return (
    <div className="fui-page">
      <p className="fui-note">
        Ghost Studio studies recordings you supply: your own replays, professional VODs,
        your past self, recurring rivals and past sessions.
        <strong> {GHOST_BOUNDARY}</strong>
      </p>

      <div className="fui-card">
        <div className="fui-eyebrow">GHOST LIBRARY — {ghosts.length} RECORDS</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
          {GHOST_TYPES.map((option) => (
            <button key={option} type="button" className={`fui-btn ${option === type ? "fui-btn-primary" : "fui-btn-quiet"}`} onClick={() => setType(option)}>
              {TYPE_LABELS[option]}
            </button>
          ))}
        </div>
        <div className="fui-entry-meta">
          <input aria-label="Subject" placeholder="Who or what does this ghost study?" value={subject} onChange={(event) => setSubject(event.target.value)} style={{ maxWidth: 220 }} />
          <select aria-label="Source kind" value={sourceKind} onChange={(event) => setSourceKind(event.target.value)}>
            <option value="replay">replay</option>
            <option value="video">video</option>
            <option value="note">note</option>
          </select>
          <input aria-label="Source reference" placeholder="Replay id / file / note id" value={sourceRef} onChange={(event) => setSourceRef(event.target.value)} style={{ maxWidth: 200 }} />
          <button type="button" className="fui-btn fui-btn-primary" onClick={addGhost}>Add ghost</button>
        </div>
        <div className="fui-entry-meta">
          <input aria-label="Habit" placeholder="Observed habit (stamped self-report)" value={habit} onChange={(event) => setHabit(event.target.value)} style={{ maxWidth: 240 }} />
          <button type="button" className="fui-btn" onClick={() => {
            if (!ghosts.length || !habit.trim()) return;
            setGhosts((current) => current.map((ghost, index) => index === current.length - 1
              ? { ...ghost, observedHabits: [...ghost.observedHabits, habit.trim()], habitProvenance: "self-report" }
              : ghost));
            setHabit("");
          }}>Attach habit to last ghost</button>
        </div>
        {message && <p className="fui-note">{message}</p>}
        <div className="fui-grid fui-grid-3">
          {ghosts.map((ghost) => (
            <div key={ghost.id} className={`fui-entry${selected === ghost.id ? " fui-entry-active" : ""}`}>
              <strong>{ghost.subject}</strong>
              <p className="fui-note"><span className="fui-badge fui-badge-cyan">{TYPE_LABELS[ghost.type]}</span> <span className="fui-badge">{ghost.sourceKind}</span></p>
              <p className="fui-note">source: {ghost.sourceRef}</p>
              {ghost.observedHabits.length > 0 && <p className="fui-note">habits ({ghost.habitProvenance}): {ghost.observedHabits.join(" · ")}</p>}
              <div className="fui-entry-meta">
                <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setSelected(ghost.id)}>Timeline</button>
                <button type="button" className="fui-btn fui-btn-quiet" onClick={() => { setSelected(ghost.id); setCompareId(ghost.id === compareId ? null : compareId); }}>Compare</button>
                <button type="button" className="fui-btn fui-btn-quiet" onClick={() => addEvent(ghost.id)}>+ bookmark</button>
              </div>
            </div>
          ))}
          {!ghosts.length && <p className="fui-note">No ghosts yet — every record you add is validated fail-closed and its habits are stamped self-report.</p>}
        </div>
      </div>

      {timeline && (
        <div className="fui-card">
          <div className="fui-eyebrow">GHOST TIMELINE — {timeline.events.length} EVENTS</div>
          <p className="fui-note">{timeline.note}</p>
          <div className="fui-entry-meta">
            <input aria-label="Event time in ms" value={eventTime} onChange={(e) => setEventTime(e.target.value)} style={{ maxWidth: 140 }} />
            <button type="button" className="fui-btn fui-btn-quiet" onClick={() => addEvent(selected)}>Add event at ms</button>
          </div>
          {timeline.events.map((event) => (
            <p key={event.id} className="fui-note">
              <span className="fui-badge">{event.track}</span> {Math.floor(event.timestampMs / 1000)}s — {event.label} <span className="fui-badge">{event.provenance}</span>
            </p>
          ))}
        </div>
      )}

      {selected && ghosts.length > 1 && (
        <div className="fui-card">
          <div className="fui-eyebrow">GHOST COMPARISON — SIDE-BY-SIDE STUDY PLAN</div>
          <div className="fui-entry-meta">
            <select aria-label="Compare with" value={compareId ?? ""} onChange={(event) => setCompareId(event.target.value || null)}>
              <option value="">Choose a second ghost…</option>
              {ghosts.filter((ghost) => ghost.id !== selected).map((ghost) => (
                <option key={ghost.id} value={ghost.id}>{ghost.subject} ({TYPE_LABELS[ghost.type]})</option>
              ))}
            </select>
          </div>
          {comparison && !comparison.error && (
            <>
              <p className="fui-note">Alignment: {comparison.alignment.status}{comparison.alignment.anchors ? ` · ${comparison.alignment.anchors} anchor(s)` : ""}</p>
              <ul style={{ paddingLeft: 18 }}>{comparison.checklist.map((item) => <li key={item} className="fui-note">{item}</li>)}</ul>
              <p className="fui-note">{comparison.overlay}</p>
              <div className="fui-eyebrow" style={{ marginTop: 8 }}>EXPERIMENTAL OVERLAY — CONFIRMED ANCHOR PAIRS</div>
              {anchors.map((pair, index) => (
                <div key={index} className="fui-entry-meta">
                  <input aria-label={`Primary ms ${index + 1}`} placeholder="primary ms" value={pair.primaryMs} onChange={(e) => setAnchors((current) => current.map((row, i) => i === index ? { ...row, primaryMs: e.target.value } : row))} style={{ maxWidth: 130 }} />
                  <input aria-label={`Secondary ms ${index + 1}`} placeholder="secondary ms" value={pair.secondaryMs} onChange={(e) => setAnchors((current) => current.map((row, i) => i === index ? { ...row, secondaryMs: e.target.value } : row))} style={{ maxWidth: 130 }} />
                </div>
              ))}
              <p className="fui-note"><span className={overlay.status === "stable" ? "fui-badge fui-badge-emerald" : "fui-badge fui-badge-gold"}>{overlay.status.toUpperCase()}</span> {overlay.note}</p>
            </>
          )}
          {comparison?.error && <p className="fui-note"><span className="fui-badge fui-badge-crimson">REJECTED</span> {comparison.error}</p>}
        </div>
      )}

      <div className="fui-card">
        <div className="fui-eyebrow">BOUNDARIES</div>
        <p className="fui-note">{GHOST_BOUNDARY}</p>
        <p className="fui-note">{GHOST_OVERLAY_NOTE}</p>
      </div>
    </div>
  );
}
