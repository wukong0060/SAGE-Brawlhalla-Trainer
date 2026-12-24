// SAGE FORGE — Competitive Prep (R4): ruleset registry, striking board,
// set-prep dossiers, and side-by-side replay comparison (RPLY-017).
import React, { useMemo, useState } from "react";
import {
  RULESET_REGISTRY, STRIKING_ORDERS, simulateStrikingSequence,
  validateSetPrepDossier, loadSetPrepDossiers, saveSetPrepDossiers, compareReplays,
} from "../../competitive-prep.js";
import { readReplayBinaryFile } from "../../replay-binary.js";
import { replaySummary } from "../bridge.js";

function StrikingBoard() {
  const pool = useMemo(() => [...RULESET_REGISTRY.tournament1v1.stages], []);
  const [myBans, setMyBans] = useState([]);
  const [result, setResult] = useState(null);

  const toggleBan = (stage) => {
    setMyBans((bans) => bans.includes(stage) ? bans.filter((entry) => entry !== stage) : [...bans, stage].slice(0, 4));
  };

  return (
    <div className="fui-card">
      <div className="fui-eyebrow">STRIKING BOARD · {RULESET_REGISTRY.tournament1v1.strikingOrder}</div>
      <h3>Tap stages in your strike priority, then simulate</h3>
      <div className="fui-entry-meta">
        {pool.map((stage) => (
          <button
            key={stage} type="button"
            className={`fui-tab${myBans.includes(stage) ? " active" : ""}`}
            onClick={() => toggleBan(stage)}
          >{stage}</button>
        ))}
      </div>
      <button type="button" className="fui-btn fui-btn-primary" onClick={() => {
        const order = STRIKING_ORDERS.find((entry) => entry.id === RULESET_REGISTRY.tournament1v1.strikingOrder);
        setResult(simulateStrikingSequence(pool, order, myBans, [...pool].reverse().filter((stage) => !myBans.includes(stage))));
      }}>Simulate the sequence</button>
      {result && (
        <div className="fui-entry">
          {result.taken.map((entry, index) => (
            <p key={index} className="fui-note">
              {index + 1}. <strong>{entry.actor}</strong> {entry.action} <strong>{entry.stage}</strong>
            </p>
          ))}
          <p className="fui-note">Final stage: <strong style={{ color: "var(--fui-accent-gold)" }}>{result.finalStage}</strong></p>
          <p className="fui-prov">{result.note}</p>
        </div>
      )}
    </div>
  );
}

