// SAGE FORGE — Onboarding Tour (R4): first-run guided introduction with
// spotlight steps, Next / Back / Skip, and progress dots (1 of 7).
// Launches automatically on first visit; persisted under forge.onboarding.v1;
// re-triggerable from the topbar button and Settings ("Replay Intro Tour").
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

const ONBOARDING_KEY = "forge.onboarding.v1";

export const TOUR_STEPS = [
  {
    id: "tour-dashboard",
    targetSelector: "#view-overview h1",
    title: "Command Centre & the Single-Focus Ring",
    body: "This is your dashboard: one hero focus from the coach engine, a 3-step action rail, your 7-day consistency chart and the .replay quick-drop. Nine destinations live in the left rail (hotkeys 1–9).",
  },
  {
    id: "tour-replay",
    targetSelector: ".nav-item[data-view='replays']",
    title: ".replay Reader & Replay Cinema",
    body: "Drop a .replay file here (drag & drop or the file picker). Forge decodes formats 268–272 locally, validates the embedded checksum, and the Replay Studio turns recorded input states into a watchable, watermarked WebM render — input-data reconstruction, never game footage.",
  },
  {
    id: "tour-weapon-lab",
    targetSelector: ".nav-item[data-view='pro']",
    title: "15-Weapon Combo & Timing Lab",
    body: "Open the R4 Workspace (top bar) for the Weapon Lab: all fifteen weapons, each with true combos, strings, dodge-read trees and kill confirms — every entry carries its provenance badge and a Training-Mode verification procedure, plus a millisecond timing trainer.",
  },
  {
    id: "tour-simulator",
    targetSelector: ".nav-item[data-view='pro']",
    title: "Brawlhalla Training Mode Simulator",
    body: "Training Lab → Movement simulator is the 60 Hz Forge-approximation sandbox with real movement challenges. The R4 Workspace's Forge Arena adds boss trials scaled to your weakest habit — always labelled a Forge approximation, never game telemetry.",
  },
  {
    id: "tour-companion",
    targetSelector: ".nav-item[data-view='settings']",
    title: "EAC-Safe Live Companion",
    body: "R4 Workspace → Live Companion: browser screen capture + canvas pixel sampling + Web Audio cues. Zero game hooks — frames never leave your machine. Calibrate stock/damage zones and train cadence with the frame metronome.",
  },
  {
    id: "tour-competitive",
    targetSelector: ".nav-item[data-view='competitive']",
    title: "R4 Competitive Prep Hub",
    body: "Stage striking boards, 2v2 synergy, the ruleset registry, set-prep dossiers and side-by-side replay comparison (deltas from recorded inputs only). Ranked scouting runs through the fail-closed official API bridge.",
  },
  {
    id: "tour-coach",
    targetSelector: null,
    title: "Your Floating AI Coach (bottom-left)",
    body: "The orb in the bottom-left is your persistent AI coach: context-aware of the replay or weapon you have open, with quick prompts and an offline deterministic rule coach when no API key is active. Say hello to finish the tour.",
  },
];

function readOnboarding(storage = window.localStorage) {
  try {
    const raw = storage.getItem(ONBOARDING_KEY);
    return raw ? JSON.parse(raw) : { completed: false, version: 1 };
  } catch {
    return { completed: false, version: 1 };
  }
}

export function shouldAutoLaunchTour(storage = window.localStorage) {
  const state = readOnboarding(storage);
  return !state.completed;
}

export function markTourCompleted(storage = window.localStorage) {
  try {
    storage.setItem(ONBOARDING_KEY, JSON.stringify({ completed: true, version: 1, completedAt: new Date().toISOString() }));
  } catch { /* storage unavailable: tour simply re-offers next visit */ }
}

function rectFor(selector) {
  if (!selector) return null;
  try {
    const node = document.querySelector(selector);
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    if (rect.width < 4 && rect.height < 4) return null;
    return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  } catch {
    return null;
  }
}

export default function OnboardingTour({ forceOpen = false, onClose = () => {} }) {
  const [open, setOpen] = useState(Boolean(forceOpen));
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const cardRef = useRef(null);

  const step = TOUR_STEPS[Math.min(stepIndex, TOUR_STEPS.length - 1)];

  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);

  useEffect(() => {
    if (open && shouldAutoLaunchTour() === false && !forceOpen && stepIndex === 0) {
      // Only auto-launch once; manual opens bypass this.
    }
  }, [open, forceOpen, stepIndex]);

  const finish = useCallback(() => {
    markTourCompleted();
    setOpen(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const measure = () => setRect(rectFor(step.targetSelector));
    measure();
    const timer = setTimeout(measure, 350);
    window.addEventListener("resize", measure);
    return () => { clearTimeout(timer); window.removeEventListener("resize", measure); };
  }, [open, step]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") finish();
      if (event.key === "ArrowRight") setStepIndex((index) => Math.min(index + 1, TOUR_STEPS.length - 1));
      if (event.key === "ArrowLeft") setStepIndex((index) => Math.max(index - 1, 0));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, finish]);

  // Auto-launch on first visit (once the shell has rendered), and re-open
  // from the topbar "Intro tour" button via the forge:open-tour event.
  useEffect(() => {
    if (forceOpen) return;
    const timer = setTimeout(() => {
      if (shouldAutoLaunchTour()) setOpen(true);
    }, 900);
    const onOpenTour = () => { setStepIndex(0); setOpen(true); };
    window.addEventListener("forge:open-tour", onOpenTour);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("forge:open-tour", onOpenTour);
    };
  }, [forceOpen]);

  const cardPosition = useMemo(() => {
    if (rect) {
      const below = rect.top + rect.height + 14;
      const fitsBelow = below + 220 < window.innerHeight;
      return fitsBelow
        ? { top: below, left: Math.max(12, Math.min(rect.left, window.innerWidth - 460)) }
        : { top: Math.max(12, rect.top - 234), left: Math.max(12, Math.min(rect.left, window.innerWidth - 460)) };
    }
    return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  }, [rect]);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="SAGE FORGE introduction tour">
      <div className="fui-tour-overlay" onClick={finish} />
      {rect && (
        <div
          className="fui-tour-spotlight"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
        />
      )}
      <div className="fui-tour-card" style={cardPosition} ref={cardRef}>
        <div className="fui-tour-step-label">Introduction · Step {stepIndex + 1} of {TOUR_STEPS.length}</div>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <div className="fui-tour-actions">
          <button type="button" className="fui-btn fui-btn-quiet" onClick={finish}>Skip tour</button>
          <button
            type="button" className="fui-btn" disabled={stepIndex === 0}
            onClick={() => setStepIndex((index) => Math.max(index - 1, 0))}
          >Back</button>
          {stepIndex < TOUR_STEPS.length - 1 ? (
            <button type="button" className="fui-btn fui-btn-primary" onClick={() => setStepIndex((index) => index + 1)}>Next</button>
          ) : (
            <button type="button" className="fui-btn fui-btn-primary" onClick={finish}>Start training</button>
          )}
          <div className="fui-tour-dots" aria-hidden="true">
            {TOUR_STEPS.map((entry, index) => (
              <span key={entry.id} className={`fui-tour-dot${index === stepIndex ? " active" : ""}`} />
            ))}
          </div>
        </div>
        <div className="fui-tour-progress" style={{ marginTop: 10 }}>
          {stepIndex + 1} / {TOUR_STEPS.length} · Esc skips · Arrow keys navigate
        </div>
      </div>
    </div>
  );
}
