// SAGE FORGE — Weapon Lab page (R4): all 15 weapons, tap-to-inspect with
// True Combos / Strings / Dodge Reads / Kill Confirms & Neutral Tools tabs,
// provenance badges, Training-Mode verification procedures, and the
// millisecond Input Cadence & Rhythm Trainer.
import React, { useMemo, useState } from "react";
import {
  WEAPONS_CATALOG, getWeapon, searchWeaponsCatalog, catalogStats,
  NOTATION_GLOSSARY, validateWeaponsCatalog,
} from "../../weapons-catalog.js";
import { awardPractice } from "../../gamification.js";
import { loadGamificationState, saveGamificationState } from "../../gamification.js";
import { recordPractice, loadPlayerModel, savePlayerModel } from "../../player-model.js";

const TABS = ["True Combos", "Strings", "Dodge Reads", "Kill Confirms & Neutral Tools"];
const TAB_KEY = { "True Combos": "trueCombos", Strings: "strings", "Dodge Reads": "dodgeReads", "Kill Confirms & Neutral Tools": "combined" };

const WEAPON_GLYPHS = {
  sword: "⚔", hammer: "🔨", blasters: "🔫", "rocket-lance": "🚀", spear: "🔱",
  katars: "🗡", axe: "🪓", bow: "🏹", gauntlets: "🥊", scythe: "🌾",
  cannon: "💥", orb: "🔮", greatsword: "🗡️", "battle-boots": "🥾", chakram: "🌀",
};

function ProvenanceBadge({ provenance }) {
  if (provenance?.verification === "documented-window") {
    return <span className="fui-badge fui-badge-emerald">documented window · {provenance.sourceTitle.split("—")[1]?.trim() ?? "wiki"}</span>;
  }
  return <span className="fui-badge fui-badge-gold">community-referenced · awaitingValidation</span>;
}

function BandDots({ bands }) {
  const colors = { white: "var(--fui-damage-white)", yellow: "var(--fui-damage-yellow)", orange: "var(--fui-damage-orange)", red: "var(--fui-damage-red)" };
  return (
    <span className="fui-entry-meta">
      {bands?.map((band) => (
        <span key={band} className="fui-band-dot" style={{ background: colors[band] }} title={`damage band: ${band}`} />
      ))}
    </span>
  );
}

function Entry({ item, onDrill }) {
  return (
    <div className="fui-entry">
      <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
        <span className="fui-entry-route">{item.route}</span>
        <BandDots bands={item.damageBand} />
      </div>
      <div className="fui-entry-meta">
        <ProvenanceBadge provenance={item.provenance} />
        {item.direction && <span className="fui-badge fui-badge-cyan">read: {item.direction} dodge</span>}
        <span className="fui-badge">patch {item.provenance.patchScope}</span>
      </div>
      {item.windowNote && <p><strong>Window:</strong> {item.windowNote}</p>}
      {item.waitNote && <p><strong>Wait:</strong> {item.waitNote}</p>}
      {item.positioning && <p><strong>Positioning:</strong> {item.positioning}</p>}
      {item.momentum && <p><strong>Momentum:</strong> {item.momentum}</p>}
      {item.executionCue && <p><strong>Execution cue:</strong> {item.executionCue}</p>}
      <p><strong>Verify in Training Mode:</strong> {item.verify}</p>
      <div className="fui-entry-meta">
        <button type="button" className="fui-btn fui-btn-gold" onClick={() => onDrill(item)}>Test in Timing Trainer</button>
        <span className="fui-prov">source: {item.provenance.sourceTitle} · checked {item.provenance.checkedDate}</span>
      </div>
    </div>
  );
}

/* ------------------------- Timing & rhythm trainer ------------------------- */

const FRAME_MS = 1000 / 60;
const PERFECT_BAND_MS = 2.5 * FRAME_MS; // ±2 frames ≈ 33 ms
const OK_BAND_MS = 4.5 * FRAME_MS;

