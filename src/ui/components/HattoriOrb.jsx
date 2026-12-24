// SAGE FORGE — Hattori Orb (R4): the ONE-conversation launcher.
//
// v14.0.0 "One Hattori": the old FloatingCoachChat shipped a second composer,
// a second history store and a second offline coach brain alongside the
// unified AI Coach workspace (src/coach-view.js). The design specification
// forbids exactly that ("Do not put several independent chat composers on one
// screen", "There must be ONE conversation interface"), and the owner's
// standing order merges the AI Coach and Hattori into one.
//
// The orb therefore has NO composer, NO message log, NO quick-prompt senders
// and NO send path of its own. It is a status-honest launcher:
//   - its badge label comes from probeAiStatus (the same real probe the
//     unified conversation uses);
//   - its primary action opens the one coach conversation (destination 02);
//   - its popover offers navigation shortcuts into real workflows only.
// Every deterministic answer that used to live in the floating chat's private
// brain moved into the companion engine (src/companion/engine.js), so the
// unified conversation answers the same questions from one brain.
//
// The retired second-chat history key (forge.coach-chat.v1) is removed from
// localStorage on mount — the one conversation is memory-only by contract, so
// keeping the old persisted transcript would contradict it. Removal is local
// and silent; nothing was ever uploaded.
import React, { useEffect, useMemo, useState } from "react";
import { probeAiStatus, activeView, replaySummary, openStaticView, openR4Workspace } from "../bridge.js";

const RETIRED_HISTORY_KEY = "forge.coach-chat.v1";

/** Navigation-only shortcuts — every entry opens a real workspace. */
const WORKFLOW_LINKS = [
  { label: "Warmup & Daily Dojo", kind: "r4", target: "daily-dojo", hint: "The generated 15-minute warmup" },
  { label: "Weapon Lab timing drills", kind: "r4", target: "weapon-lab", hint: "Dodge-read and rhythm training" },
  { label: "Competitive Hub", kind: "static", target: "competitive", hint: "Rulesets, striking board, ranked data" },
  { label: "Road to Chosen", kind: "static", target: "journey", hint: "The bot-ladder training journey" },
];

export default function HattoriOrb() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState({ online: false, label: "OFFLINE MENTOR READY", source: "none" });

  useEffect(() => {
    probeAiStatus().then(setStatus);
    try { localStorage.removeItem(RETIRED_HISTORY_KEY); } catch { /* storage unavailable */ }
  }, []);

  const context = useMemo(() => ({
    view: activeView(),
    replay: replaySummary(),
  }), [open]);

  const openConversation = () => {
    setOpen(false);
    openStaticView("ai");
    window.dispatchEvent(new CustomEvent("forge:coach-focus-composer"));
  };

  const runLink = (link) => {
    setOpen(false);
    if (link.kind === "r4") openR4Workspace(link.target);
    else openStaticView(link.target);
  };

  return (
    <div className="hattori-orb" data-testid="forge-hattori-orb" data-orb-view={context.view ?? "unknown"}>
      <button
        type="button" className="hattori-orb-badge" aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        title={open ? "Close the coach launcher" : "Open the coach launcher"}
      >
        <img className="hattori-orb-avatar" src="assets/img/atlas/hattori.webp" alt="" aria-hidden="true" loading="lazy" />
        <span className="hattori-orb-text">
          <strong>Hattori</strong>
          <span className={status.online ? "hattori-orb-status-online" : "hattori-orb-status-offline"}>
            {status.label}{status.source === "python-sidecar" ? " · sidecar" : status.source === "node-server" ? " · Forge server" : ""}
          </span>
        </span>
        <span className="hattori-orb-chev" aria-hidden="true">{open ? "▾" : "▴"}</span>
      </button>
      {open && (
        <div className="hattori-orb-panel" role="dialog" aria-label="Coach launcher">
          <div className="hattori-orb-head">
            <strong>One coach, one conversation.</strong>
            <p>
              Hattori answers from a single conversation in the AI Coach workspace —
              Adaptive AI, Offline Mentor and Auto run inside it. {context.replay ? `Your replay ${context.replay.filename} is loaded there.` : "No replay is loaded in this session."}
            </p>
          </div>
          <button type="button" className="hattori-orb-open" onClick={openConversation}>
            Open the coach conversation →
          </button>
          <div className="hattori-orb-links" aria-label="Workflow shortcuts">
            {WORKFLOW_LINKS.map((link) => (
              <button key={link.label} type="button" className="hattori-orb-link" onClick={() => runLink(link)} title={link.hint}>
                <span>{link.label}</span>
                <small>{link.hint}</small>
              </button>
            ))}
          </div>
          <small className="hattori-orb-note">
            The old floating chat window is retired: one composer, one brain, one history rule (memory-only). Its stored transcript was removed from this device.
          </small>
        </div>
      )}
    </div>
  );
}