function SetPrepPlanner() {
  const [dossiers, setDossiers] = useState(() => loadSetPrepDossiers());
  const [draft, setDraft] = useState({ opponent: "", mainLegend: "", pocketLegend: "", banPriorities: "", gameplan: "", adaptationChecklist: "" });
  const [error, setError] = useState(null);

  const save = () => {
    const candidate = {
      id: `dossier-${Date.now()}`,
      opponent: draft.opponent,
      mainLegend: draft.mainLegend,
      pocketLegend: draft.pocketLegend || undefined,
      banPriorities: draft.banPriorities.split(",").map((entry) => entry.trim()).filter(Boolean),
      midSetAdaptation: draft.adaptationChecklist.split("\n").map((entry) => entry.trim()).filter(Boolean),
      gameplan: draft.gameplan,
    };
    const validated = validateSetPrepDossier(candidate);
    if (!validated.ok) { setError(validated.errors.join("; ")); return; }
    const next = [validated.value, ...dossiers].slice(0, 100);
    setDossiers(next);
    saveSetPrepDossiers(next);
    setDraft({ opponent: "", mainLegend: "", pocketLegend: "", banPriorities: "", gameplan: "", adaptationChecklist: "" });
    setError(null);
  };

  return (
    <div className="fui-card">
      <div className="fui-eyebrow">SET-PREPARATION &amp; COUNTERPICK PLANNER (PRO-007/008)</div>
      <h3>Opponent dossier</h3>
      <p className="fui-note">User-authored records: pseudonymous labels fine — main/pocket legends, ban priorities, mid-set IF/THEN triggers.</p>
      <div className="fui-entry-meta">
        <input type="text" placeholder="Opponent label" value={draft.opponent} onChange={(e) => setDraft({ ...draft, opponent: e.target.value })} style={inputStyle} />
        <input type="text" placeholder="Main legend" value={draft.mainLegend} onChange={(e) => setDraft({ ...draft, mainLegend: e.target.value })} style={inputStyle} />
        <input type="text" placeholder="Pocket legend" value={draft.pocketLegend} onChange={(e) => setDraft({ ...draft, pocketLegend: e.target.value })} style={inputStyle} />
      </div>
      <div className="fui-entry-meta" style={{ marginTop: 8 }}>
        <input type="text" placeholder="Ban priorities (comma-separated stages)" value={draft.banPriorities} onChange={(e) => setDraft({ ...draft, banPriorities: e.target.value })} style={{ ...inputStyle, width: "100%" }} />
      </div>
      <textarea placeholder="Mid-set adaptation triggers (one IF/THEN per line)" value={draft.adaptationChecklist} onChange={(e) => setDraft({ ...draft, adaptationChecklist: e.target.value })} rows={3} style={{ ...inputStyle, width: "100%", marginTop: 8 }} />
      <textarea placeholder="Gameplan notes" value={draft.gameplan} onChange={(e) => setDraft({ ...draft, gameplan: e.target.value })} rows={3} style={{ ...inputStyle, width: "100%", marginTop: 8 }} />
      {error && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{error}</p>}
      <button type="button" className="fui-btn fui-btn-primary" style={{ marginTop: 10 }} onClick={save}>Save dossier</button>
      {dossiers.map((dossier) => (
        <div key={dossier.id} className="fui-entry">
          <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
            <strong>{dossier.opponent}</strong>
            <button type="button" className="fui-btn fui-btn-quiet" onClick={() => { const next = dossiers.filter((d) => d.id !== dossier.id); setDossiers(next); saveSetPrepDossiers(next); }}>Remove</button>
          </div>
          <p className="fui-note">Main: {dossier.mainLegend}{dossier.pocketLegend ? ` · Pocket: ${dossier.pocketLegend}` : ""}</p>
          {dossier.banPriorities.length > 0 && <p className="fui-note">Ban priorities: {dossier.banPriorities.join(", ")}</p>}
          {dossier.adaptationChecklist.length > 0 && dossier.adaptationChecklist.map((trigger, index) => <p key={index} className="fui-note">▸ {trigger}</p>)}
          {dossier.gameplan && <p className="fui-note">{dossier.gameplan}</p>}
        </div>
      ))}
    </div>
  );
}

const inputStyle = { background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "7px 10px", color: "var(--fui-text)", fontFamily: "inherit" };

