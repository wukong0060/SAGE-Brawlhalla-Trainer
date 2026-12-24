// SAGE FORGE — R4 Workspace: the React overlay hosting the new destinations.
// Lazy-loaded route-level chunks (React.lazy + Suspense) keep the initial
// bundle small (QA-005). Opened via the topbar button, the coach deep links,
// or the Shift+R hotkey.
import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { onForgeEvent, openStaticView } from "../bridge.js";

const WeaponLabPage = lazy(() => import("../pages/WeaponLabPage.jsx"));
const ForgeArenaPage = lazy(() => import("../pages/ForgeArenaPage.jsx"));
const LiveCompanionPage = lazy(() => import("../pages/LiveCompanionPage.jsx"));
const CompetitivePrepPage = lazy(() => import("../pages/CompetitivePrepPage.jsx"));
const DailyDojoPage = lazy(() => import("../pages/DailyDojoPage.jsx"));
const WorkoutBuilderPage = lazy(() => import("../pages/WorkoutBuilderPage.jsx"));
const VodStudyPage = lazy(() => import("../pages/VodStudyPage.jsx"));
const RankingsHubPage = lazy(() => import("../pages/RankingsHubPage.jsx"));
const LegendGuidePage = lazy(() => import("../pages/LegendGuidePage.jsx"));
const SystemHubPage = lazy(() => import("../pages/SystemHubPage.jsx"));
const EdgeguardLabPage = lazy(() => import("../pages/EdgeguardLabPage.jsx"));
const WeaponThrowLabPage = lazy(() => import("../pages/WeaponThrowLabPage.jsx"));
const ResearchHubPage = lazy(() => import("../pages/ResearchHubPage.jsx"));
const TournamentLeaguePage = lazy(() => import("../pages/TournamentLeaguePage.jsx"));
const GhostStudyPage = lazy(() => import("../pages/GhostStudyPage.jsx"));
const FrameAcademyPage = lazy(() => import("../pages/FrameAcademyPage.jsx"));
const DodgeIntelligencePage = lazy(() => import("../pages/DodgeIntelligencePage.jsx"));

export const R4_TABS = [
  { id: "weapon-lab", num: "01", label: "Weapon Lab", sub: "15 weapons · timing trainer", component: WeaponLabPage },
  { id: "forge-arena", num: "02", label: "Forge Arena", sub: "boss trials · simulator bridge", component: ForgeArenaPage },
  { id: "daily-dojo", num: "03", label: "Daily Dojo", sub: "warmup · quizzes · tilt guard", component: DailyDojoPage },
  { id: "live-companion", num: "04", label: "Live Companion", sub: "EAC-safe screen/audio coach", component: LiveCompanionPage },
  { id: "competitive-prep", num: "05", label: "Competitive Prep", sub: "rulesets · striking · dossiers", component: CompetitivePrepPage },
  { id: "workouts", num: "06", label: "Workout Builder", sub: "playlists · drill packs", component: WorkoutBuilderPage },
  { id: "vod-study", num: "07", label: "VOD Study", sub: "nocookie embeds · A-B loops", component: VodStudyPage },
  { id: "rankings", num: "08", label: "Rankings Hub", sub: "leaderboards · rank tracker", component: RankingsHubPage },
  { id: "legend-guide", num: "09", label: "Legend Guide", sub: "70 legends · stance wheel", component: LegendGuidePage },
  { id: "system-hub", num: "10", label: "System Hub", sub: "capability health · backup", component: SystemHubPage },
  { id: "edgeguard-lab", num: "11", label: "Edgeguard Lab", sub: "ledge matrix · wall-slip · gauntlet", component: EdgeguardLabPage },
  { id: "weapon-throw", num: "12", label: "Weapon-Throw Lab", sub: "modifiers · pickup window · rhythm", component: WeaponThrowLabPage },
  { id: "research-hub", num: "13", label: "Research Hub", sub: "5-tier index · synthesis", component: ResearchHubPage },
  { id: "tournament-league", num: "14", label: "Tournament & League", sub: "8 formats · Glicko-2 ladder", component: TournamentLeaguePage },
  { id: "ghost-study", num: "15", label: "Ghost Study", sub: "replay · pro · rival · overlay", component: GhostStudyPage },
  { id: "frame-academy", num: "16", label: "Frame Academy", sub: "glossary · frame-time lab", component: FrameAcademyPage },
  { id: "dodge-intelligence", num: "17", label: "Dodge Intelligence", sub: "recognition · reads · labs · input accuracy", component: DodgeIntelligencePage },
];

export default function R4Workspace() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("weapon-lab");
  const [lastStaticView, setLastStaticView] = useState(null);

  const handleOpen = useCallback((detail) => {
    if (detail?.tab) setTab(detail.tab);
    setLastStaticView(document.querySelector(".view.active")?.id?.replace("view-", "") ?? null);
    setOpen(true);
  }, []);

  useEffect(() => onForgeEvent("forge:open-r4", handleOpen), [handleOpen]);
  useEffect(() => onForgeEvent("forge:close-r4", () => setOpen(false)), []);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && open) setOpen(false);
      if (event.shiftKey && (event.key === "R" || event.key === "r") && !open) {
        const target = event.target;
        if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
        handleOpen(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, handleOpen]);

  if (!open) return null;
  const active = R4_TABS.find((entry) => entry.id === tab) ?? R4_TABS[0];
  const ActiveComponent = active.component;

  return (
    <div className="fui-workspace" role="dialog" aria-label="SAGE FORGE R4 workspace">
      <nav className="fui-workspace-rail" aria-label="R4 destinations">
        <div className="fui-rail-brand">R4 WORKSPACE</div>
        {R4_TABS.map((entry) => (
          <button
            key={entry.id} type="button"
            className={`fui-rail-btn${entry.id === tab ? " active" : ""}`}
            onClick={() => setTab(entry.id)}
          >
            <span className="fui-rail-num">{entry.num}</span>
            <span className="fui-rail-label">{entry.label}<br /><small style={{ color: "var(--fui-text-dim)", fontSize: 10 }}>{entry.sub}</small></span>
          </button>
        ))}
        <div className="fui-rail-foot">
          Valhallan Tactical · React 18 + Vite layer over the audited static shell.<br />
          Shift+R toggles · Esc closes.
        </div>
      </nav>
      <header className="fui-workspace-header">
        <div>
          <h2>{active.num} · {active.label}</h2>
          <div className="fui-header-sub">{active.sub}</div>
        </div>
        <div className="fui-header-spacer" />
        <button type="button" className="fui-btn fui-btn-quiet" onClick={() => openStaticView(lastStaticView ?? "overview")}>
          Back to shell
        </button>
        <button type="button" className="fui-btn" onClick={() => setOpen(false)}>Close (Esc)</button>
      </header>
      <div className="fui-workspace-body">
        <Suspense fallback={<div className="fui-note">Loading module…</div>}>
          <ActiveComponent />
        </Suspense>
      </div>
    </div>
  );
}