export function TimingTrainer({ preset, onClose }) {
  const [targetIntervalMs, setTargetIntervalMs] = useState(9 * FRAME_MS);
  const [frames, setFrames] = useState(9);
  const [reps, setReps] = useState([]);
  const [armedAt, setArmedAt] = useState(null);
  const [readout, setReadout] = useState(null);
  const [streak, setStreak] = useState(0);

  const expectedNext = armedAt === null ? null : armedAt + targetIntervalMs;

  const classify = (delta) => {
    const absolute = Math.abs(delta);
    if (absolute <= PERFECT_BAND_MS) return "PERFECT";
    return delta < 0 ? "Early" : "Late";
  };

  const tap = () => {
    const now = performance.now();
    if (armedAt === null) {
      setArmedAt(now);
      setReadout("Metronome armed — tap again on the beat.");
      return;
    }
    const delta = now - expectedNext;
    const verdict = classify(delta);
    setReps((list) => [...list, { delta, verdict }]);
    setReadout({ delta, verdict });
    setStreak(verdict === "PERFECT" ? streak + 1 : 0);
    setArmedAt(now);
    if (reps.length + 1 >= 10) {
      const consistent = [...reps, { delta, verdict }].filter((rep) => rep.verdict === "PERFECT").length / 10;
      const gamification = loadGamificationState();
      const result = awardPractice(gamification, "drill-session", { detail: `timing ${frames}f cadence` });
      saveGamificationState(result.state);
      const model = loadPlayerModel();
      savePlayerModel(recordPractice(model, { kind: "weapon", ref: "timing-trainer", label: "Timing trainer" }));
    }
  };

  const reset = () => { setReps([]); setArmedAt(null); setReadout(null); setStreak(0); };

  const consistency = reps.length >= 3
    ? Math.round((reps.filter((rep) => rep.verdict === "PERFECT").length / reps.length) * 100)
    : null;
  const averageDrift = reps.length
    ? Math.round(reps.reduce((sum, rep) => sum + rep.delta, 0) / reps.length)
    : null;

  return (
    <div className="fui-card">
      <div className="fui-eyebrow">INPUT CADENCE &amp; RHYTHM TRAINER</div>
      <h3>Frame metronome {preset ? `— preset: ${preset}` : ""}</h3>
      <p className="fui-note">
        Tap on the beat at your chosen frame interval (16.67 ms per 60 Hz frame). The documented
        dash-jump window is nine frames; tight-string links sit near two. Live feedback classifies
        each tap as Early / PERFECT / Late against the ±2-frame band.
      </p>
      <div className="fui-entry-meta">
        <label className="fui-note">Interval: {frames} frames ({(frames * FRAME_MS).toFixed(1)} ms)</label>
        <input type="range" min="2" max="30" value={frames} onChange={(event) => { setFrames(Number(event.target.value)); setTargetIntervalMs(Number(event.target.value) * FRAME_MS); reset(); }} />
        <button type="button" className="fui-btn fui-btn-quiet" onClick={reset}>Reset set</button>
        {onClose && <button type="button" className="fui-btn" onClick={onClose}>Close trainer</button>}
      </div>
      <div className="fui-timing-bar" aria-hidden="true">
        <div className="fui-timing-zone" style={{ left: "50%", width: 2, background: "var(--fui-accent-cyan)" }} />
        <div className="fui-timing-zone" style={{ left: `calc(50% + ${-PERFECT_BAND_MS / (frames * FRAME_MS) * 50}%)`, width: `${(PERFECT_BAND_MS * 2 / (frames * FRAME_MS)) * 50}%`, background: "rgba(16,185,129,0.28)" }} />
      </div>
      <button type="button" className="fui-tap-target" onClick={tap}>
        {armedAt === null ? "TAP TO ARM THE METRONOME" : `TAP ON THE BEAT (${frames}f)`}
      </button>
      {readout && typeof readout === "object" && (
        <div className="fui-timing-readout">
          <strong className={readout.verdict === "PERFECT" ? "perfect" : readout.verdict.toLowerCase()}>{readout.verdict}</strong>
          {" "}· {readout.delta >= 0 ? "+" : ""}{Math.round(readout.delta)} ms · streak {streak}
        </div>
      )}
      <div className="fui-timing-readout">
        Reps {reps.length}/10{consistency !== null ? ` · consistency ${consistency}%` : ""}
        {averageDrift !== null ? ` · mean drift ${averageDrift >= 0 ? "+" : ""}${averageDrift} ms ${Math.abs(averageDrift) > 20 ? "(you rush — start the tap ~20 ms later)" : "(steady)"}` : ""}
      </div>
      <p className="fui-note">Completed sets log to the Progress Centre and your player model. Timings are your real input timings — the targets are your chosen cadence, not game frame data.</p>
    </div>
  );
}

/* ------------------------------- main page ------------------------------- */

