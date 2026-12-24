// SAGE FORGE — Weapon-Throw Mechanics & Unarmed Conversion Lab (R4,
// Blueprint D Module 2). The documented modifier trio, the 2-bounce / 11f
// pickup / 10f fadeout strip, a pure-math arc comparison, the ~15f rhythm
// drill plan, the setup catalog and the Patch 11.00 three-zone spawn rules.
// Every documented number keeps its provenance; the arc plotter is a
// study model in arbitrary units and says so on-panel.
import React, { useMemo, useState } from "react";
import {
  THROW_SPEED_MODIFIERS,
  THROW_WINDOWS,
  classifyWeaponThrowProfile,
  chargeCurve,
  throwArc,
  pickupTimeline,
  rhythmDrillPlan,
  THROW_SETUP_CATALOG,
  THREE_ZONE_SPAWN_RULES,
  WEAPON_THROW_PROVENANCE,
} from "../../weapon-throw.js";

const SAMPLE_WEAPONS = ["sword", "hammer", "spear", "blasters", "scythe", "bow"];
const PHASE_COLORS = {
  active: "var(--fui-accent, #00E5FF)",
  "pickup-closing": "#FFB800",
  fadeout: "#FB923C",
  despawned: "#FF3B5C",
};

export default function WeaponThrowLabPage() {
  const [weapon, setWeapon] = useState("hammer");
  const [charge, setCharge] = useState(0);
  const profile = useMemo(() => classifyWeaponThrowProfile(weapon), [weapon]);
  const curve = chargeCurve(Number(charge) || 0);
  const timeline = useMemo(() => pickupTimeline(), []);
  const drill = useMemo(() => rhythmDrillPlan(), []);

  const arcs = useMemo(() => {
    const frames = 45;
    const series = ["standard", "hammer", "spear"].map((classKey) => throwArc({ classKey, frames }));
    const maxY = Math.min(...series.map((s) => Math.min(...s.points.map((p) => p.y))));
    const maxX = Math.max(...series.flatMap((s) => s.points.map((p) => p.x)));
    const W = 520;
    const H = 180;
    const toPath = (points) => points
      .map((p, index) => `${index === 0 ? "M" : "L"}${((p.x / maxX) * (W - 20) + 10).toFixed(1)},${((p.y / maxY) * (H - 20) + 10).toFixed(1)}`)
      .join(" ");
    return { series, toPath, W, H };
  }, []);

  return (
    <div className="fui-page">
      <header className="fui-header-spacer" />
      <h2>Weapon-Throw &amp; Unarmed Conversion Lab</h2>
      <p className="fui-note">
        The documented throw properties as study models: speed modifiers, the 2-bounce limit, the
        self-pickup window and fadeout, and the throw → unarmed rhythm. Wiki-referenced — verify every
        timing in Training Mode (Show Stun / Neutral Dodge) before trusting it in a set.
      </p>

      <div className="fui-card">
        <div className="fui-eyebrow">DOCUMENTED SPEED MODIFIERS</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
          {SAMPLE_WEAPONS.map((id) => (
            <button
              key={id} type="button"
              className={`fui-btn ${id === weapon ? "fui-btn-primary" : "fui-btn-quiet"}`}
              onClick={() => setWeapon(id)}
            >{id}</button>
          ))}
        </div>
        <p style={{ margin: 0 }}>
          <strong>{weapon}</strong> → <span className="fui-badge fui-badge-cyan">{profile.classKey}</span>{" "}
          <span className="fui-badge fui-badge-gold">{profile.label}</span>
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "10px 0" }}>
          {Object.entries(THROW_SPEED_MODIFIERS).map(([key, entry]) => (
            <span key={key} className="fui-badge fui-badge-cyan">{entry.label}</span>
          ))}
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12 }}>
          charge study ramp: {Math.round(curve.charge * 100)}%
          <input
            type="range" min="0" max="100" value={Math.round(curve.charge * 100)}
            onChange={(event) => setCharge(Number(event.target.value) / 100)}
            style={{ flex: 1 }}
            aria-label="charge ramp"
          />
          <span className="fui-badge fui-badge-gold">speed ×{curve.speedFactor.toFixed(2)}</span>
        </label>
        <p className="fui-note" style={{ marginTop: 6 }}>{curve.note}</p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">TRAJECTORY COMPARISON — STUDY MODEL (ARBITRARY UNITS)</div>
        <svg viewBox={`0 0 ${arcs.W} ${arcs.H}`} style={{ width: "100%", height: 180, margin: "10px 0" }} role="img" aria-label="throw arc comparison">
          {arcs.series.map((s) => (
            <path
              key={s.classKey}
              d={arcs.toPath(s.points)}
              fill="none"
              stroke={s.classKey === "standard" ? "#00E5FF" : s.classKey === "hammer" ? "#FFB800" : "#10B981"}
              strokeWidth="2"
            />
          ))}
        </svg>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <span className="fui-badge fui-badge-cyan">standard 1.0×</span>
          <span className="fui-badge fui-badge-gold">hammer 0.85×</span>
          <span className="fui-badge fui-badge-emerald">spear 1.10×</span>
        </div>
        <p className="fui-prov" style={{ marginTop: 6 }}>
          Pure-math study plot in arbitrary units at 60 Hz — plot-only, not game telemetry, no hitbox truth.
        </p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">THROW LIFECYCLE — 2-BOUNCE LIMIT · {THROW_WINDOWS.selfPickupFrames}F PICKUP · {THROW_WINDOWS.fadeoutFrames}F FADEOUT</div>
        <div style={{ display: "flex", gap: 2, margin: "10px 0", flexWrap: "wrap" }}>
          {timeline.strip.map((entry) => (
            <div
              key={entry.frame}
              title={`frame ${entry.frame}: ${entry.phase}`}
              style={{
                width: 16, height: 26, borderRadius: 3,
                background: PHASE_COLORS[entry.phase] ?? "var(--fui-stroke)",
                opacity: entry.phase === "active" ? 0.9 : entry.phase === "pickup-closing" ? 0.75 : 0.5,
              }}
              aria-label={`frame ${entry.frame} ${entry.phase}`}
            />
          ))}
        </div>
        <div className="fui-grid">
          {timeline.phases.map((phase) => (
            <div key={phase.phase} className="fui-entry">
              <div className="fui-entry-meta">{phase.phase.toUpperCase()} · FRAMES {phase.window}</div>
              <div className="fui-entry-route">{phase.meaning}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">THROW → UNARMED RHYTHM DRILL — {drill.windowFrames}F TARGET WINDOW</div>
        <p className="fui-note" style={{ marginTop: 6 }}>{drill.note}</p>
        <div className="fui-grid">
          {drill.steps.map((step) => (
            <div key={step.step} className="fui-entry">
              <div className="fui-entry-meta">STEP {step.step} · {step.label} · {step.frames}</div>
              <div className="fui-entry-route">{step.feedback}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>
          {drill.bands.map((band) => (
            <span key={band.band} className={`fui-badge ${band.band === "on-time" ? "fui-badge-emerald" : band.band === "early" ? "fui-badge-cyan" : "fui-badge-crimson"}`}>
              {band.band}: {band.meaning}
            </span>
          ))}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">SETUP CATALOG — FOUR DOCUMENTED FAMILIES</div>
        <div className="fui-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          {THROW_SETUP_CATALOG.map((entry) => (
            <div key={entry.id} className="fui-card" style={{ margin: 0 }}>
              <div className="fui-eyebrow">{entry.title}</div>
              <p style={{ margin: "6px 0" }}>{entry.intent}</p>
              <p className="fui-prov" style={{ margin: 0 }}>{entry.verify}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">PATCH 11.00 — THREE-ZONE WEAPON-SPAWN POSITIONING</div>
        <div className="fui-grid" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
          {THREE_ZONE_SPAWN_RULES.zones.map((zone) => (
            <div key={zone.id} className="fui-entry">
              <div className="fui-entry-meta">{zone.label}</div>
              <div className="fui-entry-route">{zone.meaning}</div>
            </div>
          ))}
        </div>
        <p className="fui-prov" style={{ marginTop: 6 }}>{THREE_ZONE_SPAWN_RULES.note}</p>
      </div>

      <p className="fui-prov">
        Provenance: {WEAPON_THROW_PROVENANCE.sourceTitle} · checked {WEAPON_THROW_PROVENANCE.checkedDate} · 90-day review
        horizon · confidence {WEAPON_THROW_PROVENANCE.confidence} · awaitingValidation · patch scope 11.00.
      </p>
    </div>
  );
}
