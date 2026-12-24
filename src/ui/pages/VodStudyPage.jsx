// SAGE FORGE — VOD Study Hub (R4): privacy-enhanced YouTube embeds, timestamp
// bookmarks, A-B loops, and the deterministic drill-checklist synthesizer.
import React, { useEffect, useRef, useState } from "react";
import {
  parseYouTubeUrl, createVodEntry, loadVodLibrary, saveVodLibrary, addBookmark,
  setLoop, synthesizeDrillChecklist, formatTimestamp, parseTimestamp,
  CURATED_LIBRARY, BOOKMARK_CATEGORIES,
} from "../../vod-study.js";
import { probeAiStatus } from "../bridge.js";

const inputStyle = { background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "7px 10px", color: "var(--fui-text)", fontFamily: "inherit" };

export default function VodStudyPage() {
  const [library, setLibrary] = useState(() => loadVodLibrary());
  const [selectedId, setSelectedId] = useState(null);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState(null);
  const [bookmarkTime, setBookmarkTime] = useState("");
  const [bookmarkCategory, setBookmarkCategory] = useState(BOOKMARK_CATEGORIES[0]);
  const [bookmarkNote, setBookmarkNote] = useState("");
  const [loopA, setLoopA] = useState("");
  const [loopB, setLoopB] = useState("");
  const [online, setOnline] = useState({ online: false, label: "OFFLINE RULE COACH" });
  const [checklist, setChecklist] = useState(null);
  const videoRef = useRef(null);

  useEffect(() => { probeAiStatus().then(setOnline); }, []);

  const addVod = () => {
    try {
      const entry = createVodEntry({ title, url, notes: "" });
      const next = [entry, ...library.filter((item) => item.id !== entry.id)];
      setLibrary(next);
      saveVodLibrary(next);
      setSelectedId(entry.id);
      setUrl("");
      setTitle("");
      setError(null);
    } catch (addError) {
      setError(addError.message);
    }
  };

  const selected = library.find((entry) => entry.id === selectedId) ?? null;

  const updateEntry = (next) => {
    const updated = library.map((entry) => (entry.id === next.id ? next : entry));
    setLibrary(updated);
    saveVodLibrary(updated);
  };

  const addBookmarkNow = () => {
    const seconds = parseTimestamp(bookmarkTime);
    if (seconds === null) { setError("Timestamp must be MM:SS or HH:MM:SS."); return; }
    try {
      updateEntry(addBookmark(selected, { seconds, category: bookmarkCategory, note: bookmarkNote }));
      setBookmarkTime("");
      setBookmarkNote("");
      setError(null);
    } catch (bookmarkError) {
      setError(bookmarkError.message);
    }
  };

  const applyLoop = () => {
    const a = parseTimestamp(loopA);
    const b = parseTimestamp(loopB);
    if (a === null || b === null) { setError("A/B must be MM:SS or HH:MM:SS."); return; }
    try {
      updateEntry(setLoop(selected, { startSeconds: a, endSeconds: b }));
      setError(null);
    } catch (loopError) {
      setError(loopError.message);
    }
  };

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">EMBEDDED VOD &amp; TOURNAMENT FILM STUDY HUB</div>
        <h3>Privacy-enhanced player (youtube-nocookie only)</h3>
        <p className="fui-note">
          Paste any YouTube URL — it embeds via youtube-nocookie.com with zero scraping and zero media downloads.
          {online.online
            ? " Network available: embeds render below."
            : " Offline right now: your saved timestamps, notes and drill links still work; the iframe stays parked."}
        </p>
        <div className="fui-entry-meta">
          <input type="text" placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => setUrl(e.target.value)} style={{ ...inputStyle, width: 320 }} />
          <input type="text" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} style={{ ...inputStyle, width: 200 }} />
          <button type="button" className="fui-btn fui-btn-primary" onClick={addVod} disabled={!url.trim()}>Add VOD</button>
        </div>
        {error && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)", marginTop: 8 }}>{error}</p>}
        <div className="fui-entry-meta" style={{ marginTop: 10 }}>
          {CURATED_LIBRARY.map((entry) => (
            <a key={entry.id} className="fui-badge fui-badge-cyan" href={entry.channelUrl} target="_blank" rel="noreferrer noopener">{entry.title} ↗</a>
          ))}
        </div>
        <div className="fui-entry-meta" style={{ marginTop: 10, flexWrap: "wrap" }}>
          {library.map((entry) => (
            <button key={entry.id} type="button" className={`fui-tab${entry.id === selectedId ? " active" : ""}`} onClick={() => setSelectedId(entry.id)}>
              {entry.title} ({entry.bookmarks?.length ?? 0}★)
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <>
          <div className="fui-card">
            <div className="fui-eyebrow">{selected.title}</div>
            <div style={{ position: "relative", paddingTop: "56.25%", borderRadius: 12, overflow: "hidden" }}>
              <iframe
                ref={videoRef}
                src={selected.loop
                  ? `${selected.embedUrl}?start=${selected.loop.startSeconds}&end=${selected.loop.endSeconds}&autoplay=1&loop=1&playlist=${selected.videoId}`
                  : selected.embedUrl}
                title={selected.title}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                allow="accelerometer; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            {selected.loop && (
              <p className="fui-note" style={{ marginTop: 8 }}>
                A-B loop: {formatTimestamp(selected.loop.startSeconds)} → {formatTimestamp(selected.loop.endSeconds)} (auto-seek + loop params; scrub within the loop while drilling).
                <button type="button" className="fui-btn fui-btn-quiet" style={{ marginLeft: 8 }} onClick={() => updateEntry({ ...selected, loop: null })}>Clear loop</button>
              </p>
            )}
          </div>

          <div className="fui-card">
            <div className="fui-eyebrow">TIMESTAMP BOOKMARKS (HOTKEY B DROPS AT THE TIME YOU TYPE)</div>
            <div className="fui-entry-meta">
              <input type="text" placeholder="MM:SS" value={bookmarkTime} onChange={(e) => setBookmarkTime(e.target.value)} style={{ ...inputStyle, width: 100 }} />
              <select value={bookmarkCategory} onChange={(e) => setBookmarkCategory(e.target.value)} style={inputStyle}>
                {BOOKMARK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
              <input type="text" placeholder="Note" value={bookmarkNote} onChange={(e) => setBookmarkNote(e.target.value)} style={{ ...inputStyle, width: 220 }} />
              <button type="button" className="fui-btn fui-btn-primary" onClick={addBookmarkNow}>Add bookmark ★</button>
            </div>
            {selected.bookmarks?.map((bookmark, index) => (
              <p key={index} className="fui-note">
                <strong style={{ color: "var(--fui-accent-gold)" }}>[{formatTimestamp(bookmark.seconds)}]</strong> {bookmark.category}{bookmark.note ? ` — ${bookmark.note}` : ""}
                <button type="button" className="fui-btn fui-btn-quiet" style={{ marginLeft: 8 }} onClick={() => {
                  const next = { ...selected, bookmarks: selected.bookmarks.filter((_, i) => i !== index) };
                  updateEntry(next);
                }}>×</button>
              </p>
            ))}
          </div>

          <div className="fui-card">
            <div className="fui-eyebrow">A-B SECTION LOOP</div>
            <div className="fui-entry-meta">
              <input type="text" placeholder="A (MM:SS)" value={loopA} onChange={(e) => setLoopA(e.target.value)} style={{ ...inputStyle, width: 100 }} />
              <input type="text" placeholder="B (MM:SS)" value={loopB} onChange={(e) => setLoopB(e.target.value)} style={{ ...inputStyle, width: 100 }} />
              <button type="button" className="fui-btn" onClick={applyLoop}>Set loop (≤2 min)</button>
            </div>
          </div>

          <div className="fui-card">
            <div className="fui-eyebrow">STUDY COMPANION · DETERMINISTIC SYNTHESIS</div>
            <h3>Turn your bookmarks into a drill checklist</h3>
            <button type="button" className="fui-btn fui-btn-gold" onClick={() => setChecklist(synthesizeDrillChecklist(selected))}>
              Synthesize drill checklist
            </button>
            {checklist && (
              <div className="fui-entry">
                <p className="fui-prov">{checklist.label} · generated {checklist.generatedOffline ? "offline" : "online"}</p>
                {checklist.steps.map((step, index) => (
                  <p key={index} className="fui-note">{index + 1}. {step.title} — {step.seconds}s{step.targetReps ? ` · ${step.targetReps} reps` : ""}</p>
                ))}
                <p className="fui-note">{checklist.note}</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
