// SAGE FORGE — React 18 entry (R4 feature layer over the audited static shell).
// Mounts the Onboarding Tour, the Hattori Orb (the ONE-conversation launcher)
// and the R4 Workspace into #forge-react-root. All heavy pages are lazy chunks.
import React from "react";
import { createRoot } from "react-dom/client";
import OnboardingTour from "./components/OnboardingTour.jsx";
import HattoriOrb from "./components/HattoriOrb.jsx";
import R4Workspace from "./components/R4Workspace.jsx";

function ForgeRoot() {
  return (
    <>
      <OnboardingTour />
      <R4Workspace />
      <HattoriOrb />
    </>
  );
}

const container = document.getElementById("forge-react-root");
if (container) {
  createRoot(container).render(<ForgeRoot />);
}