export default function WeaponLabPage() {
  const [selectedId, setSelectedId] = useState("sword");
  const [tab, setTab] = useState(TABS[0]);
  const [query, setQuery] = useState("");
  const [trainerPreset, setTrainerPreset] = useState(null);

  const validation = useMemo(() => validateWeaponsCatalog(), []);
  const stats = useMemo(() => catalogStats(), []);
  const weapon = getWeapon(selectedId);
  const results = useMemo(() => searchWeaponsCatalog(query), [query]);

  const onDrill = (item) => {
    setTrainerPreset(item.route);
    document.querySelector("#fui-timing-trainer")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  if (!validation.ok) {
    return <div className="fui-card"><h3>Catalog failed fail-closed validation</h3><p className="fui-note">{validation.errors.join("; ")}</p></div>;
  }

  const entries = (() => {
    if (!weapon) return [];
    if (TAB_KEY[tab] === "combined") return [...weapon.killConfirms, ...weapon.neutralTools];
    return weapon[TAB_KEY[tab]] ?? [];
  })();

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">ALL-15-WEAPONS COMBO, STRING, DODGE-READ &amp; TIMING LAB</div>
        <h3>Tap a weapon to inspect</h3>
        <div className="fui-entry-meta">
          <span className="fui-badge fui-badge-cyan">{stats.weapons} weapons</span>
          <span className="fui-badge">{stats.trueCombos} true combos</span>
          <span className="fui-badge">{stats.strings} strings</span>
          <span className="fui-badge">{stats.dodgeReads} dodge reads</span>
          <span className="fui-badge">{stats.killConfirms} kill confirms</span>
          <span className="fui-badge fui-badge-gold">{stats.provenanceLabel}</span>
        </div>
        <input
          type="search" placeholder="Search weapons or routes…" value={query}
          onChange={(event) => setQuery(event.target.value)}
          style={{ marginTop: 12, width: "100%", maxWidth: 320, background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "8px 10px", color: "var(--fui-text)", fontFamily: "inherit" }}
          aria-label="Search the weapon catalog"
        />
        <div className="fui-weapon-grid" style={{ marginTop: 12 }}>
          {results.map((entry) => (
            <button
              key={entry.id} type="button"
              className={`fui-weapon-tile${entry.id === selectedId ? " active" : ""}`}
              onClick={() => { setSelectedId(entry.id); setTab(TABS[0]); }}
            >
              <span className="fui-weapon-icon" aria-hidden="true">{WEAPON_GLYPHS[entry.id] ?? "✦"}</span>
              {entry.name}
              <small style={{ color: "var(--fui-text-dim)" }}>{entry.archetype.split("—")[0]}</small>
            </button>
          ))}
        </div>
      </div>

      {weapon && (
        <div className="fui-card">
          <div className="fui-eyebrow">{weapon.name.toUpperCase()} · {weapon.archetype}</div>
          <h3>{weapon.quickNote}</h3>
          <div className="fui-entry-meta">
            <span className="fui-badge fui-badge-cyan">NSig: {weapon.signatureRoles.neutral}</span>
            <span className="fui-badge fui-badge-cyan">SSig: {weapon.signatureRoles.side}</span>
            <span className="fui-badge fui-badge-cyan">DSig: {weapon.signatureRoles.down}</span>
          </div>
          <div className="fui-tabs" role="tablist" aria-label={`${weapon.name} breakdown`}>
            {TABS.map((entry) => (
              <button key={entry} type="button" role="tab" aria-selected={entry === tab} className={`fui-tab${entry === tab ? " active" : ""}`} onClick={() => setTab(entry)}>
                {entry} ({TAB_KEY[entry] === "combined" ? weapon.killConfirms.length + weapon.neutralTools.length : weapon[TAB_KEY[entry]]?.length ?? 0})
              </button>
            ))}
          </div>
          {entries.map((item) => <Entry key={item.id} item={item} onDrill={onDrill} />)}
        </div>
      )}

      <div id="fui-timing-trainer">
        <TimingTrainer preset={trainerPreset} />
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">NOTATION GLOSSARY</div>
        <div className="fui-grid fui-grid-3">
          {NOTATION_GLOSSARY.map((entry) => (
            <div key={entry.key}>
              <strong style={{ color: "var(--fui-accent-cyan)", fontSize: 13 }}>{entry.key}</strong>
              <p className="fui-note">{entry.meaning}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
