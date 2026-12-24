// SAGE FORGE — Forge Arena (R4): boss trials + the bridge into the 60 Hz
// Training Simulator. The simulator physics stay in the audited static
// engine (movement-simulator.js) — this page launches its challenges with
// honest labels and reads stored personal bests.
import React, { useEffect, useState } from "react";
import { MOVEMENT_CHALLENGES, loadMovementChallengeResults } from "../../movement-challenges.js";
import { buildDailyDojo } from "../../gamification.js";
import { loadPlayerModel } from "../../player-model.js";
import { openStaticView } from "../bridge.js";

export default function ForgeArenaPage() {
  const [history, setHistory] = useState(() => loadMovementChallengeResults());
  const [dojo] = useState(() => buildDailyDojo(loadPlayerModel()));

  useEffect(() => {
    const timer = setInterval(() => setHistory(loadMovementChallengeResults()), 2000);
    return () => clearInterval(timer);
  }, []);

  const bests = new Map();
  for (const result of history) {
    const id = result.challengeId;
    if (!bests.has(id) || (result.completedAt ?? "") > (bests.get(id).completedAt ?? "")) bests.set(id, result);
  }

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">FORGE ARENA · BOSS TRIALS &amp; MECHANICS GAMES</div>
        <h3>Today's boss: {dojo.boss.name} <span className="fui-badge fui-badge-gold">{dojo.boss.difficulty}</span></h3>
        <p className="fui-note">
          Boss trials scale to your weakest recorded habit ({dojo.boss.weakHabit}). Stage 1 runs in the 60 Hz sandbox,
          stage 2 in the Weapon Lab timing trainer, stage 3 in the Daily Dojo quiz — all Forge approximations with
          model signatures, never game telemetry.
        </p>
        <div className="fui-entry-meta" style={{ marginTop: 10 }}>
          <button type="button" className="fui-btn fui-btn-primary" onClick={() => openStaticView("simulator")}>Open the 60 Hz Simulator</button>
          <button type="button" className="fui-btn" onClick={() => openStaticView("library")}>Open the Challenge Library</button>
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">MOVEMENT CHALLENGES &amp; PERSONAL BESTS</div>
        {MOVEMENT_CHALLENGES.map((challenge) => {
          const best = bests.get(challenge.id);
          return (
            <div key={challenge.id} className="fui-entry">
              <div className="fui-entry-meta" style={{ justifyContent: "space-between" }}>
                <span><strong>{challenge.title ?? challenge.id}</strong> <span className="fui-badge fui-badge-cyan">{challenge.id}</span></span>
                <span className="fui-badge">{best ? `best attempt recorded` : "no attempt yet"}</span>
              </div>
              {challenge.detail && <p>{challenge.detail}</p>}
              {best && <p className="fui-note">Model signature: {best.modelSignature ?? "forge-approximation"} · recorded {best.completedAt ?? "recently"}</p>}
            </div>
          );
        })}
        <p className="fui-note">Every result carries the Forge model signature — sandbox output is practice structure, not game measurement.</p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">AUTHENTIC TRAINING MODE MENU (NATIVE GAME)</div>
        <h3>Settings mirror for real Training Mode</h3>
        <div className="fui-grid fui-grid-3">
          <div>
            <strong className="fui-note">Bot difficulty (native)</strong>
            <p className="fui-note">Pushover · Easy · Medium · Hard · Extreme · Chosen — the native bot ladder lives in the real game; Forge's sandbox does not claim bot-AI equivalence.</p>
          </div>
          <div>
            <strong className="fui-note">Dodge reaction (native)</strong>
            <p className="fui-note">None · Random · Neutral/Spot · In · Out · Up · Down · Up-In · Up-Out · Down-In · Down-Out — set these for the Weapon Lab verification procedures.</p>
          </div>
          <div>
            <strong className="fui-note">Reset controls (native)</strong>
            <p className="fui-note">Position reset · damage reset · show hitboxes/hurtboxes/stun · frame step — the honest measurement tools behind every catalog entry.</p>
          </div>
        </div>
        <p className="fui-note">Damage ramp White → Yellow → Orange → Red is a HUD styling reference only; Forge replays carry no damage values.</p>
      </div>
    </div>
  );
}
