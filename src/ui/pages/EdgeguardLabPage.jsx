// SAGE FORGE — Edgeguard & Ledge-Control Lab (R4, Blueprint D Module 1).
// Interactive 4-option ledge-trap matrix, the qualitative wall-slip countdown
// visualizer, 15 weapon edgeguard gameplans, and the seeded two-role offstage
// gauntlet generator. Every number on this page is community-referenced and
// printed with its provenance — zero frame data, zero damage truth.
import React, { useMemo, useState } from "react";
import {
  LEDGE_STATES,
  WALL_SLIP_MODEL,
  listEdgeguardWeapons,
  getEdgeguardPlan,
  createLedgeTrapMatrix,
  createGauntletScenario,
  EDGEGUARD_PROVENANCE,
} from "../../edgeguard-engine.js";

const weapons = listEdgeguardWeapons();

function labelClass(weaponId) {
  return weaponId.replace(/(^|-)([a-z])/g, (_, __, char) => char.toUpperCase());
}

export default function EdgeguardLabPage() {
  const [weapon, setWeapon] = useState("scythe");
  const [role, setRole] = useState("edgeguarder");
  const [seed, setSeed] = useState("20261113");
  const plan = useMemo(() => getEdgeguardPlan(weapon), [weapon]);
  const matrix = useMemo(() => createLedgeTrapMatrix({ weapon, seed: Number(seed) || 20261113 }), [weapon, seed]);
  const scenario = useMemo(
    () => createGauntletScenario({ role, weapon, seed: Number(seed) || 20261113 }),
    [role, weapon, seed]
  );
  const wallSlip = WALL_SLIP_MODEL;

  return (
    <div className="fui-page">
      <header className="fui-header-spacer" />
      <h2>Edgeguard &amp; Ledge-Control Lab</h2>
      <p className="fui-note">
        Four documented ledge states, the wall-slip countdown model, weapon gameplans and a seeded
        offstage gauntlet for the 60 Hz simulator. Community-referenced study aid — every read must be
        verified in Training Mode before you trust it in a set.
      </p>

      <div className="fui-card">
        <div className="fui-eyebrow">WEAPON GAMEPLAN — ALL 15</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
          {weapons.map((id) => (
            <button
              key={id} type="button"
              className={`fui-btn ${id === weapon ? "fui-btn-primary" : "fui-btn-quiet"}`}
              onClick={() => setWeapon(id)}
            >
              {labelClass(id)}
            </button>
          ))}
        </div>
        <p style={{ margin: 0 }}>
          <strong>{labelClass(weapon)}</strong> · stance <span className="fui-badge fui-badge-cyan">{plan.stance}</span>{" "}
          · offstage risk tier <span className="fui-badge fui-badge-gold">{plan.riskTier}/5</span>
        </p>
        <p className="fui-note" style={{ marginTop: 6 }}>{plan.note}</p>
        <div className="fui-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          {LEDGE_STATES.map((state) => (
            <div key={state.id} className="fui-card" style={{ margin: 0 }}>
              <div className="fui-eyebrow">{state.label}</div>
              <p style={{ margin: "6px 0" }}>{state.summary}</p>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {state.coverFamilies.map((family) => <li key={family}>{family}</li>)}
              </ul>
              <p className="fui-prov" style={{ margin: "6px 0 0" }}>⚠ {state.riskNote}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">SEEDED LEDGE-TRAP TRAINING MATRIX — 8 REPS</div>
        <p className="fui-note" style={{ marginTop: 6 }}>{matrix.note}</p>
        <div className="fui-grid">
          {matrix.schedule.map((entry) => (
            <div key={entry.rep} className="fui-entry">
              <div className="fui-entry-meta">REP {entry.rep} · {entry.stateLabel}</div>
              <div className="fui-entry-route">{entry.coverFamilies.join(" · ")}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">WALL-SLIP COUNTDOWN MODEL — QUALITATIVE STAGES</div>
        <p className="fui-note" style={{ marginTop: 6 }}>{wallSlip.schemaNote}</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
          {wallSlip.stages.map((stage) => (
            <div
              key={stage.stage}
              className="fui-card"
              style={{
                margin: 0, minWidth: 150, flex: "1 1 150px",
                borderColor: stage.stage === "clean" ? "var(--fui-stroke)"
                  : stage.stage === "revoked-dodge" ? "rgba(255,59,92,0.5)"
                  : stage.stage.startsWith("revoked") ? "rgba(255,184,0,0.5)"
                  : "rgba(255,184,0,0.3)",
              }}
            >
              <div className="fui-eyebrow">TOUCH {stage.touches} · {stage.stage.toUpperCase()}</div>
              <div style={{ fontSize: 22, letterSpacing: 2, margin: "4px 0" }}>
                {stage.stage === "clean" ? "✓" : stage.stage === "warned" ? "!" : stage.stage === "critical" ? "!!" : "✕"}
              </div>
              <div style={{ fontSize: 12 }}>
                jump: {stage.jump ? "intact" : "revoked"} · dodge: {stage.dodge ? "intact" : "revoked"}
              </div>
            </div>
          ))}
        </div>
        <p className="fui-note" style={{ marginTop: 6 }}>
          The exclamation sequence is community-documented; the wiki publishes no exact counter, so
          none is claimed. {EDGEGUARD_PROVENANCE.note}
        </p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">OFFSTAGE GAUNTLET — SEEDED SIMULATOR SCENARIO</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "10px 0", alignItems: "center" }}>
          <button
            type="button"
            className={`fui-btn ${role === "edgeguarder" ? "fui-btn-primary" : "fui-btn-quiet"}`}
            onClick={() => setRole("edgeguarder")}
          >Role A — Edgeguarder</button>
          <button
            type="button"
            className={`fui-btn ${role === "recoverer" ? "fui-btn-primary" : "fui-btn-quiet"}`}
            onClick={() => setRole("recoverer")}
          >Role B — Recoverer</button>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            seed
            <input
              value={seed}
              onChange={(event) => setSeed(event.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
              style={{ width: 110, background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "6px 8px", color: "var(--fui-text)", fontFamily: "inherit" }}
              aria-label="scenario seed"
            />
          </label>
        </div>
        <p style={{ margin: "6px 0" }}><strong>{scenario.roleLabel}</strong> · {labelClass(scenario.weapon)}</p>
        <p className="fui-note" style={{ margin: "6px 0" }}>{scenario.spawn}</p>
        <p style={{ margin: "6px 0" }}>🎯 {scenario.objective}</p>
        <p className="fui-prov" style={{ margin: "6px 0" }}>✕ fail: {scenario.failCondition}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "8px 0" }}>
          {Object.entries(scenario.resources).map(([key, value]) => (
            <span key={key} className="fui-badge fui-badge-cyan">{key}: {value}</span>
          ))}
          {scenario.bot.damageBand && <span className="fui-badge fui-badge-gold">bot damage band: {scenario.bot.damageBand}</span>}
          {scenario.bot.recoveryHabit && <span className="fui-badge fui-badge-gold">habit: {scenario.bot.recoveryHabit.label}</span>}
        </div>
        <p className="fui-note" style={{ margin: "6px 0" }}>
          Trap coverage this seed trains against: {scenario.bot.trapCoverage.map((id) => LEDGE_STATES.find((s) => s.id === id)?.label ?? id).join(" · ")}
        </p>
        <p className="fui-prov" style={{ margin: 0 }}>{scenario.bot.difficultyLabel}</p>
        <p className="fui-prov" style={{ marginTop: 6 }}>{scenario.simulatorNote}</p>
      </div>

      <p className="fui-prov">
        Provenance: {EDGEGUARD_PROVENANCE.sourceKind} · {EDGEGUARD_PROVENANCE.sourceTitle} · checked {EDGEGUARD_PROVENANCE.checkedDate} ·
        90-day review horizon · confidence {EDGEGUARD_PROVENANCE.confidence} · {EDGEGUARD_PROVENANCE.awaitingValidation ? "awaitingValidation" : ""} ·{" "}
        verify in Training Mode before trusting.
      </p>
    </div>
  );
}