function DualCompare() {
  const [replayA, setReplayA] = useState(null);
  const [replayB, setReplayB] = useState(null);
  const [entityA, setEntityA] = useState(1);
  const [entityB, setEntityB] = useState(1);
  const [error, setError] = useState(null);
  const loaded = replaySummary();

  const pickFile = async (event, setter) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const decoded = await readReplayBinaryFile(file);
      setter(decoded);
      setError(null);
    } catch (decodeError) {
      setError(decodeError.message);
    }
  };

  const comparison = replayA && replayB ? compareReplays(replayA, replayB, Number(entityA), Number(entityB)) : null;

  return (
    <div className="fui-card">
      <div className="fui-eyebrow">SIDE-BY-SIDE REPLAY COMPARISON (RPLY-017)</div>
      <h3>What changed between two games?</h3>
      <p className="fui-note">
        Deltas are computed strictly from recorded input timelines: input rate, dodge tempo, jump tempo, attack tempo
        and first-KO timing. No positions, no damage, no hit claims.
      </p>
      {loaded && <p className="fui-note">Shell replay loaded: {loaded.filename} — pick two files below to compare, or compare the shell replay against a file.</p>}
      <div className="fui-entry-meta">
        <label className="fui-note">Replay A: <input type="file" accept=".replay" onChange={(e) => pickFile(e, setReplayA)} /></label>
        <label className="fui-note">Replay B: <input type="file" accept=".replay" onChange={(e) => pickFile(e, setReplayB)} /></label>
        <label className="fui-note">Entity A <input type="number" min="0" max="7" value={entityA} onChange={(e) => setEntityA(e.target.value)} style={inputStyle} /></label>
        <label className="fui-note">Entity B <input type="number" min="0" max="7" value={entityB} onChange={(e) => setEntityB(e.target.value)} style={inputStyle} /></label>
      </div>
      {error && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{error}</p>}
      {comparison && (
        <div className="fui-entry">
          {comparison.comparable ? (
            <>
              <p className="fui-note">A: {comparison.a.ref} — {comparison.a.inputsPerMinute} inputs/min · {comparison.a.dodgesPerMinute} dodges/min</p>
              <p className="fui-note">B: {comparison.b.ref} — {comparison.b.inputsPerMinute} inputs/min · {comparison.b.dodgesPerMinute} dodges/min</p>
              <p className="fui-note">Δ inputs/min {comparison.deltas.inputsPerMinute >= 0 ? "+" : ""}{comparison.deltas.inputsPerMinute} · Δ dodges/min {comparison.deltas.dodgesPerMinute >= 0 ? "+" : ""}{comparison.deltas.dodgesPerMinute} · Δ attacks/min {comparison.deltas.attacksPerMinute >= 0 ? "+" : ""}{comparison.deltas.attacksPerMinute}</p>
              {comparison.deltas.firstKoDeltaMs !== null && <p className="fui-note">First recorded KO Δ: {Math.round(comparison.deltas.firstKoDeltaMs / 1000)}s</p>}
              <p className="fui-prov">{comparison.boundary} {comparison.interpretation}</p>
            </>
          ) : <p className="fui-note">{comparison.reason}</p>}
        </div>
      )}
    </div>
  );
}

export default function CompetitivePrepPage() {
  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">TOURNAMENT RULESET REGISTRY (CAP-052)</div>
        <h3>Patch-tagged pools &amp; striking orders</h3>
        <div className="fui-grid fui-grid-3">
          <div className="fui-entry">
            <strong>{RULESET_REGISTRY.ranked1v1.label}</strong>
            <p className="fui-note">{RULESET_REGISTRY.ranked1v1.stages.length} stages · patch {RULESET_REGISTRY.ranked1v1.patchScope}</p>
            <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>Removed by patches: {RULESET_REGISTRY.ranked1v1.removedStages.map((s) => `${s.name} (${s.removedBy})`).join(", ")}</p>
          </div>
          <div className="fui-entry">
            <strong>{RULESET_REGISTRY.tournament1v1.label}</strong>
            <p className="fui-note">{RULESET_REGISTRY.tournament1v1.stages.join(", ")}</p>
            <p className="fui-note">Striking {RULESET_REGISTRY.tournament1v1.strikingOrder} · gadgets {RULESET_REGISTRY.tournament1v1.gadgets}</p>
          </div>
          <div className="fui-entry">
            <strong>{RULESET_REGISTRY.tournament2v2.label}</strong>
            <p className="fui-note">Friendly fire {RULESET_REGISTRY.tournament2v2.friendlyFire} · striking {RULESET_REGISTRY.tournament2v2.strikingOrder}</p>
          </div>
          <div className="fui-entry">
            <strong>{RULESET_REGISTRY.inGameTournaments.label}</strong>
            <p className="fui-note">patch {RULESET_REGISTRY.inGameTournaments.patchScope} · checked {RULESET_REGISTRY.inGameTournaments.checkedDate}</p>
            <p className="fui-note">{RULESET_REGISTRY.inGameTournaments.structure}</p>
            <p className="fui-note">Pool rotation (official): {RULESET_REGISTRY.inGameTournaments.poolChanges.join(" ")}</p>
            {RULESET_REGISTRY.inGameTournaments.openBeta && (
              <p className="fui-note">Open Beta (patch {RULESET_REGISTRY.inGameTournaments.openBeta.patchScope} · checked {RULESET_REGISTRY.inGameTournaments.openBeta.checkedDate}): {RULESET_REGISTRY.inGameTournaments.openBeta.summary}</p>
            )}
          </div>
        </div>
        <p className="fui-prov">{RULESET_REGISTRY.provenance}</p>
      </div>
      <StrikingBoard />
      <SetPrepPlanner />
      <DualCompare />
    </div>
  );
}
