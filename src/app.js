import { gradeScenarioOne, SCENARIO_LIBRARY } from "./coach-engine.js";
import { perfRecorder } from "./perf-instrumentation.js";
import { readReplayJsonFile } from "./replay-adapter.js";
import { mapReplayTimeToCompanionVideo } from "./replay-video-sync.js";
import { readReplayBinaryFile } from "./replay-binary.js";
import { buildReplayViewerSnapshot, findAdjacentReplayMoment, getReplayViewerDurationMs, getReplayViewerControls, computeTimelineMarkerOffsets } from "./replay-viewer.js";
import { assessReplayQuality } from "./replay-quality.js";
import {
  buildCrossMatchTrends, buildKoContextExplorer, buildParticipantComparison,
  buildReplayIntelligenceSnapshot
} from "./replay-intelligence.js";
import { formatReplayTimestamp } from "./replay-time.js";
import { buildTrainingDirectorState, acceptFocusRecord, reviewFocusRecord, loadFocusStore, saveFocusStore, focusLedgerWarnings } from "./training-director.js";
import { saveTrainingRoomSummary, loadTrainingRoomSummary } from "./training-room.js";
import { getLegendGameplan, legendGameplanOptions } from "./companion/knowledge.js";
import { requestAnalystRecommendation, resolveAnalystEnv, buildEvidenceRegistry } from "./analyst-bridge.js";
import { describeFeatureFlags, isFlagEnabled, loadFeatureFlags, saveFeatureFlags, setFeatureFlag } from "./feature-flags.js";
import {
  buildNotices, createDefaultNoticeFacts, dismissNotice,
  loadDismissedNotices, saveDismissedNotices
} from "./notifications.js";
import {
  appendScenarioAttempt, buildAttemptReplay, createAttemptRecording, finalizeAttempt,
  loadScenarioAttempts, recordStep, saveScenarioAttempts, summarizeScenarioAttempts
} from "./scenario-recording.js";
import {
  filterTechniques, loadTechniqueEntries, mergeTechniqueEntries, saveTechniqueEntries,
  searchTechniques, TECHNIQUE_CATEGORIES, TECHNIQUE_SEEDS, validateTechniqueEntry
} from "./technique-library.js";
import {
  createDefaultMovementProgrammeState, completeProgrammeSession, enrolProgramme,
  getProgrammeById, getProgrammeProgress, loadMovementProgrammeState,
  MOVEMENT_PROGRAMMES, saveMovementProgrammeState
} from "./movement-programmes.js";
import {
  createChangeEntry, enqueueChange, getPendingChanges, loadCodexChangeQueue,
  markChangeApplied, saveCodexChangeQueue, summarizeChangeQueue
} from "./codex-change-queue.js";
import { initMovementSimulator } from "./movement-simulator-ui.js";
import {
  answerCoachQuestion,
  buildPlayerCoachBrief,
  buildReplayTimelineEvents,
  COACH_EVIDENCE_NOTE
} from "./coach-insights.js";
import { STUDY_PLANS, createStudySessionPayload } from "./study-room.js";
import {
  addMatchAnnotation, createMatchNotebookPack, createMatchReport, deleteMatchReport,
  loadMatchReports, mergeMatchNotebookReports, parseMatchNotebookPack,
  previewMatchNotebookImport, saveMatchReports, compareMatchReports
} from "./match-notebook.js";
import { KNOWLEDGE_ENTRIES, KNOWLEDGE_STATS, searchKnowledge, getKnowledgeEntry, getKnowledgeCategories } from "./knowledge-base.js";
import {
  CODEX_SEED, CODEX_STATS, isRecordStale, searchCodex, filterCodex,
  codexPatchTimeline, getCodexCategories, countStaleRecords
} from "./game-codex.js";
import {
  createKnowledgePack, parseKnowledgePack, previewKnowledgeImport, mergeKnowledgeEntries,
  loadCustomKnowledgeEntries, saveCustomKnowledgeEntries,
  loadKnowledgeReviewState, saveKnowledgeReviewState, getEditorialReviewStatus,
  getKnowledgeReviewQueue, markKnowledgeReviewed, flagKnowledgeForReview,
  getKnowledgeStudyPlanIds
} from "./knowledge-intelligence.js";
import {
  PRACTICE_FOCUSES,
  TRAINING_DRILLS,
  TRAINING_PROGRAMS,
  getTrainingProgramStats,
  recommendTrainingProgram,
  addScenarioGrade,
  calculateSyntheticTiming,
  completeTrainingDrill,
  describeSyntheticTick,
  loadProgress,
  linkTrainingDrillAssignment,
  logPracticeSession,
  recommendNextDrill,
  saveProgress,
  summarizeProgress
} from "./training-lab.js";
import {
  BOT_DIFFICULTIES, TRAINING_MODES, BOT_BEHAVIOURS, BOT_REACTIONS, TRAINING_TOOLS,
  ENVIRONMENT_PRESETS, loadTrainingEnvironment, saveTrainingEnvironment,
  applyEnvironmentPreset, normalizeTrainingEnvironment, describeTrainingEnvironment
} from "./brawlhalla-training-environment.js";
import { DODGE_REACTIONS, ATTACK_REACTIONS } from "./training-room.js";
import { journeySummary, courseSummary, loadJourneyState } from "./chosen-journey.js";
import { renderChosenJourney } from "./chosen-journey-ui.js";
import { initProProfilesUi, renderProProfilesPanel } from "./pro-profiles-ui.js";
import {
  ADAPTIVE_SESSION_DURATIONS,
  buildAdaptiveRecommendation,
  completeAdaptiveSession,
  createAdaptiveSession,
  discardAdaptiveSession,
  getActiveAdaptiveSession,
  loadAdaptiveCoachState,
  recordAdaptiveRecommendationFeedback,
  saveAdaptiveCoachState,
  setAdaptiveSessionTask
} from "./adaptive-coach.js";
import {
  buildCompetitiveProfile, createBrawlhallaApiClient, fetchAllLegends, fetchPlayerBundle, fetchRankings, searchPlayers,
  getActiveCompetitiveProfile, getObservedSnapshotDelta, getProfileSnapshots, loadCompetitiveState,
  saveCompetitiveState, upsertCompetitiveProfile, validateBrawlhallaId
} from "./competitive-data.js";
import {
  ACADEMY_ASSESSMENTS, ACADEMY_PRACTICE_BLOCKS, ACADEMY_TRACKS,
  createAcademyAssignment, createAcademyPack, createRankGoal, evaluateRankGoal, getAcademySummary, linkAcademyAssignment, loadAcademyState,
  mergeAcademyImport, parseAcademyPack, previewAcademyImport,
  recordAcademyPractice, recordAssessment, recordReadinessCheck, removeRankGoal,
  saveAcademyState, setAcademyAssignmentStatus, setRankGoalStatus
} from "./competitive-academy.js";
import {
  PRACTICE_CYCLE_TARGET_SESSIONS,
  abandonPracticeCycle,
  comparePracticeCycle,
  createPracticeReplaySnapshot,
  finishPracticeCycle,
  getActivePracticeCycle,
  linkPracticeCycleEntry,
  loadPracticeCycleState,
  logPracticeCycleSession,
  savePracticeCycleState,
  startPracticeCycle,
  suggestPracticePlanForSnapshot
} from "./practice-cycles.js";
import {
  DEVELOPMENT_FOCUS_AREAS, DEVELOPMENT_SESSION_TYPES,
  createDevelopmentGoal, createPlayerDevelopmentBackup, deleteDevelopmentGoal,
  deleteDevelopmentSession, getDevelopmentFocusLabel, getDevelopmentSessionLabel,
  getPlayerDevelopmentSummary, linkDevelopmentGoal, loadPlayerDevelopmentState, mergePlayerDevelopmentImport,
  previewPlayerDevelopmentImport, recordDevelopmentSession, savePlayerDevelopmentState,
  setDevelopmentGoalStatus
} from "./player-development.js";
import { ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS, buildLearningWorkflowSnapshot } from "./learning-workflow.js";
import {
  TENDENCY_CATEGORIES,
  addTendencyEvidence,
  buildMatchReviewTimeline,
  buildOpponentReviewSummary,
  createMatchIntelligencePack,
  createOpponentProfile,
  createTendencyObservation,
  deleteTendencyObservation,
  loadMatchIntelligenceStore,
  mergeMatchIntelligenceImport,
  parseMatchIntelligencePack,
  previewMatchIntelligenceImport,
  saveMatchIntelligenceStore,
  setTendencyStatus
} from "./match-intelligence.js";
import {
  createEmptyStudyWorkspace, createStudyCollection, createStudyItem, createStudySession,
  updateStudyCollection, updateStudyItem, deleteStudyCollection, deleteStudyItem, deleteStudySession,
  loadStudyWorkspace, saveStudyWorkspace, searchStudyItems, getStudyWorkspaceSummary,
  parseStudyTimestamp, formatStudyTimestamp, createStudyWorkspacePack, parseStudyWorkspacePack,
  previewStudyWorkspaceImport, mergeStudyWorkspaceImport
} from "./study-organization.js";
import {
  buildReplayStageModel, drawReplayStage
} from "./replay-stage.js";
import {
  ANNOTATION_TAGS, createReplayAnnotation, addReplayAnnotation, deleteReplayAnnotation,
  annotationsForReplay, loadReplayAnnotationStore, saveReplayAnnotations,
  createReplayAnnotationPack, parseReplayAnnotationPack, mergeReplayAnnotationImport,
  getAnnotationTagLabel
} from "./replay-annotations.js";
import {
  createReplayClip, addReplayClip, deleteReplayClip, clipsForReplay,
  loadReplayClipStore, saveReplayClips, createReplayClipPack, parseReplayClipPack, mergeReplayClipImport
} from "./replay-clips.js";
import {
  buildReplayDiagnostics, attachChecksumIdentity, summarizeReplayDiagnostics,
  recordReplayImport, setReplayLibraryTag, deleteReplayLibraryEntry,
  loadReplayLibrary, saveReplayLibrary, sortReplayLibrary, getReplayLibraryTagLabel, REPLAY_LIBRARY_TAGS
} from "./replay-diagnostics.js";
import { buildReplayReviewReport, renderReplayReviewReportText } from "./replay-report.js";
import { initCoachView } from "./coach-view.js";
import { initCompanion } from "./companion/ui.js";
import { initCurriculumUi, renderCurriculumPage, renderPlayerProfilePage } from "./curriculum-ui.js";
import { loadCurriculumResults } from "./curriculum.js";
import { loadRoutes } from "./combo-router.js";
import { buildKnowledgeGraph } from "./knowledge-graph.js";
import { getAtlasRecordCount } from "./legend-atlas.js";
import { initAtlasUi, renderAtlasPage as renderAtlasPageRoot } from "./atlas-ui.js";
import { initCompetitiveToolsUi, renderStrikingPage, renderSynergyPage, renderMentorReport, initReplayVideoRender } from "./competitive-tools-ui.js";
import { initBuilderUi, renderComboRoutesPage, renderWeaponMatrixPage, renderPassportPage, renderGraphPage, renderForgeCorePanel, renderFileHubPanel } from "./builder-ui.js";
import { renderMediaInspectorPanel } from "./media-inspector-ui.js";
import { initForgeScriptUi, renderForgeScriptPanel } from "./forge-script-ui.js";
import { probeScriptWorker, runPythonSnippet } from "./forge-script-sidecar.js";
import { applyPreferences, loadPreferences, savePreferences } from "./preferences.js";
import {
  DASHBOARD_SECTIONS, loadPlacements, savePlacements, resetPlacements,
  moveSection, applyPlacements, normalizePlacementOrder
} from "./dashboard-placements.js";
import { buildReportCsv, buildReportHtml, buildReportMarkdown } from "./replay-export.js";
import { buildGlobalSearchIndex, searchGlobalIndex } from "./global-search.js";

function getBrowserStorage() {
  try { return window.localStorage; } catch { return null; }
}
const browserStorage = getBrowserStorage();
// v11.0.0 dashboard placements: the band order is a local, presentation-only
// preference managed in the Settings hub. Unknown stored ids are dropped and
// missing bands re-append in default order (fail-closed, see the module).
let dashboardPlacementOrder = normalizePlacementOrder(loadPlacements(browserStorage)) ?? loadPlacements(browserStorage);
function applyDashboardPlacements() {
  dashboardPlacementOrder = applyPlacements(document.querySelector("#view-overview"), dashboardPlacementOrder);
}
function renderDashboardPlacementRows(host, order) {
  const rows = order.map((bandId, index) => {
    const section = DASHBOARD_SECTIONS.find((item) => item.id === bandId);
    if (!section) return "";
    return `
      <div class="setting-row setting-row-control placement-row">
        <div><strong>${index + 1}. ${escapeHtml(section.label)}</strong><small>${escapeHtml(section.description)}</small></div>
        <div class="placement-controls">
          <button class="button button-quiet placement-move" type="button" data-band="${escapeHtml(bandId)}" data-dir="-1" aria-label="Move ${escapeHtml(section.label)} up" ${index === 0 ? "disabled" : ""}>↑</button>
          <button class="button button-quiet placement-move" type="button" data-band="${escapeHtml(bandId)}" data-dir="1" aria-label="Move ${escapeHtml(section.label)} down" ${index === order.length - 1 ? "disabled" : ""}>↓</button>
        </div>
      </div>`;
  }).join("");
  host.innerHTML = rows;
  host.querySelectorAll(".placement-move").forEach((button) => button.addEventListener("click", () => {
    const next = moveSection(dashboardPlacementOrder, button.dataset.band, Number(button.dataset.dir));
    dashboardPlacementOrder = savePlacements(browserStorage, next);
    applyDashboardPlacements();
    renderSettingsHub();
  }));
}
let progressStore = loadProgress(browserStorage);
const state = {
  view: "overview", graded: progressStore.grades,
  scoreTotal: progressStore.grades.reduce((sum, item) => sum + item.score, 0),
  currentReplay: null, selectedCoachPlayerId: null, replayViewerTimeMs: 0, replayViewerSpeed: 1,
  watchVideoUrl: null, watchVideoReady: false, companionSyncEnabled: false, activeLoop: null, activeWatchEvent: null,
  selectedTrainingDrillId: TRAINING_DRILLS[0]?.id ?? null,
  selectedTrainingProgramId: TRAINING_PROGRAMS[0]?.id ?? null,
  directorGameplan: null, // M-A: the user-pinned legend gameplan (getLegendGameplan shape) or null
  trainingProgramChecks: [],
  trainingProgramStatus: "",
  trainingEnvironmentStore: loadTrainingEnvironment(browserStorage),
  currentScenarioIndex: 0,
  selectedStudyPlanId: STUDY_PLANS[0]?.id ?? null,
  knowledgeQuery: "", knowledgeCategory: "All", selectedKnowledgeId: KNOWLEDGE_ENTRIES[0]?.id ?? null,
  codexQuery: "", codexCategory: "all", codexVerification: "all", selectedCodexId: null,
  customKnowledgeEntries: loadCustomKnowledgeEntries(browserStorage),
  knowledgeReviewState: loadKnowledgeReviewState(browserStorage),
  featureFlags: loadFeatureFlags(browserStorage),
  dismissedNotices: loadDismissedNotices(browserStorage),
  scenarioAttempts: loadScenarioAttempts(browserStorage),
  activeAttemptRecording: null,
  attemptReplayId: null,
  attemptReplayIndex: 0,
  techniqueEntries: loadTechniqueEntries(browserStorage),
  techniqueSeedEntries: null,
  techniqueQuery: "",
  techniqueCategory: "All",
  techniqueFormVisible: false,
  movementProgrammeState: loadMovementProgrammeState(browserStorage),
  codexChangeQueue: loadCodexChangeQueue(browserStorage),
  pendingKnowledgePack: null,
  studyWorkspaceStore: loadStudyWorkspace(browserStorage),
  matchIntelligenceStore: loadMatchIntelligenceStore(browserStorage),
  pendingMatchIntelligenceImport: null,
  selectedStudyItemId: null,
  studyQuery: "",
  studyCollectionFilter: "all",
  studyKindFilter: "all",
  pendingStudyWorkspacePack: null,
  matchReports: loadMatchReports(browserStorage),
  selectedMatchReportId: null,
  notebookQuery: "", notebookSort: "recent", notebookCompareLeftId: null, notebookCompareRightId: null,
  notebookCompareConfirmed: false,
  pendingNotebookImport: null,
  watchFilterPlayer: "all", watchFilterKind: "all", watchFilterQuery: "",
  practiceCycleStore: loadPracticeCycleState(browserStorage),
  adaptiveCoachStore: loadAdaptiveCoachState(browserStorage),
  competitiveStore: loadCompetitiveState(browserStorage),
  competitiveBoard: { rankings: [], total_pages: 1, page: 1, query: null },
  competitiveBoardStatus: "",
  competitiveBusy: false,
  competitiveLegendSearch: "",
  competitiveSearchResults: [],
  competitiveWarnings: [],
  academyStore: loadAcademyState(browserStorage),
  academyRun: null,
  pendingWorkflowAssignmentId: null,
  playerDevelopmentStore: loadPlayerDevelopmentState(browserStorage),
  replayIntelligence: null,
  riSelectedReportIds: [],
  riSameParticipantConfirmed: false,
  riCrossMatchResult: null,
  replayAnnotationStore: loadReplayAnnotationStore(browserStorage),
  replayClipStore: loadReplayClipStore(browserStorage),
  replayLibrary: loadReplayLibrary(browserStorage),
  currentReplayDiagnostics: null
};
const views = [...document.querySelectorAll(".view")];
const navItems = [...document.querySelectorAll("[data-view]")];
const sectionNames = {
  home: "Coach Home", overview: "Main Dashboard", ai: "AI Coach", scenario: "Scenario engine", replays: "Replay review", notebook: "Match vault", watch: "Replay data player",
  pro: "Session studio", library: "Foundations", curriculum: "Curriculum & mastery", simulator: "Movement simulator", academy: "Competitive academy", competitive: "Ranked & account data", codex: "Knowledge Codex", atlas: "Legend Atlas", intelligence: "Pattern analysis", knowledge: "Pro Academy", progress: "Progress history", profile: "Player profile", settings: "Settings & privacy", striking: "Stage striking", synergy: "2v2 synergy", "combo-routes": "Combo Route Builder", "weapon-matrix": "Weapon Interaction Matrix", passport: "Skill passport", graph: "Knowledge graph", journey: "Road to Chosen",
  device: "Device Intelligence — System Hub", ghost: "Ghost Studio", frame: "Frame Academy"
};
const systemNames = {
  home: "HOME — COACH",
  overview: "01 · FORGE — MAIN DASHBOARD",
  ai: "02 · FORGE — AI COACH",
  pro: "03 · FORGE — TRAINING LAB", scenario: "03 · FORGE — TRAINING LAB", library: "03 · FORGE — TRAINING LAB", curriculum: "03 · FORGE — TRAINING LAB", simulator: "03 · FORGE — TRAINING LAB", journey: "03 · FORGE — TRAINING LAB",
  replays: "04 · FORGE — REPLAY STUDIO", watch: "04 · FORGE — REPLAY STUDIO",
  notebook: "05 · FORGE — MATCH INTELLIGENCE", intelligence: "05 · FORGE — MATCH INTELLIGENCE",
  codex: "06 · FORGE — KNOWLEDGE CODEX", atlas: "06 · FORGE — KNOWLEDGE CODEX",
  knowledge: "07 · FORGE — PRO ACADEMY",
  competitive: "08 · FORGE — COMPETITIVE HUB", academy: "08 · FORGE — COMPETITIVE HUB", striking: "08 · FORGE — COMPETITIVE HUB", synergy: "08 · FORGE — COMPETITIVE HUB",
  progress: "09 · FORGE — PROGRESS CENTRE", profile: "09 · FORGE — PROGRESS CENTRE", passport: "09 · FORGE — PROGRESS CENTRE",
  "combo-routes": "03 · FORGE — TRAINING LAB", "weapon-matrix": "08 · FORGE — COMPETITIVE HUB", graph: "06 · FORGE — KNOWLEDGE CODEX",
  settings: "WORKSPACE SETTINGS",
  device: "R4 — SYSTEM HUB", ghost: "R4 — GHOST STUDIO", frame: "R4 — FRAME ACADEMY"
};
// The nine destinations from the product specification (Master prompt §12).
// A destination groups related workspaces; members share the sidebar highlight
// and switch between each other through the in-view destination tabs.
const DESTINATIONS = [
  { num: "01", name: "Dashboard", views: ["overview"] },
  { num: "02", name: "AI Coach", views: ["ai"] },
  { num: "03", name: "Training Lab", views: ["pro", "scenario", "library", "curriculum", "simulator", "combo-routes", "journey", "dodge"] },
  { num: "04", name: "Replay Studio", views: ["replays", "watch"] },
  { num: "05", name: "Match Intelligence", views: ["notebook", "intelligence"] },
  { num: "06", name: "Knowledge Codex", views: ["codex", "atlas", "graph"] },
  { num: "07", name: "Pro Academy", views: ["knowledge"] },
  { num: "08", name: "Competitive Hub", views: ["competitive", "academy", "striking", "synergy", "weapon-matrix"] },
  { num: "09", name: "Progress Centre", views: ["progress", "profile", "passport"] }
];

// v12.6.0 "Artwork Exact": the sidebar shows the artwork's eight coach-first
// entries. `home` is the nav alias of the AI Coach section (the artwork shows
// Home active on the coach workspace); device/ghost/frame are R4 deep links.
const NAV_HOME_ALIAS = Object.freeze({ home: "ai" });
const NAV_R4_VIEWS = Object.freeze({ device: "system-hub", ghost: "ghost-study", frame: "frame-academy", dodge: "dodge-intelligence" });

// v14.0.0 "Six Pillars": the sidebar groups every workspace into the product
// specification's six pillars (Command Centre / Training Dojo / Weapon &
// Legend Lab / Match & Replay Lab / Pro Study & Tournaments / Adaptive Coach
// & Performance). Every entry opens a real view; the in-view §12 destination
// tabs and the nine-destination registry are unchanged (presentation-only
// restructure, same boundary as the v11 placements engine). Collapse state
// persists locally; the pillar owning the active view always expands.
const SIDEBAR_PILLARS_STORAGE_KEY = "forge.sidebar.pillars.v1";
const NAV_PILLARS = Object.freeze([
  { key: "command", label: "Command Centre", views: ["home", "profile", "progress", "passport", "settings", "overview"] },
  { key: "dojo", label: "Training Dojo", views: ["pro", "scenario", "library", "curriculum", "simulator", "combo-routes", "journey", "academy", "frame", "dodge"] },
  { key: "weapon-lab", label: "Weapon & Legend Lab", views: ["codex", "atlas", "graph", "weapon-matrix"] },
  { key: "replay-lab", label: "Match & Replay Lab", views: ["replays", "watch", "notebook", "intelligence", "ghost"] },
  { key: "pro-study", label: "Pro Study & Tournaments", views: ["knowledge", "competitive", "striking", "synergy"] },
  { key: "coach-perf", label: "Adaptive Coach & Performance", views: ["ai", "device"] }
]);
const NAV_SHELL = NAV_PILLARS; // legacy alias for highlight lookups

function loadPillarCollapse() {
  try {
    const raw = globalThis.localStorage?.getItem(SIDEBAR_PILLARS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const collapsed = {};
    for (const pillar of NAV_PILLARS) {
      if (parsed?.[pillar.key] === "collapsed") collapsed[pillar.key] = true;
    }
    return collapsed;
  } catch {
    return {};
  }
}

function savePillarCollapse(collapsed) {
  try {
    const payload = {};
    for (const pillar of NAV_PILLARS) {
      if (collapsed[pillar.key]) payload[pillar.key] = "collapsed";
    }
    globalThis.localStorage?.setItem(SIDEBAR_PILLARS_STORAGE_KEY, JSON.stringify(payload));
  } catch { /* storage unavailable — collapse stays session-only */ }
}

let pillarCollapse = loadPillarCollapse();

function applyPillarCollapse() {
  document.querySelectorAll(".nav-pillar[data-pillar]").forEach((node) => {
    const key = node.dataset.pillar;
    const collapsed = pillarCollapse[key] === true;
    node.classList.toggle("is-collapsed", collapsed);
    node.querySelector(".nav-pillar-head")?.setAttribute("aria-expanded", String(!collapsed));
  });
}

function expandPillar(key) {
  if (!key || pillarCollapse[key] !== true) return;
  delete pillarCollapse[key];
  savePillarCollapse(pillarCollapse);
  applyPillarCollapse();
}

function setPillarChip(view) {
  const chip = document.querySelector("#current-pillar");
  if (!chip) return;
  const owner = NAV_PILLARS.find((pillar) => pillar.views.includes(view));
  if (!owner) { chip.hidden = true; chip.textContent = ""; return; }
  chip.hidden = false;
  chip.textContent = owner.label;
}

function bindPillarToggles() {
  document.querySelectorAll("[data-pillar-toggle]").forEach((head) => {
    head.addEventListener("click", () => {
      const key = head.dataset.pillarToggle;
      if (pillarCollapse[key]) delete pillarCollapse[key];
      else pillarCollapse[key] = true;
      savePillarCollapse(pillarCollapse);
      applyPillarCollapse();
    });
  });
  applyPillarCollapse();
}

function closeMobileNavigation() {
  document.body.classList.remove("sidebar-open");
  const toggle = document.querySelector("#mobile-menu-toggle");
  if (toggle) { toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Open navigation"); }
}
function navigate(view) {
  const r4Tab = NAV_R4_VIEWS[view];
  if (r4Tab) {
    // Pillar entries that live in the R4 workspace: highlight the clicked
    // entry, expand its pillar and deep-link the real React page.
    document.querySelectorAll(".nav-item[data-view]").forEach((node) => {
      node.classList.toggle("active", node.dataset.view === view);
    });
    const owner = NAV_PILLARS.find((pillar) => pillar.views.includes(view));
    expandPillar(owner?.key);
    setPillarChip(view);
    pushTaskbar(view);
    closeMobileNavigation();
    window.dispatchEvent(new CustomEvent("forge:open-r4", { detail: { tab: r4Tab } }));
    return;
  }
  if (!sectionNames[view]) return;
  const resolved = NAV_HOME_ALIAS[view] ?? view;
  if (view !== "simulator") movementSimulator?.pause();
  const rendering = perfRecorder.isEnabled();
  if (rendering) perfRecorder.start("view:render");
  state.view = resolved;
  pushTaskbar(view);
  window.dispatchEvent(new CustomEvent("forge:view-changed", { detail: { view: resolved } }));
  views.forEach((node) => node.classList.toggle("active", node.id === `view-${resolved}`));
  // v14 six-pillar highlight: the exact sidebar entry is active and its
  // pillar expands; every other entry releases the highlight.
  document.querySelectorAll(".nav-item[data-view]").forEach((node) => {
    node.classList.toggle("active", node.dataset.view === view);
  });
  const pillarOwner = NAV_PILLARS.find((pillar) => pillar.views.includes(view));
  expandPillar(pillarOwner?.key);
  setPillarChip(view);
  document.querySelectorAll(".dest-tab[data-view]").forEach((node) => node.classList.toggle("active", node.dataset.view === resolved));
  document.body.dataset.forgeView = resolved;
  const currentSection = document.querySelector("#current-section");
  if (currentSection) currentSection.textContent = sectionNames[view] ?? sectionNames[resolved];
  const currentSystem = document.querySelector("#current-system");
  if (currentSystem) currentSystem.textContent = systemNames[view] ?? systemNames[resolved] ?? "FORGE WORKSPACE";
  if (resolved === "competitive") renderCompetitiveWorkspace();
  if (resolved === "codex") renderCodex();
  if (resolved === "atlas") renderAtlasPageRoot();
  if (resolved === "striking") renderStrikingPage();
  if (resolved === "synergy") renderSynergyPage();
  if (resolved === "watch") { renderWatchLab(); renderMentorReport(); }
  if (resolved === "academy") renderCompetitiveAcademy();
  if (resolved === "intelligence") { renderReplayIntelligence(); renderMatchIntelligence(); }
  if (resolved === "knowledge") { renderKnowledge(); renderProProfilesPanel(); }
  if (resolved === "notebook") renderNotebook();
  if (resolved === "pro") { renderAdaptiveStudio(); renderTechniqueLibrary(); }
  if (resolved === "library") renderBrawlhallaTrainingEnvironment();
  if (resolved === "simulator") { movementSimulator?.resumeCanvas?.(); renderMovementProgrammes(); }
  if (resolved === "progress") renderProgressPage();
  if (resolved === "curriculum") renderCurriculumPage();
  if (resolved === "profile") renderPlayerProfilePage();
  if (resolved === "combo-routes") renderComboRoutesPage();
  if (resolved === "journey") renderChosenJourney({ navigate });
  if (resolved === "weapon-matrix") renderWeaponMatrixPage();
  if (resolved === "passport") renderPassportPage();
  if (resolved === "graph") renderGraphPage();
  if (resolved === "settings") renderSettingsHub();
  if (resolved === "scenario") { renderScenario(); renderScenarioAttemptsSummary(); }
  if (resolved === "overview") renderOverview();
  if (resolved === "ai") coachApi?.render?.();
  closeMobileNavigation();
  if (rendering) perfRecorder.stop("view:render");
  window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
perfRecorder.start("boot:first-render");
navItems.forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
bindPillarToggles();

/* ---------------------------------------------------------------------- *
 * v15.0.0 collapsible taskbar: the user's recent workspaces in a bottom
 * dock. Collapses to a slim rail; collapse state persists locally. The
 * dock is navigation-only — it stores no telemetry, just view ids.
 * ---------------------------------------------------------------------- */
const TASKBAR_STORAGE_KEY = "forge.taskbar.v1";
const TASKBAR_MAX = 8;
const TASKBAR_LABELS = Object.freeze({
  home: "Home", overview: "Dashboard", profile: "Player Profile", progress: "Progress Centre",
  passport: "Skill Passport", settings: "Settings & Privacy", pro: "Training Studio",
  scenario: "Scenario Engine", library: "Foundations", curriculum: "Curriculum",
  simulator: "Movement Simulator", "combo-routes": "Combo Routes", journey: "Road to Chosen",
  academy: "Competitive Academy", frame: "Frame Academy", dodge: "Dodge Intelligence",
  replays: "Replay Theater", watch: "Replay Cinema", notebook: "Match Vault",
  intelligence: "Pattern Analysis", ghost: "Ghost Studio", codex: "Knowledge Codex",
  atlas: "Legend Atlas", graph: "Knowledge Graph", "weapon-matrix": "Weapon Matrix",
  knowledge: "Pro Academy", competitive: "Competitive Hub", striking: "Stage Striking",
  synergy: "2v2 Synergy", ai: "AI Coach", device: "Device Intelligence"
});
function loadTaskbarCollapse() {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(TASKBAR_STORAGE_KEY) ?? "null");
    return parsed?.collapsed !== false; // default collapsed
  } catch {
    return true;
  }
}
let taskbarCollapsed = loadTaskbarCollapse();
const taskbarRecents = [];
function taskbarLabel(view) {
  return TASKBAR_LABELS[view] ?? sectionNames[view] ?? view;
}
function pushTaskbar(view) {
  if (!view) return;
  const existing = taskbarRecents.indexOf(view);
  if (existing >= 0) taskbarRecents.splice(existing, 1);
  taskbarRecents.unshift(view);
  if (taskbarRecents.length > TASKBAR_MAX) taskbarRecents.length = TASKBAR_MAX;
  renderTaskbar();
}
function renderTaskbar() {
  const dock = document.querySelector("#forge-taskbar");
  const track = document.querySelector("#forge-taskbar-track");
  const toggle = document.querySelector("#forge-taskbar-toggle");
  if (!dock || !track) return;
  dock.classList.toggle("is-collapsed", taskbarCollapsed);
  dock.setAttribute("aria-expanded", String(!taskbarCollapsed));
  toggle?.setAttribute("aria-expanded", String(!taskbarCollapsed));
  track.hidden = taskbarCollapsed;
  const chev = toggle?.querySelector(".forge-taskbar-chev");
  if (chev) chev.textContent = taskbarCollapsed ? "▲" : "▼";
  if (taskbarCollapsed) return;
  track.replaceChildren(...taskbarRecents.map((view) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "forge-taskbar-item";
    button.dataset.taskbarView = view;
    button.title = taskbarLabel(view);
    button.textContent = taskbarLabel(view);
    button.addEventListener("click", () => navigate(view));
    return button;
  }));
}
document.querySelector("#forge-taskbar-toggle")?.addEventListener("click", () => {
  taskbarCollapsed = !taskbarCollapsed;
  try {
    globalThis.localStorage?.setItem(TASKBAR_STORAGE_KEY, JSON.stringify({ collapsed: taskbarCollapsed }));
  } catch { /* session-only collapse */ }
  renderTaskbar();
});
renderTaskbar();

setPillarChip("home");
const mobileMenuToggle = document.querySelector("#mobile-menu-toggle");
const sidebarBackdrop = document.querySelector("#sidebar-backdrop");
mobileMenuToggle?.addEventListener("click", () => {
  const open = !document.body.classList.contains("sidebar-open");
  document.body.classList.toggle("sidebar-open", open);
  mobileMenuToggle.setAttribute("aria-expanded", String(open));
  mobileMenuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
sidebarBackdrop?.addEventListener("click", closeMobileNavigation);
window.addEventListener("resize", () => { if (window.innerWidth > 980) closeMobileNavigation(); });

// Keyboard-first command palette for fast navigation between training workspaces.
const commandPalette = document.querySelector("#command-palette");
const commandSearch = document.querySelector("#command-search");
const commandResults = document.querySelector("#command-results");
function openCommandPalette() {
  if (!commandPalette) return;
  if (!commandPalette.open && typeof commandPalette.showModal === "function") commandPalette.showModal();
  else if (!commandPalette.open) commandPalette.setAttribute("open", "");
  commandSearch?.focus();
  if (commandSearch) commandSearch.value = "";
  initGlobalSearch();
  filterCommandPalette();
}
function closeCommandPalette() {
  if (!commandPalette) return;
  if (typeof commandPalette.close === "function") commandPalette.close();
  else commandPalette.removeAttribute("open");
}
function filterCommandPalette() {
  if (!commandResults) return;
  const query = (commandSearch?.value ?? "").trim().toLowerCase();
  renderGlobalSearchResults(query);
  let visible = 0;
  commandResults.querySelectorAll("[data-command-view]").forEach((button) => {
    const match = !query || button.textContent.toLowerCase().includes(query);
    button.hidden = !match;
    if (match) visible++;
  });
  let empty = commandResults.querySelector(".command-no-results");
  if (!visible && !empty) {
    empty = document.createElement("p"); empty.className = "command-no-results"; empty.textContent = "No workspace matches that search."; commandResults.append(empty);
  } else if (visible && empty) empty.remove();
}
document.querySelector("#command-open")?.addEventListener("click", openCommandPalette);
document.querySelector("#command-close")?.addEventListener("click", closeCommandPalette);
commandSearch?.addEventListener("input", filterCommandPalette);
commandResults?.querySelectorAll("[data-command-view]").forEach((button) => button.addEventListener("click", () => {
  const view = button.dataset.commandView; closeCommandPalette(); navigate(view);
}));
commandPalette?.addEventListener("click", (event) => { if (event.target === commandPalette) closeCommandPalette(); });
document.addEventListener("keydown", (event) => {
  const target = event.target;
  const typing = target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openCommandPalette(); return; }
  if (event.key === "Escape") {
    if (commandPalette?.open) { closeCommandPalette(); return; }
    closeMobileNavigation();
    return;
  }
  if (!typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const numeric = Number(event.key);
    if (Number.isInteger(numeric) && numeric >= 1 && numeric <= DESTINATIONS.length) {
      event.preventDefault(); navigate(DESTINATIONS[numeric - 1].views[0]); return;
    }
    const shortcuts = { p: "pro", s: "scenario", m: "library", u: "simulator", r: "replays", v: "watch", n: "notebook", b: "intelligence", a: "academy", h: "home", d: "device", o: "ghost", f: "frame", j: "journey" };
    const view = shortcuts[event.key.toLowerCase()];
    if (view) { event.preventDefault(); navigate(view); }
  }
});

function allKnowledgeEntries() {
  return [...KNOWLEDGE_ENTRIES, ...state.customKnowledgeEntries];
}

function syncKnowledgeCategoryOptions() {
  const select = document.querySelector("#knowledge-category");
  if (!select) return;
  const categories = ["All", ...getKnowledgeCategories(allKnowledgeEntries())];
  const existing = [...select.options].map((option) => option.value);
  if (JSON.stringify(existing) !== JSON.stringify(categories)) {
    select.innerHTML = categories.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item === "All" ? "All categories" : item)}</option>`).join("");
  }
  if (!categories.includes(state.knowledgeCategory)) state.knowledgeCategory = "All";
  select.value = state.knowledgeCategory;
}

function studyItemTypeLabel(kind) {
  return ({ reference: "Reference", video: "Video", replay: "Replay link", "player-profile": "Player profile", "tournament-event": "Tournament / event", "match-set": "Match / set" })[kind] ?? "Study item";
}

function persistStudyWorkspace() {
  state.studyWorkspaceStore = saveStudyWorkspace(browserStorage, state.studyWorkspaceStore);
}

function renderStudyOrganization() {
  const root = document.querySelector("#view-knowledge");
  if (!root) return;
  const store = state.studyWorkspaceStore;
  const summary = getStudyWorkspaceSummary(store);
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = String(value); };
  setText("#study-stat-collections", summary.collections);
  setText("#study-stat-items", summary.items);
  setText("#study-stat-sessions", summary.sessions);
  setText("#study-stat-minutes", summary.totalMinutes);
  setText("#study-collection-count", `${store.collections.length} collection${store.collections.length === 1 ? "" : "s"}`);
  setText("#study-session-count", `${store.sessions.length} session${store.sessions.length === 1 ? "" : "s"}`);

  const collectionFilter = root.querySelector("#study-collection-filter");
  if (collectionFilter) {
    if (state.studyCollectionFilter !== "all" && !store.collections.some((collection) => collection.id === state.studyCollectionFilter)) state.studyCollectionFilter = "all";
    collectionFilter.innerHTML = `<option value="all">All collections</option>${store.collections.map((collection) => `<option value="${escapeHtml(collection.id)}">${escapeHtml(collection.name)}${collection.archived ? " · archived" : ""}</option>`).join("")}`;
    collectionFilter.value = state.studyCollectionFilter;
  }
  const kindFilter = root.querySelector("#study-kind-filter");
  if (kindFilter) kindFilter.value = state.studyKindFilter ?? "all";

  const itemCollections = root.querySelector("#study-item-collections");
  if (itemCollections) itemCollections.innerHTML = store.collections.filter((item) => !item.archived).map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join("") || `<option disabled value="">Create a collection first</option>`;
  const sessionCollections = root.querySelector("#study-session-collection");
  if (sessionCollections) {
    const previous = sessionCollections.value;
    sessionCollections.innerHTML = `<option value="">No linked collection</option>${store.collections.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}${item.archived ? " · archived" : ""}</option>`).join("")}`;
    if ([...sessionCollections.options].some((option) => option.value === previous)) sessionCollections.value = previous;
  }
  const sessionItems = root.querySelector("#study-session-item");
  if (sessionItems) {
    const previous = sessionItems.value;
    sessionItems.innerHTML = `<option value="">No linked item</option>${store.items.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)}</option>`).join("")}`;
    if ([...sessionItems.options].some((option) => option.value === previous)) sessionItems.value = previous;
  }
  const knowledgeSelect = root.querySelector("#study-linked-knowledge");
  if (knowledgeSelect) {
    const previous = knowledgeSelect.value;
    knowledgeSelect.innerHTML = `<option value="">No linked reference</option>${allKnowledgeEntries().map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)}</option>`).join("")}`;
    if ([...knowledgeSelect.options].some((option) => option.value === previous)) knowledgeSelect.value = previous;
  }

  const collectionsNode = root.querySelector("#study-collections-list");
  if (collectionsNode) {
    if (!store.collections.length) collectionsNode.innerHTML = `<div class="kb-empty">Create a collection to group video bookmarks, source references, player research and tournament notes.</div>`;
    else collectionsNode.innerHTML = store.collections.map((collection) => {
      const itemCount = store.items.filter((item) => item.collectionIds.includes(collection.id)).length;
      const sessionCount = store.sessions.filter((session) => session.collectionId === collection.id).length;
      return `<article class="study-collection-card ${collection.archived ? "archived" : ""}">
        <div class="study-collection-card-top"><span class="kb-category">${collection.archived ? "ARCHIVED" : "ACTIVE COLLECTION"}</span><span>${itemCount} item(s) · ${sessionCount} session(s)</span></div>
        <strong>${escapeHtml(collection.name)}</strong><p>${escapeHtml(collection.description || "No description added.")}</p>
        <div class="study-card-actions"><button class="button button-quiet" type="button" data-study-filter="${escapeHtml(collection.id)}">Open collection</button><button class="button button-quiet" type="button" data-study-archive="${escapeHtml(collection.id)}">${collection.archived ? "Restore" : "Archive"}</button><button class="button button-quiet" type="button" data-study-delete-collection="${escapeHtml(collection.id)}">Delete</button></div>
        <form class="study-rename-form" data-study-rename="${escapeHtml(collection.id)}"><input name="name" maxlength="80" aria-label="Rename ${escapeHtml(collection.name)}" value="${escapeHtml(collection.name)}" required><button class="button button-quiet" type="submit">Rename</button></form>
      </article>`;
    }).join("");
    collectionsNode.querySelectorAll("[data-study-filter]").forEach((button) => button.addEventListener("click", () => {
      state.studyCollectionFilter = button.dataset.studyFilter;
      collectionFilter.value = state.studyCollectionFilter;
      renderStudyOrganization();
      root.querySelector("#study-items-list")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));
    collectionsNode.querySelectorAll("[data-study-archive]").forEach((button) => button.addEventListener("click", () => {
      try {
        const collection = store.collections.find((item) => item.id === button.dataset.studyArchive);
        state.studyWorkspaceStore = updateStudyCollection(state.studyWorkspaceStore, collection.id, { archived: !collection.archived });
        persistStudyWorkspace(); renderStudyOrganization();
      } catch (error) { collectionsNode.dataset.error = error.message; }
    }));
    collectionsNode.querySelectorAll("[data-study-delete-collection]").forEach((button) => button.addEventListener("click", () => {
      const id = button.dataset.studyDeleteCollection;
      if (!window.confirm("Delete this collection? Saved items and study notes will remain, but their collection link will be removed.")) return;
      state.studyWorkspaceStore = deleteStudyCollection(state.studyWorkspaceStore, id);
      if (state.studyCollectionFilter === id) state.studyCollectionFilter = "all";
      try { persistStudyWorkspace(); renderStudyOrganization(); }
      catch (error) { collectionsNode.dataset.error = error.message; }
    }));
    collectionsNode.querySelectorAll("[data-study-rename]").forEach((form) => form.addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        const id = form.dataset.studyRename;
        state.studyWorkspaceStore = updateStudyCollection(state.studyWorkspaceStore, id, { name: new FormData(form).get("name") });
        persistStudyWorkspace(); renderStudyOrganization();
      } catch (error) { form.querySelector("input").setCustomValidity(error.message); form.querySelector("input").reportValidity(); }
    }));
  }

  const searchNode = root.querySelector("#study-search");
  const listNode = root.querySelector("#study-items-list");
  const itemCount = root.querySelector("#study-item-count");
  const visibleItems = searchStudyItems(store.items, state.studyQuery, state.studyCollectionFilter, state.studyKindFilter ?? "all");
  if (searchNode && searchNode.value !== state.studyQuery) searchNode.value = state.studyQuery;
  if (itemCount) itemCount.textContent = `${visibleItems.length} shown · ${store.items.length} saved`;
  if (listNode) {
    if (!visibleItems.length) listNode.innerHTML = `<div class="kb-empty">No saved material matches this filter. Add a reference, video, replay link, player profile, tournament/event or match/set.</div>`;
    else listNode.innerHTML = visibleItems.map((item) => {
      const collectionNames = item.collectionIds.map((id) => store.collections.find((collection) => collection.id === id)?.name).filter(Boolean);
      return `<button class="study-item-card ${item.id === state.selectedStudyItemId ? "selected" : ""}" type="button" data-study-item="${escapeHtml(item.id)}" aria-pressed="${item.id === state.selectedStudyItemId}">
        <span class="study-item-card-top"><span class="kb-category">${escapeHtml(studyItemTypeLabel(item.kind))}</span><span class="study-item-status ${item.sourceStatus}">${escapeHtml(item.sourceStatus.replaceAll("-", " "))}</span></span>
        <strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.sourceName || item.context || "No source details added")}</small>
        <span class="study-item-tags">${item.bookmarkSeconds !== null ? `⌖ ${formatStudyTimestamp(item.bookmarkSeconds)} · ` : ""}${escapeHtml(collectionNames.join(" · ") || "Unfiled")}</span>
      </button>`;
    }).join("");
    listNode.querySelectorAll("[data-study-item]").forEach((button) => button.addEventListener("click", () => {
      state.selectedStudyItemId = button.dataset.studyItem;
      renderStudyOrganization();
    }));
  }
  const detailNode = root.querySelector("#study-item-detail");
  // Keep the selected detail aligned with the visible list. A search/filter change
  // must not leave a hidden record open beside an apparently empty result set.
  if (!visibleItems.some((item) => item.id === state.selectedStudyItemId)) {
    state.selectedStudyItemId = visibleItems[0]?.id ?? null;
  }
  renderStudyItemDetail(detailNode, visibleItems.find((item) => item.id === state.selectedStudyItemId) ?? null);

  const sessionsNode = root.querySelector("#study-sessions-list");
  if (sessionsNode) {
    const recent = [...store.sessions].sort((a, b) => b.studyDate.localeCompare(a.studyDate) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 20);
    if (!recent.length) sessionsNode.innerHTML = `<div class="kb-empty">Your study log is empty. A session records what the source showed, what you think it means, remaining questions and a next step.</div>`;
    else sessionsNode.innerHTML = recent.map((session) => {
      const linkedItem = store.items.find((item) => item.id === session.itemId);
      const linkedCollection = store.collections.find((item) => item.id === session.collectionId);
      return `<article class="study-session-card"><div class="study-session-card-top"><strong>${escapeHtml(session.title)}</strong><span>${escapeHtml(session.studyDate)} · ${session.minutes} min</span></div>
        <div class="study-session-links">${linkedItem ? `Material: ${escapeHtml(linkedItem.title)}` : "No saved material link"}${linkedCollection ? ` · Collection: ${escapeHtml(linkedCollection.name)}` : ""}</div>
        ${session.evidence ? `<p><b>Observed:</b> ${escapeHtml(session.evidence)}</p>` : ""}${session.interpretation ? `<p><b>Interpretation:</b> ${escapeHtml(session.interpretation)}</p>` : ""}${session.openQuestion ? `<p><b>Open question:</b> ${escapeHtml(session.openQuestion)}</p>` : ""}${session.nextStep ? `<p><b>Next step:</b> ${escapeHtml(session.nextStep)}</p>` : ""}
        <div class="study-card-actions"><button class="button button-quiet" type="button" data-study-delete-session="${escapeHtml(session.id)}">Delete session</button></div></article>`;
    }).join("");
    sessionsNode.querySelectorAll("[data-study-delete-session]").forEach((button) => button.addEventListener("click", () => {
      state.studyWorkspaceStore = deleteStudySession(state.studyWorkspaceStore, button.dataset.studyDeleteSession);
      try { persistStudyWorkspace(); renderStudyOrganization(); }
      catch (error) { sessionsNode.dataset.error = error.message; }
    }));
  }
}

function renderStudyItemDetail(container, item) {
  if (!container) return;
  if (!item) {
    container.innerHTML = `<div class="eyebrow">STUDY ITEM DETAIL</div><h4>Select a saved item</h4><p>Choose a bookmark to inspect its source metadata, timestamp, evidence notes and linked collection.</p>`;
    return;
  }
  const collectionNames = item.collectionIds.map((id) => state.studyWorkspaceStore.collections.find((collection) => collection.id === id)?.name).filter(Boolean);
  const linkedKnowledge = item.linkedKnowledgeId ? getKnowledgeEntry(item.linkedKnowledgeId, allKnowledgeEntries()) : null;
  container.innerHTML = `<div class="study-detail-top"><span class="kb-category">${escapeHtml(studyItemTypeLabel(item.kind))}</span><span class="study-item-status ${item.sourceStatus}">${escapeHtml(item.sourceStatus.replaceAll("-", " "))}</span></div>
    <h4>${escapeHtml(item.title)}</h4>
    ${item.context ? `<p class="study-detail-context">${escapeHtml(item.context)}</p>` : ""}
    <div class="study-detail-meta"><span>Source: ${escapeHtml(item.sourceName || "Not specified")}</span><span>Class: ${escapeHtml(item.sourceKind)}</span>${item.eventDate ? `<span>Event date: ${escapeHtml(item.eventDate)}</span>` : ""}${item.sourceCheckedOn ? `<span>Source checked: ${escapeHtml(item.sourceCheckedOn)}</span>` : ""}${item.bookmarkSeconds !== null ? `<span>Timestamp: ${escapeHtml(formatStudyTimestamp(item.bookmarkSeconds))}</span>` : ""}<span>Collections: ${escapeHtml(collectionNames.join(", ") || "Unfiled")}</span></div>
    ${item.url ? `<a class="button button-primary study-open-source" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" id="study-open-source">Open source ↗</a>` : `<p class="study-no-url">No external URL saved. This record can still hold your own study notes.</p>`}
    ${linkedKnowledge ? `<p class="study-linked-reference">Linked Forge reference: ${escapeHtml(linkedKnowledge.title)}</p>` : ""}
    ${item.tags.length ? `<div class="kb-tags">${item.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}
    <form id="study-item-edit-form" class="study-item-edit-form" data-study-edit-id="${escapeHtml(item.id)}">
      <div class="eyebrow">EDIT PERSONAL NOTES &amp; SOURCE STATUS</div>
      <label>Title<input name="title" maxlength="120" value="${escapeHtml(item.title)}" required></label>
      <label>Source URL<input name="url" type="url" maxlength="1200" value="${escapeHtml(item.url)}" placeholder="https://…"></label>
      <label>Direct observations<textarea name="observation" maxlength="1400" rows="2">${escapeHtml(item.observation)}</textarea></label>
      <label>Personal interpretation<textarea name="interpretation" maxlength="1400" rows="2">${escapeHtml(item.interpretation)}</textarea></label>
      <label>Open question<textarea name="openQuestion" maxlength="500" rows="2">${escapeHtml(item.openQuestion)}</textarea></label>
      <label>Next study step<textarea name="nextStep" maxlength="500" rows="2">${escapeHtml(item.nextStep)}</textarea></label>
      <div class="study-form-two"><label>Source status<select name="sourceStatus"><option value="unreviewed" ${item.sourceStatus === "unreviewed" ? "selected" : ""}>Not reviewed</option><option value="opened" ${item.sourceStatus === "opened" ? "selected" : ""}>Opened by me</option><option value="needs-review" ${item.sourceStatus === "needs-review" ? "selected" : ""}>Needs review</option></select></label><label>Bookmark time<input name="bookmarkTime" maxlength="8" value="${item.bookmarkSeconds === null ? "" : escapeHtml(formatStudyTimestamp(item.bookmarkSeconds))}" placeholder="MM:SS"></label></div>
      <button class="button button-primary" type="submit">Save note changes</button><button class="button button-quiet" id="study-delete-item" type="button">Delete saved item</button><p id="study-detail-status" class="form-status" role="status"></p>
    </form>`;
  container.querySelector("#study-open-source")?.addEventListener("click", () => {
    if (item.sourceStatus === "unreviewed") {
      try {
        state.studyWorkspaceStore = updateStudyItem(state.studyWorkspaceStore, item.id, { sourceStatus: "opened" });
        persistStudyWorkspace();
      } catch { /* Opening a link remains available even when local storage is unavailable. */ }
    }
  });
  container.querySelector("#study-item-edit-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const seconds = parseStudyTimestamp(data.get("bookmarkTime"));
      state.studyWorkspaceStore = updateStudyItem(state.studyWorkspaceStore, item.id, {
        title: data.get("title"), url: data.get("url"), observation: data.get("observation"),
        interpretation: data.get("interpretation"), openQuestion: data.get("openQuestion"),
        nextStep: data.get("nextStep"), sourceStatus: data.get("sourceStatus"), bookmarkSeconds: seconds
      });
      persistStudyWorkspace();
      renderStudyOrganization();
    } catch (error) { container.querySelector("#study-detail-status").textContent = error.message; }
  });
  container.querySelector("#study-delete-item")?.addEventListener("click", () => {
    if (!window.confirm("Delete this saved item? Study-session notes will remain, but the item link will be removed.")) return;
    state.studyWorkspaceStore = deleteStudyItem(state.studyWorkspaceStore, item.id);
    if (state.selectedStudyItemId === item.id) state.selectedStudyItemId = null;
    try { persistStudyWorkspace(); renderStudyOrganization(); }
    catch (error) { container.querySelector("#study-detail-status").textContent = error.message; }
  });
}

function setupStudyOrganization() {
  const root = document.querySelector("#view-knowledge");
  if (!root) return;
  const collectionForm = root.querySelector("#study-collection-form");
  collectionForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const status = root.querySelector("#study-collection-status");
    try {
      const collection = createStudyCollection({ name: data.get("name"), description: data.get("description") });
      state.studyWorkspaceStore = { ...state.studyWorkspaceStore, collections: [...state.studyWorkspaceStore.collections, collection] };
      persistStudyWorkspace(); form.reset(); status.textContent = `Created “${collection.name}”.`;
      renderStudyOrganization();
    } catch (error) { status.textContent = error.message; }
  });

  const itemForm = root.querySelector("#study-item-form");
  itemForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const status = root.querySelector("#study-item-status");
    try {
      const linkedKnowledgeId = data.get("linkedKnowledgeId") || null;
      const linkedEntry = linkedKnowledgeId ? getKnowledgeEntry(linkedKnowledgeId, allKnowledgeEntries()) : null;
      const url = data.get("url") || linkedEntry?.sourceUrl || "";
      const sourceName = data.get("sourceName") || linkedEntry?.sourceTitle || "";
      let sourceKind = data.get("sourceKind");
      if (sourceKind === "not-specified" && linkedEntry) {
        sourceKind = /official/i.test(linkedEntry.sourceKind) ? "official" : /community/i.test(linkedEntry.sourceKind) ? "community" : "user-provided";
      }
      const seconds = parseStudyTimestamp(data.get("bookmarkTime"));
      const sourceCheckedOn = data.get("sourceCheckedOn") || null;
      const eventDate = data.get("eventDate") || null;
      const item = createStudyItem({
        kind: data.get("kind"), title: data.get("title"), url, sourceName,
        sourceKind,
        sourceStatus: data.get("sourceStatus"), sourceCheckedOn, eventDate,
        context: data.get("context"), bookmarkSeconds: seconds,
        observation: data.get("observation"), interpretation: data.get("interpretation"),
        openQuestion: data.get("openQuestion"), nextStep: data.get("nextStep"),
        tags: String(data.get("tags") || "").split(",").map((tag) => tag.trim()).filter(Boolean),
        collectionIds: data.getAll("collectionIds"), linkedKnowledgeId
      }, state.studyWorkspaceStore);
      state.studyWorkspaceStore = { ...state.studyWorkspaceStore, items: [...state.studyWorkspaceStore.items, item] };
      state.selectedStudyItemId = item.id;
      persistStudyWorkspace(); form.reset();
      status.textContent = `Saved “${item.title}”.`;
      renderStudyOrganization();
      const kindSelect = form.querySelector('[name="kind"]');
      if (kindSelect) kindSelect.value = item.kind;
    } catch (error) { status.textContent = error.message; }
  });

  const sessionForm = root.querySelector("#study-session-form");
  const dateInput = sessionForm?.querySelector('[name="studyDate"]');
  if (dateInput && !dateInput.value) dateInput.value = new Date().toISOString().slice(0, 10);
  sessionForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const status = root.querySelector("#study-session-status");
    try {
      const session = createStudySession({
        title: data.get("title"), studyDate: data.get("studyDate"), minutes: Number(data.get("minutes")),
        itemId: data.get("itemId") || null, collectionId: data.get("collectionId") || null,
        evidence: data.get("evidence"), interpretation: data.get("interpretation"),
        openQuestion: data.get("openQuestion"), nextStep: data.get("nextStep"), tags: []
      }, state.studyWorkspaceStore);
      state.studyWorkspaceStore = { ...state.studyWorkspaceStore, sessions: [...state.studyWorkspaceStore.sessions, session] };
      persistStudyWorkspace(); form.reset();
      const refreshedDate = form.querySelector('[name="studyDate"]');
      if (refreshedDate) refreshedDate.value = new Date().toISOString().slice(0, 10);
      const minutesInput = form.querySelector('[name="minutes"]');
      if (minutesInput) minutesInput.value = "15";
      status.textContent = `Logged ${session.minutes} minutes in “${session.title}”.`;
      renderStudyOrganization();
    } catch (error) { status.textContent = error.message; }
  });

  root.querySelector("#study-search")?.addEventListener("input", (event) => { state.studyQuery = event.target.value; renderStudyOrganization(); });
  root.querySelector("#study-collection-filter")?.addEventListener("change", (event) => { state.studyCollectionFilter = event.target.value; renderStudyOrganization(); });
  root.querySelector("#study-kind-filter")?.addEventListener("change", (event) => { state.studyKindFilter = event.target.value; renderStudyOrganization(); });

  root.querySelector("#study-export-pack")?.addEventListener("click", () => {
    const preview = root.querySelector("#study-import-preview");
    try {
      const pack = createStudyWorkspacePack(state.studyWorkspaceStore);
      downloadJsonFile(`forge-study-workspace-${new Date().toISOString().slice(0, 10)}.json`, pack);
      preview.hidden = false;
      preview.textContent = `Backup prepared: ${pack.workspace.collections.length} collections, ${pack.workspace.items.length} saved items and ${pack.workspace.sessions.length} study sessions. External media files are not included.`;
    } catch (error) { preview.hidden = false; preview.textContent = error.message; }
  });
  root.querySelector("#study-import-open")?.addEventListener("click", () => root.querySelector("#study-import-file")?.click());
  root.querySelector("#study-import-file")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    const previewNode = root.querySelector("#study-import-preview");
    state.pendingStudyWorkspacePack = null;
    if (!file) return;
    previewNode.hidden = false;
    try {
      if (file.size > 1_000_000) throw new Error("Study workspace backup exceeds the 1 MB import limit.");
      const pack = parseStudyWorkspacePack(await file.text());
      const preview = previewStudyWorkspaceImport(state.studyWorkspaceStore, pack.workspace);
      state.pendingStudyWorkspacePack = preview.canImport ? pack : null;
      previewNode.innerHTML = `<strong>Study backup preview</strong><p>${preview.additionCount} new record(s) · ${preview.duplicateCount} identical duplicate(s) · ${preview.conflicts.length} conflict(s).</p>${preview.conflicts.length ? `<p class="kb-import-error">Conflicts: ${preview.conflicts.map((item) => `${escapeHtml(item.type)} ${escapeHtml(item.id)}`).join(", ")}. Nothing will be overwritten.</p>` : ""}${preview.exceedsCountLimit ? `<p class="kb-import-error">The merged study workspace would exceed its record limits.</p>` : ""}<div class="kb-source-actions"><button id="study-import-apply" class="button button-primary" type="button" ${preview.canImport ? "" : "disabled"}>Merge ${preview.additionCount} record(s)</button><button id="study-import-cancel" class="button button-quiet" type="button">Dismiss</button></div>`;
      previewNode.querySelector("#study-import-apply")?.addEventListener("click", () => {
        try {
          if (!state.pendingStudyWorkspacePack) throw new Error("There is no valid study backup waiting to import.");
          const merged = mergeStudyWorkspaceImport(state.studyWorkspaceStore, state.pendingStudyWorkspacePack.workspace);
          state.studyWorkspaceStore = saveStudyWorkspace(browserStorage, merged.workspace);
          state.pendingStudyWorkspacePack = null;
          previewNode.textContent = `Merged ${merged.additionCount} new study record(s). Existing records were not overwritten.`;
          renderStudyOrganization();
        } catch (error) { previewNode.textContent = error.message; }
      });
      previewNode.querySelector("#study-import-cancel")?.addEventListener("click", () => { state.pendingStudyWorkspacePack = null; previewNode.hidden = true; });
    } catch (error) {
      previewNode.innerHTML = `<strong>Study backup rejected</strong><p class="kb-import-error">${escapeHtml(error.message)}</p>`;
    } finally { event.target.value = ""; }
  });
}

function renderKnowledge() {
  const query = document.querySelector("#knowledge-search");
  const category = document.querySelector("#knowledge-category");
  const resultsNode = document.querySelector("#knowledge-results");
  const detailNode = document.querySelector("#knowledge-detail");
  if (!query || !category || !resultsNode || !detailNode) return;

  const entries = allKnowledgeEntries();
  syncKnowledgeCategoryOptions();
  const matches = searchKnowledge(state.knowledgeQuery, state.knowledgeCategory, entries);
  document.querySelector("#knowledge-result-count").textContent = `${matches.length} reference${matches.length === 1 ? "" : "s"}`;
  document.querySelector("#knowledge-reviewed-label").textContent = `REFERENCE SNAPSHOT · ${KNOWLEDGE_STATS.reviewedOn}`;
  const entryStat = document.querySelector("#kb-stat-entries");
  const categoryStat = document.querySelector("#kb-stat-categories");
  const customStat = document.querySelector("#kb-stat-custom");
  const reviewStat = document.querySelector("#kb-stat-review");
  if (entryStat) entryStat.textContent = String(entries.length);
  if (categoryStat) categoryStat.textContent = String(getKnowledgeCategories(entries).length);
  if (customStat) customStat.textContent = String(state.customKnowledgeEntries.length);
  const reviewQueue = getKnowledgeReviewQueue(entries, state.knowledgeReviewState);
  if (reviewStat) reviewStat.textContent = String(reviewQueue.length);
  renderKnowledgeReviewQueue(reviewQueue);

  if (!matches.length) {
    resultsNode.innerHTML = `<div class="kb-empty">No references match that search. Try a broader term or choose All categories.</div>`;
    detailNode.innerHTML = `<div class="eyebrow">NO MATCH SELECTED</div><h3>Nothing to preview</h3><p>Clear or broaden the search to see a reference.</p>`;
    return;
  }

  if (!matches.some((entry) => entry.id === state.selectedKnowledgeId)) state.selectedKnowledgeId = matches[0].id;
  resultsNode.innerHTML = matches.map((entry) => {
    const editorial = getEditorialReviewStatus(entry, state.knowledgeReviewState);
    const freshness = { label: editorial.label, tone: editorial.pending || editorial.due ? "stale" : "current" };
    return `<button class="kb-result-card ${entry.id === state.selectedKnowledgeId ? "selected" : ""}" type="button" data-knowledge-id="${escapeHtml(entry.id)}" aria-pressed="${entry.id === state.selectedKnowledgeId}">
      <span class="kb-card-top"><span class="kb-category">${escapeHtml(entry.category)}</span><span class="kb-freshness ${freshness.tone}">${escapeHtml(freshness.label)}</span></span>
      <strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml(entry.summary)}</small>
      <span class="kb-card-source">${escapeHtml(entry.sourceKind)}${state.customKnowledgeEntries.some((item) => item.id === entry.id) ? " · imported" : ""}</span>
    </button>`;
  }).join("");
  resultsNode.querySelectorAll("[data-knowledge-id]").forEach((button) => button.addEventListener("click", () => {
    state.selectedKnowledgeId = button.dataset.knowledgeId;
    renderKnowledge();
  }));
  renderKnowledgeDetail(detailNode, getKnowledgeEntry(state.selectedKnowledgeId, entries));
}

function renderKnowledgeReviewQueue(queue = getKnowledgeReviewQueue(allKnowledgeEntries(), state.knowledgeReviewState)) {
  const container = document.querySelector("#kb-review-queue");
  const count = document.querySelector("#kb-review-count");
  if (!container || !count) return;
  count.textContent = `${queue.length} item${queue.length === 1 ? "" : "s"}`;
  if (!queue.length) {
    container.innerHTML = `<div class="kb-empty">No references currently need editorial review. You can flag an entry from its detail panel.</div>`;
    return;
  }
  container.innerHTML = queue.map(({ entry, status }) => `<div class="kb-review-item">
    <div><span class="kb-category">${escapeHtml(entry.category)} · ${escapeHtml(status.label)}</span><strong>${escapeHtml(entry.title)}</strong><small>${status.pending ? "Manually flagged for rechecking" : `Review window exceeded by ${Math.max(0, status.ageDays - entry.reviewDays)} day(s)`}</small>${status.note ? `<p>${escapeHtml(status.note)}</p>` : ""}</div>
    <div class="kb-review-actions"><button class="button button-quiet" type="button" data-review-open="${escapeHtml(entry.id)}">Open</button><button class="button button-primary" type="button" data-review-done="${escapeHtml(entry.id)}">Mark reviewed</button></div>
  </div>`).join("");
  container.querySelectorAll("[data-review-open]").forEach((button) => button.addEventListener("click", () => {
    state.selectedKnowledgeId = button.dataset.reviewOpen;
    state.knowledgeQuery = "";
    state.knowledgeCategory = "All";
    document.querySelector("#knowledge-search").value = "";
    renderKnowledge();
    document.querySelector("#knowledge-detail").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }));
  container.querySelectorAll("[data-review-done]").forEach((button) => button.addEventListener("click", () => {
    try {
      state.knowledgeReviewState = markKnowledgeReviewed(state.knowledgeReviewState, button.dataset.reviewDone);
      saveKnowledgeReviewState(browserStorage, state.knowledgeReviewState);
      enqueueCodexChange(createChangeEntry({ kind: "mark-reviewed", targetId: button.dataset.reviewDone, source: "knowledge-review-queue" }));
      renderKnowledge();
    } catch (error) { count.textContent = error.message; }
  }));
}

function renderKnowledgeDetail(container, entry) {
  if (!entry) return;
  const editorial = getEditorialReviewStatus(entry, state.knowledgeReviewState);
  const plans = getKnowledgeStudyPlanIds(entry).map((id) => STUDY_PLANS.find((plan) => plan.id === id)).filter(Boolean);
  container.innerHTML = `
    <div class="kb-detail-top"><span class="kb-category">${escapeHtml(entry.category)}</span><span class="kb-freshness ${editorial.pending || editorial.due ? "stale" : "current"}">${escapeHtml(editorial.label)} · ${editorial.ageDays} day(s)</span></div>
    <h2>${escapeHtml(entry.title)}</h2>
    <p class="kb-summary">${escapeHtml(entry.summary)}</p>
    <div class="kb-evidence-line"><span>${escapeHtml(entry.confidence)}</span><span>${escapeHtml(entry.status)}</span></div>
    ${entry.tags?.length ? `<div class="kb-tags">${entry.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}
    <div class="eyebrow">REFERENCE NOTES</div>
    <ul class="kb-fact-list">${entry.facts.map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>
    <div class="kb-source-box">
      <div class="eyebrow">SOURCE & VERSION</div>
      <strong>${escapeHtml(entry.sourceTitle)}</strong>
      <span>${escapeHtml(entry.sourceKind)} · original checked date ${escapeHtml(entry.checkedOn)}</span>
      <span>${escapeHtml(entry.version)} · review every ${entry.reviewDays} days</span>
      <span>Confidence class: ${escapeHtml(entry.confidence)}. Source status: ${escapeHtml(entry.status)}.</span>
      <div class="kb-source-actions"><a class="button button-primary" href="${escapeHtml(entry.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open source ↗</a><button id="kb-copy-citation" class="button button-quiet" type="button">Copy citation</button></div>
      <p id="kb-copy-status" class="kb-copy-status" role="status">Community pages can change independently of Forge. Check the source before relying on time-sensitive details.</p>
    </div>
    <div class="kb-editorial-box">
      <div><div class="eyebrow">LOCAL EDITORIAL REVIEW</div><strong>${editorial.reviewedAt ? `Last marked reviewed ${escapeHtml(editorial.reviewedAt)}` : "No local review recorded"}</strong></div>
      <textarea id="kb-review-note" rows="2" maxlength="300" placeholder="Optional review note (e.g. page redirects, details outdated)…">${escapeHtml(editorial.note)}</textarea>
      <div class="kb-source-actions"><button id="kb-mark-reviewed" class="button button-primary" type="button">Mark source reviewed</button><button id="kb-flag-review" class="button button-quiet" type="button">Flag for review</button></div>
      <p class="kb-copy-status">This records your local editorial action only; it does not automatically verify factual accuracy or change the original research date.</p>
    </div>
    <div class="kb-practice-links"><div class="eyebrow">CONNECTED PRACTICE SESSIONS</div><p>Use this reference as a starting point for a related general learning session.</p><div class="kb-practice-actions">${plans.map((plan) => `<button class="button button-quiet" type="button" data-open-study-plan="${escapeHtml(plan.id)}">${escapeHtml(plan.title)} ↗</button>`).join("")}</div></div>
    <div class="kb-related"><div><div class="eyebrow">RELATED WORKSPACE</div><strong>Continue in Forge</strong></div><button id="kb-related-open" class="button button-quiet" type="button">${escapeHtml(entry.relatedLabel)} →</button></div>`;

  container.querySelector("#kb-related-open").addEventListener("click", () => navigate(entry.relatedView));
  container.querySelector("#kb-copy-citation").addEventListener("click", async () => {
    const status = container.querySelector("#kb-copy-status");
    const citation = `${entry.sourceTitle}. ${entry.sourceUrl} (checked ${entry.checkedOn}; ${entry.version}).`;
    try { await navigator.clipboard.writeText(citation); status.textContent = "Source citation copied."; }
    catch { status.textContent = citation; }
  });
  container.querySelector("#kb-mark-reviewed").addEventListener("click", () => {
    try {
      state.knowledgeReviewState = markKnowledgeReviewed(state.knowledgeReviewState, entry.id, container.querySelector("#kb-review-note").value);
      saveKnowledgeReviewState(browserStorage, state.knowledgeReviewState);
      enqueueCodexChange(createChangeEntry({ kind: "mark-reviewed", targetId: entry.id, note: container.querySelector("#kb-review-note").value, source: "knowledge-review" }));
      renderKnowledge();
    } catch (error) { container.querySelector("#kb-copy-status").textContent = error.message; }
  });
  container.querySelector("#kb-flag-review").addEventListener("click", () => {
    try {
      state.knowledgeReviewState = flagKnowledgeForReview(state.knowledgeReviewState, entry.id, container.querySelector("#kb-review-note").value);
      saveKnowledgeReviewState(browserStorage, state.knowledgeReviewState);
      enqueueCodexChange(createChangeEntry({ kind: "flag-review", targetId: entry.id, note: container.querySelector("#kb-review-note").value, source: "knowledge-review" }));
      renderKnowledge();
    } catch (error) { container.querySelector("#kb-copy-status").textContent = error.message; }
  });
  container.querySelectorAll("[data-open-study-plan]").forEach((button) => button.addEventListener("click", () => {
    state.selectedStudyPlanId = button.dataset.openStudyPlan;
    renderStudyPlans();
    navigate("pro");
  }));
}

const knowledgeSearch = document.querySelector("#knowledge-search");
const knowledgeCategory = document.querySelector("#knowledge-category");
if (knowledgeSearch && knowledgeCategory) {
  syncKnowledgeCategoryOptions();
  knowledgeSearch.addEventListener("input", () => { state.knowledgeQuery = knowledgeSearch.value; renderKnowledge(); });
  knowledgeCategory.addEventListener("change", () => { state.knowledgeCategory = knowledgeCategory.value; renderKnowledge(); });
  renderKnowledge();
}

// ---- Game Codex (R1) — patch-aware, provenance-gated game reference ----
const codexSearch = document.querySelector("#codex-search");
const codexCategorySelect = document.querySelector("#codex-category");
const codexVerificationSelect = document.querySelector("#codex-verification");

function codexToday() {
  return new Date().toISOString().slice(0, 10);
}

function syncCodexFilterOptions() {
  if (!codexCategorySelect || !codexVerificationSelect) return;
  const categories = getCodexCategories(CODEX_SEED);
  const previousCategory = state.codexCategory;
  codexCategorySelect.innerHTML = `<option value="all">All categories</option>${categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join("")}`;
  codexCategorySelect.value = categories.includes(previousCategory) ? previousCategory : "all";
  state.codexCategory = codexCategorySelect.value;
  const verifications = [...new Set(CODEX_SEED.map((record) => record.verification))];
  codexVerificationSelect.innerHTML = `<option value="all">All verification levels</option>${verifications.map((verification) => `<option value="${escapeHtml(verification)}">${escapeHtml(verification)}</option>`).join("")}`;
  codexVerificationSelect.value = verifications.includes(state.codexVerification) ? state.codexVerification : "all";
  state.codexVerification = codexVerificationSelect.value;
}

function renderCodexDetail(record) {
  const detailNode = document.querySelector("#codex-detail");
  if (!detailNode) return;
  if (!record) {
    detailNode.innerHTML = `<div class="eyebrow">CODEX RECORD</div><h4>No record selected</h4><p>Clear or broaden the search to preview a record.</p>`;
    return;
  }
  const stale = isRecordStale(record, codexToday());
  const historical = record.patch.until !== null;
  const patchLabel = historical ? `since ${escapeHtml(record.patch.since)} · until ${escapeHtml(record.patch.until)} · historical` : `since ${escapeHtml(record.patch.since)} · current`;
  const citation = `${record.provenance.sourceTitle} — ${record.provenance.sourceUrl} (checked ${record.provenance.checkedOn})`;
  detailNode.innerHTML = `
    <div class="kb-card-top"><span class="kb-category">${escapeHtml(record.category)}</span>
      ${stale ? `<span class="kb-freshness stale">Stale — re-check due</span>` : `<span class="kb-freshness current">Reviewed ${escapeHtml(record.provenance.checkedOn)}</span>`}</div>
    <h4>${escapeHtml(record.title)}</h4>
    <p>${escapeHtml(record.summary)}</p>
    <ul>${record.facts.map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>
    <div class="kb-card-source">
      ${escapeHtml(record.verification)} · confidence ${escapeHtml(record.confidence)}<br>
      Source class: ${escapeHtml(record.provenance.sourceKind)}<br>
      Patch scope: ${patchLabel}<br>
      ${escapeHtml(citation)}
    </div>
    <div class="kb-card-actions">
      <button class="button button-quiet" type="button" id="codex-copy-citation">Copy source citation</button>
      <button class="button button-quiet" type="button" id="codex-related-open" data-codex-view="${escapeHtml(record.relatedView)}">${escapeHtml(record.relatedLabel)} ↗</button>
    </div>`;
  detailNode.querySelector("#codex-copy-citation")?.addEventListener("click", async () => {
    const status = document.querySelector("#codex-status");
    try {
      await navigator.clipboard.writeText(citation);
      if (status) status.textContent = "Source citation copied.";
    } catch {
      if (status) status.textContent = "Clipboard unavailable — citation shown above instead.";
    }
  });
  detailNode.querySelector("#codex-related-open")?.addEventListener("click", (event) => {
    const view = event.currentTarget?.dataset?.codexView;
    if (view) navigate(view);
  });
}

function renderCodexResults() {
  const resultsNode = document.querySelector("#codex-results");
  const detailNode = document.querySelector("#codex-detail");
  if (!resultsNode || !detailNode) return;

  const matches = filterCodex(
    searchCodex(CODEX_SEED, state.codexQuery),
    { category: state.codexCategory, verification: state.codexVerification, includeStale: true, today: codexToday() }
  );
  const statRecords = document.querySelector("#codex-stat-records");
  const statCategories = document.querySelector("#codex-stat-categories");
  const statPatches = document.querySelector("#codex-stat-patches");
  const statStale = document.querySelector("#codex-stat-stale");
  const reviewedLabel = document.querySelector("#codex-reviewed-label");
  if (statRecords) statRecords.textContent = String(CODEX_STATS.recordCount);
  if (statCategories) statCategories.textContent = String(CODEX_STATS.categoryCount);
  if (statPatches) statPatches.textContent = String(codexPatchTimeline(CODEX_SEED).length);
  if (statStale) statStale.textContent = String(countStaleRecords(CODEX_SEED, codexToday()));
  if (reviewedLabel) reviewedLabel.textContent = `CODEX SNAPSHOT · ${CODEX_STATS.reviewedOn}`;

  if (!matches.length) {
    resultsNode.innerHTML = `<div class="kb-empty">No codex records match that search. Coverage is partial and grows only with verified sources — try a broader term or clear the filters.</div>`;
    renderCodexDetail(null);
    return;
  }
  if (!matches.some((record) => record.id === state.selectedCodexId)) state.selectedCodexId = matches[0].id;
  resultsNode.innerHTML = matches.map((record) => {
    const stale = isRecordStale(record, codexToday());
    return `<button class="kb-result-card ${record.id === state.selectedCodexId ? "selected" : ""}" type="button" data-codex-id="${escapeHtml(record.id)}" aria-pressed="${record.id === state.selectedCodexId}">
      <span class="kb-card-top"><span class="kb-category">${escapeHtml(record.category)}</span><span class="kb-freshness ${stale ? "stale" : "current"}">${stale ? "Stale" : "Reviewed"}</span></span>
      <strong>${escapeHtml(record.title)}</strong><small>${escapeHtml(record.summary)}</small>
      <span class="kb-card-source">${escapeHtml(record.verification)} · patch ${escapeHtml(record.patch.since)}${record.patch.until ? `–${escapeHtml(record.patch.until)}` : "+"}</span>
    </button>`;
  }).join("");
  resultsNode.querySelectorAll("[data-codex-id]").forEach((button) => button.addEventListener("click", () => {
    state.selectedCodexId = button.dataset.codexId;
    renderCodexResults();
  }));
  renderCodexDetail(matches.find((record) => record.id === state.selectedCodexId) ?? null);
}

function renderCodex() {
  syncCodexFilterOptions();
  renderCodexResults();
  renderCodexChangeQueue();
}

function persistCodexChangeQueue() {
  saveCodexChangeQueue(state.codexChangeQueue, browserStorage);
}

function enqueueCodexChange(entry) {
  try {
    state.codexChangeQueue = enqueueChange(state.codexChangeQueue, entry);
    persistCodexChangeQueue();
  } catch {
    /* queue stays local-only; a failed enqueue never blocks the user action */
  }
  renderCodexChangeQueue();
}

function renderCodexChangeQueue() {
  const container = document.querySelector("#codex-change-queue");
  if (!container) return;
  const summary = summarizeChangeQueue(state.codexChangeQueue);
  const pending = getPendingChanges(state.codexChangeQueue);
  const counts = container.querySelector("#codex-queue-counts");
  if (counts) counts.textContent = `${summary.pending} pending · ${summary.applied} applied`;
  const list = container.querySelector("#codex-queue-list");
  if (!list) return;
  if (!pending.length) {
    list.innerHTML = `<div class="dashboard-empty"><strong>No pending Codex changes.</strong><span>Review decisions in the Pro Study workspace arrive here as change suggestions you can apply explicitly.</span></div>`;
    return;
  }
  list.innerHTML = pending.map((change) => {
    const kindLabel = change.kind === "flag-review" ? "FLAG FOR REVIEW" : change.kind === "mark-reviewed" ? "SOURCE RE-CHECKED" : "ENTRY ADDED";
    return `<div class="codex-queue-item" data-queue-id="${escapeHtml(change.id)}">
      <div><span class="label label-muted">${kindLabel}</span><strong>${escapeHtml(change.targetId)}</strong>${change.note ? `<p>${escapeHtml(change.note)}</p>` : ""}<small>from ${escapeHtml(change.source)} · ${escapeHtml(change.createdAt.slice(0, 10))}</small></div>
      <button class="button button-quiet" type="button" data-queue-apply="${escapeHtml(change.id)}">Mark applied</button>
    </div>`;
  }).join("");
  list.querySelectorAll("[data-queue-apply]").forEach((button) => button.addEventListener("click", () => {
    state.codexChangeQueue = markChangeApplied(state.codexChangeQueue, button.dataset.queueApply);
    persistCodexChangeQueue();
    renderCodexChangeQueue();
  }));
}

if (codexSearch && codexCategorySelect && codexVerificationSelect) {
  codexSearch.addEventListener("input", () => { state.codexQuery = codexSearch.value; renderCodexResults(); });
  codexCategorySelect.addEventListener("change", () => { state.codexCategory = codexCategorySelect.value; renderCodexResults(); });
  codexVerificationSelect.addEventListener("change", () => { state.codexVerification = codexVerificationSelect.value; renderCodexResults(); });
  renderCodex();
}
setupStudyOrganization();
renderStudyOrganization();

function downloadJsonFile(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.querySelector("#kb-export-pack")?.addEventListener("click", () => {
  const status = document.querySelector("#kb-import-preview");
  try {
    const pack = createKnowledgePack(allKnowledgeEntries());
    downloadJsonFile(`forge-knowledge-pack-${new Date().toISOString().slice(0, 10)}.json`, pack);
    status.hidden = false;
    status.textContent = `Export prepared with ${pack.entries.length} reference(s). Your browser should save the JSON file.`;
  } catch (error) { status.hidden = false; status.textContent = error.message; }
});

document.querySelector("#kb-import-open")?.addEventListener("click", () => document.querySelector("#kb-import-file")?.click());
document.querySelector("#kb-import-file")?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  const previewNode = document.querySelector("#kb-import-preview");
  state.pendingKnowledgePack = null;
  if (!file) return;
  previewNode.hidden = false;
  try {
    if (file.size > 1_000_000) throw new Error("Knowledge pack exceeds the 1 MB import limit.");
    const pack = parseKnowledgePack(await file.text());
    const preview = previewKnowledgeImport(allKnowledgeEntries(), pack.entries);
    state.pendingKnowledgePack = preview.canImport ? pack : null;
    previewNode.innerHTML = `<strong>Import preview · ${pack.entries.length} incoming reference(s)</strong><p>${preview.additions.length} new · ${preview.duplicates.length} identical duplicate(s) · ${preview.conflicts.length} conflicting ID(s).</p>${preview.conflicts.length ? `<p class="kb-import-error">Conflicts: ${preview.conflicts.map((item) => escapeHtml(item.id)).join(", ")}. Nothing will be overwritten. Rename those IDs in the source pack and retry.</p>` : ""}${preview.exceedsCountLimit ? `<p class="kb-import-error">The merged library would exceed the ${500}-entry limit. Remove some records from the pack and retry.</p>` : ""}<div class="kb-source-actions"><button id="kb-import-apply" class="button button-primary" type="button" ${preview.canImport ? "" : "disabled"}>Merge ${preview.additions.length} new reference(s)</button><button id="kb-import-cancel" class="button button-quiet" type="button">Dismiss</button></div>`;
    previewNode.querySelector("#kb-import-apply")?.addEventListener("click", () => {
      try {
        if (!state.pendingKnowledgePack) throw new Error("There is no valid import pending.");
        const merged = mergeKnowledgeEntries(allKnowledgeEntries(), state.pendingKnowledgePack.entries);
        const builtInIds = new Set(KNOWLEDGE_ENTRIES.map((entry) => entry.id));
        state.customKnowledgeEntries = saveCustomKnowledgeEntries(browserStorage, merged.entries.filter((entry) => !builtInIds.has(entry.id)));
        for (const addition of merged.additions) {
          enqueueCodexChange(createChangeEntry({ kind: "entry-added", targetId: addition.id, note: `Custom knowledge reference imported (${addition.sourceKind ?? "unknown source kind"}).`, source: "knowledge-import" }));
        }
        state.pendingKnowledgePack = null;
        previewNode.hidden = false;
        previewNode.textContent = `Imported ${merged.additions.length} new reference(s). Existing identical entries were left unchanged.`;
        state.knowledgeCategory = "All";
        renderKnowledge();
        renderStudyOrganization();
      } catch (error) { previewNode.textContent = error.message; }
    });
    previewNode.querySelector("#kb-import-cancel")?.addEventListener("click", () => { state.pendingKnowledgePack = null; previewNode.hidden = true; });
  } catch (error) {
    previewNode.innerHTML = `<strong>Import rejected</strong><p class="kb-import-error">${escapeHtml(error.message)}</p>`;
  } finally { event.target.value = ""; }
});

const customInput = document.querySelector("#custom-input");
function renderScenario() {
  const scenario = SCENARIO_LIBRARY[state.currentScenarioIndex] ?? SCENARIO_LIBRARY[0];
  document.querySelector("#scenario-number").textContent = String(state.currentScenarioIndex + 1).padStart(2, "0");
  document.querySelector("#scenario-category").textContent = scenario.category;
  document.querySelector("#scenario-title").textContent = scenario.title;
  document.querySelector("#scenario-difficulty").textContent = scenario.difficulty;
  document.querySelector("#scenario-description").textContent = scenario.description;
  document.querySelector("#scenario-observation").textContent = scenario.observation;
  document.querySelector("#scenario-prompt").textContent = scenario.prompt;
  document.querySelector("#scenario-page-label").textContent = `EVIDENCE CHECK ${state.currentScenarioIndex + 1} / ${SCENARIO_LIBRARY.length}`;
  const choiceList = document.querySelector("#scenario-choice-list");
  const order = [["force", "A"], ["bait", "B"], ["call", "C"], ["reset", "D"]];
  choiceList.querySelectorAll(".choice").forEach((node) => node.remove());
  for (const [key, letter] of order) {
    const option = scenario.choices[key];
    const label = document.createElement("label");
    label.className = "choice";
    label.innerHTML = `<input type="radio" name="decision" value="${key}" ${key === "bait" ? "checked" : ""}><span class="choice-letter">${letter}</span><span class="choice-copy"><strong>${escapeHtml(option.label)}</strong><small>${escapeHtml(option.rationale)}</small></span><span class="choice-radio"></span>`;
    choiceList.append(label);
  }
  const custom = document.createElement("label");
  custom.className = "choice custom-choice";
  custom.innerHTML = `<input type="radio" name="decision" value="custom"><span class="choice-letter">E</span><span class="choice-copy"><strong>Write your own explanation</strong><small>Separate what the source records from your interpretation and uncertainty.</small></span><span class="choice-radio"></span>`;
  choiceList.append(custom);
  document.querySelector("#scenario-form").reset();
  const defaultChoice = choiceList.querySelector('input[name="decision"][value="bait"]');
  if (defaultChoice) defaultChoice.checked = true;
  customInput.hidden = true;
  document.querySelector("#custom-input-error").hidden = true;
  document.querySelector("#grade-result").hidden = true;
}
renderScenario();

document.querySelector("#scenario-form").addEventListener("change", (event) => {
  if (event.target.name !== "decision") return;
  customInput.hidden = event.target.value !== "custom";
  if (event.target.value === "custom") customInput.focus();
  document.querySelector("#custom-input-error").hidden = true;
});

document.querySelector("#scenario-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const choice = new FormData(event.currentTarget).get("decision");
  const scenario = SCENARIO_LIBRARY[state.currentScenarioIndex] ?? SCENARIO_LIBRARY[0];
  let result;
  try {
    result = gradeScenarioOne(choice, customInput.value, scenario.id);
  } catch (error) {
    customInput.hidden = false;
    const errorNode = document.querySelector("#custom-input-error");
    errorNode.textContent = error.message;
    errorNode.hidden = false;
    customInput.focus();
    return;
  }
  document.querySelector("#custom-input-error").hidden = true;
  progressStore = addScenarioGrade(progressStore, result);
  state.graded = progressStore.grades;
  state.scoreTotal = progressStore.grades.reduce((sum, item) => sum + item.score, 0);
  persistProgress();
  recordScenarioAttempt(scenario, choice, result, customInput.value);
  renderGrade(result);
  renderStats();
  renderScenarioAttemptsSummary();
});

function recordScenarioAttempt(scenario, choice, result, customText) {
  if (!state.activeAttemptRecording || state.activeAttemptRecording.scenarioId !== scenario.id) {
    state.activeAttemptRecording = createAttemptRecording({ scenarioId: scenario.id, scenarioTitle: scenario.title });
  }
  const choiceKey = choice && scenario.choices?.[choice] ? choice : "custom";
  const choiceDef = choiceKey === "custom" ? null : scenario.choices[choiceKey];
  try {
    recordStep(state.activeAttemptRecording, {
      questionId: `${scenario.id}:${scenario.prompt ?? "prompt"}`,
      prompt: `${scenario.title} — ${scenario.prompt ?? "Make the call"}`,
      choiceId: choiceKey,
      choiceLabel: choiceDef?.label ?? "Custom written reasoning",
      customText,
      evaluation: result.rationale ? `${result.grade}: ${result.rationale}` : String(result.grade ?? ""),
      outcome: (result.score ?? 0) >= 75 ? "hit" : (result.score ?? 0) >= 50 ? "partial" : "miss",
    });
    finalizeAttempt(state.activeAttemptRecording, { score: result.score ?? null });
    state.scenarioAttempts = appendScenarioAttempt(state.scenarioAttempts, state.activeAttemptRecording);
    saveScenarioAttempts(state.scenarioAttempts, browserStorage);
    state.activeAttemptRecording = null;
  } catch {
    state.activeAttemptRecording = null;
  }
}

function renderGrade(result) {
  const box = document.querySelector("#grade-result");
  box.hidden = false;
  box.className = "grade-result";
  box.innerHTML = `
    <div class="grade-header"><div><div class="eyebrow">COACH EVALUATION</div><h3>${escapeHtml(result.grade)}</h3></div><div class="grade-score">${result.score}<small>/100</small></div></div>
    <div class="grade-choice"><span>YOUR DECISION</span><strong>${escapeHtml(result.label)}</strong>${result.isHeuristic ? '<span class="label label-muted">HEURISTIC SCORING</span>' : ""}</div>
    <p>${escapeHtml(result.rationale)}</p>
    <div class="grade-lesson"><span class="lesson-icon">↗</span><div><strong>Review habit</strong><p>${escapeHtml(result.habit)}</p></div></div>
    <div class="grade-next"><strong>Next adjustment</strong><p>${escapeHtml(result.next)}</p></div>
    <div id="attempt-replay-panel" class="attempt-replay-panel"></div>
    <div class="grade-caveat">This score evaluates reasoning in one authored evidence-literacy exercise. It is not a measure of match skill or a prediction of a gameplay outcome.</div>
    <button class="button button-primary" id="next-scenario" type="button">Next evidence check <span>→</span></button>`;
  renderAttemptReplayPanel(box.querySelector("#attempt-replay-panel"));
  box.querySelector("#next-scenario").addEventListener("click", () => {
    if (state.currentScenarioIndex < SCENARIO_LIBRARY.length - 1) {
      state.currentScenarioIndex++;
      renderScenario();
      document.querySelector("#scenario-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    box.innerHTML = `<div class="eyebrow">EVIDENCE CHECKS COMPLETE</div><h3>Scenario rotation finished</h3><p>Your results are saved locally. Continue with a curriculum module or review a real match segment before drawing stronger conclusions.</p><button class="button button-primary" id="restart-scenarios" type="button">Run the scenario rotation again</button> <button class="button button-quiet" id="back-to-overview" type="button">Back to overview</button>`;
    box.querySelector("#restart-scenarios").addEventListener("click", () => {
      state.currentScenarioIndex = 0;
      renderScenario();
      document.querySelector("#scenario-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    box.querySelector("#back-to-overview").addEventListener("click", () => navigate("overview"));
  });
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderStats() {
  const count = state.graded.length;
  const average = count ? Math.round(state.scoreTotal / count) : null;
  ["#stat-graded", "#scenario-graded", "#progress-graded"].forEach((id) => { const node = document.querySelector(id); if (node) node.textContent = String(count); });
  ["#stat-score", "#scenario-score", "#progress-score"].forEach((id) => { const node = document.querySelector(id); if (node) node.textContent = average === null ? "—" : String(average); });
  const trackFill = document.querySelector("#score-track-fill");
  if (trackFill) trackFill.style.width = `${average ?? 0}%`;
  const caption = document.querySelector("#scenario-score-caption");
  if (caption) caption.textContent = count ? `Average across ${count} saved decision${count === 1 ? "" : "s"}.` : "Submit your first decision to establish a score.";
  renderProgressPage();
}

function persistProgress() {
  const saved = saveProgress(progressStore, browserStorage);
  const status = document.querySelector("#progress-storage-status");
  if (status) status.textContent = saved
    ? "Saved locally in this browser. Replay and video files are not part of this history."
    : "Browser storage is unavailable. New progress will remain only until this page closes.";
  return saved;
}

function formatDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return date.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const competitiveApiClient = createBrawlhallaApiClient();

function persistCompetitiveState() {
  return saveCompetitiveState(browserStorage, state.competitiveStore);
}

function numberText(value) {
  return Number.isFinite(value) ? Math.round(value).toLocaleString() : "—";
}

function percentText(wins, games) {
  if (!Number.isFinite(wins) || !Number.isFinite(games) || games <= 0) return "—";
  return `${(wins / games * 100).toFixed(1)}%`;
}

function renderCompetitiveWorkspace() {
  const profile = getActiveCompetitiveProfile(state.competitiveStore);
  const idInput = document.querySelector("#competitive-player-id");
  const syncButton = document.querySelector("#competitive-sync");
  const exportButton = document.querySelector("#competitive-export");
  const removeButton = document.querySelector("#competitive-remove");
  if (!idInput || !syncButton) return;

  if (profile && !idInput.value) idInput.value = profile.brawlhallaId;
  syncButton.disabled = state.competitiveBusy;
  syncButton.textContent = state.competitiveBusy ? "Syncing…" : "Sync player data ↗";
  exportButton.disabled = !profile;
  removeButton.disabled = !profile;
  document.querySelector("#competitive-name").textContent = profile?.name ?? "Not connected";
  document.querySelector("#competitive-id-label").textContent = profile ? `Brawlhalla ID ${profile.brawlhallaId}` : "Enter a Brawlhalla ID";
  document.querySelector("#competitive-level").textContent = profile?.all?.level != null ? numberText(profile.all.level) : "—";
  const xp = profile?.all?.xp;
  const xpProgress = profile?.all?.xp_percentage;
  document.querySelector("#competitive-xp").textContent = xp != null ? `${numberText(xp)} account XP${xpProgress != null ? ` · ${Math.round(xpProgress <= 1 ? xpProgress * 100 : xpProgress)}% to next level` : ""}` : "Account XP unavailable";
  document.querySelector("#competitive-win-rate").textContent = profile ? percentText(profile.all?.wins, profile.all?.games) : "—";
  document.querySelector("#competitive-games").textContent = profile?.all ? `${numberText(profile.all.wins)} wins · ${numberText(profile.all.games)} games (all modes)` : "No account statistics";
  document.querySelector("#competitive-rating").textContent = profile?.ranked1v1?.rating != null ? numberText(profile.ranked1v1.rating) : "—";
  document.querySelector("#competitive-tier").textContent = profile?.ranked1v1 ? `${profile.ranked1v1.tier || "Tier unavailable"}${profile.ranked1v1.region ? ` · ${profile.ranked1v1.region}` : ""}${profile.ranked1v1.peak_rating != null ? ` · Peak ${numberText(profile.ranked1v1.peak_rating)}` : ""}${profile.ranked1v1.global_rank != null ? ` · Global #${numberText(profile.ranked1v1.global_rank)}` : ""}` : "No ranked 1v1 snapshot";
  document.querySelector("#competitive-3v3-rating").textContent = profile?.ranked3v3?.rating != null ? numberText(profile.ranked3v3.rating) : "—";
  document.querySelector("#competitive-3v3-tier").textContent = profile?.ranked3v3 ? `${profile.ranked3v3.tier || "Tier unavailable"}${profile.ranked3v3.region ? ` · ${profile.ranked3v3.region}` : ""}${profile.ranked3v3.peak_rating != null ? ` · Peak ${numberText(profile.ranked3v3.peak_rating)}` : ""}${profile.ranked3v3.global_rank != null ? ` · Global #${numberText(profile.ranked3v3.global_rank)}` : ""}` : "No ranked 3v3 snapshot";

  const profileStatus = document.querySelector("#competitive-profile-status");
  if (profileStatus && !state.competitiveBusy) {
    if (profile) {
      const warningText = state.competitiveWarnings.length ? ` Some data could not be retrieved: ${state.competitiveWarnings.join(" · ")}` : "";
      profileStatus.textContent = `Last synced ${formatDate(profile.syncedAt)}. Data is stored locally on this device.${warningText}`;
    } else profileStatus.textContent = "No player profile connected. You can explore the leaderboard and Legend catalogue without connecting an account.";
  }

  renderCompetitiveHistory(profile);
  renderCompetitiveTeams(profile);
  renderCompetitivePlayerLegends(profile);
  renderCompetitiveGuild(profile);
  renderCompetitiveBoard();
  renderCompetitiveLegendCatalog();
  if (state.view === "academy") renderCompetitiveAcademy();
}

function renderCompetitiveHistory(profile) {
  const container = document.querySelector("#competitive-history-list");
  const count = document.querySelector("#competitive-snapshot-count");
  if (!container || !count) return;
  if (!profile) {
    count.textContent = "0 snapshots";
    container.innerHTML = `<div class="competitive-empty">Connect a profile and sync it more than once to build local history.</div>`;
    return;
  }
  const snapshots = getProfileSnapshots(state.competitiveStore, profile.brawlhallaId, "1v1").slice(-12).reverse();
  const threeVThree = getProfileSnapshots(state.competitiveStore, profile.brawlhallaId, "3v3").slice(-8).reverse();
  const twoVTwo = getProfileSnapshots(state.competitiveStore, profile.brawlhallaId, "2v2").slice(-8).reverse();
  const all = [
    ...snapshots.map((item) => ({ ...item, queueLabel: "1v1" })),
    ...threeVThree.map((item) => ({ ...item, queueLabel: "3v3" })),
    ...twoVTwo.map((item) => ({ ...item, queueLabel: `2v2${item.partnerName ? ` · ${item.partnerName}` : ""}` }))
  ].sort((a, b) => String(b.capturedAt).localeCompare(String(a.capturedAt))).slice(0, 12);
  count.textContent = `${snapshots.length + threeVThree.length + twoVTwo.length} snapshots`;
  if (!all.length) {
    container.innerHTML = `<div class="competitive-empty">The API did not return a ranked rating for this profile yet. Check back after ranked data becomes available.</div>`;
    return;
  }
  const delta = getObservedSnapshotDelta(snapshots);
  const deltaLine = delta && delta.rating !== null
    ? `<div class="competitive-delta"><strong>${delta.rating > 0 ? "+" : ""}${numberText(delta.rating)} rating</strong><small>Observed change between the two most recent local 1v1 snapshots. This is not a match-by-match history or skill grade.</small></div>`
    : "";
  container.innerHTML = `${deltaLine}<div class="competitive-table-scroll"><table class="competitive-table"><thead><tr><th>Captured</th><th>Queue</th><th>Rating</th><th>Peak</th><th>Wins / Games</th><th>Tier</th></tr></thead><tbody>${all.map((item) => `<tr><td>${escapeHtml(formatDate(item.capturedAt))}</td><td>${escapeHtml(item.queueLabel)}</td><td>${item.rating == null ? "—" : numberText(item.rating)}</td><td>${item.peakRating == null ? "—" : numberText(item.peakRating)}</td><td>${item.wins == null || item.games == null ? "—" : `${numberText(item.wins)} / ${numberText(item.games)}`}</td><td>${escapeHtml(item.tier || "—")}</td></tr>`).join("")}</tbody></table></div>`;
}

function renderCompetitiveTeams(profile) {
  const container = document.querySelector("#competitive-teams");
  if (!container) return;
  if (!profile) { container.innerHTML = `<div class="competitive-empty">No profile connected.</div>`; return; }
  const teams = profile.teams ?? [];
  if (!teams.length) { container.innerHTML = `<div class="competitive-empty">No ranked 2v2 partnership records were returned for this player.</div>`; return; }
  container.innerHTML = `<div class="competitive-table-scroll"><table class="competitive-table"><thead><tr><th>Partner</th><th>Rating</th><th>Peak</th><th>Wins / Games</th><th>Region</th></tr></thead><tbody>${teams.map((team) => `<tr><td>${escapeHtml(team.partner_name || "Partner unavailable")}</td><td>${numberText(team.rating)}</td><td>${numberText(team.peak_rating)}</td><td>${team.wins == null || team.games == null ? "—" : `${numberText(team.wins)} / ${numberText(team.games)}`}</td><td>${escapeHtml(team.region || "—")}</td></tr>`).join("")}</tbody></table></div>`;
}

function renderCompetitivePlayerLegends(profile) {
  const container = document.querySelector("#competitive-player-legends");
  if (!container) return;
  if (!profile) { container.innerHTML = `<div class="competitive-empty">Sync a player profile to view available Legend statistics.</div>`; return; }
  const records = [...(profile.all?.legends ?? [])].sort((a, b) => (b.games ?? 0) - (a.games ?? 0));
  if (!records.length) { container.innerHTML = `<div class="competitive-empty">The API did not return per-Legend account statistics.</div>`; return; }
  const names = new Map(state.competitiveStore.legends.map((legend) => [legend.legend_id, legend.name]));
  container.innerHTML = `<div class="competitive-table-scroll"><table class="competitive-table"><thead><tr><th>Legend</th><th>Games</th><th>Wins</th><th>Win rate</th><th>KOs</th><th>Falls</th><th>Level</th></tr></thead><tbody>${records.map((record) => `<tr><td>${escapeHtml(names.get(record.legend_id) || `Legend #${record.legend_id}`)}</td><td>${numberText(record.games)}</td><td>${numberText(record.wins)}</td><td>${percentText(record.wins, record.games)}</td><td>${numberText(record.kos)}</td><td>${numberText(record.falls)}</td><td>${numberText(record.level)}</td></tr>`).join("")}</tbody></table></div>`;
}

function renderCompetitiveGuild(profile) {
  const container = document.querySelector("#competitive-guild");
  if (!container) return;
  if (!profile) { container.innerHTML = `<div class="competitive-empty">No profile connected.</div>`; return; }
  const guild = profile.guild;
  if (!guild) { container.innerHTML = `<div class="competitive-empty">No current guild record was returned.</div>`; return; }
  container.innerHTML = `<div class="competitive-guild-card"><div><span class="eyebrow">CURRENT GUILD</span><h3>${escapeHtml(guild.name || "Guild name unavailable")}</h3><span class="label label-muted">${escapeHtml(guild.rank || "Member rank unavailable")}</span></div><div class="competitive-guild-metrics"><div><small>Personal XP</small><strong>${numberText(guild.personal_xp)}</strong></div><div><small>XP this week</small><strong>${numberText(guild.personal_xp_this_week)}</strong></div><div><small>Personal points</small><strong>${numberText(guild.personal_points)}</strong></div></div></div>`;
}

function renderCompetitiveBoard() {
  const container = document.querySelector("#competitive-board-results");
  const status = document.querySelector("#competitive-board-status");
  const pageLabel = document.querySelector("#competitive-board-page");
  const previous = document.querySelector("#competitive-board-prev");
  const next = document.querySelector("#competitive-board-next");
  if (!container || !status || !pageLabel || !previous || !next) return;
  const board = state.competitiveBoard;
  status.textContent = state.competitiveBoardStatus || (board.query ? "Rankings cached locally in this page session." : "Choose a queue and region, then load a leaderboard.");
  pageLabel.textContent = `Page ${board.page} of ${board.total_pages}`;
  previous.disabled = state.competitiveBusy || !board.query || board.page <= 1;
  next.disabled = state.competitiveBusy || !board.query || board.page >= board.total_pages;
  if (!board.rankings.length) {
    container.innerHTML = `<div class="competitive-empty">Leaderboard results will appear here. Forge requests one page at a time.</div>`;
    return;
  }
  container.innerHTML = `<div class="competitive-table-scroll"><table class="competitive-table"><thead><tr><th>Rank</th><th>Player(s)</th><th>Rating</th><th>Season peak</th><th>Wins / Losses</th><th>W/L ratio</th><th>Region</th><th>Tier</th></tr></thead><tbody>${board.rankings.map((entry) => `<tr><td>${numberText(entry.rank)}</td><td>${escapeHtml(entry.players.map((player) => player.username || `ID ${player.id || "unknown"}`).join(" + "))}</td><td>${numberText(entry.rating)}</td><td>${numberText(entry.best_rating)}</td><td>${entry.wins == null || entry.losses == null ? "—" : `${numberText(entry.wins)} / ${numberText(entry.losses)}`}</td><td>${Number.isFinite(entry.wl_ratio) ? entry.wl_ratio.toFixed(3) : "—"}</td><td>${escapeHtml(entry.region || "—")}</td><td>${escapeHtml(entry.tier || "—")}</td></tr>`).join("")}</tbody></table></div>`;
}

function renderCompetitiveLegendCatalog() {
  const container = document.querySelector("#competitive-legend-catalog");
  const count = document.querySelector("#competitive-legend-count");
  if (!container || !count) return;
  const query = state.competitiveLegendSearch.toLowerCase();
  const legends = state.competitiveStore.legends.filter((legend) => !query || `${legend.name} ${legend.also_known_as || ""}`.toLowerCase().includes(query));
  count.textContent = state.competitiveStore.legends.length ? `${legends.length} of ${state.competitiveStore.legends.length} Legends` : "Not loaded";
  if (!legends.length) {
    container.innerHTML = `<div class="competitive-empty">${state.competitiveStore.legends.length ? "No Legend names match the search." : "Load the official Legend catalogue to browse names and general attributes."}</div>`;
    return;
  }
  container.innerHTML = legends.map((legend) => `<article class="competitive-legend-card"><div class="competitive-legend-title"><strong>${escapeHtml(legend.name)}</strong><small>${escapeHtml(legend.also_known_as || "")}</small></div><div class="competitive-attribute-grid">${[["STR", legend.strength], ["DEX", legend.dexterity], ["DEF", legend.defense], ["SPD", legend.speed]].map(([label, value]) => `<div><small>${label}</small><strong>${value ?? "—"}</strong></div>`).join("")}</div></article>`).join("");
}

async function syncCompetitiveProfile(event) {
  event?.preventDefault();
  const status = document.querySelector("#competitive-profile-status");
  const input = document.querySelector("#competitive-player-id");
  try {
    const id = validateBrawlhallaId(input.value);
    state.competitiveBusy = true;
    status.textContent = "Connecting to the official Brawlhalla API…";
    renderCompetitiveWorkspace();
    const bundle = await fetchPlayerBundle(competitiveApiClient, id, { force: true });
    const built = buildCompetitiveProfile(bundle, new Date().toISOString());
    state.competitiveStore = upsertCompetitiveProfile(state.competitiveStore, built);
    state.competitiveWarnings = bundle.warnings;
    persistCompetitiveState();
    document.querySelector("#competitive-profile-status").textContent = `Synced ${built.profile.name}. ${bundle.warnings.length ? `Some optional sections were unavailable: ${bundle.warnings.join(" · ")}` : "All requested profile sections returned successfully."}`;
  } catch (error) {
    document.querySelector("#competitive-profile-status").textContent = error.message || "Profile synchronisation failed.";
  } finally {
    state.competitiveBusy = false;
    renderCompetitiveWorkspace();
  }
}

// v7.0.0 Opponent Scouting: official player index search by tag. Results stay
// in memory; only an explicit user action writes anything to local stores.
async function runCompetitiveSearch(event) {
  event?.preventDefault();
  const status = document.querySelector("#competitive-search-status");
  const results = document.querySelector("#competitive-search-results");
  const input = document.querySelector("#competitive-search-name");
  const name = (input?.value ?? "").trim();
  if (!name || !status || !results) return;
  state.competitiveBusy = true;
  status.textContent = `Searching the official player index for “${name}”…`;
  results.innerHTML = "";
  try {
    const found = await searchPlayers(competitiveApiClient, name, { force: true });
    if (!found.length) {
      status.textContent = "No player with that exact tag was found in the official index. Names are case-sensitive on the API side.";
      return;
    }
    state.competitiveSearchResults = found.slice(0, 10);
    status.textContent = `${found.length} match${found.length === 1 ? "" : "es"} returned by the official index. Load one to inspect ranked data, or keep it as a scouting target.`;
    renderCompetitiveSearchResults();
  } catch (error) {
    status.textContent = error.message || "Player search failed.";
  } finally {
    state.competitiveBusy = false;
  }
}

function renderCompetitiveSearchResults() {
  const results = document.querySelector("#competitive-search-results");
  if (!results) return;
  const rows = state.competitiveSearchResults ?? [];
  if (!rows.length) { results.innerHTML = ""; return; }
  results.innerHTML = rows.map((row, index) => `
    <div class="competitive-search-row" data-search-index="${index}">
      <div class="competitive-search-id"><strong>${escapeHtml(row.name)}</strong><small>Brawlhalla ID ${escapeHtml(row.brawlhalla_id)}${row.tier ? ` · ${escapeHtml(row.tier)}` : ""}${row.rating ? ` · ${row.rating} rated` : ""}</small></div>
      <div class="competitive-search-actions">
        <button class="button button-quiet" type="button" data-search-load="${escapeHtml(row.brawlhalla_id)}">Load ranked profile</button>
        <button class="button button-quiet" type="button" data-search-scout="${index}">Keep as scouting target</button>
      </div>
    </div>`).join("");
  results.querySelectorAll("[data-search-load]").forEach((button) => button.addEventListener("click", () => {
    const idInput = document.querySelector("#competitive-player-id");
    if (idInput) idInput.value = button.dataset.searchLoad;
    syncCompetitiveProfile();
  }));
  results.querySelectorAll("[data-search-scout]").forEach((button) => button.addEventListener("click", () => {
    const row = rows[Number(button.dataset.searchScout)];
    if (!row) return;
    try {
      const { store } = createOpponentProfile(state.matchIntelligenceStore, {
        label: row.name,
        notes: `Scouting target from Competitive Hub search · Brawlhalla ID ${row.brawlhalla_id}${row.tier ? ` · tier ${row.tier}` : ""}${row.rating ? ` · ${row.rating} rated (API snapshot)` : ""}. Official API values only — tendencies must be recorded from your own match reports.`
      });
      state.matchIntelligenceStore = store;
      saveMatchIntelligenceStore(browserStorage, state.matchIntelligenceStore);
      button.textContent = "Kept in Match Intelligence ✓";
      button.disabled = true;
      renderMatchIntelligence();
      const status = document.querySelector("#competitive-search-status");
      if (status) status.textContent = `${row.name} is now an opponent label in Match Intelligence. Record tendencies there from your own match reports.`;
    } catch (error) {
      const status = document.querySelector("#competitive-search-status");
      if (status) status.textContent = error.message || "Could not save the scouting target.";
    }
  }));
}

async function loadCompetitiveBoard(page = 1) {
  const status = document.querySelector("#competitive-board-status");
  try {
    const query = {
      gameMode: document.querySelector("#competitive-board-mode").value,
      region: document.querySelector("#competitive-board-region").value,
      orderBy: document.querySelector("#competitive-board-sort").value,
      search: document.querySelector("#competitive-board-search").value.trim(),
      page
    };
    state.competitiveBusy = true;
    state.competitiveBoardStatus = "Loading official leaderboard data…";
    renderCompetitiveBoard();
    const data = await fetchRankings(competitiveApiClient, query);
    state.competitiveBoard = { ...data, page, query };
    state.competitiveBoardStatus = `Official API snapshot · ${query.gameMode} · ${query.region} · ${data.rankings.length} entries on this page.`;
  } catch (error) {
    state.competitiveBoardStatus = error.message || "Could not load the leaderboard.";
  } finally {
    state.competitiveBusy = false;
    renderCompetitiveBoard();
  }
}

async function loadCompetitiveLegends(force = false) {
  const status = document.querySelector("#competitive-legend-status");
  const button = document.querySelector("#competitive-legends-refresh");
  try {
    button.disabled = true;
    status.textContent = "Loading the official Legend catalogue…";
    const legends = await fetchAllLegends(competitiveApiClient, { force });
    state.competitiveStore = { ...state.competitiveStore, legends, legendsUpdatedAt: new Date().toISOString() };
    persistCompetitiveState();
    status.textContent = `Loaded ${legends.length} Legend attribute records. Cached locally for up to 24 hours.`;
  } catch (error) {
    status.textContent = error.message || "Could not load the Legend catalogue.";
  } finally {
    button.disabled = false;
    renderCompetitiveLegendCatalog();
    renderCompetitivePlayerLegends(getActiveCompetitiveProfile(state.competitiveStore));
  }
}

function exportCompetitiveProfile() {
  const profile = getActiveCompetitiveProfile(state.competitiveStore);
  if (!profile) return;
  const snapshots = state.competitiveStore.snapshots.filter((item) => item.brawlhallaId === profile.brawlhallaId);
  downloadJson(`forge-competitive-${profile.brawlhallaId}.json`, {
    schema: "forge.competitive-profile.v1",
    exportedAt: new Date().toISOString(),
    profile,
    snapshots
  });
}

function removeCompetitiveProfile() {
  const profile = getActiveCompetitiveProfile(state.competitiveStore);
  if (!profile) return;
  const confirmed = window.confirm(`Remove the locally saved Forge profile for ${profile.name} (${profile.brawlhallaId})? This does not remove public data from Brawlhalla's API.`);
  if (!confirmed) return;
  const profiles = state.competitiveStore.profiles.filter((item) => item.brawlhallaId !== profile.brawlhallaId);
  const snapshots = state.competitiveStore.snapshots.filter((item) => item.brawlhallaId !== profile.brawlhallaId);
  state.competitiveStore = { ...state.competitiveStore, profiles, snapshots, activeProfileId: profiles[0]?.brawlhallaId ?? null };
  state.competitiveWarnings = [];
  persistCompetitiveState();
  document.querySelector("#competitive-player-id").value = profiles[0]?.brawlhallaId ?? "";
  renderCompetitiveWorkspace();
}

function setupCompetitiveWorkspace() {
  const form = document.querySelector("#competitive-profile-form");
  if (!form || form.dataset.bound) return;
  form.dataset.bound = "1";
  form.addEventListener("submit", syncCompetitiveProfile);
  document.querySelector("#competitive-export").addEventListener("click", exportCompetitiveProfile);
  document.querySelector("#competitive-remove").addEventListener("click", removeCompetitiveProfile);
  document.querySelector("#competitive-leaderboard-form").addEventListener("submit", (event) => { event.preventDefault(); loadCompetitiveBoard(1); });
  document.querySelector("#competitive-board-prev").addEventListener("click", () => loadCompetitiveBoard(Math.max(1, state.competitiveBoard.page - 1)));
  document.querySelector("#competitive-board-next").addEventListener("click", () => loadCompetitiveBoard(Math.min(state.competitiveBoard.total_pages, state.competitiveBoard.page + 1)));
  document.querySelector("#competitive-legends-refresh").addEventListener("click", () => loadCompetitiveLegends(true));
  document.querySelector("#competitive-legend-search").addEventListener("input", (event) => { state.competitiveLegendSearch = event.target.value.slice(0, 64); renderCompetitiveLegendCatalog(); });
  document.querySelector("#competitive-search-form")?.addEventListener("submit", runCompetitiveSearch);
}

function persistAcademyState() {
  return saveAcademyState(browserStorage, state.academyStore);
}

function getAcademyQueueSnapshot(queue, profile = getActiveCompetitiveProfile(state.competitiveStore), partnerId = "") {
  if (!profile) return null;
  return state.competitiveStore.snapshots
    .filter((item) => item.brawlhallaId === profile.brawlhallaId && item.queue === queue && (queue !== "2v2" || (partnerId && item.partnerId === partnerId)))
    .sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)))
    .at(-1) ?? null;
}

function academyTrackLabel(trackId) {
  return ACADEMY_TRACKS.find((item) => item.id === trackId)?.label ?? "Academy";
}

function renderAcademyRankGoals() {
  const container = document.querySelector("#academy-rank-goals");
  if (!container) return;
  const profile = getActiveCompetitiveProfile(state.competitiveStore);
  const goals = [...state.academyStore.goals].slice().reverse();
  if (!goals.length) {
    container.innerHTML = `<div class="academy-empty">No rank goals yet. Connect a Brawlhalla ID, sync a snapshot, then choose a personal target.</div>`;
    return;
  }
  container.innerHTML = goals.map((goal) => {
    const scopedGoal = { ...goal, profileId: goal.profileId || profile?.brawlhallaId || "" };
    const evaluation = evaluateRankGoal(scopedGoal, state.competitiveStore.snapshots);
    const partnerName = goal.queue === "2v2" ? (profile?.teams?.find((team) => team.partner_id === goal.partnerId)?.partner_name || `Partner ${goal.partnerId}`) : "";
    const status = goal.status === "paused" ? "PAUSED" : evaluation.reached ? "TARGET REACHED IN LATEST SNAPSHOT" : "ACTIVE";
    const progress = evaluation.progressPercent;
    const current = evaluation.currentRating == null ? "Awaiting snapshot" : numberText(evaluation.currentRating);
    const gap = evaluation.remaining == null ? "Sync a profile to see the current gap." : evaluation.reached ? "Your latest saved rating meets this target." : `${numberText(evaluation.remaining)} rating points to target in the latest snapshot.`;
    return `<article class="academy-goal-card" data-academy-goal="${escapeHtml(goal.id)}">
      <div class="academy-goal-top"><div><span class="academy-goal-queue">RANKED ${escapeHtml(goal.queue.toUpperCase())}${partnerName ? ` · ${escapeHtml(partnerName)}` : ""}</span><h3>${escapeHtml(goal.title)}</h3></div><span class="academy-goal-state ${goal.status === "paused" ? "paused" : evaluation.reached ? "reached" : "active"}">${status}</span></div>
      <div class="academy-goal-numbers"><div><small>LATEST SNAPSHOT</small><strong>${current}</strong></div><div><small>PERSONAL TARGET</small><strong>${numberText(goal.targetRating)}</strong></div><div><small>BASELINE</small><strong>${goal.baselineRating == null ? "—" : numberText(goal.baselineRating)}</strong></div></div>
      <div class="academy-goal-bar"><span style="width:${progress ?? 0}%"></span></div><p>${escapeHtml(progress == null && goal.baselineRating == null ? `${gap} Baseline progress starts when you create a goal after syncing a profile.` : gap)}</p>
      <div class="academy-goal-actions"><button type="button" class="button button-quiet" data-academy-goal-action="${goal.status === "paused" ? "resume" : "pause"}" data-goal-id="${escapeHtml(goal.id)}">${goal.status === "paused" ? "Resume" : "Pause"}</button><button type="button" class="button button-quiet" data-academy-goal-action="remove" data-goal-id="${escapeHtml(goal.id)}">Remove goal</button></div>
    </article>`;
  }).join("");
}

function renderAcademyReadiness() {
  const history = document.querySelector("#academy-readiness-history");
  if (!history) return;
  const recent = [...state.academyStore.readiness].slice(-4).reverse();
  history.innerHTML = recent.length ? `<div class="eyebrow">RECENT CHECK-INS</div>${recent.map((item) => `<div class="academy-history-row"><strong>${escapeHtml(item.focus || "Preparation check-in")}</strong><span>${item.prepared ? "Checklist completed" : "Partial checklist"}</span><time>${escapeHtml(formatDate(item.date))}</time></div>`).join("")}` : `<div class="academy-empty compact">Your preparation check-ins will appear here.</div>`;
}

function renderAcademyAssessmentHistory() {
  const container = document.querySelector("#academy-assessment-history");
  if (!container) return;
  const records = [...state.academyStore.assessments].slice(-6).reverse();
  container.innerHTML = records.length ? records.map((item) => `<article class="academy-history-row"><div><strong>${escapeHtml(academyTrackLabel(item.track))}</strong><small>${item.correct}/${item.total} correct · ${item.score}% · confidence ${item.confidence}/5</small></div><time>${escapeHtml(formatDate(item.createdAt))}</time></article>`).join("") : `<div class="academy-empty">Complete an assessment to start your learning record.</div>`;
}

function getLearningWorkflowSnapshot() {
  return buildLearningWorkflowSnapshot({
    academyStore: state.academyStore,
    playerDevelopmentStore: state.playerDevelopmentStore,
    practiceCycleStore: state.practiceCycleStore,
    matchReports: state.matchReports
  });
}

function renderLearningWorkflowPanel() {
  const root = document.querySelector("#learning-workflow-panel");
  if (!root) return;
  const snapshot = getLearningWorkflowSnapshot();
  const stats = [
    ["ACTIVE ASSIGNMENTS", snapshot.summary.activeAssignments],
    ["LINKED PERSONAL GOALS", snapshot.summary.linkedGoals],
    ["LINKED PRACTICE CYCLES", snapshot.summary.linkedCycles],
    ["LINKED REFLECTIONS", snapshot.summary.linkedReflections]
  ];
  root.querySelector("#learning-workflow-stats").innerHTML = stats.map(([label, value]) => `<article><small>${label}</small><strong>${value}</strong></article>`).join("");
  const activity = root.querySelector("#learning-workflow-activity");
  activity.innerHTML = snapshot.recentActivity.length ? snapshot.recentActivity.map((item) => `
    <article class="learning-workflow-row"><span class="learning-workflow-kind">${escapeHtml(item.kind)}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div><time>${escapeHtml(item.createdAt ? formatDate(item.createdAt) : "Date unavailable")}</time></article>`).join("")
    : `<div class="development-empty">No connected activity yet. Create an Academy assignment or link a journal session to begin.</div>`;
  const integrity = root.querySelector("#learning-workflow-integrity");
  const issues = [];
  if (snapshot.summary.unresolvedReportReferences) issues.push(`${snapshot.summary.unresolvedReportReferences} source report reference(s) are not currently in Match Vault. The assignment retains its source ID; the report may have been removed or imported elsewhere.`);
  if (snapshot.summary.orphanedReferences) issues.push(`${snapshot.summary.orphanedReferences} link(s) point to a record that is not currently available in its source store. Existing text and history are retained.`);
  integrity.innerHTML = issues.length
    ? `<strong>Link integrity · review suggested</strong><ul>${issues.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : `<strong>Link integrity · clear</strong><p>All current assignment, goal, cycle and journal references resolve. A missing report is never interpreted as evidence that a review happened.</p>`;
}

function createGoalFromAcademyAssignment(assignmentId) {
  const assignment = state.academyStore.assignments.find((item) => item.id === assignmentId);
  if (!assignment) throw new Error("Academy assignment was not found.");
  const existing = state.playerDevelopmentStore.goals.find((goal) => goal.id === assignment.developmentGoalId || goal.academyAssignmentId === assignment.id);
  if (existing) return existing;
  const focusArea = ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS[assignment.track] ?? "review-habits";
  state.playerDevelopmentStore = createDevelopmentGoal(state.playerDevelopmentStore, {
    title: assignment.title,
    focusArea,
    targetSessions: PRACTICE_CYCLE_TARGET_SESSIONS,
    academyAssignmentId: assignment.id,
    sourceReportIds: assignment.sourceReportIds
  });
  const goal = state.playerDevelopmentStore.goals[0];
  state.academyStore = linkAcademyAssignment(state.academyStore, assignment.id, { developmentGoalId: goal.id });
  persistPlayerDevelopment();
  persistAcademyState();
  return goal;
}

function startPracticeCycleFromAssignment(assignmentId) {
  const assignment = state.academyStore.assignments.find((item) => item.id === assignmentId);
  if (!assignment) throw new Error("Academy assignment was not found.");
  if (getActivePracticeCycle(state.practiceCycleStore)) throw new Error("Finish or abandon the active practice cycle before starting another.");
  state.pendingWorkflowAssignmentId = assignmentId;
  navigate("progress");
  renderPracticeCyclePanel();
  document.querySelector("#practice-cycle-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAcademyAssignments() {
  const container = document.querySelector("#academy-assignments");
  const count = document.querySelector("#academy-assignment-count");
  if (!container || !count) return;
  const assignments = [...(state.academyStore.assignments ?? [])].slice().reverse();
  const activeCount = assignments.filter((item) => item.status === "active").length;
  count.textContent = `${activeCount} active`;
  if (!assignments.length) {
    container.innerHTML = `<div class="academy-empty compact">No replay-derived assignments yet. Analyse at least three saved reports in Replay Intelligence to create one.</div>`;
    return;
  }
  const snapshot = getLearningWorkflowSnapshot();
  container.innerHTML = assignments.slice(0, 12).map((item) => {
    const workflow = snapshot.workflows.find((row) => row.assignment.id === item.id);
    const linkedGoal = workflow?.developmentGoal;
    const cycleCount = workflow?.practiceCycles.length ?? 0;
    const reflectionCount = workflow?.journalEntries.length ?? 0;
    const reports = workflow?.linkedReportIds.length ?? item.sourceReportIds.length;
    const linkedSummary = [linkedGoal ? "personal goal linked" : "no personal goal", `${cycleCount} cycle(s)`, `${reflectionCount} reflection(s)`].join(" · ");
    return `<article class="academy-assignment-card ${item.status === "completed" ? "completed" : ""}"><div class="academy-assignment-main"><span class="academy-practice-track">${escapeHtml(academyTrackLabel(item.track))} · REPLAY INTELLIGENCE</span><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.description)}</p><small>${reports} source report(s) · ${escapeHtml(formatDate(item.createdAt))}</small><small class="academy-workflow-links">${escapeHtml(linkedSummary)}${workflow?.missingReportIds.length ? ` · ${workflow.missingReportIds.length} report(s) unavailable` : ""}</small></div><div class="academy-assignment-actions"><span class="academy-assignment-state">${item.status === "completed" ? "COMPLETED" : "ACTIVE"}</span><div class="academy-assignment-buttons">${!linkedGoal ? `<button class="button button-quiet" type="button" data-academy-assignment-action="create-goal" data-assignment-id="${escapeHtml(item.id)}">Create personal goal</button>` : `<button class="button button-quiet" type="button" data-academy-assignment-action="open-progress" data-assignment-id="${escapeHtml(item.id)}">Open linked goal</button>`}<button class="button button-quiet" type="button" data-academy-assignment-action="start-cycle" data-assignment-id="${escapeHtml(item.id)}">Start practice cycle</button><button class="button button-quiet" type="button" data-academy-assignment="${item.status === "completed" ? "reopen" : "complete"}" data-assignment-id="${escapeHtml(item.id)}">${item.status === "completed" ? "Reopen" : "Mark complete"}</button></div></div></article>`;
  }).join("");
}

function renderAcademyAssessment() {
  const area = document.querySelector("#academy-assessment-area");
  const start = document.querySelector("#academy-assessment-start");
  if (!area) return;
  const run = state.academyRun;
  if (!run) {
    if (start) start.disabled = false;
    area.innerHTML = `<div class="academy-empty">Choose one of six focused tracks. Each assessment uses four original questions with immediate explanations.</div>`;
    return;
  }
  if (start) start.disabled = true;
  const questions = ACADEMY_ASSESSMENTS[run.track] ?? [];
  if (run.showSummary) {
    const correct = run.answers.filter((item) => item.correct).length;
    area.innerHTML = `<div class="academy-assessment-summary"><div class="eyebrow">ASSESSMENT COMPLETE</div><div class="academy-score-circle"><strong>${Math.round(correct / questions.length * 100)}%</strong><small>${correct} / ${questions.length}</small></div><h3>${escapeHtml(academyTrackLabel(run.track))}</h3><p>This score reflects only these questions. It is not an overall game-sense, IQ, rank or gameplay rating.</p><label>How confident did you feel? <select id="academy-assessment-confidence"><option value="1">1 · Not confident</option><option value="2">2 · Slightly confident</option><option value="3" selected>3 · Moderately confident</option><option value="4">4 · Confident</option><option value="5">5 · Very confident</option></select></label><div class="academy-assessment-actions"><button id="academy-assessment-save" class="button button-primary" type="button">Save assessment</button><button id="academy-assessment-cancel" class="button button-quiet" type="button">Discard</button></div><p id="academy-assessment-status" class="competitive-status" role="status">Saved assessment results stay on this device.</p></div>`;
    area.querySelector("#academy-assessment-save").addEventListener("click", () => {
      const durationSeconds = Math.max(0, Math.round((Date.now() - run.startedAt) / 1000));
      state.academyStore = recordAssessment(state.academyStore, { track: run.track, correct, total: questions.length, confidence: Number(area.querySelector("#academy-assessment-confidence").value), durationSeconds });
      persistAcademyState();
      state.academyRun = null;
      renderCompetitiveAcademy();
    });
    area.querySelector("#academy-assessment-cancel").addEventListener("click", () => { state.academyRun = null; renderAcademyAssessment(); });
    return;
  }
  const question = questions[run.index];
  if (!question) { state.academyRun = { ...run, showSummary: true }; renderAcademyAssessment(); return; }
  const revealed = run.revealed === true;
  const selected = run.selected;
  const options = question.options.map((option, index) => `<label class="academy-option ${revealed && index === question.correct ? "correct" : revealed && index === selected ? "incorrect" : ""}"><input type="radio" name="academy-answer" value="${index}" ${selected === index ? "checked" : ""} ${revealed ? "disabled" : ""}><span>${escapeHtml(option)}</span></label>`).join("");
  area.innerHTML = `<div class="academy-question-progress"><span>QUESTION ${run.index + 1} / ${questions.length}</span><span>${escapeHtml(academyTrackLabel(run.track))}</span></div><div class="academy-question-bar"><span style="width:${((run.index + 1) / questions.length) * 100}%"></span></div><h3 class="academy-question-prompt">${escapeHtml(question.prompt)}</h3><form id="academy-question-form"><div class="academy-options">${options}</div>${revealed ? `<div class="academy-answer-feedback ${selected === question.correct ? "good" : "review"}"><strong>${selected === question.correct ? "Good reasoning" : "Review this explanation"}</strong><p>${escapeHtml(question.explanation)}</p></div><button class="button button-primary" type="button" id="academy-question-next">${run.index === questions.length - 1 ? "View assessment summary" : "Next question"} ↗</button>` : `<button class="button button-primary" type="submit" ${selected == null ? "disabled" : ""}>Check answer</button>`}</form>`;
  if (!revealed) {
    area.querySelectorAll('input[name="academy-answer"]').forEach((input) => input.addEventListener("change", () => { state.academyRun = { ...state.academyRun, selected: Number(input.value) }; renderAcademyAssessment(); }));
    area.querySelector("#academy-question-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const answer = state.academyRun.selected;
      if (!Number.isInteger(answer)) return;
      const correctAnswer = answer === question.correct;
      state.academyRun = { ...state.academyRun, revealed: true, answers: [...state.academyRun.answers, { questionId: question.id, selected: answer, correct: correctAnswer }] };
      renderAcademyAssessment();
    });
  } else {
    area.querySelector("#academy-question-next").addEventListener("click", () => {
      state.academyRun = run.index === questions.length - 1
        ? { ...run, showSummary: true }
        : { ...run, index: run.index + 1, selected: null, revealed: false };
      renderAcademyAssessment();
    });
  }
}

function renderAcademyTrackOverview() {
  const grid = document.querySelector("#academy-track-grid");
  if (!grid) return;
  grid.innerHTML = ACADEMY_TRACKS.map((track, index) => `<article class="academy-track-card"><div class="academy-track-card-top"><span class="study-index">${String(index + 1).padStart(2, "0")}</span><span class="academy-track-focus">${escapeHtml(track.focus)}</span></div><h3>${escapeHtml(track.label)}</h3><p>${escapeHtml(track.description)}</p><ul>${track.outcomes.map((outcome) => `<li>${escapeHtml(outcome)}</li>`).join("")}</ul><button class="button button-quiet" type="button" data-academy-track-start="${escapeHtml(track.id)}">Start track assessment</button></article>`).join("");
}

function renderAcademyPracticeBlocks() {
  const grid = document.querySelector("#academy-practice-grid");
  if (!grid) return;
  const filter = document.querySelector("#academy-practice-filter")?.value ?? "all";
  const blocks = ACADEMY_PRACTICE_BLOCKS.filter((block) => filter === "all" || block.track === filter);
  const count = document.querySelector("#academy-practice-count");
  if (count) count.textContent = `${blocks.length} ${blocks.length === 1 ? "block" : "blocks"} shown`;
  grid.innerHTML = blocks.length ? blocks.map((block, index) => `<article class="panel academy-practice-card"><div class="academy-practice-card-top"><span class="study-index">${String(index + 1).padStart(2, "0")}</span><span class="label label-muted">${block.minutes} MIN</span></div><span class="academy-practice-track">${escapeHtml(academyTrackLabel(block.track))}</span><h3>${escapeHtml(block.title)}</h3><p>${escapeHtml(block.objective)}</p><ul>${block.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ul><form class="academy-practice-log" data-academy-practice-form="${escapeHtml(block.id)}"><label>Actual minutes<input type="number" name="minutes" min="1" max="180" value="${block.minutes}" required></label><label>Reflection (optional)<textarea name="reflection" maxlength="400" rows="2" placeholder="What did you notice?"></textarea></label><button class="button button-primary" type="submit">Log completed block</button></form></article>`).join("") : `<div class="academy-empty">No practice blocks are available for this track yet.</div>`;
}

function renderCompetitiveAcademy() {
  const root = document.querySelector("#view-academy");
  if (!root) return;
  const activeProfile = getActiveCompetitiveProfile(state.competitiveStore);
  if (activeProfile) {
    let baselineUpdated = false;
    state.academyStore = { ...state.academyStore, goals: state.academyStore.goals.map((goal) => {
      if (goal.status !== "active" || (goal.profileId && goal.profileId !== activeProfile.brawlhallaId) || (goal.profileId === activeProfile.brawlhallaId && goal.baselineRating !== null)) return goal;
      const snapshot = getAcademyQueueSnapshot(goal.queue, activeProfile, goal.partnerId);
      if (!snapshot || !Number.isFinite(snapshot.rating)) return goal;
      baselineUpdated = true;
      return { ...goal, profileId: activeProfile.brawlhallaId, baselineRating: goal.targetRating > snapshot.rating ? snapshot.rating : null };
    }) };
    if (baselineUpdated) persistAcademyState();
  }
  const summary = getAcademySummary(state.academyStore);
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
  setText("#academy-active-goals", String(summary.activeGoals));
  setText("#academy-assessments", String(summary.assessments));
  setText("#academy-assessment-average", summary.averageAssessmentScore == null ? "No assessment history" : `${summary.averageAssessmentScore}% average across saved question sets`);
  setText("#academy-practice-minutes", String(summary.practiceMinutes));
  setText("#academy-practice-week", `${summary.weeklyMinutes} min in the last 7 days`);
  setText("#academy-practice-completed-count", String(summary.practiceCount));
  const profile = getActiveCompetitiveProfile(state.competitiveStore);
  const goalQueue = root.querySelector("#academy-goal-queue");
  const partnerWrap = root.querySelector("#academy-goal-partner-wrap");
  const partnerSelect = root.querySelector("#academy-goal-partner");
  if (goalQueue && partnerWrap && partnerSelect) {
    const selectedPartner = partnerSelect.value;
    const queueIsTwo = goalQueue.value === "2v2";
    partnerWrap.hidden = !queueIsTwo;
    const teams = profile?.teams?.filter((team) => team.partner_id) ?? [];
    partnerSelect.innerHTML = teams.length
      ? teams.map((team) => `<option value="${escapeHtml(team.partner_id)}">${escapeHtml(team.partner_name || `Partner ${team.partner_id}`)} (${escapeHtml(team.partner_id)})</option>`).join("")
      : `<option value="">${profile ? "No partner ID in synced team records" : "Connect and sync a profile first"}</option>`;
    if (teams.some((team) => team.partner_id === selectedPartner)) partnerSelect.value = selectedPartner;
  }
  const goalStatus = root.querySelector("#academy-goal-status");
  if (goalStatus) goalStatus.textContent = profile ? `Goals will use the latest locally saved snapshots for ${profile.name} (${profile.brawlhallaId}). Sync Competitive Data to refresh them.` : "No profile connected. You can create a goal now, then sync Competitive Data to begin comparing snapshots.";
  renderAcademyRankGoals();
  renderAcademyReadiness();
  renderAcademyAssessmentHistory();
  renderAcademyAssignments();
  renderAcademyTrackOverview();
  renderAcademyAssessment();
  renderAcademyPracticeBlocks();
}

function setupCompetitiveAcademy() {
  const root = document.querySelector("#view-academy");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  root.querySelector("#academy-track-grid").addEventListener("click", (event) => {
    const button = event.target.closest("[data-academy-track-start]");
    if (!button) return;
    const track = button.dataset.academyTrackStart;
    const selector = root.querySelector("#academy-assessment-track");
    if (!ACADEMY_ASSESSMENTS[track] || !selector) return;
    selector.value = track;
    state.academyRun = { track, index: 0, selected: null, revealed: false, answers: [], startedAt: Date.now(), showSummary: false };
    renderAcademyAssessment();
    root.querySelector("#academy-assessment-area")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  root.querySelector("#academy-practice-filter").addEventListener("change", renderAcademyPracticeBlocks);
  root.querySelector("#academy-assignments").addEventListener("click", (event) => {
    const workflowButton = event.target.closest("[data-academy-assignment-action]");
    if (workflowButton) {
      try {
        const id = workflowButton.dataset.assignmentId;
        const action = workflowButton.dataset.academyAssignmentAction;
        if (action === "create-goal") {
          const goal = createGoalFromAcademyAssignment(id);
          root.querySelector("#academy-assignment-count").textContent = `Goal linked · ${goal.title}`;
          renderAcademyAssignments();
          renderProgressPage();
        } else if (action === "start-cycle") {
          startPracticeCycleFromAssignment(id);
        } else if (action === "open-progress") {
          state.pendingWorkflowAssignmentId = id;
          navigate("progress");
        }
      } catch (error) {
        root.querySelector("#academy-assignment-count").textContent = error.message;
      }
      return;
    }
    const button = event.target.closest("[data-academy-assignment]");
    if (!button) return;
    try {
      const status = button.dataset.academyAssignment === "complete" ? "completed" : "active";
      state.academyStore = setAcademyAssignmentStatus(state.academyStore, button.dataset.assignmentId, status);
      persistAcademyState();
      renderAcademyAssignments();
    } catch (error) {
      const target = root.querySelector("#academy-assignment-count");
      target.textContent = error.message;
    }
  });
  root.querySelector("#academy-export").addEventListener("click", () => {
    const pack = createAcademyPack(state.academyStore);
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = `forge-academy-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const academyImportInput = root.querySelector("#academy-import-file");
  root.querySelector("#academy-import-open").addEventListener("click", () => academyImportInput.click());
  academyImportInput.addEventListener("change", async () => {
    const file = academyImportInput.files?.[0];
    const previewNode = root.querySelector("#academy-import-preview");
    if (!file) return;
    try {
      if (file.size > 512 * 1024) throw new Error("Academy backup exceeds the 512 KB import limit.");
      const incoming = parseAcademyPack(await file.text());
      const preview = previewAcademyImport(state.academyStore, incoming);
      previewNode.innerHTML = `<div class="academy-import-card"><strong>Import preview</strong><p>${preview.additionCount} new · ${preview.duplicateCount} identical duplicate(s) · ${preview.conflictCount} conflict(s)</p>${preview.conflictCount ? `<p class="academy-import-error">Conflicting record IDs were found. Nothing will be imported until the backup is corrected.</p>` : `<button id="academy-import-confirm" class="button button-primary" type="button">Import ${preview.additionCount} record(s)</button>`}</div>`;
      if (!preview.conflictCount) previewNode.querySelector("#academy-import-confirm").addEventListener("click", () => {
        try {
          state.academyStore = mergeAcademyImport(state.academyStore, preview);
          persistAcademyState(); previewNode.textContent = `Imported ${preview.additionCount} Academy record(s).`;
          renderCompetitiveAcademy();
        } catch (error) { previewNode.textContent = error.message; }
      });
    } catch (error) { previewNode.textContent = error.message; }
    academyImportInput.value = "";
  });
  root.querySelector("#academy-goal-queue").addEventListener("change", renderCompetitiveAcademy);
  root.querySelector("#academy-rank-goal-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#academy-goal-status");
    try {
      const profile = getActiveCompetitiveProfile(state.competitiveStore);
      const queue = root.querySelector("#academy-goal-queue").value;
      const partnerId = queue === "2v2" ? root.querySelector("#academy-goal-partner").value : "";
      const snapshot = getAcademyQueueSnapshot(queue, profile, partnerId);
      state.academyStore = createRankGoal(state.academyStore, { queue, targetRating: Number(root.querySelector("#academy-goal-rating").value), baselineRating: snapshot?.rating ?? null, profileId: profile?.brawlhallaId ?? "", partnerId });
      persistAcademyState();
      root.querySelector("#academy-goal-rating").value = "";
      status.textContent = snapshot ? `Goal saved with a ${queue} baseline of ${numberText(snapshot.rating)} from ${formatDate(snapshot.capturedAt)}.` : "Goal saved. Sync this queue in Competitive Data to establish a local rating baseline.";
      renderCompetitiveAcademy();
    } catch (error) { status.textContent = error.message; }
  });
  root.querySelector("#academy-rank-goals").addEventListener("click", (event) => {
    const button = event.target.closest("[data-academy-goal-action]");
    if (!button) return;
    try {
      const id = button.dataset.goalId;
      state.academyStore = button.dataset.academyGoalAction === "remove"
        ? removeRankGoal(state.academyStore, id)
        : setRankGoalStatus(state.academyStore, id, button.dataset.academyGoalAction === "pause" ? "paused" : "active");
      persistAcademyState();
      renderCompetitiveAcademy();
    } catch (error) { root.querySelector("#academy-goal-status").textContent = error.message; }
  });
  root.querySelector("#academy-readiness-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const checklist = ["#academy-ready-warmup", "#academy-ready-goal", "#academy-ready-review", "#academy-ready-break"].map((selector) => root.querySelector(selector).checked);
    const focus = root.querySelector("#academy-readiness-focus").value.trim();
    state.academyStore = recordReadinessCheck(state.academyStore, { focus, prepared: checklist.every(Boolean) });
    persistAcademyState();
    root.querySelector("#academy-readiness-status").textContent = checklist.every(Boolean) ? "Check-in saved. Your preparation checklist is complete." : "Check-in saved as partial. You can still choose to play or take a break; this is only a personal reflection.";
    renderAcademyReadiness();
  });
  root.querySelector("#academy-assessment-start").addEventListener("click", () => {
    const track = root.querySelector("#academy-assessment-track").value;
    state.academyRun = { track, index: 0, selected: null, revealed: false, answers: [], startedAt: Date.now(), showSummary: false };
    renderAcademyAssessment();
  });
  root.querySelector("#academy-practice-grid").addEventListener("submit", (event) => {
    const form = event.target.closest("[data-academy-practice-form]");
    if (!form) return;
    event.preventDefault();
    try {
      const blockId = form.dataset.academyPracticeForm;
      const minutes = Number(form.elements.minutes.value);
      const reflection = form.elements.reflection.value.trim();
      const block = ACADEMY_PRACTICE_BLOCKS.find((item) => item.id === blockId);
      state.academyStore = recordAcademyPractice(state.academyStore, { blockId, minutes, reflection });
      persistAcademyState();
      const focusMap = { fundamentals: "Replay observation", "game-sense": "Stage awareness", "spacing-positioning": "Stage awareness", "movement-recovery": "Movement awareness", "tournament-iq": "Decision reflection", "mental-performance": "Balanced review" };
      progressStore = logPracticeSession(progressStore, { focus: focusMap[block.track] ?? "Balanced review", minutes, note: `Competitive Academy · ${block.title}${reflection ? `: ${reflection}` : " completed"}`.slice(0, 300) });
      persistProgress();
      form.reset();
      const status = document.createElement("p"); status.className = "academy-practice-success"; status.textContent = "Practice block logged in Competitive Academy and Progress."; form.append(status);
      renderCompetitiveAcademy();
      renderOverview();
    } catch (error) {
      const status = form.querySelector(".academy-practice-success") ?? document.createElement("p");
      status.className = "competitive-status"; status.textContent = error.message; form.append(status);
    }
  });
}

function persistPracticeCycles() {
  return savePracticeCycleState(state.practiceCycleStore, browserStorage);
}

function persistAdaptiveCoach() {
  return saveAdaptiveCoachState(state.adaptiveCoachStore, browserStorage);
}

function describeCycleSnapshot(snapshot) {
  if (!snapshot) return "No replay snapshot available.";
  const duration = Number.isFinite(snapshot.durationMs) ? `${(snapshot.durationMs / 1000).toFixed(1)} s` : "duration unavailable";
  const inputs = snapshot.hasInputData ? `${snapshot.inputSampleCount.toLocaleString()} input samples` : "no usable input timeline";
  return `Format ${snapshot.formatVersion ?? "unknown"} · ${duration} · ${inputs} · ${snapshot.koEventsAgainstPlayer} recorded KO marker(s)`;
}

function renderCycleArchive() {
  const completed = [...state.practiceCycleStore.cycles].filter((cycle) => cycle.status !== "active").slice(-4).reverse();
  if (!completed.length) return `<div class="cycle-empty">Completed and abandoned cycles will be kept here for review.</div>`;
  return `<div class="cycle-archive">${completed.map((cycle) => {
    const plan = STUDY_PLANS.find((item) => item.id === cycle.planId);
    const status = cycle.status === "completed" ? "COMPLETED" : "ABANDONED";
    const clarity = cycle.followUpClarity === null ? "No follow-up rating" : `Clarity ${cycle.baselineClarity}/5 → ${cycle.followUpClarity}/5`;
    return `<article class="cycle-archive-row"><div><span class="cycle-status ${cycle.status}">${status}</span><strong>${escapeHtml(cycle.title)}</strong><small>${escapeHtml(plan?.title ?? cycle.focus)} · ${cycle.sessions.length} session(s) · ${escapeHtml(clarity)}</small></div><time>${escapeHtml(formatDate(cycle.completedAt || cycle.createdAt))}</time></article>`;
  }).join("")}</div>`;
}

function renderPracticeCyclePanel() {
  const root = document.querySelector("#practice-cycle-panel");
  if (!root) return;
  const active = getActivePracticeCycle(state.practiceCycleStore);
  if (active) {
    const plan = STUDY_PLANS.find((item) => item.id === active.planId) ?? STUDY_PLANS[0];
    let currentSnapshot = null;
    let snapshotError = "";
    if (state.currentReplay) {
      try { currentSnapshot = createPracticeReplaySnapshot(state.currentReplay, state.selectedCoachPlayerId); }
      catch (error) { snapshotError = error.message; }
    }
    const sameReplay = currentSnapshot?.fingerprint === active.baselineSnapshot.fingerprint;
    const canFinish = active.sessions.length >= PRACTICE_CYCLE_TARGET_SESSIONS && currentSnapshot && !sameReplay;
    root.innerHTML = `
      <div class="cycle-heading"><div><div class="eyebrow">ACTIVE TRAINING CYCLE</div><h3>${escapeHtml(active.title)}</h3><p>${escapeHtml(active.focus)} · Started ${escapeHtml(formatDate(active.createdAt))}</p></div><span class="cycle-status active">IN PROGRESS</span></div>
      <div class="cycle-goal"><small>ONE OBSERVABLE GOAL</small><strong>${escapeHtml(active.target)}</strong><p>Baseline review clarity: <b>${active.baselineClarity}/5</b> · ${escapeHtml(active.baselineNote || "No baseline note")}</p><p class="cycle-linked-records">${active.academyAssignmentId ? "Linked to an Academy assignment" : "No Academy assignment linked"} · ${active.developmentGoalId ? "Personal goal connected" : "No personal goal connected"} · ${active.sourceReportIds?.length ?? 0} source report(s)</p></div>
      <div class="cycle-progress-line"><span>${active.sessions.length} / ${PRACTICE_CYCLE_TARGET_SESSIONS} focused sessions</span><strong>${Math.min(100, Math.round(active.sessions.length / PRACTICE_CYCLE_TARGET_SESSIONS * 100))}%</strong></div>
      <div class="cycle-progress-track"><span style="width:${Math.min(100, active.sessions.length / PRACTICE_CYCLE_TARGET_SESSIONS * 100)}%"></span></div>
      <div class="cycle-baseline"><span>BASELINE REPLAY</span><p>${escapeHtml(describeCycleSnapshot(active.baselineSnapshot))}</p></div>
      <div class="cycle-actions"><button id="cycle-open-plan" class="button button-quiet" type="button">Open full training plan ↗</button><button id="cycle-abandon" class="button button-quiet" type="button">Abandon cycle</button></div>
      <div class="cycle-session-entry">
        <div class="eyebrow">LOG A FOCUSED SESSION</div><h4>${escapeHtml(plan.title)}</h4><p>${escapeHtml(plan.objective)}</p>
        <form id="cycle-session-form" class="cycle-form-grid">
          <label>Minutes<input id="cycle-session-minutes" type="number" min="1" max="180" value="${plan.minutes}" required></label>
          <label>How clear was the focus? <select id="cycle-session-clarity"><option value="1">1 · Very unclear</option><option value="2">2 · Unclear</option><option value="3" selected>3 · Getting clearer</option><option value="4">4 · Clear</option><option value="5">5 · Very clear</option></select></label>
          <label class="cycle-wide">What did you observe? <textarea id="cycle-session-note" maxlength="300" rows="2" placeholder="Record a brief reflection from this session…"></textarea></label>
          <button class="button button-primary" type="submit">Log completed session</button><p id="cycle-session-status" role="status" class="cycle-form-status">Session records are stored locally.</p>
        </form>
      </div>
      <div class="cycle-followup">
        <div class="eyebrow">FOLLOW-UP REPLAY CHECK</div><h4>Review a different match</h4>
        <p>After ${PRACTICE_CYCLE_TARGET_SESSIONS} sessions, import a new replay and compare its descriptive input summary with the baseline. Select the same participant in Coach Desk for both reviews; Forge cannot verify identity across separate replay files. The comparison is context, not a skill score.</p>
        <div class="cycle-baseline"><span>CURRENT REPLAY</span><p>${escapeHtml(currentSnapshot ? describeCycleSnapshot(currentSnapshot) : snapshotError || "Load a replay in Replay Review to enable the follow-up.")}</p>${sameReplay ? `<p class="cycle-warning">This appears to be the baseline replay. Import a different match for the follow-up.</p>` : ""}</div>
        <form id="cycle-finish-form" class="cycle-form-grid">
          <label>Follow-up clarity <select id="cycle-followup-clarity"><option value="1">1 · Very unclear</option><option value="2">2 · Unclear</option><option value="3" selected>3 · Getting clearer</option><option value="4">4 · Clear</option><option value="5">5 · Very clear</option></select></label>
          <label>How did the focus feel? <select id="cycle-outcome"><option value="clearer">Clearer to recognise</option><option value="same">About the same</option><option value="unclear">Still unclear</option><option value="needs-more-practice">Needs more practice</option></select></label>
          <label class="cycle-wide">Follow-up reflection <textarea id="cycle-followup-reflection" maxlength="600" rows="2" placeholder="What changed in what you can notice or explain? (optional)"></textarea></label>
          <button class="button button-primary" type="submit" ${canFinish ? "" : "disabled"}>Complete cycle and compare replays</button>
          <p id="cycle-finish-status" role="status" class="cycle-form-status">${active.sessions.length < PRACTICE_CYCLE_TARGET_SESSIONS ? `Log ${PRACTICE_CYCLE_TARGET_SESSIONS - active.sessions.length} more focused session(s) first.` : !currentSnapshot ? "Load a follow-up replay to continue." : sameReplay ? "Import a different replay to continue." : "Ready to compare the follow-up replay."}</p>
        </form>
      </div>
      <div class="cycle-session-history"><div class="eyebrow">CYCLE SESSIONS</div>${active.sessions.length ? active.sessions.map((session, index) => `<article><span>SESSION ${index + 1}</span><div><strong>${session.minutes} min · Clarity ${session.clarity}/5</strong><small>${escapeHtml(session.note || "No reflection added")}</small></div><time>${escapeHtml(formatDate(session.createdAt))}</time></article>`).join("") : `<div class="cycle-empty">Your three focused practice sessions will appear here.</div>`}</div>
      <div class="cycle-archive-wrap"><div class="eyebrow">PREVIOUS CYCLES</div>${renderCycleArchive()}</div>`;

    root.querySelector("#cycle-open-plan").addEventListener("click", () => {
      state.selectedStudyPlanId = active.planId;
      renderStudyPlans();
      navigate("pro");
    });
    root.querySelector("#cycle-abandon").addEventListener("click", () => {
      if (!window.confirm("Abandon this active practice cycle? Its notes and completed sessions will remain in the cycle archive.")) return;
      try {
        state.practiceCycleStore = abandonPracticeCycle(state.practiceCycleStore, active.id);
        persistPracticeCycles();
        renderPracticeCyclePanel();
        renderOverview();
      } catch (error) {
        root.querySelector("#cycle-session-status").textContent = error.message;
      }
    });
    root.querySelector("#cycle-session-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const status = root.querySelector("#cycle-session-status");
      try {
        const minutes = Number(root.querySelector("#cycle-session-minutes").value);
        const clarity = Number(root.querySelector("#cycle-session-clarity").value);
        const note = root.querySelector("#cycle-session-note").value.trim();
        const goal = state.playerDevelopmentStore.goals.find((item) => item.id === active.developmentGoalId);
        const focusAreaMap = {
          "Balanced review": "review-habits", "Replay observation": "review-habits",
          "Movement awareness": "attention", "Stage awareness": "attention",
          "Input rhythm": "review-habits", "Decision reflection": "patience",
          "Mechanics vocabulary": "study-routine"
        };
        state.playerDevelopmentStore = recordDevelopmentSession(state.playerDevelopmentStore, {
          sessionType: "training",
          focusArea: focusAreaMap[active.focus] ?? "review-habits",
          plannedMinutes: minutes, actualMinutes: minutes,
          beforeFocus: clarity, afterFocus: clarity, breakTaken: false,
          intention: active.target,
          reflection: note || `Practice cycle session ${active.sessions.length + 1} of ${PRACTICE_CYCLE_TARGET_SESSIONS}.`,
          nextStep: "Continue with the same observable focus or note what needs clarification.",
          goalId: goal && goal.status === "active" ? goal.id : null,
          academyAssignmentId: active.academyAssignmentId,
          practiceCycleId: active.id,
          sourceReportIds: active.sourceReportIds
        });
        const developmentEntryId = state.playerDevelopmentStore.entries[0]?.id;
        state.practiceCycleStore = logPracticeCycleSession(state.practiceCycleStore, active.id, { minutes, clarity, note, developmentEntryId });
        if (active.academyAssignmentId) {
          state.academyStore = linkAcademyAssignment(state.academyStore, active.academyAssignmentId, {
            practiceCycleIds: [active.id], sourceEntryIds: developmentEntryId ? [developmentEntryId] : [], sourceReportIds: active.sourceReportIds
          });
          persistAcademyState();
        }
        if (goal) {
          state.playerDevelopmentStore = linkDevelopmentGoal(state.playerDevelopmentStore, goal.id, {
            academyAssignmentId: active.academyAssignmentId, practiceCycleIds: [active.id], sourceReportIds: active.sourceReportIds
          });
        }
        progressStore = logPracticeSession(progressStore, { focus: active.focus, minutes, note: `${active.title}: ${note || "Focused cycle session"}`.slice(0, 300) });
        persistPracticeCycles();
        persistPlayerDevelopment();
        persistProgress();
        renderProgressPage();
      } catch (error) {
        status.textContent = error.message;
      }
    });
    root.querySelector("#cycle-finish-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const status = root.querySelector("#cycle-finish-status");
      try {
        if (!state.currentReplay) throw new Error("Import a different follow-up replay first.");
        const followUpSnapshot = createPracticeReplaySnapshot(state.currentReplay, state.selectedCoachPlayerId);
        state.practiceCycleStore = finishPracticeCycle(state.practiceCycleStore, active.id, {
          followUpSnapshot,
          followUpClarity: Number(root.querySelector("#cycle-followup-clarity").value),
          outcome: root.querySelector("#cycle-outcome").value,
          reflection: root.querySelector("#cycle-followup-reflection").value
        });
        persistPracticeCycles();
        renderProgressPage();
      } catch (error) {
        status.textContent = error.message;
      }
    });
    return;
  }

  const currentSnapshot = state.currentReplay
    ? (() => { try { return createPracticeReplaySnapshot(state.currentReplay, state.selectedCoachPlayerId); } catch { return null; } })()
    : null;
  const latestCompleted = [...state.practiceCycleStore.cycles].reverse().find((cycle) => cycle.status === "completed") ?? null;
  const latestComparison = latestCompleted ? comparePracticeCycle(latestCompleted) : null;
  const comparisonMarkup = latestCompleted && latestComparison ? `
    <div class="cycle-last-result">
      <div class="eyebrow">LATEST COMPLETED CYCLE</div><h4>${escapeHtml(latestCompleted.title)}</h4>
      <div class="cycle-comparison">
        <div><small>SELF-RATED CLARITY</small><strong>${latestComparison.clarityBefore}/5 → ${latestComparison.clarityAfter}/5</strong></div>
        <div><small>CLARITY CHANGE</small><strong>${latestComparison.clarityDelta > 0 ? "+" : ""}${latestComparison.clarityDelta}</strong></div>
        <div><small>REPORTED OUTCOME</small><strong>${escapeHtml(latestComparison.outcome.replaceAll("-", " "))}</strong></div>
      </div>
      <div class="cycle-difference-list">${latestComparison.changes.map((item) => `<div class="cycle-difference-row"><span>${escapeHtml(item.label)}</span><strong>${item.before} → ${item.after} ${escapeHtml(item.unit)} (${item.delta > 0 ? "+" : ""}${item.delta})</strong></div>`).join("") || `<div class="cycle-empty">There were no comparable input metrics in both replay snapshots.</div>`}</div>
      <p class="cycle-caveat">${escapeHtml(latestComparison.caveat)}</p>
      <p class="cycle-last-reflection">${escapeHtml(latestCompleted.reflection || "No final reflection was saved.")}</p>
    </div>` : "";
  const suggestion = currentSnapshot ? suggestPracticePlanForSnapshot(currentSnapshot) : { planId: "quick-observation", reason: "Load a replay first. Forge will recommend a plan based on what the file actually contains, not assume a weakness." };
  const suggestedPlan = STUDY_PLANS.find((item) => item.id === suggestion.planId) ?? STUDY_PLANS[0];
  root.innerHTML = `
    <div class="cycle-heading"><div><div class="eyebrow">CLOSED-LOOP TRAINING</div><h3>Build a practice cycle</h3><p>One focus · three sessions · a fresh replay check</p></div><span class="cycle-status ${currentSnapshot ? "ready" : "waiting"}">${currentSnapshot ? "REPLAY READY" : "WAITING FOR REPLAY"}</span></div>
    <p class="cycle-intro">Forge will save a small baseline snapshot, guide three focused sessions, then compare a different replay. Input counts are descriptive context, never an automatic skill grade.</p>
    <form id="cycle-start-form" class="cycle-form-grid">
      <label>Cycle name<input id="cycle-title" maxlength="90" value="${escapeHtml(suggestedPlan.title)}" required></label>
      <label>Training plan<select id="cycle-plan">${STUDY_PLANS.map((plan) => `<option value="${escapeHtml(plan.id)}" ${plan.id === suggestion.planId ? "selected" : ""}>${escapeHtml(plan.title)} · ${plan.minutes} min</option>`).join("")}</select></label>
      <label>Academy assignment<select id="cycle-assignment"><option value="">No linked assignment</option>${state.academyStore.assignments.filter((item) => item.status === "active").map((item) => `<option value="${escapeHtml(item.id)}" ${(state.pendingWorkflowAssignmentId === item.id) ? "selected" : ""}>${escapeHtml(item.title)}</option>`).join("")}</select></label>
      <label>Personal development goal<select id="cycle-development-goal"><option value="">No linked goal</option>${state.playerDevelopmentStore.goals.filter((item) => item.status === "active").map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${item.completedSessions}/${item.targetSessions}</option>`).join("")}</select></label>
      <label class="cycle-wide">Observable goal<textarea id="cycle-target" maxlength="240" rows="2" required>${escapeHtml(suggestedPlan.objective)}</textarea></label>
      <label>Baseline clarity <select id="cycle-baseline-clarity"><option value="1">1 · Very unclear</option><option value="2" selected>2 · Unclear</option><option value="3">3 · Getting clearer</option><option value="4">4 · Clear</option><option value="5">5 · Very clear</option></select></label>
      <label class="cycle-wide">Baseline note <textarea id="cycle-baseline-note" maxlength="400" rows="2" placeholder="What is hard to identify or explain right now? (optional)"></textarea></label>
      <div class="cycle-baseline cycle-wide"><span>BASELINE REPLAY</span><p>${escapeHtml(currentSnapshot ? describeCycleSnapshot(currentSnapshot) : "Import a replay in Replay Review before starting a cycle.")}</p>${currentSnapshot ? `<p class="cycle-suggestion">Suggested plan: ${escapeHtml(suggestion.reason)}</p>` : ""}</div>
      <button class="button button-primary" type="submit" ${currentSnapshot ? "" : "disabled"}>Start three-session cycle</button>
      <p id="cycle-start-status" role="status" class="cycle-form-status">${currentSnapshot ? "Baseline ready. Choose a clear, observable goal before starting." : "No replay is loaded. Open Replay Review and import a match first."}</p>
    </form>
    ${comparisonMarkup}
    <div class="cycle-archive-wrap"><div class="eyebrow">PREVIOUS CYCLES</div>${renderCycleArchive()}</div>`;
  const planSelect = root.querySelector("#cycle-plan");
  planSelect.addEventListener("change", () => {
    const plan = STUDY_PLANS.find((item) => item.id === planSelect.value);
    if (plan) {
      root.querySelector("#cycle-title").value = plan.title;
      root.querySelector("#cycle-target").value = plan.objective;
    }
  });
  const assignmentSelect = root.querySelector("#cycle-assignment");
  const developmentGoalSelect = root.querySelector("#cycle-development-goal");
  assignmentSelect.addEventListener("change", () => {
    const assignment = state.academyStore.assignments.find((item) => item.id === assignmentSelect.value);
    if (assignment?.developmentGoalId && [...developmentGoalSelect.options].some((option) => option.value === assignment.developmentGoalId)) {
      developmentGoalSelect.value = assignment.developmentGoalId;
    }
  });
  developmentGoalSelect.addEventListener("change", () => {
    const goal = state.playerDevelopmentStore.goals.find((item) => item.id === developmentGoalSelect.value);
    if (goal?.academyAssignmentId && [...assignmentSelect.options].some((option) => option.value === goal.academyAssignmentId)) {
      assignmentSelect.value = goal.academyAssignmentId;
    }
  });
  if (state.pendingWorkflowAssignmentId) {
    const assignment = state.academyStore.assignments.find((item) => item.id === state.pendingWorkflowAssignmentId);
    if (assignment) {
      assignmentSelect.value = assignment.id;
      if (assignment.developmentGoalId) developmentGoalSelect.value = assignment.developmentGoalId;
    }
  }
  root.querySelector("#cycle-start-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#cycle-start-status");
    try {
      if (!state.currentReplay) throw new Error("Import a baseline replay first.");
      const baselineSnapshot = createPracticeReplaySnapshot(state.currentReplay, state.selectedCoachPlayerId);
      const academyAssignmentId = assignmentSelect.value || null;
      const developmentGoalId = developmentGoalSelect.value || null;
      const assignment = state.academyStore.assignments.find((item) => item.id === academyAssignmentId);
      const goal = state.playerDevelopmentStore.goals.find((item) => item.id === developmentGoalId);
      if (goal?.academyAssignmentId && academyAssignmentId && goal.academyAssignmentId !== academyAssignmentId) {
        throw new Error("The selected personal goal belongs to a different Academy assignment.");
      }
      const sourceReportIds = [...new Set([...(assignment?.sourceReportIds ?? []), ...(goal?.sourceReportIds ?? [])])];
      state.practiceCycleStore = startPracticeCycle(state.practiceCycleStore, {
        title: root.querySelector("#cycle-title").value,
        planId: planSelect.value,
        target: root.querySelector("#cycle-target").value,
        baselineClarity: Number(root.querySelector("#cycle-baseline-clarity").value),
        baselineNote: root.querySelector("#cycle-baseline-note").value,
        baselineSnapshot, academyAssignmentId, developmentGoalId, sourceReportIds
      });
      const activeCycleId = state.practiceCycleStore.activeCycleId;
      if (academyAssignmentId) {
        state.academyStore = linkAcademyAssignment(state.academyStore, academyAssignmentId, { practiceCycleIds: [activeCycleId], sourceReportIds });
        persistAcademyState();
      }
      if (developmentGoalId) {
        state.playerDevelopmentStore = linkDevelopmentGoal(state.playerDevelopmentStore, developmentGoalId, {
          academyAssignmentId, practiceCycleIds: [activeCycleId], sourceReportIds
        });
        persistPlayerDevelopment();
      }
      state.pendingWorkflowAssignmentId = null;
      persistPracticeCycles();
      renderPracticeCyclePanel();
      renderLearningWorkflowPanel();
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

function renderOverview() {
  const summary = summarizeProgress(progressStore);
  const activeCycle = getActivePracticeCycle(state.practiceCycleStore);
  const activeStudio = getActiveAdaptiveSession(state.adaptiveCoachStore);
  const drillRecommendation = recommendNextDrill(progressStore);
  const adaptiveRecommendation = getCurrentAdaptiveRecommendation();
  const adaptivePlan = STUDY_PLANS.find((item) => item.id === adaptiveRecommendation.planId) ?? STUDY_PLANS[0];
  state.currentOverviewDrillId = drillRecommendation.drill.id;
  state.currentOverviewPlanId = adaptivePlan.id;
  const welcomeCopy = document.querySelector("#overview-welcome-copy");
  if (welcomeCopy) {
    welcomeCopy.textContent = `One connected workspace for training, replay review and personal research — ${summary.sessionCount} session${summary.sessionCount === 1 ? "" : "s"} and ${state.graded.length} evidence check${state.graded.length === 1 ? "" : "s"} recorded so far. Replay files stay read-only: the data player scrubs recorded input states, it never renders footage. The AI Coach is optional, served by your local Forge server, and every reply is labelled interpretation.`;
  }
  renderSystemStrip();
  renderNotices();
  const focusTitle = activeCycle?.target || activeStudio?.title || (state.currentReplay ? "Replay ready for evidence review" : adaptiveRecommendation.title);
  const focusCopy = activeCycle
    ? `Active goal: ${activeCycle.sessions.length} of ${PRACTICE_CYCLE_TARGET_SESSIONS} practice sessions logged.`
    : activeStudio ? `An adaptive session is in progress · ${activeStudio.duration} minutes planned.`
    : state.currentReplay ? `${state.currentReplay.players.length} participant(s) · ${state.currentReplay.summary?.inputCount?.toLocaleString?.() ?? 0} input samples available. Open Replay Review or build a practice plan from the evidence.`
    : adaptiveRecommendation.reason;
  const focusSource = activeCycle ? "ACTIVE PRACTICE CYCLE" : activeStudio ? "ACTIVE STUDIO SESSION" : state.currentReplay ? "REPLAY LOADED IN THIS SESSION" : adaptiveRecommendation.evidenceLabel.toUpperCase();
  const setText = (selector, value) => { const node = document.querySelector(selector); if (node) node.textContent = value; };
  setText("#overview-focus-title", focusTitle);
  setText("#overview-focus-copy", focusCopy);
  setText("#overview-focus-source", focusSource);
  setText("#overview-minutes", String(summary.totalMinutes));
  setText("#overview-session-count", String(summary.sessionCount));
  setText("#overview-weekly", `${summary.weeklyMinutes} min in the last 7 days`);
  setText("#overview-streak", String(summary.currentStreak));
  setText("#overview-next-title", adaptiveRecommendation.title);
  setText("#overview-next-copy", adaptiveRecommendation.reason);
  setText("#overview-next-time", `${adaptivePlan.minutes} min guide`);
  setText("#overview-next-category", adaptivePlan.category);
  setText("#nav-notebook-count", String(state.matchReports.length));
  const studioBadge = document.querySelector("#nav-studio-state");
  if (studioBadge) studioBadge.textContent = activeStudio ? "ACTIVE" : activeCycle ? "GOAL" : "";

  const cycleStatus = document.querySelector("#overview-cycle-status");
  const cycleTitle = document.querySelector("#overview-cycle-title");
  const cycleCopy = document.querySelector("#overview-cycle-copy");
  const cycleFill = document.querySelector("#overview-cycle-progress-fill");
  const cycleText = document.querySelector("#overview-cycle-progress-text");
  if (activeCycle) {
    const done = activeCycle.sessions.length;
    if (cycleStatus) { cycleStatus.textContent = "IN PROGRESS"; cycleStatus.className = "label label-orange"; }
    if (cycleTitle) cycleTitle.textContent = activeCycle.title;
    if (cycleCopy) cycleCopy.textContent = activeCycle.target;
    if (cycleFill) cycleFill.style.width = `${Math.min(100, done / PRACTICE_CYCLE_TARGET_SESSIONS * 100)}%`;
    if (cycleText) cycleText.textContent = `${done} of ${PRACTICE_CYCLE_TARGET_SESSIONS} sessions logged`;
  } else {
    if (cycleStatus) { cycleStatus.textContent = "NOT STARTED"; cycleStatus.className = "label label-muted"; }
    if (cycleTitle) cycleTitle.textContent = activeStudio ? "Adaptive session in progress" : "No active practice cycle";
    if (cycleCopy) cycleCopy.textContent = activeStudio ? "Finish the current studio session, then start a longer review cycle when you have a fresh replay." : "Import a replay and choose one observable goal to start a three-session cycle.";
    if (cycleFill) cycleFill.style.width = activeStudio ? "35%" : "0%";
    if (cycleText) cycleText.textContent = activeStudio ? "Studio session underway · not a cycle" : `0 of ${PRACTICE_CYCLE_TARGET_SESSIONS} sessions logged`;
  }
  const recentNode = document.querySelector("#overview-recent-activity");
  if (recentNode) {
    const activity = buildRecentActivityFeed(5);
    recentNode.innerHTML = activity.length ? activity.map((item) => `<div class="overview-activity-row"><span class="activity-kind">${escapeHtml(item.kind)}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div><time>${escapeHtml(item.at ? new Date(item.at).toLocaleDateString() : "Date unavailable")}</time></div>`).join("") : `<div class="dashboard-empty"><strong>Your training history starts here.</strong><span>Finish a drill or log a practice session to see it in this feed.</span></div>`;
  }
  const nextOpen = document.querySelector("#overview-next-open");
  if (nextOpen && !nextOpen.dataset.bound) {
    nextOpen.dataset.bound = "1";
    nextOpen.addEventListener("click", () => { state.selectedStudyPlanId = state.currentOverviewPlanId; renderStudyPlans(); navigate("pro"); });
  }
  renderCoachDeck(summary, activeCycle, activeStudio, adaptivePlan, adaptiveRecommendation);
  renderTrainingDirector();
}

// ---------- v6.0.0 Coach Deck: status strip, focus ring, today rail, week bars ----------

const FOCUS_RING_CIRCUMFERENCE = 339.29;
let deckClockTimer = null;

function deckDateKey(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function renderCoachDeck(summary, activeCycle, activeStudio, adaptivePlan, adaptiveRecommendation) {
  const clock = document.querySelector("#deck-clock");
  if (clock) {
    const now = new Date();
    clock.textContent = `${now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · ${now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
  }
  if (!deckClockTimer) {
    deckClockTimer = setInterval(() => {
      const node = document.querySelector("#deck-clock");
      if (!node) return;
      const now = new Date();
      node.textContent = `${now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · ${now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
    }, 30_000);
  }
  const greeting = document.querySelector("#deck-greeting-line");
  if (greeting) {
    const hour = new Date().getHours();
    const part = hour < 5 ? "Late-night" : hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
    greeting.innerHTML = `${part} <em>briefing.</em>`;
  }
  const streakChip = document.querySelector("#deck-chip-streak");
  if (streakChip) streakChip.textContent = `✳ ${summary.currentStreak}-day streak`;

  const ringBar = document.querySelector("#focus-ring-bar");
  const ringCount = document.querySelector("#focus-ring-count");
  const ringCaption = document.querySelector("#focus-ring-caption");
  let pct = 0;
  if (activeCycle) pct = Math.min(1, activeCycle.sessions.length / PRACTICE_CYCLE_TARGET_SESSIONS);
  else if (activeStudio) pct = 0.35;
  if (ringBar) ringBar.style.strokeDashoffset = String(FOCUS_RING_CIRCUMFERENCE * (1 - pct));
  if (ringCount) ringCount.textContent = activeCycle ? `${activeCycle.sessions.length}/${PRACTICE_CYCLE_TARGET_SESSIONS}` : "0/3";
  if (ringCaption) {
    ringCaption.textContent = activeCycle
      ? activeCycle.target
      : activeStudio ? "An adaptive session is in progress — finish it before opening a longer cycle."
      : "Start a three-session cycle from any replay or plan.";
  }
  const cyclePanelTitle = document.querySelector("#overview-cycle-copy-title");
  if (cyclePanelTitle) cyclePanelTitle.textContent = activeCycle ? activeCycle.title : activeStudio ? "Adaptive session in progress" : "Import a replay to begin";

  renderDeckRail(adaptivePlan, adaptiveRecommendation);
  renderWeekBars();
}

function renderDeckRail(adaptivePlan, adaptiveRecommendation) {
  const rail = document.querySelector("#deck-rail");
  if (!rail) return;
  const enrolledId = state.movementProgrammeState?.enrolledProgrammeId ?? null;
  const programme = enrolledId ? MOVEMENT_PROGRAMMES.find((item) => item.id === enrolledId) : null;
  const programmeProgress = enrolledId ? getProgrammeProgress(state.movementProgrammeState, enrolledId) : null;
  const warmup = programme
    ? { title: programme.name, detail: `Enrolled movement programme · checkpoint ${programmeProgress?.done ?? 0} of ${programmeProgress?.total ?? "?"} done.`, minutes: 10, view: "simulator", cta: "Continue programme" }
    : { title: "Movement calibration warm-up", detail: "Loosen inputs with a calibration pass or one movement challenge.", minutes: 8, view: "simulator", cta: "Open simulator" };
  const core = { title: adaptivePlan.title, detail: adaptiveRecommendation.reason, minutes: adaptivePlan.minutes, view: "pro", cta: "Open session" };
  const review = state.currentReplay
    ? { title: "Replay evidence review", detail: `${state.currentReplay.players?.length ?? 0} participant(s) recorded. Scrub the input lanes or build the review report.`, minutes: 12, view: "watch", cta: "Open data player" }
    : { title: "Import a replay", detail: "Evidence review unlocks the director, the AI debrief and practice cycles.", minutes: 5, view: "replays", cta: "Import replay" };
  const steps = [["01 · WARM-UP", warmup], ["02 · CORE", core], ["03 · EVIDENCE", review]];
  rail.innerHTML = steps.map(([label, step]) => `
    <article class="deck-rail-card">
      <div class="deck-rail-step"><span>${label}</span><i>~${step.minutes} MIN</i></div>
      <strong>${escapeHtml(step.title)}</strong>
      <p>${escapeHtml(step.detail)}</p>
      <button class="text-link" type="button" data-view="${step.view}">${escapeHtml(step.cta)} <span>→</span></button>
    </article>`).join("");
}

function renderWeekBars() {
  const host = document.querySelector("#deck-week-bars");
  if (!host) return;
  const now = new Date();
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now);
    date.setDate(now.getDate() - offset);
    days.push({ key: deckDateKey(date), label: date.toLocaleDateString(undefined, { weekday: "narrow" }), minutes: 0 });
  }
  const byKey = new Map(days.map((day) => [day.key, day]));
  for (const session of Array.isArray(progressStore.sessions) ? progressStore.sessions : []) {
    const day = byKey.get(deckDateKey(session.createdAt));
    if (day) day.minutes += Number(session.minutes) || 0;
  }
  const max = Math.max(30, ...days.map((day) => day.minutes));
  host.innerHTML = days.map((day, index) => `
    <div class="deck-week-bar${index === 6 ? " is-today" : ""}${day.minutes ? "" : " is-zero"}" title="${day.minutes} min practised">
      <i style="height:${Math.max(5, Math.round((day.minutes / max) * 100))}%"></i>
      <small>${escapeHtml(day.label)}</small>
    </div>`).join("");
}

// ---------- v6.0.0 AI dock + preferences + report export + global search ----------

let coachApi = null;
let companionApi = null;
let coachMessageQueue = [];
let globalSearchIndex = null;

function buildReplaySummaryForAi() {
  const replay = state.currentReplay;
  if (!replay) return null;
  return {
    id: "replay-snapshot",
    label: `${replay.filename ?? "imported replay"} · ${replay.summary?.inputCount ?? 0} input samples`,
    participantCount: replay.players?.length ?? null,
    inputSampleCount: replay.summary?.inputCount ?? null,
    deathEventCount: replay.deaths?.length ?? replay.summary?.deathCount ?? null,
    viewerDurationMs: replay.metadata?.lengthMs ?? null,
    checksumValid: replay.integrity?.checksumValid ?? null
  };
}

function buildAiChatBundle() {
  const summary = summarizeProgress(progressStore);
  return {
    director: state.currentDirectorState,
    reports: (state.matchReports ?? []).slice(0, 12).map((report) => ({ id: report.id, title: report.title ?? report.label ?? "Match report", createdAt: report.createdAt ?? null })),
    replaySummary: buildReplaySummaryForAi(),
    annotations: state.currentReplay ? annotationsForReplay(state.replayAnnotationStore, getReplayIdentity(state.currentReplay)).slice(0, 8) : [],
    tendencies: state.matchIntelligenceStore,
    progress: { sessionCount: summary.sessionCount, totalMinutes: summary.totalMinutes, currentStreak: summary.currentStreak }
  };
}

function buildAiDebriefRequest() {
  if (!state.currentReplay || !state.currentReplayDiagnostics) return null;
  return {
    diagnostics: state.currentReplayDiagnostics,
    replaySummary: buildReplaySummaryForAi(),
    reports: (state.matchReports ?? []).slice(0, 8).map((report) => ({ id: report.id, title: report.title ?? report.label ?? "Match report", createdAt: report.createdAt ?? null })),
    annotations: annotationsForReplay(state.replayAnnotationStore, getReplayIdentity(state.currentReplay)),
    clips: clipsForReplay(state.replayClipStore, getReplayIdentity(state.currentReplay)),
    tendencies: state.matchIntelligenceStore,
    director: state.currentDirectorState
  };
}

function applyAnalystRecommendationToDirector(recommendation) {
  const focusTitle = document.querySelector("#director-focus-title");
  const rationale = document.querySelector("#director-rationale");
  const ruleLabel = document.querySelector("#director-rule-label");
  const confidence = document.querySelector("#director-confidence");
  const evidence = document.querySelector("#director-evidence");
  const status = document.querySelector("#director-status");
  if (!focusTitle || !rationale) return;
  focusTitle.textContent = recommendation.focus?.statement ?? "—";
  rationale.textContent = `${recommendation.interpretation ?? ""} (AI analyst · confidence ${recommendation.confidence})`.trim();
  if (ruleLabel) ruleLabel.textContent = "AI ANALYST";
  if (confidence) confidence.textContent = `CONFIDENCE: ${String(recommendation.confidence ?? "?").toUpperCase()}`;
  if (evidence) {
    evidence.textContent = recommendation.evidence?.length
      ? `Evidence: ${recommendation.evidence.map((item) => item.id).join(", ")}`
      : recommendation.generalLesson ? "General lesson — no local evidence cited" : "";
  }
  if (status) status.textContent = "AI analyst focus shown (validated against the evidence registry). Accept it below to make it the one active focus.";
}

function buildRecentActivityFeed(limit = 5) {
  return [
    ...progressStore.grades.map((item) => ({ at: item.createdAt, kind: "EVIDENCE", title: `Evidence check · ${item.label || "Decision review"}`, detail: `${item.grade} · ${item.score}/100` })),
    ...progressStore.sessions.map((item) => ({ at: item.createdAt, kind: "PRACTICE", title: `Practice · ${item.focus}`, detail: `${item.minutes} min${item.note ? " · note saved" : ""}` })),
    ...state.playerDevelopmentStore.entries.map((item) => ({ at: item.createdAt, kind: "REFLECTION", title: `Session reflection · ${getDevelopmentFocusLabel(item.focusArea)}`, detail: `${item.actualMinutes} min · ${getDevelopmentSessionLabel(item.sessionType)}` })),
    ...state.academyStore.assessments.map((item) => ({ at: item.createdAt, kind: "ACADEMY", title: `${academyTrackLabel(item.track)} assessment`, detail: `${item.correct}/${item.total} · ${item.score}% · confidence ${item.confidence}/5` })),
    ...TRAINING_DRILLS.flatMap((drill) => { const record = progressStore.drills[drill.id]; return record?.completedCount ? [{ at: record.lastCompletedAt, kind: "MODULE", title: drill.title, detail: `${record.completedCount} completion${record.completedCount === 1 ? "" : "s"}` }] : []; })
  ].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, limit);
}

/**
 * v12.3.0 One Coach: one data composer for the redesigned AI Coach page —
 * the right-rail cards, the context chips, the quick-action workflows and the
 * training-focus section all read from this. Every value comes from a real
 * store; anything missing prints an honest empty state in the view.
 */
function buildCoachData() {
  const reports = Array.isArray(state.matchReports) ? state.matchReports : [];
  const latestReport = [...reports].sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))[0] ?? null;
  const replay = state.currentReplay;
  const profile = getActiveCompetitiveProfile(state.competitiveStore);
  const snapshots = profile ? getProfileSnapshots(state.competitiveStore, profile.brawlhallaId, "1v1") : [];
  const latestSnap = snapshots.length ? snapshots[snapshots.length - 1] : null;
  const delta = getObservedSnapshotDelta(snapshots);
  const companionStates = companionApi?.getStates?.() ?? null;
  const notes = Array.isArray(companionStates?.memoryState?.notes) ? companionStates.memoryState.notes : [];
  const mainNote = [...notes].reverse().find((note) => note.kind === "main" || /\bmain\b/i.test(note.content));
  const director = state.currentDirectorState;
  const gameplan = director?.rule === "legend-gameplan" && director.gameplan ? director.gameplan : (state.directorGameplan ?? null);
  const focus = director?.focus?.focus ?? null;
  const drill = focus?.drillRef ? String(focus.drillRef) : (director?.followUps?.[0] ?? gameplan?.lines?.[0]?.line ?? null);
  const opponents = new Map((Array.isArray(state.matchIntelligenceStore?.opponents) ? state.matchIntelligenceStore.opponents : []).map((item) => [item.id, item.name ?? item.label ?? item.id]));
  const weaknesses = (Array.isArray(state.matchIntelligenceStore?.observations) ? state.matchIntelligenceStore.observations : []).slice(-5).reverse().map((observation) => ({
    statement: observation.statement,
    meta: `${opponents.get(observation.opponentId) ?? observation.opponentId} · ${observation.status ?? "hypothesis"} · evidence ${Array.isArray(observation.evidence) ? observation.evidence.length : 0}`
  }));
  const losses = latestSnap ? Math.max(0, (Number(latestSnap.games) || 0) - (Number(latestSnap.wins) || 0)) : 0;
  /** v12.5.0 Your-Stats card: every number below comes from the stored
      ranked snapshot this device fetched — anything missing stays null and
      the rail prints its honest empty state. */
  const statWins = latestSnap && Number.isFinite(Number(latestSnap.wins)) ? Number(latestSnap.wins) : null;
  const statGames = latestSnap && Number.isFinite(Number(latestSnap.games)) ? Number(latestSnap.games) : null;
  const statLosses = statWins !== null && statGames !== null ? Math.max(0, statGames - statWins) : null;
  const statWinRate = statWins !== null && statGames !== null && statGames > 0 ? Math.round((statWins / statGames) * 100) : null;
  const replayLabel = replay ? `${replay.filename ?? "imported replay"} · ${replay.summary?.inputCount ?? 0} samples` : "";
  /** Context-chip labels are capped — chips never carry the full statement. */
  const capLabel = (value, cap = 72) => {
    const text = String(value ?? "").trim();
    return text.length > cap ? `${text.slice(0, cap - 1).trimEnd()}…` : text;
  };
  const priorities = [];
  if (focus?.statement) priorities.push({ title: focus.statement, detail: `Training Director rule "${director.rule}"${focus.category ? ` · ${focus.category}` : ""}`, view: "pro" });
  const journey = journeySummary(loadJourneyState());
  const course = courseSummary(loadJourneyState());
  if (journey.started && !journey.complete && journey.activeGate) priorities.push({ title: `Road to Chosen: ${journey.activeGate.theme}`, detail: `${journey.exitedCount} of ${journey.total} gates exited — ${journey.activeGate.title}`, view: "journey" });
  if (course.started && course.nextChapter) priorities.push({ title: `The Chosen Path: ${course.nextChapter.title}`, detail: `${course.completedChapters} of ${course.totalChapters} chapters complete — the course's own recorded evidence`, view: "journey" });
  if (gameplan?.legendName) priorities.push({ title: `Legend doctrine: ${gameplan.legendName}`, detail: gameplan.lines?.[0]?.line ?? gameplan.statement ?? "", view: "weapon-matrix" });
  if (replay) priorities.push({ title: "Replay evidence loaded", detail: replayLabel, view: "replays" });
  return {
    context: {
      replay: replay ? { label: capLabel(replayLabel), detail: `${replay.players?.length ?? 0} participant(s) · ${replay.deaths?.length ?? replay.summary?.deathCount ?? 0} KO markers · checksum ${replay.integrity?.checksumValid ? "verified" : "unverified"}` } : null,
      latestReport: latestReport ? { label: capLabel(latestReport.title), raw: latestReport } : null,
      focus: focus?.statement ? { label: capLabel(focus.statement) } : null
    },
    snapshot: {
      connected: Boolean(profile),
      playerName: profile?.name ?? "",
      profileLine: profile ? `${profile.name ?? "Unnamed profile"}${profile.region ? ` · ${profile.region}` : ""} · ID ${profile.brawlhallaId}` : "",
      ratingLine: latestSnap ? `${latestSnap.rating ?? "?"} rating · ${latestSnap.wins ?? "?"}W-${losses}L${delta?.rating != null ? ` · ${delta.rating >= 0 ? "+" : ""}${delta.rating} since previous snapshot` : ""}` : "",
      legendLine: gameplan?.legendName ? `${gameplan.legendName} — pinned doctrine gameplan` : (mainNote ? mainNote.content : ""),
      replayLine: replay ? replayLabel : "",
      stats: {
        tier: latestSnap?.tier ?? "",
        region: profile?.region ?? "",
        rating: latestSnap && Number.isFinite(Number(latestSnap.rating)) ? Number(latestSnap.rating) : null,
        peakRating: latestSnap && Number.isFinite(Number(latestSnap.peakRating)) ? Number(latestSnap.peakRating) : null,
        wins: statWins,
        losses: statLosses,
        winRate: statWinRate,
        deltaRating: delta?.rating ?? null
      }
    },
    activity: buildRecentActivityFeed(4).map((item) => ({ kind: item.kind, title: item.title, detail: item.detail, when: item.at ? new Date(item.at).toLocaleDateString() : "—" })),
    priorities: priorities.slice(0, 3),
    weaknesses,
    journey,
    focusSection: {
      hasFocus: Boolean(focus?.statement),
      statement: focus?.statement ?? "",
      category: focus?.category ?? "",
      rule: director?.rule ?? "",
      rationale: director?.rationale ?? "",
      drill: drill ?? "Open the Training Lab and accept the proposed focus — the Director picks the drill from your evidence.",
      criterion: focus?.successCriterion ?? "",
      reviewDue: director?.rule === "review-due"
    }
  };
}

/**
 * v12.3.0 topbar service pill — a real health check, shown honestly. The
 * local server's reachability (from /api/ai/status) is reported separately
 * from the external provider's configuration, never merged into a single
 * "Connected" claim.
 */
function updateServicePill(status) {
  const pill = document.querySelector("#topbar-service-pill");
  const full = document.querySelector("#topbar-service-full");
  const short = document.querySelector("#topbar-service-short");
  if (!pill || !full || !short) return;
  pill.hidden = false;
  pill.classList.remove("svc-on", "svc-part", "svc-off");
  const set = (textFull, textShort) => { full.textContent = textFull; short.textContent = textShort; };
  if (!status?.reachable) {
    pill.classList.add("svc-off");
    set("Offline", "Offline");
    pill.title = "The local Forge server did not answer /api/ai/status — Forge is running fail-closed. The Offline Mentor and every rule-based coach keep working.";
    return;
  }
  if (status.configured) {
    pill.classList.add("svc-on");
    set("Connected", "Connected");
    pill.title = `Local Forge server healthy; provider configured${status.model ? ` (${status.model})` : ""}. Server health and provider availability stay two separate checks — the coach chip reports the provider state.`;
  } else {
    pill.classList.add("svc-on");
    set("Connected", "Connected");
    pill.title = "Local Forge server healthy. No external AI provider is configured — the Offline Mentor answers without one; the coach chip under the tab bar reports that provider state.";
  }
}

function initGlobalSearch() {
  const viewButtons = [...document.querySelectorAll("#command-results [data-command-view]")];
  globalSearchIndex = buildGlobalSearchIndex({
    views: viewButtons.map((button) => ({ title: button.querySelector("strong")?.textContent ?? "", detail: button.dataset.commandView })),
    codex: CODEX_SEED.map((record) => ({ id: record.id, title: record.title, category: record.category })),
    techniques: allTechniqueEntries().map((entry) => ({ id: entry.id, title: entry.title, category: entry.category })),
    reports: (state.matchReports ?? []).map((report) => ({ id: report.id, title: report.title ?? report.label ?? "Match report", opponent: report.opponent ?? "" })),
    replays: sortReplayLibrary(state.replayLibrary ?? []).map((entry) => ({ id: entry.id, label: entry.filename, filename: entry.tag ? getReplayLibraryTagLabel(entry.tag) : "" })),
    knowledge: KNOWLEDGE_ENTRIES.map((entry) => ({ id: entry.id, title: entry.title, topic: entry.category })),
    drills: TRAINING_DRILLS.map((drill) => ({ id: drill.id, title: drill.title, category: drill.category ?? "" })),
    routes: loadRoutes(browserStorage).map((route) => ({ id: route.id, title: route.name, detail: `combo route \u00b7 ${route.weaponId} \u00b7 ${route.goal}` })),
    graphNodes: buildKnowledgeGraph({}).nodes.filter((node) => ["domain", "weapon", "glossary-term"].includes(node.kind)).slice(0, 120).map((node) => ({ id: node.id, title: node.label, detail: node.kind }))
  });
}

function renderGlobalSearchResults(query) {
  const host = document.querySelector("#command-content-results");
  const label = document.querySelector("#command-content-label");
  if (!host || !label) return;
  const results = globalSearchIndex ? searchGlobalIndex(globalSearchIndex, query) : [];
  if (!results.length) {
    host.innerHTML = "";
    label.hidden = true;
    return;
  }
  label.hidden = false;
  host.innerHTML = results.map((entry, index) => `
    <button type="button" data-search-index="${index}"><span class="command-kind-chip">${escapeHtml(entry.kind)}</span><strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml(entry.detail || entry.view || "")}</small></button>`).join("");
  host.querySelectorAll("[data-search-index]").forEach((button) => button.addEventListener("click", () => {
    const entry = results[Number(button.dataset.searchIndex)];
    if (!entry) return;
    closeCommandPalette();
    navigate(entry.view);
    if (entry.kind === "technique") {
      state.techniqueQuery = entry.title;
      renderTechniqueLibrary();
    } else if (entry.kind === "codex") {
      const codexSearch = document.querySelector("#codex-search");
      if (codexSearch) { codexSearch.value = entry.title; codexSearch.dispatchEvent(new Event("input")); }
    }
  }));
}

function persistPlayerDevelopment() {
  return savePlayerDevelopmentState(browserStorage, state.playerDevelopmentStore);
}

function buildTrainingDirectorBundle() {
  let adaptive = null;
  try {
    const snapshot = state.currentReplay && state.selectedCoachPlayerId
      ? (() => { try { return createPracticeReplaySnapshot(state.currentReplay, state.selectedCoachPlayerId); } catch { return null; } })()
      : null;
    adaptive = buildAdaptiveRecommendation({
      replaySnapshot: snapshot,
      progress: progressStore,
      cycles: state.practiceCycleStore?.cycles ?? [],
      feedback: state.adaptiveCoachStore?.feedback ?? []
    });
  } catch { adaptive = null; }
  return {
    adaptive,
    tendencies: state.matchIntelligenceStore,
    reports: state.matchReports,
    focusStore: loadFocusStore(browserStorage),
    legendGameplan: state.directorGameplan ?? null,
    trainingRoomSummary: loadTrainingRoomSummary(browserStorage),
    snapshots: state.currentReplay ? 1 : 0
  };
}

function renderTrainingDirector() {
  const focusTitle = document.querySelector("#director-focus-title");
  const rationale = document.querySelector("#director-rationale");
  const ruleLabel = document.querySelector("#director-rule-label");
  const confidence = document.querySelector("#director-confidence");
  const evidence = document.querySelector("#director-evidence");
  const status = document.querySelector("#director-status");
  const acceptButton = document.querySelector("#director-accept");
  const reviewRow = document.querySelector("#director-review-row");
  const analystButton = document.querySelector("#director-analyst");
  if (!focusTitle || !rationale || !ruleLabel || !confidence || !evidence || !status || !acceptButton || !reviewRow || !analystButton) return;
  // M-A: populate the legend-gameplan picker once; the selection drives the
  // "legend-gameplan" rule through buildTrainingDirectorBundle().
  const gameplanSelect = document.querySelector("#director-gameplan");
  const gameplanSetButton = document.querySelector("#director-gameplan-set");
  const gameplanClearButton = document.querySelector("#director-gameplan-clear");
  const gameplanLines = document.querySelector("#director-gameplan-lines");
  if (gameplanSelect && !gameplanSelect.dataset.bound) {
    gameplanSelect.dataset.bound = "1";
    const options = legendGameplanOptions();
    gameplanSelect.innerHTML = options.map((option) => `<option value="${escapeHtml(option.legendId ?? "")}">${escapeHtml(option.legendName)} · ${escapeHtml(option.entryId)}</option>`).join("");
    if (state.directorGameplan?.legendId) gameplanSelect.value = state.directorGameplan.legendId;
  }
  if (gameplanSelect && gameplanSetButton && gameplanClearButton && !gameplanSetButton.dataset.bound) {
    gameplanSetButton.dataset.bound = "1";
    gameplanSetButton.addEventListener("click", () => {
      const picked = getLegendGameplan(gameplanSelect.value);
      if (!picked) { if (status) status.textContent = "That legend has no gameplan entry — pick a legend from the list."; return; }
      state.directorGameplan = picked;
      renderTrainingDirector();
    });
    gameplanClearButton.addEventListener("click", () => {
      state.directorGameplan = null;
      renderTrainingDirector();
    });
  }
  const bundle = buildTrainingDirectorBundle();
  let directorState;
  try {
    directorState = buildTrainingDirectorState({ ...bundle, now: new Date() });
  } catch (error) {
    focusTitle.textContent = "Director unavailable";
    rationale.textContent = `The Training Director could not build a valid focus: ${error.message}`;
    ruleLabel.textContent = "ERROR";
    confidence.textContent = "NO DATA";
    evidence.textContent = "";
    acceptButton.disabled = true;
    reviewRow.hidden = true;
    return;
  }
  state.currentDirectorState = directorState;
  const ledger = bundle.focusStore;
  const ledgerWarnings = focusLedgerWarnings(ledger);
  const showReview = Boolean(ledger.activeFocus);
  focusTitle.textContent = directorState.focus.focus.statement;
  rationale.textContent = directorState.rationale;
  ruleLabel.textContent = directorState.rule.toUpperCase();
  ruleLabel.title = directorState.rule === "legend-gameplan"
    ? "Doctrine gameplan pinned by you — outranked only by the review gate and a hand-pinned focus."
    : ruleLabel.title;
  confidence.textContent = `CONFIDENCE: ${directorState.focus.confidence.toUpperCase()}`;
  confidence.className = `label ${directorState.focus.confidence === "insufficient" ? "label-muted" : "label-orange"}`;
  evidence.textContent = directorState.focus.evidence.length
    ? `Evidence: ${directorState.focus.evidence.map((item) => item.id).join(", ")}`
    : directorState.focus.generalLesson ? "General lesson — no local evidence cited" : "";
  acceptButton.disabled = Boolean(ledger.activeFocus) || directorState.rule === "review-due";
  reviewRow.hidden = !showReview;
  // M-A: show the verbatim doctrine lines when the gameplan rule fired, and
  // the clear control whenever a gameplan focus is pinned.
  if (gameplanClearButton && gameplanLines) {
    const pinned = directorState.rule === "legend-gameplan" && directorState.gameplan;
    gameplanClearButton.hidden = !state.directorGameplan;
    gameplanLines.hidden = !pinned;
    if (pinned) {
      const fresh = getLegendGameplan(directorState.gameplan.entryId);
      const lines = fresh?.lines ?? [];
      gameplanLines.innerHTML = lines.map((line) => `<li><span class="director-gameplan-phase">${escapeHtml(line.weapon)} · ${escapeHtml(line.phase)}</span>${escapeHtml(line.line)}</li>`).join("");
    }
  }
  status.textContent = [
    directorState.rule === "review-due"
      ? "A previous focus is awaiting review before new advice is issued."
      : `Selected by rule "${directorState.rule}" from local data (${directorState.dataFreshness.reports} match reports, ${directorState.dataFreshness.snapshots} replay snapshot${directorState.dataFreshness.snapshots === 1 ? "" : "s"}).`,
    ...ledgerWarnings,
    "The AI analyst is optional; responses that fail evidence validation are discarded without display."
  ].join(" ");
  analystButton.hidden = false;
  analystButton.disabled = false;
  analystButton.title = "Opens the AI Analyst dock — served by the local Forge server; output that fails evidence validation is discarded.";
  if (!acceptButton.dataset.bound) {
    acceptButton.dataset.bound = "1";
    acceptButton.addEventListener("click", () => {
      try {
        const next = acceptFocusRecord(loadFocusStore(browserStorage), state.currentDirectorState, new Date());
        saveFocusStore(next, browserStorage);
        renderTrainingDirector();
      } catch (error) { if (status) status.textContent = `Could not accept focus: ${error.message}`; }
    });
  }
  const reviewButton = document.querySelector("#director-review");
  const outcomeSelect = document.querySelector("#director-review-outcome");
  if (reviewButton && outcomeSelect && !reviewButton.dataset.bound) {
    reviewButton.dataset.bound = "1";
    reviewButton.addEventListener("click", () => {
      try {
        const next = reviewFocusRecord(loadFocusStore(browserStorage), { outcome: outcomeSelect.value, note: "" }, new Date());
        saveFocusStore(next, browserStorage);
        renderTrainingDirector();
      } catch (error) { if (status) status.textContent = `Could not review focus: ${error.message}`; }
    });
  }
  if (!analystButton.dataset.bound) {
    analystButton.dataset.bound = "1";
    analystButton.addEventListener("click", () => {
      navigate("ai");
      coachApi?.runAnalyst?.();
    });
  }
}

// ---------- v5.0.0 additions: attempt replay, notices, settings hub, technique library, programmes ----------

function renderAttemptReplayPanel(container) {
  if (!container) return;
  const latest = state.scenarioAttempts[state.scenarioAttempts.length - 1];
  if (!latest || !latest.steps.length) {
    container.hidden = true;
    return;
  }
  if (state.attemptReplayId !== latest.id) {
    state.attemptReplayId = latest.id;
    state.attemptReplayIndex = 0;
  }
  const replay = buildAttemptReplay(latest);
  const index = Math.min(state.attemptReplayIndex, replay.length - 1);
  const step = replay[index];
  const outcomeLabel = { hit: "STRONG CALL", partial: "PARTIAL", miss: "WEAK CALL" }[step.outcome] ?? "RECORDED";
  container.hidden = false;
  container.innerHTML = `
    <div class="attempt-replay-head"><div class="eyebrow">ATTEMPT REPLAY · STEP ${index + 1}/${replay.length}</div><span class="label label-muted">${escapeHtml(latest.scenarioTitle)}</span></div>
    <div class="attempt-replay-step">
      <p class="attempt-question">${escapeHtml(step.prompt)}</p>
      <div class="attempt-call"><span>YOUR CALL</span><strong>${escapeHtml(step.choiceLabel)}</strong></div>
      ${step.customText ? `<p class="attempt-custom">“${escapeHtml(step.customText)}”</p>` : ""}
      <div class="attempt-eval ${step.outcome}"><span>${outcomeLabel}</span><p>${escapeHtml(step.evaluation)}</p></div>
    </div>
    <div class="attempt-replay-controls">
      <button class="button button-quiet" type="button" data-replay-step="-1" ${index === 0 ? "disabled" : ""}>◀ Previous step</button>
      <span class="attempt-step-position">${index + 1} / ${replay.length}</span>
      <button class="button button-quiet" type="button" data-replay-step="1" ${index === replay.length - 1 ? "disabled" : ""}>Next step ▶</button>
    </div>
    <p class="attempt-replay-note">Recorded locally from your own decisions. This is a decision replay, not gameplay footage.</p>`;
  container.querySelectorAll("[data-replay-step]").forEach((button) => button.addEventListener("click", () => {
    state.attemptReplayIndex = Math.max(0, Math.min(replay.length - 1, state.attemptReplayIndex + Number(button.dataset.replayStep)));
    renderAttemptReplayPanel(container);
  }));
}

function renderScenarioAttemptsSummary() {
  const container = document.querySelector("#scenario-attempts-summary");
  if (!container) return;
  const summary = summarizeScenarioAttempts(state.scenarioAttempts);
  if (!summary.total) {
    container.innerHTML = `<div class="dashboard-empty"><strong>No recorded attempts yet.</strong><span>Every submission is recorded locally and can be stepped back through afterwards (TRN-019).</span></div>`;
    return;
  }
  const recent = state.scenarioAttempts.filter((item) => item.finishedAt).slice(-4).reverse();
  container.innerHTML = `
    <div class="attempt-summary-stats"><div><small>RECORDED ATTEMPTS</small><strong>${summary.total}</strong></div><div><small>AVERAGE SCORE</small><strong>${summary.averageScore ?? "—"}</strong></div><div><small>BEST</small><strong>${summary.bestScore ?? "—"}</strong></div></div>
    <div class="attempt-summary-list">${recent.map((attempt) => `
      <div class="attempt-summary-row"><strong>${escapeHtml(attempt.scenarioTitle)}</strong><span>${attempt.steps.length} step${attempt.steps.length === 1 ? "" : "s"} · ${escapeHtml(attempt.finishedAt.slice(0, 10))}</span><span class="attempt-score ${Number(attempt.score) >= 75 ? "good" : Number(attempt.score) >= 50 ? "mid" : "low"}">${attempt.score ?? "—"}</span></div>`).join("")}
    </div>
    <p class="attempt-summary-note">Scores grade evidence-handling in authored exercises only — never match skill.</p>`;
}

function collectNoticeFacts() {
  const facts = createDefaultNoticeFacts();
  facts.codexRecords = CODEX_SEED;
  facts.knowledgeReviewQueueSize = getKnowledgeReviewQueue(allKnowledgeEntries(), state.knowledgeReviewState).length;
  const cycle = getActivePracticeCycle(state.practiceCycleStore);
  facts.practiceCycle = cycle ? { target: PRACTICE_CYCLE_TARGET_SESSIONS, sessions: cycle.sessions ?? [] } : null;
  const activeGoals = (state.academyStore?.goals ?? []).filter((goal) => goal.status !== "paused");
  facts.academyRankGoal = activeGoals.length && !(state.competitiveStore?.snapshots ?? []).length ? { awaitingSnapshot: true } : null;
  const sessionDays = (progressStore.sessions ?? []).map((item) => item.createdAt).filter(Boolean).sort();
  facts.lastPracticeDate = sessionDays.length ? sessionDays[sessionDays.length - 1] : null;
  return facts;
}

function renderNotices() {
  const enabled = isFlagEnabled(state.featureFlags, "coach.notifications");
  const bell = document.querySelector("#notice-bell");
  const badge = document.querySelector("#notice-count");
  const panel = document.querySelector("#notice-panel");
  if (bell) bell.hidden = !enabled;
  if (!enabled) {
    if (panel) panel.hidden = true;
    return;
  }
  const notices = buildNotices(collectNoticeFacts(), state.dismissedNotices);
  if (badge) {
    badge.textContent = String(notices.length);
    badge.hidden = notices.length === 0;
  }
  const list = document.querySelector("#notice-list");
  if (!list) return;
  if (!notices.length) {
    list.innerHTML = `<div class="notice-empty"><strong>No local reminders.</strong><span>Review queues, stale Codex records and practice nudges appear here when your local data calls for them.</span></div>`;
  } else {
    list.innerHTML = notices.map((notice) => `
      <div class="notice-item notice-${notice.level}" data-notice-id="${escapeHtml(notice.id)}">
        <div class="notice-body"><strong>${escapeHtml(notice.title)}</strong><p>${escapeHtml(notice.body)}</p></div>
        <div class="notice-actions"><button class="button button-quiet" type="button" data-notice-open="${escapeHtml(notice.action.view)}" data-notice-id="${escapeHtml(notice.id)}">${escapeHtml(notice.action.label)} →</button><button class="notice-dismiss" type="button" data-notice-dismiss="${escapeHtml(notice.id)}" aria-label="Dismiss notice">×</button></div>
      </div>`).join("");
  }
  list.querySelectorAll("[data-notice-open]").forEach((button) => button.addEventListener("click", () => {
    state.dismissedNotices = dismissNotice(state.dismissedNotices, button.dataset.noticeId);
    saveDismissedNotices(state.dismissedNotices, browserStorage);
    if (panel) panel.hidden = true;
    navigate(button.dataset.noticeOpen);
    renderNotices();
  }));
  list.querySelectorAll("[data-notice-dismiss]").forEach((button) => button.addEventListener("click", () => {
    state.dismissedNotices = dismissNotice(state.dismissedNotices, button.dataset.noticeDismiss);
    saveDismissedNotices(state.dismissedNotices, browserStorage);
    renderNotices();
  }));
  const overviewPanel = document.querySelector("#overview-notices");
  if (overviewPanel) {
    overviewPanel.innerHTML = notices.length
      ? notices.slice(0, 3).map((notice) => `
        <div class="notice-item notice-${notice.level}"><div class="notice-body"><strong>${escapeHtml(notice.title)}</strong><p>${escapeHtml(notice.body)}</p></div><div class="notice-actions"><button class="text-link" type="button" data-notice-open="${escapeHtml(notice.action.view)}" data-notice-id="${escapeHtml(notice.id)}">${escapeHtml(notice.action.label)} →</button></div></div>`).join("")
      : `<div class="dashboard-empty"><strong>Nothing needs your attention.</strong><span>Local reminders appear here when review queues fill up or records go stale.</span></div>`;
    overviewPanel.querySelectorAll("[data-notice-open]").forEach((button) => button.addEventListener("click", () => {
      state.dismissedNotices = dismissNotice(state.dismissedNotices, button.dataset.noticeId);
      saveDismissedNotices(state.dismissedNotices, browserStorage);
      navigate(button.dataset.noticeOpen);
      renderNotices();
    }));
  }
}

const SYSTEM_STATUS_ROWS = [
  { id: "dashboard", name: "Main Dashboard", detail: "Focus, activity, recommendations, reminders", status: "LIVE", view: "overview" },
  { id: "ai", name: "AI Coach", detail: "Grounded chat, one-focus analyst, replay debrief", status: "LIVE", view: "ai" },
  { id: "training", name: "Training Lab", detail: "Session studio, scenario engine, foundations, movement simulator", status: "LIVE", view: "pro" },
  { id: "replay", name: "Replay Studio", detail: "Import, input-state player, annotations, clips, reports", status: "LIVE", view: "replays" },
  { id: "match", name: "Match Intelligence", detail: "Match vault, comparison, tendency and pattern analysis", status: "LIVE", view: "notebook" },
  { id: "codex", name: "Knowledge Codex", detail: "Patch-aware, provenance-gated game reference", status: "GROWING", view: "codex" },
  { id: "academy", name: "Pro Academy", detail: "Sourced study workspace, collections, review queue", status: "LIVE", view: "knowledge" },
  { id: "competitive", name: "Competitive Hub", detail: "Brawlhalla API ranked data, leaderboards, academy tracks", status: "LIVE", view: "competitive" },
  { id: "progress", name: "Progress Centre", detail: "Director focus, cycles, history, development goals", status: "LIVE", view: "progress" }
];

function renderSystemStrip() {
  const grid = document.querySelector("#system-status-grid");
  if (grid) {
    grid.innerHTML = SYSTEM_STATUS_ROWS.map((row, index) => `
      <article class="system-strip-card">
        <div class="product-pillar-top"><span class="product-pillar-number">0${index + 1}</span><span class="product-status status-live">${row.status}</span></div>
        <h3>${escapeHtml(row.name)}</h3><p>${escapeHtml(row.detail)}</p>
        <button class="text-link" type="button" data-view="${row.view}">Open ${escapeHtml(row.name.toLowerCase())} <span>→</span></button>
      </article>`).join("");
  }
  const lane = document.querySelector("#release-lane-copy");
  if (lane) {
    const staleCodex = countStaleRecords(CODEX_SEED, new Date().toISOString().slice(0, 10));
    lane.innerHTML = `<strong>${APP_VERSION} — Visual Remaster release.</strong> New: the app-wide visual reference pass — the coach hero band and the Training Focus card now render original SAGE artwork created for this project (dark-fantasy violet-blue compositions with recorded rights and provenance in docs/ASSET_SOURCES.json), the identity gradient is strictly violet to cyan with gold reserved for genuine rank/warning semantics, the quick actions join the violet-tinted target container, and the Forge Modules launchpad grid routes straight into the real workspaces. The page-contract journey now pins every sidebar destination (30 of them) for identity and a live affordance, the illustrative numbers from the reference screenshot (Gold IV, 68% win rate, 68W–32L, +2.3%, 72%) are test-banned from the product, and the 14px body typography is pinned so no card ever shrinks readability. Patch baseline: 11.01 (2026-11-18). Next declared phase: R5 residue (live tournament feeds), R6 desktop integrations (PresentMon, OBS capture) &amp; SFS 2.0. ${APP_BOUNDARY_LINE}`;
  }
}

const APP_VERSION = "16.0.0";
const APP_BOUNDARY_LINE = "Input-only replay data still means no positions, hitboxes, damage or intent claims anywhere in the app.";

// Runtime performance report (v9.1.0) — the same recorder navigate() and the
// boot path feed. Renders an explicit disabled state when the environment has
// no monotonic clock; the report itself carries the "never uploaded" note.
function renderPerfReportPanel() {
  const report = perfRecorder.getReport();
  if (!report.enabled) {
    return `<div class="setting-row"><div><strong>Recorder unavailable</strong><small>This environment exposes no monotonic clock (performance.now). Forge fails closed instead of guessing timings from wall-clock time.</small></div><span class="label label-muted">OFF</span></div>`;
  }
  const names = Object.keys(report.measures);
  if (!names.length) {
    return `<div class="setting-row"><div><strong>No samples yet</strong><small>Navigate between workspaces and return — view-render and boot spans appear here.</small></div><span class="label label-muted">EMPTY</span></div>`;
  }
  const rows = names.map((name) => {
    const measure = report.measures[name];
    const breach = measure.breaches !== undefined && measure.breaches > 0;
    return `<div class="setting-row"><div><strong>${escapeHtml(name)}</strong><small>${measure.count} sample${measure.count === 1 ? "" : "s"} · last ${measure.lastMs.toFixed(1)} ms · avg ${measure.avgMs.toFixed(1)} ms · max ${measure.maxMs.toFixed(1)} ms${measure.thresholdMs !== undefined ? ` · budget ${measure.thresholdMs} ms` : ""}</small></div><span class="label ${breach ? "label-orange" : "label-green"}">${breach ? `${measure.breaches} OVER BUDGET` : "WITHIN BUDGET"}</span></div>`;
  }).join("");
  return `${rows}<p class="settings-status">${escapeHtml(report.note)}</p>`;
}

function renderSettingsHub() {
  const container = document.querySelector("#settings-hub");
  if (!container) return;
  const rows = describeFeatureFlags(state.featureFlags);
  const forgeKeys = [];
  for (let i = 0; i < browserStorage?.length ?? 0; i += 1) {
    const key = browserStorage.key(i);
    if (typeof key === "string" && key.startsWith("forge.")) forgeKeys.push(key);
  }
  const bytes = forgeKeys.reduce((sum, key) => sum + (browserStorage.getItem(key)?.length ?? 0) * 2, 0);
  const analyst = resolveAnalystEnv({});
  container.innerHTML = `
    <div class="settings-hub-grid">
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">⚑</span><div><h3>Workspace flags</h3><p>Toggle optional surfaces — honesty boundaries are never flag-gated</p></div></div>
        ${rows.map((row) => `
          <div class="setting-row setting-row-control">
            <div><strong>${escapeHtml(row.label)}</strong><small>${escapeHtml(row.description)}</small></div>
            <label class="flag-toggle"><input type="checkbox" data-flag-key="${escapeHtml(row.key)}" ${row.enabled ? "checked" : ""} aria-label="${escapeHtml(row.label)}"><span class="flag-track"><span class="flag-knob"></span></span></label>
          </div>`).join("")}
      </article>
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">◍</span><div><h3>Local data</h3><p>Everything lives in this browser profile</p></div></div>
        <div class="setting-row"><div><strong>Stored workspace keys</strong><small>${forgeKeys.length} forge.* store(s), ≈ ${(bytes / 1024).toFixed(1)} KiB. Replay and video file bytes are never stored.</small></div><span class="label label-green">LOCAL</span></div>
        <div class="setting-row setting-row-control"><div><strong>Export workspace data</strong><small>Downloads a JSON bundle of every forge.* store for backup or moving devices.</small></div><button class="button button-quiet" type="button" id="settings-export">Export JSON</button></div>
        <div class="setting-row setting-row-control"><div><strong>Clear local workspace</strong><small>Removes every forge.* store after confirmation. This cannot be undone.</small></div><button class="button button-danger" type="button" id="settings-clear">Clear…</button></div>
        <p id="settings-data-status" class="settings-status" role="status"></p>
      </article>
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">⌁</span><div><h3>Analyst bridge</h3><p>Optional, evidence-validated, off by default</p></div></div>
        <div class="setting-row"><div><strong>AI modules (chat, analyst, debrief)</strong><small>The dashboard AI dock talks to THIS page's origin: serve Forge with the local server (npm run dev) and install the z-ai SDK next to it, or provide FORGE_AI_API_KEY to the desktop build. The rule-based coach never needs a provider.</small></div><span class="label label-muted">SERVER-SIDE</span></div>
        <div class="setting-row"><div><strong>Key-based endpoint</strong><small>${analyst.configured ? "A FORGE_AI_API_KEY was provided to this build." : "No key is configured in this build. The rule-based coach works without one."}</small></div><span class="label ${analyst.configured ? "label-green" : "label-muted"}">${analyst.configured ? "CONFIGURED" : "OFF"}</span></div>
        <div class="setting-row"><div><strong>Response handling</strong><small>Analyst and debrief output that fails contract or evidence validation is discarded without display; chat replies are labelled as interpretation and never saved.</small></div><span class="label label-muted">FAIL-CLOSED</span></div>
      </article>
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">✦</span><div><h3>Accessibility presets</h3><p>Applied instantly, stored locally — REC-005 / PROD-009</p></div></div>
        <div class="pref-row"><div><strong>Reduced motion</strong><small>Minimises animation and transition movement across the whole app.</small></div><select data-pref-select="reducedMotion" aria-label="Reduced motion preference"><option value="off">Standard motion</option><option value="on">Reduced motion</option></select></div>
        <div class="pref-row"><div><strong>High contrast</strong><small>Raises text and border contrast on every panel.</small></div><select data-pref-select="highContrast" aria-label="High contrast preference"><option value="off">Standard contrast</option><option value="on">High contrast</option></select></div>
        <div class="pref-row"><div><strong>Interface density</strong><small>Compact tightens paddings and gaps for smaller screens.</small></div><select data-pref-select="density" aria-label="Interface density preference"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></div>
      </article>
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">▦</span><div><h3>Dashboard layout (v11.0.0)</h3><p>Reorder the dashboard's placement bands — presentation only, stored locally</p></div></div>
        <div id="settings-placement-rows"></div>
        <div class="setting-row setting-row-control"><div><strong>Reset placement order</strong><small>Returns the dashboard to the shipped v11.0.0 band order.</small></div><button class="button button-quiet" type="button" id="settings-placements-reset">Reset order</button></div>
        <p id="settings-placements-status" class="settings-status" role="status"></p>
      </article>
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">❖</span><div><h3>Sidebar &amp; navigation (v14.0.0)</h3><p>The six-pillar sidebar — collapse behavior, stored locally</p></div></div>
        <div class="setting-row"><div><strong>Six pillars</strong><small>Command Centre · Training Dojo · Weapon &amp; Legend Lab · Match &amp; Replay Lab · Pro Study &amp; Tournaments · Adaptive Coach &amp; Performance — 29 workspaces, every one a real destination. The pillar owning the active workspace always re-expands itself; collapsed pillars persist across restarts in <code>forge.sidebar.pillars.v1</code>.</small></div><span class="label label-cyan">6 PILLARS</span></div>
        <div class="setting-row setting-row-control"><div><strong>Expand all pillars</strong><small>Opens every group — the full workspace map at a glance.</small></div><button class="button button-quiet" type="button" id="settings-pillars-expand">Expand all</button></div>
        <div class="setting-row setting-row-control"><div><strong>Collapse all pillars</strong><small>Reduces the rail to the six pillar heads; the active view's pillar re-opens on navigation.</small></div><button class="button button-quiet" type="button" id="settings-pillars-collapse">Collapse all</button></div>
        <div class="setting-row setting-row-control"><div><strong>Reset pillar collapse state</strong><small>Returns every pillar to the shipped expanded default.</small></div><button class="button button-quiet" type="button" id="settings-pillars-reset">Reset</button></div>
        <p id="settings-pillars-status" class="settings-status" role="status"></p>
      </article>
      <article class="panel settings-panel">
        <div class="settings-heading"><span class="settings-icon">⏱</span><div><h3>Runtime performance (v9.1.0)</h3><p>Client-side timings of this session — never uploaded</p></div></div>
        ${renderPerfReportPanel()}
      </article>
      <article class="panel settings-panel">
        <div id="forgecore-panel" aria-live="polite"></div>
      </article>
      <article class="panel settings-panel">
        <div id="filehub-panel" aria-live="polite"></div>
      </article>
      <article class="panel settings-panel">
        <div id="media-inspector-panel" aria-live="polite"></div>
      </article>
      <article class="panel settings-panel">
        <div id="forgescript-panel" aria-live="polite"></div>
      </article>
    </div>`;
  container.querySelectorAll("[data-flag-key]").forEach((input) => input.addEventListener("change", () => {
    state.featureFlags = setFeatureFlag(state.featureFlags, input.dataset.flagKey, input.checked);
    saveFeatureFlags(state.featureFlags, browserStorage);
    renderSettingsHub();
    renderNotices();
  }));
  const currentPrefs = loadPreferences(browserStorage);
  container.querySelectorAll("[data-pref-select]").forEach((select) => {
    const key = select.dataset.prefSelect;
    select.value = currentPrefs[key] ?? "off";
    select.addEventListener("change", () => {
      const next = savePreferences(browserStorage, { ...loadPreferences(browserStorage), [key]: select.value });
      applyPreferences(document.documentElement, next);
      renderSettingsHub();
    });
  });
  const placementRowsHost = container.querySelector("#settings-placement-rows");
  if (placementRowsHost) {
    renderDashboardPlacementRows(placementRowsHost, dashboardPlacementOrder);
    container.querySelector("#settings-placements-reset")?.addEventListener("click", () => {
      dashboardPlacementOrder = resetPlacements(browserStorage);
      applyDashboardPlacements();
      renderSettingsHub();
      const status = container.querySelector("#settings-placements-status");
      if (status) status.textContent = "Placement order reset to the shipped v11.0.0 layout.";
    });
  }
  // v14 six-pillar sidebar controls — the same engine the rail itself uses.
  container.querySelector("#settings-pillars-expand")?.addEventListener("click", () => {
    pillarCollapse = {};
    savePillarCollapse(pillarCollapse);
    applyPillarCollapse();
    const status = container.querySelector("#settings-pillars-status");
    if (status) status.textContent = "All six pillars expanded.";
  });
  container.querySelector("#settings-pillars-collapse")?.addEventListener("click", () => {
    pillarCollapse = Object.fromEntries(NAV_PILLARS.map((pillar) => [pillar.key, true]));
    savePillarCollapse(pillarCollapse);
    applyPillarCollapse();
    const status = container.querySelector("#settings-pillars-status");
    if (status) status.textContent = "All pillars collapsed — navigating re-opens the active pillar.";
  });
  container.querySelector("#settings-pillars-reset")?.addEventListener("click", () => {
    try { browserStorage?.removeItem(SIDEBAR_PILLARS_STORAGE_KEY); } catch { /* storage unavailable */ }
    pillarCollapse = loadPillarCollapse();
    applyPillarCollapse();
    const status = container.querySelector("#settings-pillars-status");
    if (status) status.textContent = "Pillar collapse state reset to the shipped default.";
  });
  renderForgeCorePanel();
  renderFileHubPanel();
  renderMediaInspectorPanel();
  renderForgeScriptPanel();
  container.querySelector("#settings-export")?.addEventListener("click", () => {
    const status = container.querySelector("#settings-data-status");
    try {
      const bundle = {};
      for (const key of forgeKeys) bundle[key] = JSON.parse(browserStorage.getItem(key) ?? "null");
      downloadJsonFile(`forge-workspace-export-${new Date().toISOString().slice(0, 10)}.json`, { schema: "forge.workspace-export.v1", exportedAt: new Date().toISOString(), version: APP_VERSION, stores: bundle });
      status.textContent = "Workspace export prepared — check your downloads.";
    } catch (error) { status.textContent = `Export failed: ${error.message}`; }
  });
  container.querySelector("#settings-clear")?.addEventListener("click", () => {
    const status = container.querySelector("#settings-data-status");
    const confirmed = window.confirm("Delete every forge.* store saved in this browser? Exported backups are not affected.");
    if (!confirmed) { status.textContent = "Clear cancelled — nothing was removed."; return; }
    const keys = [];
    for (let i = 0; i < browserStorage?.length ?? 0; i += 1) {
      const key = browserStorage.key(i);
      if (typeof key === "string" && key.startsWith("forge.")) keys.push(key);
    }
    keys.forEach((key) => browserStorage.removeItem(key));
    status.textContent = `Removed ${keys.length} store(s). Reloading a clean workspace…`;
    setTimeout(() => window.location.reload(), 900);
  });
}

function getTechniqueSeedEntries() {
  if (!state.techniqueSeedEntries) {
    state.techniqueSeedEntries = TECHNIQUE_SEEDS
      .map((seed) => validateTechniqueEntry({ ...seed, origin: "seed" }))
      .filter((result) => result.ok)
      .map((result) => result.entry);
  }
  return state.techniqueSeedEntries;
}

function allTechniqueEntries() {
  return [...getTechniqueSeedEntries(), ...state.techniqueEntries];
}

function renderTechniqueLibrary() {
  const container = document.querySelector("#technique-library");
  if (!container || !isFlagEnabled(state.featureFlags, "studio.techniqueLibrary")) return;
  const library = allTechniqueEntries();
  const visible = filterTechniques(searchTechniques(library, state.techniqueQuery), { category: state.techniqueCategory });
  const userCount = state.techniqueEntries.length;
  container.innerHTML = `
    <div class="panel-heading"><div><div class="eyebrow">TECHNIQUE LIBRARY · PRO-005</div><h3>Sourced techniques & practice routes</h3></div><span class="label label-muted">${library.length} ENTRIES · ${userCount} YOURS</span></div>
    <p class="library-intro">Every entry stays qualitative and sourced — frame counts, damage numbers and combo-truth claims are not recorded here (the Codex evidence bar governs that). Seed entries carry their source; anything you add is labelled a hypothesis unless you cite a source.</p>
    <div class="library-controls">
      <input id="technique-search" type="search" placeholder="Search techniques, tags, categories…" value="${escapeHtml(state.techniqueQuery)}" aria-label="Search technique library">
      <select id="technique-category" aria-label="Filter by category">${["All", ...TECHNIQUE_CATEGORIES].map((category) => `<option value="${escapeHtml(category)}" ${category === state.techniqueCategory ? "selected" : ""}>${escapeHtml(category)}</option>`).join("")}</select>
      <button class="button button-quiet" type="button" id="technique-add-toggle">${state.techniqueFormVisible ? "Close add form" : "Add your own technique"}</button>
      <button class="button button-quiet" type="button" id="technique-export">Export JSON</button>
    </div>
    <form id="technique-add-form" class="technique-add-form" ${state.techniqueFormVisible ? "" : "hidden"}>
      <div class="technique-form-grid">
        <label>Name<input name="name" required maxlength="120" placeholder="e.g. My delayed-aerial read"></label>
        <label>Category<select name="category">${TECHNIQUE_CATEGORIES.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join("")}</select></label>
        <label>Practice environment<select name="practiceEnvironment"><option>Native training companion</option><option>Movement sandbox</option><option>Scenario lab</option></select></label>
        <label>Source kind<select name="sourceKind"><option>User-authored (hypothesis)</option><option>Official patch notes</option><option>Official Brawlhalla API</option><option>Community-maintained wiki</option></select></label>
        <label>Source title (required for sourced entries)<input name="sourceTitle" maxlength="160" placeholder="e.g. Brawlhalla Wiki — Movement"></label>
        <label>Source URL<input name="sourceUrl" type="url" maxlength="300" placeholder="https://…"></label>
      </div>
      <label>Summary (qualitative — numbers are rejected)<textarea name="summary" rows="3" required maxlength="700" placeholder="What is the technique, why does it matter, and what stays unknown?"></textarea></label>
      <label>Practice hint<input name="practiceHint" maxlength="300" placeholder="How to train it in Forge"></label>
      <div class="technique-form-actions"><button class="button button-primary" type="submit">Save technique</button><span id="technique-form-status" class="settings-status" role="status"></span></div>
    </form>
    <div class="technique-grid">${visible.map((entry) => `
      <article class="technique-card ${entry.origin === "user" ? "is-user" : ""}">
        <div class="technique-top"><span class="technique-category">${escapeHtml(entry.category)}</span>${entry.origin === "user" ? '<span class="label label-muted">HYPOTHESIS-ELIGIBLE</span>' : ""}</div>
        <h4>${escapeHtml(entry.name)}</h4>
        <p>${escapeHtml(entry.summary)}</p>
        ${entry.practiceHint ? `<p class="technique-hint"><strong>Practice:</strong> ${escapeHtml(entry.practiceHint)} <em>(${escapeHtml(entry.practiceEnvironment)})</em></p>` : ""}
        <div class="technique-source"><small>${escapeHtml(entry.source.kind)}${entry.source.title ? ` · ${escapeHtml(entry.source.title)}` : ""}${entry.source.checked ? ` · checked ${escapeHtml(entry.source.checked)}` : ""}</small>${entry.source.url ? `<a href="${escapeHtml(entry.source.url)}" target="_blank" rel="noopener noreferrer">Open source ↗</a>` : ""}</div>
        ${entry.tags?.length ? `<div class="kb-tags">${entry.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}
      </article>`).join("") || `<div class="dashboard-empty"><strong>No techniques match.</strong><span>Adjust the search or category filter.</span></div>`}
    </div>`;
  container.querySelector("#technique-search")?.addEventListener("input", (event) => {
    state.techniqueQuery = event.target.value;
    renderTechniqueLibrary();
    const search = container.querySelector("#technique-search");
    search?.focus();
  });
  container.querySelector("#technique-category")?.addEventListener("change", (event) => {
    state.techniqueCategory = event.target.value;
    renderTechniqueLibrary();
  });
  container.querySelector("#technique-add-toggle")?.addEventListener("click", () => {
    state.techniqueFormVisible = !state.techniqueFormVisible;
    renderTechniqueLibrary();
  });
  container.querySelector("#technique-export")?.addEventListener("click", () => {
    downloadJsonFile(`forge-technique-library-${new Date().toISOString().slice(0, 10)}.json`, { schema: "forge.technique-library.v1", entries: allTechniqueEntries() });
  });
  container.querySelector("#technique-add-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = container.querySelector("#technique-form-status");
    const form = new FormData(event.currentTarget);
    const result = validateTechniqueEntry({
      name: form.get("name"),
      category: form.get("category"),
      summary: form.get("summary"),
      practiceEnvironment: form.get("practiceEnvironment"),
      practiceHint: form.get("practiceHint"),
      source: { kind: form.get("sourceKind"), title: form.get("sourceTitle"), url: form.get("sourceUrl") },
      origin: "user",
    });
    if (!result.ok) {
      status.textContent = result.errors.join(" ");
      return;
    }
    state.techniqueEntries = [...state.techniqueEntries, result.entry].slice(-400);
    saveTechniqueEntries(state.techniqueEntries, browserStorage);
    enqueueCodexChange(createChangeEntry({ kind: "entry-added", targetId: result.entry.id, note: "User-authored technique library entry.", source: "technique-library" }));
    state.techniqueFormVisible = false;
    renderTechniqueLibrary();
  });
}

function renderMovementProgrammes() {
  const container = document.querySelector("#movement-programmes");
  if (!container) return;
  const activeId = state.movementProgrammeState.enrolledProgrammeId;
  container.innerHTML = `
    <div class="panel-heading"><div><div class="eyebrow">GUIDED PROGRAMMES · MOVE-011 / MOVE-013</div><h3>Movement programmes</h3></div><span class="label label-muted">FORGE PRACTICE CONSTRUCTS</span></div>
    <p class="library-intro">Ordered paths through the deterministic simulator challenges with honest self-review checkpoints. Completing a session requires confirming every checkpoint — the simulator measures movement only; anti-passive and edgeguard habits are reviewed by you, not inferred.</p>
    <div class="programme-grid">${MOVEMENT_PROGRAMMES.map((programme) => {
      const progress = getProgrammeProgress(state.movementProgrammeState, programme.id);
      const enrolled = progress.enrolled;
      return `<article class="programme-card ${enrolled ? "is-active" : ""}">
        <div class="programme-top"><div><span class="programme-concept">${escapeHtml(programme.conceptId)}</span><h4>${escapeHtml(programme.name)}</h4><small>${escapeHtml(programme.focus)}</small></div>
          ${progress.complete ? '<span class="label label-green">COMPLETED</span>' : enrolled ? `<span class="label label-orange">${progress.done}/${progress.total}</span>` : `<button class="button button-quiet" type="button" data-programme-enrol="${escapeHtml(programme.id)}">Start programme</button>`}
        </div>
        <p>${escapeHtml(programme.description)}</p>
        <p class="programme-boundary">${escapeHtml(programme.boundary)}</p>
        <ol class="programme-sessions">${programme.sessions.map((sessionDef) => {
          const done = state.movementProgrammeState.completedSessions.includes(sessionDef.id);
          const currentIndex = programme.sessions.findIndex((item) => !state.movementProgrammeState.completedSessions.includes(item.id));
          const current = enrolled && !done && sessionDef.id === programme.sessions[currentIndex]?.id;
          return `<li class="programme-session ${done ? "is-done" : ""} ${current ? "is-current" : ""}">
            <div class="programme-session-head"><strong>${escapeHtml(sessionDef.title)}</strong>${done ? '<span class="label label-green">DONE</span>' : current ? '<span class="label label-muted">CURRENT</span>' : ""}</div>
            <p>${escapeHtml(sessionDef.objective)}</p>
            <div class="programme-session-actions"><button class="text-link" type="button" data-programme-challenge="${escapeHtml(sessionDef.challengeId)}">Open ${escapeHtml(sessionDef.challengeId.replace(/-/g, " "))} <span>→</span></button></div>
            ${current ? `<div class="programme-checks">${sessionDef.checks.map((check) => `
              <label class="programme-check"><input type="checkbox" data-programme-check="${escapeHtml(sessionDef.id)}" data-check-text="${escapeHtml(check)}"><span>${escapeHtml(check)}</span></label>`).join("")}
              <input class="programme-note" type="text" maxlength="400" placeholder="Optional note for your review…" data-programme-note="${escapeHtml(sessionDef.id)}">
              <button class="button button-quiet" type="button" data-programme-complete="${escapeHtml(sessionDef.id)}">Mark session done</button>
              <span class="settings-status programme-status" data-programme-status="${escapeHtml(sessionDef.id)}" role="status"></span>
            </div>` : ""}
          </li>`;
        }).join("")}</ol>
      </article>`;
    }).join("")}
    </div>`;
  container.querySelectorAll("[data-programme-enrol]").forEach((button) => button.addEventListener("click", () => {
    state.movementProgrammeState = enrolProgramme(state.movementProgrammeState, button.dataset.programmeEnrol);
    saveMovementProgrammeState(state.movementProgrammeState, browserStorage);
    renderMovementProgrammes();
  }));
  container.querySelectorAll("[data-programme-challenge]").forEach((button) => button.addEventListener("click", () => {
    const select = document.querySelector("#movement-challenge-select");
    if (select) {
      select.value = button.dataset.programmeChallenge;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    document.querySelector("#movement-sim-canvas")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }));
  container.querySelectorAll("[data-programme-complete]").forEach((button) => button.addEventListener("click", () => {
    const sessionId = button.dataset.programmeComplete;
    const checks = [...container.querySelectorAll(`input[data-programme-check="${sessionId}"]`)];
    const notes = { note: container.querySelector(`[data-programme-note="${sessionId}"]`)?.value ?? "" };
    for (const check of checks) notes[check.dataset.checkText] = check.checked;
    const result = completeProgrammeSession(state.movementProgrammeState, state.movementProgrammeState.enrolledProgrammeId, sessionId, notes);
    const status = container.querySelector(`[data-programme-status="${sessionId}"]`);
    if (status) status.textContent = result.error ?? "Session recorded locally.";
    if (!result.error) {
      state.movementProgrammeState = result.state;
      saveMovementProgrammeState(state.movementProgrammeState, browserStorage);
      renderMovementProgrammes();
    }
  }));
}

function developmentFocusOptions(selected = "") {
  return DEVELOPMENT_FOCUS_AREAS.map((area) => `<option value="${escapeHtml(area.id)}" ${area.id === selected ? "selected" : ""}>${escapeHtml(area.label)}</option>`).join("");
}

function renderPlayerDevelopment() {
  const root = document.querySelector("#player-development-journal");
  if (!root) return;
  const store = state.playerDevelopmentStore;
  const summary = getPlayerDevelopmentSummary(store);
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
  setText("#development-total-sessions", String(summary.totalSessions));
  setText("#development-total-minutes", String(summary.totalMinutes));
  setText("#development-weekly-sessions", `${summary.weeklySessions} this week · ${summary.weeklyMinutes} min`);
  setText("#development-break-count", String(summary.breakCount));
  setText("#development-focus-change", summary.averageFocusChange === null ? "—" : `${summary.averageFocusChange > 0 ? "+" : ""}${summary.averageFocusChange.toFixed(1)}`);
  setText("#development-active-goals", String(summary.activeGoals));

  const goalSelect = root.querySelector("#development-session-goal");
  if (goalSelect) {
    const prior = goalSelect.value;
    const activeGoals = store.goals.filter((goal) => goal.status === "active");
    goalSelect.innerHTML = `<option value="">No linked goal</option>${activeGoals.map((goal) => `<option value="${escapeHtml(goal.id)}">${escapeHtml(goal.title)} · ${goal.completedSessions}/${goal.targetSessions}</option>`).join("")}`;
    if (activeGoals.some((goal) => goal.id === prior)) goalSelect.value = prior;
  }

  const assignmentSelect = root.querySelector("#development-session-assignment");
  if (assignmentSelect) {
    const prior = assignmentSelect.value;
    const assignments = state.academyStore.assignments;
    assignmentSelect.innerHTML = `<option value="">No linked assignment</option>${assignments.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${item.status}</option>`).join("")}`;
    if (assignments.some((item) => item.id === prior)) assignmentSelect.value = prior;
  }
  const cycleSelect = root.querySelector("#development-session-cycle");
  if (cycleSelect) {
    const prior = cycleSelect.value;
    cycleSelect.innerHTML = `<option value="">No linked cycle</option>${[...state.practiceCycleStore.cycles].slice().reverse().map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${item.status}</option>`).join("")}`;
    if (state.practiceCycleStore.cycles.some((item) => item.id === prior)) cycleSelect.value = prior;
  }
  const goalList = root.querySelector("#development-goal-list");
  if (goalList) {
    goalList.innerHTML = store.goals.length ? store.goals.map((goal) => {
      const percent = Math.min(100, Math.round(goal.completedSessions / goal.targetSessions * 100));
      const status = goal.status === "completed" ? "COMPLETED" : goal.status.toUpperCase();
      return `<article class="development-goal-card">
        <div class="development-goal-top"><div><span>${escapeHtml(getDevelopmentFocusLabel(goal.focusArea))}</span><strong>${escapeHtml(goal.title)}</strong></div><span class="label ${goal.status === "completed" ? "label-green" : "label-muted"}">${status}</span></div>
        <div class="development-goal-progress"><span style="width:${percent}%"></span></div>
        <div class="development-goal-foot"><small>${goal.completedSessions} of ${goal.targetSessions} sessions${goal.academyAssignmentId ? " · Academy linked" : ""}${goal.practiceCycleIds?.length ? ` · ${goal.practiceCycleIds.length} cycle(s)` : ""}</small><div>
          ${goal.status !== "completed" ? `<button type="button" class="text-link" data-development-goal-action="${goal.status === "paused" ? "resume" : "pause"}" data-goal-id="${escapeHtml(goal.id)}">${goal.status === "paused" ? "Resume" : "Pause"}</button>` : ""}
          <button type="button" class="text-link danger-link" data-development-goal-action="delete" data-goal-id="${escapeHtml(goal.id)}">Remove</button>
        </div></div>
      </article>`;
    }).join("") : `<div class="development-empty">No personal goals yet. Create one around a learning routine, consistency, reflection or preparation.</div>`;
  }

  const entryList = root.querySelector("#development-entry-list");
  if (entryList) {
    const entries = store.entries.slice(0, 12);
    entryList.innerHTML = entries.length ? entries.map((entry) => {
      const linkedGoal = store.goals.find((goal) => goal.id === entry.goalId);
      const focusChange = entry.afterFocus - entry.beforeFocus;
      const focusText = `${entry.beforeFocus}/5 → ${entry.afterFocus}/5${focusChange > 0 ? ` (+${focusChange})` : focusChange < 0 ? ` (${focusChange})` : " (no change)"}`;
      return `<article class="development-entry-card">
        <div class="development-entry-top"><div><span>${escapeHtml(getDevelopmentSessionLabel(entry.sessionType))} · ${escapeHtml(getDevelopmentFocusLabel(entry.focusArea))}</span><strong>${escapeHtml(entry.intention || "Session reflection")}</strong></div><time>${escapeHtml(formatDate(entry.createdAt))}</time></div>
        <div class="development-entry-metrics"><span>${entry.actualMinutes} min</span><span>Focus ${focusText}</span><span>${entry.breakTaken ? "Break taken" : "No break recorded"}</span>${linkedGoal ? `<span>Goal: ${escapeHtml(linkedGoal.title)}</span>` : ""}${entry.academyAssignmentId ? `<span>Academy linked</span>` : ""}${entry.practiceCycleId ? `<span>Cycle linked</span>` : ""}${entry.sourceReportIds?.length ? `<span>${entry.sourceReportIds.length} report reference(s)</span>` : ""}</div>
        ${entry.reflection ? `<p>${escapeHtml(entry.reflection)}</p>` : ""}
        ${entry.nextStep ? `<small class="development-next-step">Next: ${escapeHtml(entry.nextStep)}</small>` : ""}
        <div class="development-entry-actions"><button type="button" class="text-link danger-link" data-development-entry-delete="${escapeHtml(entry.id)}">Delete entry</button></div>
      </article>`;
    }).join("") : `<div class="development-empty">Your first session reflection will appear here. Entries are private and saved locally.</div>`;
  }
}

function setupPlayerDevelopmentJournal() {
  const root = document.querySelector("#player-development-journal");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";

  const sessionType = root.querySelector("#development-session-type");
  const focusArea = root.querySelector("#development-focus-area");
  const goalFocus = root.querySelector("#development-goal-focus");
  if (sessionType) sessionType.innerHTML = DEVELOPMENT_SESSION_TYPES.map((item) => `<option value="${item.id}">${escapeHtml(item.label)}</option>`).join("");
  if (focusArea) focusArea.innerHTML = developmentFocusOptions();
  if (goalFocus) goalFocus.innerHTML = developmentFocusOptions();
  const journalAssignment = root.querySelector("#development-session-assignment");
  const journalGoal = root.querySelector("#development-session-goal");
  const journalCycle = root.querySelector("#development-session-cycle");
  journalAssignment?.addEventListener("change", () => {
    const assignment = state.academyStore.assignments.find((item) => item.id === journalAssignment.value);
    if (assignment?.developmentGoalId && [...journalGoal.options].some((option) => option.value === assignment.developmentGoalId)) journalGoal.value = assignment.developmentGoalId;
  });
  journalCycle?.addEventListener("change", () => {
    const cycle = state.practiceCycleStore.cycles.find((item) => item.id === journalCycle.value);
    if (!cycle) return;
    if (cycle.academyAssignmentId && [...journalAssignment.options].some((option) => option.value === cycle.academyAssignmentId)) journalAssignment.value = cycle.academyAssignmentId;
    if (cycle.developmentGoalId && [...journalGoal.options].some((option) => option.value === cycle.developmentGoalId)) journalGoal.value = cycle.developmentGoalId;
  });

  root.querySelector("#development-session-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#development-session-status");
    try {
      const goalId = root.querySelector("#development-session-goal").value || null;
      const requestedAssignmentId = root.querySelector("#development-session-assignment").value || null;
      const practiceCycleId = root.querySelector("#development-session-cycle").value || null;
      const linkedCycle = state.practiceCycleStore.cycles.find((item) => item.id === practiceCycleId);
      const linkedGoal = state.playerDevelopmentStore.goals.find((item) => item.id === goalId);
      const linkedAssignmentId = requestedAssignmentId || linkedCycle?.academyAssignmentId || linkedGoal?.academyAssignmentId || null;
      if (linkedGoal?.academyAssignmentId && linkedAssignmentId && linkedGoal.academyAssignmentId !== linkedAssignmentId) {
        throw new Error("The selected personal goal belongs to a different Academy assignment.");
      }
      if (linkedCycle?.academyAssignmentId && linkedAssignmentId && linkedCycle.academyAssignmentId !== linkedAssignmentId) {
        throw new Error("The selected practice cycle belongs to a different Academy assignment.");
      }
      const linkedAssignment = state.academyStore.assignments.find((item) => item.id === linkedAssignmentId);
      const sourceReportIds = [...new Set([...(linkedAssignment?.sourceReportIds ?? []), ...(linkedCycle?.sourceReportIds ?? []), ...(linkedGoal?.sourceReportIds ?? [])])];
      state.playerDevelopmentStore = recordDevelopmentSession(state.playerDevelopmentStore, {
        sessionType: sessionType.value,
        focusArea: focusArea.value,
        plannedMinutes: Number(root.querySelector("#development-planned-minutes").value),
        actualMinutes: Number(root.querySelector("#development-actual-minutes").value),
        beforeFocus: Number(root.querySelector("#development-before-focus").value),
        afterFocus: Number(root.querySelector("#development-after-focus").value),
        breakTaken: root.querySelector("#development-break-taken").checked,
        intention: root.querySelector("#development-intention").value,
        reflection: root.querySelector("#development-reflection").value,
        nextStep: root.querySelector("#development-next-step").value,
        goalId, academyAssignmentId: linkedAssignmentId, practiceCycleId, sourceReportIds
      });
      const savedEntry = state.playerDevelopmentStore.entries[0];
      if (goalId) state.playerDevelopmentStore = linkDevelopmentGoal(state.playerDevelopmentStore, goalId, {
        academyAssignmentId: linkedAssignmentId, practiceCycleIds: practiceCycleId ? [practiceCycleId] : [], sourceReportIds
      });
      if (linkedAssignmentId) {
        state.academyStore = linkAcademyAssignment(state.academyStore, linkedAssignmentId, { sourceEntryIds: [savedEntry.id], sourceReportIds });
        persistAcademyState();
      }
      if (practiceCycleId) {
        state.practiceCycleStore = linkPracticeCycleEntry(state.practiceCycleStore, practiceCycleId, savedEntry.id);
        persistPracticeCycles();
      }
      persistPlayerDevelopment();
      event.currentTarget.reset();
      root.querySelector("#development-planned-minutes").value = "20";
      root.querySelector("#development-actual-minutes").value = "20";
      status.textContent = "Session reflection saved on this device.";
      renderPlayerDevelopment();
      renderProgressPage();
    } catch (error) {
      status.textContent = error.message || "Could not save this session.";
    }
  });

  root.querySelector("#development-goal-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#development-goal-status");
    try {
      state.playerDevelopmentStore = createDevelopmentGoal(state.playerDevelopmentStore, {
        title: root.querySelector("#development-goal-title").value,
        focusArea: goalFocus.value,
        targetSessions: Number(root.querySelector("#development-goal-target").value)
      });
      persistPlayerDevelopment();
      event.currentTarget.reset();
      root.querySelector("#development-goal-target").value = "3";
      status.textContent = "Personal goal saved. Link it to future reflections to track completed sessions.";
      renderPlayerDevelopment();
    } catch (error) {
      status.textContent = error.message || "Could not save this goal.";
    }
  });

  root.querySelector("#development-goal-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-development-goal-action]");
    if (!button) return;
    try {
      const id = button.dataset.goalId;
      const action = button.dataset.developmentGoalAction;
      state.playerDevelopmentStore = action === "delete"
        ? deleteDevelopmentGoal(state.playerDevelopmentStore, id)
        : setDevelopmentGoalStatus(state.playerDevelopmentStore, id, action === "pause" ? "paused" : "active");
      persistPlayerDevelopment();
      renderPlayerDevelopment();
    } catch (error) {
      root.querySelector("#development-goal-status").textContent = error.message;
    }
  });

  root.querySelector("#development-entry-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-development-entry-delete]");
    if (!button) return;
    state.playerDevelopmentStore = deleteDevelopmentSession(state.playerDevelopmentStore, button.dataset.developmentEntryDelete);
    persistPlayerDevelopment();
    renderPlayerDevelopment();
  });

  root.querySelector("#development-export").addEventListener("click", () => {
    const backup = createPlayerDevelopmentBackup(state.playerDevelopmentStore);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `forge-player-development-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    root.querySelector("#development-session-status").textContent = "Player Development backup exported.";
  });

  root.querySelector("#development-import").addEventListener("click", () => root.querySelector("#development-import-file").click());
  root.querySelector("#development-import-file").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    const status = root.querySelector("#development-import-status");
    if (!file) return;
    status.textContent = "Checking backup…";
    try {
      if (file.size > 2_000_000) throw new Error("Player Development backup exceeds the 2 MB import limit.");
      const payload = JSON.parse(await file.text());
      const preview = previewPlayerDevelopmentImport(state.playerDevelopmentStore, payload);
      if (preview.conflicts.length) throw new Error(`${preview.conflicts.length} conflicting record ID(s) were found. Nothing was imported.`);
      if (!preview.additionCount) {
        status.textContent = `No new records to import. ${preview.duplicateCount} identical record(s) already exist.`;
        return;
      }
      const confirmed = window.confirm(`Import ${preview.entries.additions.length} new journal entry/entries and ${preview.goals.additions.length} new goal(s)? Existing records and matching goal definitions will be kept. ${preview.duplicateCount} existing/matching record(s) will be retained.`);
      if (!confirmed) {
        status.textContent = "Import cancelled. No records were changed.";
        return;
      }
      const merged = mergePlayerDevelopmentImport(state.playerDevelopmentStore, preview);
      if (!savePlayerDevelopmentState(browserStorage, merged)) throw new Error("Browser storage is unavailable. The import was not saved.");
      state.playerDevelopmentStore = merged;
      status.textContent = `Imported ${preview.entries.additions.length} entry/entries and ${preview.goals.additions.length} goal(s). ${preview.duplicateCount} existing/matching record(s) retained.`;
      renderPlayerDevelopment();
      renderProgressPage();
    } catch (error) {
      status.textContent = error.message || "Could not import this journal backup.";
    } finally {
      event.target.value = "";
    }
  });
}

function renderProgressPage() {
  const summary = summarizeProgress(progressStore);
  const graded = document.querySelector("#progress-graded");
  if (!graded) return;
  graded.textContent = String(summary.gradeCount);
  document.querySelector("#progress-score").textContent = summary.averageScore === null ? "—" : String(summary.averageScore);
  document.querySelector("#progress-drills").textContent = String(summary.drillCompletions);
  document.querySelector("#progress-latest").textContent = summary.mostRecentGrade
    ? `${summary.mostRecentGrade.grade} · ${summary.mostRecentGrade.score}` : "—";
  document.querySelector("#progress-minutes").textContent = String(summary.totalMinutes);
  document.querySelector("#progress-days").textContent = String(summary.activeDays);
  document.querySelector("#progress-streak").textContent = String(summary.currentStreak);
  document.querySelector("#progress-weekly-minutes").textContent = String(summary.weeklyMinutes);
  const programSessionsNode = document.querySelector("#progress-program-sessions");
  const programMinutesNode = document.querySelector("#progress-program-minutes");
  if (programSessionsNode) programSessionsNode.textContent = String(summary.programSessionCount);
  if (programMinutesNode) programMinutesNode.textContent = String(summary.programMinutes);
  const academySummary = getAcademySummary(state.academyStore);
  const academyCountNode = document.querySelector("#progress-academy-assessments");
  const academyAverageNode = document.querySelector("#progress-academy-average");
  if (academyCountNode) academyCountNode.textContent = String(academySummary.assessments);
  if (academyAverageNode) academyAverageNode.textContent = academySummary.averageAssessmentScore === null ? "—" : `${academySummary.averageAssessmentScore}%`;
  // v14.0.0 Road to Chosen strip — the defined measures only: exited gates / 6
  // and completed course chapters / 16 (never a percentage of either alone).
  const journeyNode = document.querySelector("#progress-journey-gates");
  if (journeyNode) {
    const journey = journeySummary(loadJourneyState());
    journeyNode.textContent = `${journey.exitedCount} / ${journey.total}`;
    journeyNode.title = journey.complete ? "Journey complete — all six gates exited with recorded evidence" : journey.started && journey.activeGate ? `Current gate: ${journey.activeGate.title}` : "The journey has not been started yet — Training Lab → Road to Chosen";
  }
  const courseNode = document.querySelector("#progress-course-chapters");
  if (courseNode) {
    const course = courseSummary(loadJourneyState());
    courseNode.textContent = `${course.completedChapters} / ${course.totalChapters}`;
    courseNode.title = course.nextChapter ? `Next chapter: ${course.nextChapter.title}` : course.started ? "All chapters complete — the transfer review remains open" : "The course has not been started yet — Training Lab → Road to Chosen";
  }
  const recommendation = recommendNextDrill(progressStore);
  document.querySelector("#practice-next-title").textContent = recommendation.drill.title;
  document.querySelector("#practice-next-reason").textContent = recommendation.reason;
  const activity = [
    ...progressStore.grades.map((item) => ({ kind: "scenario", at: item.createdAt, title: `Evidence check · ${item.label || "Decision review"}`, detail: `${item.grade} · ${item.score}/100` })),
    ...TRAINING_DRILLS.flatMap((drill) => {
      const record = progressStore.drills[drill.id];
      return record?.completedCount ? [{ kind: "drill", at: record.lastCompletedAt, title: `Module · ${drill.title}`, detail: `${record.completedCount} completion${record.completedCount === 1 ? "" : "s"}${record.reflection ? " · reflection saved" : ""}` }] : [];
    }),
    ...progressStore.sessions.map((item) => {
      const program = TRAINING_PROGRAMS.find((entry) => entry.id === item.programId);
      return { kind: "session", at: item.createdAt, title: program ? `Dojo · ${program.title}` : `Practice · ${item.focus}`, detail: `${item.minutes} min${program ? ` · ${item.completedBlocks}/${item.totalBlocks} blocks` : ""}${item.focusBefore !== null && item.focusAfter !== null ? ` · focus ${item.focusBefore}→${item.focusAfter}` : ""}${item.note ? " · note saved" : ""}` };
    }),
    ...state.academyStore.assessments.map((item) => ({ kind: "academy", at: item.createdAt, title: `${academyTrackLabel(item.track)} assessment`, detail: `${item.correct}/${item.total} correct · ${item.score}% · confidence ${item.confidence}/5` }))
  ].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, 16);
  const history = document.querySelector("#progress-history");
  history.innerHTML = activity.length ? activity.map((item) => `
    <article class="progress-history-row"><span class="progress-history-kind">${item.kind === "scenario" ? "EVIDENCE" : item.kind === "session" ? "PRACTICE" : item.kind === "academy" ? "ACADEMY" : "CURRICULUM"}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div><time>${escapeHtml(formatDate(item.at))}</time></article>`).join("")
    : `<div class="watch-empty-state">Complete a module, evidence check or practice session to create your first record.</div>`;
  renderPlayerDevelopment();
  renderLearningWorkflowPanel();
  const status = document.querySelector("#progress-storage-status");
  if (status && browserStorage) status.textContent = "Saved locally in this browser. Replay and video files are not part of this history.";
  if (status && !browserStorage) status.textContent = "Browser storage is unavailable. Progress will reset when this page closes.";
  const overviewNote = document.querySelector("#overview-storage-note");
  if (overviewNote) overviewNote.textContent = browserStorage ? "Saved in this browser · replay/video files excluded" : "Local storage unavailable · session only";
  renderPracticeCyclePanel();
  renderAdaptiveStudio();
  renderOverview();
}

function renderTimingSandbox() {
  const values = {
    startup: Number(document.querySelector("#timing-startup").value),
    active: Number(document.querySelector("#timing-active").value),
    recovery: Number(document.querySelector("#timing-recovery").value)
  };
  const model = calculateSyntheticTiming(values);
  for (const [phase, amount] of Object.entries(model.phases)) {
    document.querySelector(`#timing-${phase}-value`).textContent = String(amount);
    document.querySelector(`#timing-${phase}-segment`).style.width = `${(amount / model.total) * 100}%`;
  }
  document.querySelector("#timing-readout").innerHTML = `
    <div><span>TOTAL LENGTH</span><strong>${model.total} ticks</strong></div>
    <div><span>ACTIVE WINDOW</span><strong>${model.firstActiveTick}–${model.lastActiveTick}</strong></div>
    <div><span>ACTIVE SHARE</span><strong>${model.activeSharePercent}%</strong></div>
    <div><span>RECOVERY SHARE</span><strong>${model.recoverySharePercent}%</strong></div>`;
  const playhead = document.querySelector("#timing-playhead");
  playhead.max = String(model.total);
  const tick = describeSyntheticTick(model, Number(playhead.value));
  playhead.value = String(tick.tick);
  document.querySelector("#timing-tick-value").textContent = `Tick ${tick.tick} / ${model.total}`;
  document.querySelector("#timing-phase-summary").textContent = `${tick.phase}: tick ${tick.phaseTick} of ${tick.phaseLength}. ${tick.ticksRemaining} tick${tick.ticksRemaining === 1 ? "" : "s"} remain in this phase.`;
  document.querySelector("#timing-track").setAttribute("aria-label", `Synthetic timing example: ${model.phases.startup} startup ticks, ${model.phases.active} active ticks, ${model.phases.recovery} recovery ticks.`);
}
document.querySelectorAll("[data-timing-input]").forEach((input) => input.addEventListener("input", renderTimingSandbox));
document.querySelector("#timing-playhead").addEventListener("input", renderTimingSandbox);
document.querySelector("#timing-step-back").addEventListener("click", () => {
  const control = document.querySelector("#timing-playhead");
  control.value = String(Math.max(1, Number(control.value) - 1));
  renderTimingSandbox();
});
document.querySelector("#timing-step-forward").addEventListener("click", () => {
  const control = document.querySelector("#timing-playhead");
  control.value = String(Math.min(Number(control.max), Number(control.value) + 1));
  renderTimingSandbox();
});
renderTimingSandbox();

function renderTrainingPrograms() {
  const grid = document.querySelector("#training-program-grid");
  if (!grid) return;
  const recommendation = recommendTrainingProgram(progressStore);
  const programSummary = summarizeProgress(progressStore);
  const summaryNode = document.querySelector("#dojo-program-summary");
  if (summaryNode) summaryNode.textContent = `${programSummary.programSessionCount} sessions logged · ${programSummary.programMinutes} min`;
  grid.innerHTML = TRAINING_PROGRAMS.map((program) => {
    const stats = getTrainingProgramStats(progressStore, program.id);
    const selected = program.id === state.selectedTrainingProgramId;
    const recommended = program.id === recommendation.program.id;
    return `<button class="training-program-card ${selected ? "selected" : ""}" type="button" data-select-training-program="${escapeHtml(program.id)}" aria-pressed="${selected}">
      <span class="training-program-card-top"><span>${escapeHtml(program.track)}</span>${recommended ? `<span class="training-program-recommendation">NEXT UP</span>` : ""}</span>
      <strong>${escapeHtml(program.title)}</strong>
      <p>${escapeHtml(program.objective)}</p>
      <span class="training-program-card-foot"><span>${program.durationMinutes} min · ${escapeHtml(program.level)}</span><span>${stats.sessionCount} logged</span></span>
    </button>`;
  }).join("");
  grid.querySelectorAll("[data-select-training-program]").forEach((button) => button.addEventListener("click", () => {
    state.selectedTrainingProgramId = button.dataset.selectTrainingProgram;
    state.trainingProgramChecks = [];
    state.trainingProgramStatus = "";
    renderTrainingPrograms();
  }));
  renderTrainingProgramDetail();
}

function renderTrainingProgramDetail() {
  const detail = document.querySelector("#training-program-detail");
  if (!detail) return;
  const program = TRAINING_PROGRAMS.find((item) => item.id === state.selectedTrainingProgramId) ?? TRAINING_PROGRAMS[0];
  if (!program) {
    detail.innerHTML = `<div class="watch-empty-state">No Training Dojo programme is available.</div>`;
    return;
  }
  if (state.trainingProgramChecks.length !== program.blocks.length) state.trainingProgramChecks = program.blocks.map(() => false);
  const stats = getTrainingProgramStats(progressStore, program.id);
  const checkedCount = state.trainingProgramChecks.filter(Boolean).length;
  detail.innerHTML = `<div class="eyebrow">GUIDED SESSION · ${escapeHtml(program.level.toUpperCase())}</div>
    <div class="training-program-detail-heading"><div><h3>${escapeHtml(program.title)}</h3><p>${escapeHtml(program.track)} · ${program.durationMinutes} minute suggestion</p></div><span class="training-program-count">${stats.sessionCount}×</span></div>
    <p class="training-program-objective">${escapeHtml(program.objective)}</p>
    <div class="training-program-environment"><span>USE</span><strong>${escapeHtml(program.environment)}</strong></div>
    <div class="training-program-progress-head"><strong>Session checklist</strong><span id="training-program-progress-count">${checkedCount}/${program.blocks.length} complete</span></div>
    <div class="training-program-progress"><span id="training-program-progress-fill" style="width:${Math.round((checkedCount / program.blocks.length) * 100)}%"></span></div>
    <div class="training-program-blocks">${program.blocks.map((block, index) => `<label class="training-program-block"><input type="checkbox" data-program-block="${index}" ${state.trainingProgramChecks[index] ? "checked" : ""}><span class="training-program-step-index">${String(index + 1).padStart(2, "0")}</span><span>${escapeHtml(block)}</span></label>`).join("")}</div>
    <div class="training-program-session-fields">
      <label>Minutes completed<input id="training-program-minutes" type="number" min="1" max="180" step="1" value="${program.durationMinutes}" required></label>
      <label>Focus before<select id="training-program-before"><option value="" selected>Not rated</option><option value="1">1 · Low</option><option value="2">2</option><option value="3">3 · Steady</option><option value="4">4</option><option value="5">5 · Clear</option></select></label>
      <label>Focus after<select id="training-program-after"><option value="" selected>Not rated</option><option value="1">1 · Low</option><option value="2">2</option><option value="3">3 · Steady</option><option value="4">4</option><option value="5">5 · Clear</option></select></label>
    </div>
    <label class="training-program-reflection-label" for="training-program-reflection">Session reflection</label>
    <textarea id="training-program-reflection" rows="3" maxlength="500" placeholder="What did you notice? What will you try next time?"></textarea>
    <div class="training-program-actions"><button id="training-program-reset" class="button button-quiet" type="button">Reset checks</button><button id="training-program-save" class="button button-primary" type="button" ${checkedCount !== program.blocks.length ? "disabled" : ""}>Log completed session</button></div>
    <p id="training-program-save-status" class="training-save-note" role="status">${escapeHtml(state.trainingProgramStatus || `${stats.sessionCount} completed session(s) · ${stats.totalMinutes} minutes logged.`)}</p>
    <p class="training-program-rating-note">Focus ratings are your own 1–5 check-ins, not a skill score or a measurement of reaction speed.</p>`;

  const updateChecklist = () => {
    const count = state.trainingProgramChecks.filter(Boolean).length;
    const progress = detail.querySelector("#training-program-progress-count");
    const fill = detail.querySelector("#training-program-progress-fill");
    const save = detail.querySelector("#training-program-save");
    if (progress) progress.textContent = `${count}/${program.blocks.length} complete`;
    if (fill) fill.style.width = `${Math.round((count / program.blocks.length) * 100)}%`;
    if (save) save.disabled = count !== program.blocks.length;
  };
  detail.querySelectorAll("[data-program-block]").forEach((checkbox) => checkbox.addEventListener("change", () => {
    const index = Number(checkbox.dataset.programBlock);
    if (!Number.isInteger(index) || index < 0 || index >= program.blocks.length) return;
    state.trainingProgramChecks[index] = checkbox.checked;
    state.trainingProgramStatus = "";
    const status = detail.querySelector("#training-program-save-status");
    if (status) status.textContent = "Checklist updated. This session has not been logged yet.";
    updateChecklist();
  }));
  detail.querySelector("#training-program-reset").addEventListener("click", () => {
    state.trainingProgramChecks = program.blocks.map(() => false);
    state.trainingProgramStatus = "Checklist reset. No session record was changed.";
    renderTrainingProgramDetail();
  });
  detail.querySelector("#training-program-save").addEventListener("click", () => {
    const status = detail.querySelector("#training-program-save-status");
    try {
      const minutes = Number(detail.querySelector("#training-program-minutes").value);
      const count = state.trainingProgramChecks.filter(Boolean).length;
      if (count !== program.blocks.length) throw new Error("Complete all programme blocks before logging the session.");
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new Error("Enter a whole number of minutes from 1 to 180.");
      const before = Number(detail.querySelector("#training-program-before").value);
      const after = Number(detail.querySelector("#training-program-after").value);
      const reflection = detail.querySelector("#training-program-reflection").value.trim();
      progressStore = logPracticeSession(progressStore, {
        focus: program.focus, minutes, note: reflection,
        programId: program.id, completedBlocks: count, totalBlocks: program.blocks.length,
        focusBefore: before, focusAfter: after
      });
      const stored = persistProgress();
      state.trainingProgramChecks = program.blocks.map(() => false);
      state.trainingProgramStatus = stored
        ? `Saved: ${program.title} · ${minutes} min · ${count}/${program.blocks.length} blocks completed.`
        : `Session recorded for this open page only: browser storage is unavailable.`;
      renderTrainingPrograms();
      renderProgressPage();
    } catch (error) {
      status.textContent = error.message || "Could not save this guided session.";
    }
  });
}

function renderTrainingDrills() {
  const grid = document.querySelector("#training-drill-grid");
  const completed = Object.values(progressStore.drills).reduce((sum, item) => sum + item.completedCount, 0);
  document.querySelector("#drill-completion-count").textContent = `${completed} completion${completed === 1 ? "" : "s"} saved`;
  grid.innerHTML = TRAINING_DRILLS.map((drill, index) => {
    const count = progressStore.drills[drill.id]?.completedCount ?? 0;
    const selected = drill.id === state.selectedTrainingDrillId;
    return `<button class="training-drill-card ${selected ? "selected" : ""}" type="button" data-open-drill="${drill.id}" aria-pressed="${selected}">
      <span class="training-drill-index">${String(index + 1).padStart(2, "0")}</span><span class="training-drill-meta">${escapeHtml(drill.category)} · ${escapeHtml(drill.duration)}</span>
      <strong>${escapeHtml(drill.title)}</strong><small>${escapeHtml(drill.objective)}</small>
      <span class="training-drill-foot">${count ? `${count} completed` : drill.level}</span></button>`;
  }).join("");
  grid.querySelectorAll("[data-open-drill]").forEach((button) => button.addEventListener("click", () => {
    state.selectedTrainingDrillId = button.dataset.openDrill;
    renderTrainingDrills();
    renderTrainingDrillDetail();
  }));
}

function renderTrainingDrillDetail() {
  const drill = TRAINING_DRILLS.find((item) => item.id === state.selectedTrainingDrillId) ?? TRAINING_DRILLS[0];
  const record = progressStore.drills[drill.id];
  const detail = document.querySelector("#training-drill-detail");
  detail.innerHTML = `<div class="eyebrow">GUIDED PRACTICE · ${escapeHtml(drill.level.toUpperCase())}</div>
    <h3>${escapeHtml(drill.title)}</h3><p class="training-detail-objective">${escapeHtml(drill.objective)}</p>
    <ol class="training-steps">${drill.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
    <label class="training-reflection-label" for="training-reflection">Reflection prompt</label><p class="training-reflection-prompt">${escapeHtml(drill.reflection)}</p>
    <textarea id="training-reflection" rows="3" maxlength="1000" placeholder="Write what you observed…">${escapeHtml(record?.reflection ?? "")}</textarea>
    <div class="training-detail-footer"><span>${record?.completedCount ?? 0} previous completion${record?.completedCount === 1 ? "" : "s"}</span><button id="complete-training-drill" class="button button-primary" type="button">Mark complete</button></div>
    <div class="training-workflow-link"><div><strong>${record?.academyAssignmentId ? "Connected learning objective" : "Connect this Dojo objective"}</strong><small>${record?.academyAssignmentId ? "Completions can now create linked journal reflections and count toward the personal goal." : "Create an Academy assignment and personal goal from this module to connect its future completions."}</small></div><button id="training-link-objective" class="button button-quiet" type="button">${record?.academyAssignmentId ? "Open linked assignment ↗" : "Create linked objective"}</button></div>
    <p class="training-save-note">Your reflection and completion count are saved locally on this device.</p>`;
  detail.querySelector("#training-link-objective").addEventListener("click", () => {
    try {
      const currentRecord = progressStore.drills[drill.id];
      if (currentRecord?.academyAssignmentId) {
        navigate("academy");
        return;
      }
      const track = drill.category === "Practice planning" ? "tournament-iq"
        : ["Decision awareness", "Positioning", "Movement", "Awareness"].includes(drill.category) ? "game-sense" : "fundamentals";
      const assignmentTitle = `Training Dojo · ${drill.title}`;
      let assignment = state.academyStore.assignments.find((item) => item.status === "active" && item.title === assignmentTitle);
      if (!assignment) {
        state.academyStore = createAcademyAssignment(state.academyStore, {
          track, title: assignmentTitle,
          description: `${drill.objective} ${drill.steps.join(" ")}`.slice(0, 700)
        });
        assignment = state.academyStore.assignments.at(-1);
      }
      if (!assignment.developmentGoalId) {
        state.playerDevelopmentStore = createDevelopmentGoal(state.playerDevelopmentStore, {
          title: assignment.title, focusArea: ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS[track] ?? "review-habits",
          targetSessions: 3, academyAssignmentId: assignment.id
        });
        const goal = state.playerDevelopmentStore.goals[0];
        state.academyStore = linkAcademyAssignment(state.academyStore, assignment.id, { developmentGoalId: goal.id });
      }
      progressStore = linkTrainingDrillAssignment(progressStore, drill.id, assignment.id);
      persistAcademyState();
      persistPlayerDevelopment();
      persistProgress();
      renderTrainingDrills();
      renderTrainingDrillDetail();
      renderCompetitiveAcademy();
      renderLearningWorkflowPanel();
    } catch (error) {
      const note = document.createElement("p");
      note.className = "training-save-note";
      note.textContent = error.message || "Could not connect this learning objective.";
      detail.append(note);
    }
  });
  detail.querySelector("#complete-training-drill").addEventListener("click", () => {
    try {
      const reflection = detail.querySelector("#training-reflection").value.trim();
      progressStore = completeTrainingDrill(progressStore, drill.id, reflection);
      const assignmentId = progressStore.drills[drill.id]?.academyAssignmentId;
      const assignment = state.academyStore.assignments.find((item) => item.id === assignmentId);
      if (assignment) {
        const goal = state.playerDevelopmentStore.goals.find((item) => item.id === assignment.developmentGoalId || item.academyAssignmentId === assignment.id);
        const focusArea = ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS[assignment.track] ?? "review-habits";
        const minutes = Math.max(1, Math.min(180, Number.parseInt(drill.duration, 10) || 5));
        state.playerDevelopmentStore = recordDevelopmentSession(state.playerDevelopmentStore, {
          sessionType: "training", focusArea, plannedMinutes: Math.max(5, minutes), actualMinutes: minutes,
          beforeFocus: 3, afterFocus: 3, breakTaken: false,
          intention: drill.objective, reflection: reflection || `Completed ${drill.title}.`,
          nextStep: "Revisit this objective in a different match or learning sample.",
          goalId: goal && goal.status === "active" ? goal.id : null,
          academyAssignmentId: assignment.id, sourceReportIds: assignment.sourceReportIds
        });
        const entryId = state.playerDevelopmentStore.entries[0]?.id;
        state.academyStore = linkAcademyAssignment(state.academyStore, assignment.id, { sourceEntryIds: entryId ? [entryId] : [] });
        persistPlayerDevelopment();
        persistAcademyState();
      }
      persistProgress();
      renderTrainingDrills();
      renderTrainingDrillDetail();
      renderProgressPage();
      renderCompetitiveAcademy();
    } catch (error) {
      const note = document.createElement("p");
      note.className = "training-save-note";
      note.textContent = error.message || "Could not save this module completion.";
      detail.append(note);
    }
  });
}
function readTrainingEnvironmentForm() {
  return normalizeTrainingEnvironment({
    ...state.trainingEnvironmentStore,
    mode: document.querySelector("#bte-mode").value,
    difficulty: document.querySelector("#bte-difficulty").value,
    behaviour: document.querySelector("#bte-behaviour").value,
    jumpReaction: document.querySelector("#bte-reaction").value,
    dodgeReaction: document.querySelector("#bte-dodge-reaction")?.value ?? "none",
    attackReaction: document.querySelector("#bte-attack-reaction")?.value ?? "none",
    frameStep: document.querySelector("#bte-frame-step").checked,
    showForce: document.querySelector("#bte-show-force").checked,
    sessionMinutes: Number(document.querySelector("#bte-minutes").value),
    objective: document.querySelector("#bte-objective").value,
    notes: document.querySelector("#bte-notes").value
  });
}

function updateTrainingEnvironmentPreview() {
  const config = readTrainingEnvironmentForm();
  state.trainingEnvironmentStore = config;
  const summary = describeTrainingEnvironment(config);
  document.querySelector("#bte-difficulty").value = config.difficulty;
  document.querySelector("#bte-behaviour").value = config.behaviour;
  document.querySelector("#bte-reaction").value = config.jumpReaction;
  const dodgeSelect = document.querySelector("#bte-dodge-reaction");
  if (dodgeSelect) dodgeSelect.value = config.dodgeReaction;
  const attackSelect = document.querySelector("#bte-attack-reaction");
  if (attackSelect) attackSelect.value = config.attackReaction;
  document.querySelector("#bte-frame-step").checked = config.frameStep;
  document.querySelector("#bte-show-force").checked = config.showForce;
  document.querySelector("#bte-preview-title").textContent = `${summary.modeLabel} · ${summary.difficultyLabel}`;
  document.querySelector("#bte-preview-copy").textContent = `${summary.behaviourLabel} · dodge ${summary.dodgeReactionLabel.toLowerCase()} · attack ${summary.attackReactionLabel.toLowerCase()}.`;
  document.querySelector("#bte-preview-route").innerHTML = `<span><b>In-game path</b>${escapeHtml(summary.modePath)}</span><span><b>Bot behaviour</b>${escapeHtml(summary.behaviourNote)}</span><span><b>Jump response</b>${escapeHtml(summary.jumpReactionNote)}</span><span><b>Dodge response</b>${escapeHtml(summary.dodgeReactionNote)}</span><span><b>Attack response</b>${escapeHtml(summary.attackReactionNote)}</span><span><b>Review tools</b>${config.frameStep ? "Frame Step planned" : "Frame Step off"} · ${config.showForce ? "Show Force planned" : "Show Force off"}</span>`;
  document.querySelectorAll("[data-bte-difficulty]").forEach((button) => button.closest(".bte-difficulty-card")?.classList.toggle("selected", button.dataset.bteDifficulty === config.difficulty));
  return config;
}

function renderBrawlhallaTrainingEnvironment() {
  const config = state.trainingEnvironmentStore;
  const fillSelect = (selector, items, value, labelKey = "label") => {
    const node = document.querySelector(selector);
    if (!node) return;
    node.innerHTML = items.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item[labelKey] ?? item.title)}</option>`).join("");
    node.value = value;
  };
  fillSelect("#bte-mode", TRAINING_MODES, config.mode, "title");
  fillSelect("#bte-difficulty", BOT_DIFFICULTIES, config.difficulty);
  fillSelect("#bte-behaviour", BOT_BEHAVIOURS, config.behaviour);
  fillSelect("#bte-reaction", BOT_REACTIONS, config.jumpReaction);
  const dodgeSelect = document.querySelector("#bte-dodge-reaction");
  if (dodgeSelect) fillSelect("#bte-dodge-reaction", DODGE_REACTIONS, config.dodgeReaction);
  const attackSelect = document.querySelector("#bte-attack-reaction");
  if (attackSelect) fillSelect("#bte-attack-reaction", ATTACK_REACTIONS, config.attackReaction);
  document.querySelector("#bte-frame-step").checked = config.frameStep;
  document.querySelector("#bte-show-force").checked = config.showForce;
  document.querySelector("#bte-minutes").value = String(config.sessionMinutes);
  document.querySelector("#bte-objective").value = config.objective;
  document.querySelector("#bte-notes").value = config.notes;

  document.querySelector("#bte-presets").innerHTML = ENVIRONMENT_PRESETS.map((preset) => `<button class="bte-preset" type="button" data-bte-preset="${escapeHtml(preset.id)}"><strong>${escapeHtml(preset.title)}</strong><small>${escapeHtml(preset.description)}</small><span>Load preset ↗</span></button>`).join("");
  document.querySelector("#bte-mode-catalog").innerHTML = TRAINING_MODES.map((mode) => `<article class="bte-mode-card"><div class="bte-mode-card-top"><span class="bte-mode-group">${escapeHtml(mode.group)}</span></div><h4>${escapeHtml(mode.title)}</h4><p>${escapeHtml(mode.summary)}</p><div class="bte-mode-path"><b>In-game path</b>${escapeHtml(mode.path)}</div><small>${escapeHtml(mode.use)}</small></article>`).join("");
  document.querySelector("#bte-tools-catalog").innerHTML = TRAINING_TOOLS.map((tool) => `<article class="bte-tool-card"><span>${escapeHtml(tool.category)}</span><h4>${escapeHtml(tool.title)}</h4><p>${escapeHtml(tool.detail)}</p></article>`).join("");
  document.querySelector("#bte-difficulty-catalog").innerHTML = BOT_DIFFICULTIES.map((bot, index) => `<article class="bte-difficulty-card ${bot.id === config.difficulty ? "selected" : ""}"><span class="bte-difficulty-number">${String(index + 1).padStart(2, "0")}</span><div><div class="bte-difficulty-meta">${escapeHtml(bot.scope)} · ${escapeHtml(bot.tier)}</div><h4>${escapeHtml(bot.label)}</h4><p>${escapeHtml(bot.detail)}</p></div><button type="button" data-bte-difficulty="${escapeHtml(bot.id)}" aria-label="Select ${escapeHtml(bot.label)}">Select</button></article>`).join("");
  document.querySelector("#bte-difficulty-count").textContent = `${BOT_DIFFICULTIES.length} named settings`;
  updateTrainingEnvironmentPreview();

  const formIds = ["#bte-mode", "#bte-difficulty", "#bte-behaviour", "#bte-reaction", "#bte-dodge-reaction", "#bte-attack-reaction", "#bte-frame-step", "#bte-show-force", "#bte-minutes", "#bte-objective", "#bte-notes"];
  formIds.forEach((selector) => {
    const node = document.querySelector(selector);
    if (node.dataset.bteBound) return;
    node.dataset.bteBound = "true";
    node.addEventListener("input", updateTrainingEnvironmentPreview);
    node.addEventListener("change", updateTrainingEnvironmentPreview);
  });

  document.querySelectorAll("[data-bte-preset]").forEach((button) => button.addEventListener("click", () => {
    try {
      state.trainingEnvironmentStore = applyEnvironmentPreset(readTrainingEnvironmentForm(), button.dataset.btePreset);
      renderBrawlhallaTrainingEnvironment();
      document.querySelector("#bte-status").textContent = "Preset loaded into the builder. Save setup to keep it for the next visit.";
    } catch (error) {
      document.querySelector("#bte-status").textContent = error.message || "Could not load this preset.";
    }
  }));

  document.querySelectorAll("[data-bte-difficulty]").forEach((button) => button.addEventListener("click", () => {
    document.querySelector("#bte-difficulty").value = button.dataset.bteDifficulty;
    updateTrainingEnvironmentPreview();
    document.querySelectorAll("[data-bte-difficulty]").forEach((item) => item.closest(".bte-difficulty-card")?.classList.toggle("selected", item.dataset.bteDifficulty === button.dataset.bteDifficulty));
    document.querySelector("#bte-status").textContent = `${button.dataset.bteDifficulty} selected in the builder. Save setup to persist it.`;
  }));

  const saveButton = document.querySelector("#bte-save");
  if (!saveButton.dataset.bteBound) {
    saveButton.dataset.bteBound = "true";
    saveButton.addEventListener("click", () => {
      const next = readTrainingEnvironmentForm();
      state.trainingEnvironmentStore = next;
      const saved = saveTrainingEnvironment(next, browserStorage);
      document.querySelector("#bte-status").textContent = saved ? "Setup saved locally. Open Brawlhalla and apply the displayed in-game path manually." : "Browser storage is unavailable; this setup remains only on the current page.";
      updateTrainingEnvironmentPreview();
    });
  }

  const copyButton = document.querySelector("#bte-copy");
  if (!copyButton.dataset.bteBound) {
    copyButton.dataset.bteBound = "true";
    copyButton.addEventListener("click", async () => {
      const current = describeTrainingEnvironment(readTrainingEnvironmentForm());
      const text = [
        `FORGE BRAWLHALLA TRAINING SETUP`,
        `Mode: ${current.modeLabel}`,
        `In-game path: ${current.modePath}`,
        `Bot difficulty: ${current.difficultyLabel} (${current.difficultyNote})`,
        `Bot behaviour: ${current.behaviourLabel}`,
        `Bot jump response: ${current.jumpReactionLabel}`,
        `Frame Step planned: ${current.frameStep ? "Yes" : "No"}`,
        `Show Force planned: ${current.showForce ? "Yes" : "No"}`,
        `Objective: ${current.objective}`,
        `Duration: ${current.sessionMinutes} minutes`,
        `Notes: ${current.notes || "None"}`,
        `Forge saves this checklist only; it does not control Brawlhalla.`
      ].join("\n");
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard permission is unavailable in this browser.");
        await navigator.clipboard.writeText(text);
        document.querySelector("#bte-status").textContent = "Setup checklist copied.";
      } catch (error) {
        document.querySelector("#bte-status").textContent = error.message || "Could not copy the setup checklist.";
      }
    });
  }

  const resetButton = document.querySelector("#bte-reset");
  if (!resetButton.dataset.bteBound) {
    resetButton.dataset.bteBound = "true";
    resetButton.addEventListener("click", () => {
      state.trainingEnvironmentStore = loadTrainingEnvironment(null);
      renderBrawlhallaTrainingEnvironment();
      document.querySelector("#bte-status").textContent = "Builder reset to its defaults. Your last saved setup was not deleted.";
    });
  }

  // v13.0.0: jump from the in-game setup planner to the playable Training Room.
  const openRoomButton = document.querySelector("#bte-open-training-room");
  if (openRoomButton && !openRoomButton.dataset.bteBound) {
    openRoomButton.dataset.bteBound = "true";
    openRoomButton.addEventListener("click", () => {
      navigate("simulator");
      const stage = document.querySelector("#view-simulator");
      stage?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    });
  }

  const modeInitialised = document.querySelector("#bte-log-session");
  if (modeInitialised && !modeInitialised.dataset.bteBound) {
    modeInitialised.dataset.bteBound = "true";
    modeInitialised.addEventListener("click", () => {
      try {
        const current = readTrainingEnvironmentForm();
        const progressFocus = {
          "Movement awareness": "Movement awareness",
          "Stage awareness": "Stage awareness",
          "Defensive awareness": "Decision reflection",
          "Recovery awareness": "Stage awareness",
          "Reaction awareness": "Input rhythm",
          "Consistent warm-up": "Balanced review"
        }[current.objective] ?? "Balanced review";
        progressStore = logPracticeSession(progressStore, {
          focus: progressFocus,
          minutes: current.sessionMinutes,
          note: [current.notes, `Environment: ${current.mode}; bot setting: ${current.difficulty}; behaviour: ${current.behaviour}; jump response: ${current.jumpReaction}; Frame Step planned: ${current.frameStep}; Show Force planned: ${current.showForce}.`].filter(Boolean).join(" ")
        });
        const saved = persistProgress();
        document.querySelector("#bte-status").textContent = saved ? "Practice session added to Progress history." : "Session recorded for this open page only; browser storage is unavailable.";
        renderProgressPage();
      } catch (error) {
        document.querySelector("#bte-status").textContent = error.message || "Could not log this session.";
      }
    });
  }
}

renderTrainingPrograms();
renderTrainingDrills();
renderTrainingDrillDetail();
renderBrawlhallaTrainingEnvironment();

const movementSimulator = initMovementSimulator({
  onLogSession(summary) {
    const minutes = Math.max(1, Math.min(180, Math.round((summary.wallClockSeconds || 60) / 60)));
    const trainingRoomNote = summary.trainingRoom
      ? ` Training Room (Forge simulator calibrations, not game data): dummy ${summary.trainingRoom.dummyConfig?.difficulty ?? "?"}/${summary.trainingRoom.dummyConfig?.behaviour ?? "?"}/dodge ${summary.trainingRoom.dummyConfig?.dodgeReaction ?? "none"}/attack ${summary.trainingRoom.dummyConfig?.attackReaction ?? "none"}; spacing close ${summary.trainingRoom.spacing.closePercent}% / mid ${summary.trainingRoom.spacing.midPercent}% / far ${summary.trainingRoom.spacing.farPercent}%${summary.trainingRoom.spacing.averageDistance != null ? `, average distance ${summary.trainingRoom.spacing.averageDistance}px, closest ${summary.trainingRoom.spacing.closestDistance}px` : ""}; ${summary.attacks} practice attacks (${summary.attackHits} connects), ${summary.dodges} spot dodges, ${summary.gravityCancels} gravity cancels, ${summary.chaseDodges} chase dodges, ${summary.ledgeCancels} ledge-cancel drills; dummy habits: ${summary.trainingRoom.dummyHabits?.dodgesTotal ?? 0} dodges, ${summary.trainingRoom.dummyHabits?.attacks ?? 0} attacks.`
      : "";
    progressStore = logPracticeSession(progressStore, {
      focus: "Movement awareness",
      minutes,
      note: `Forge movement simulator practice (not a live Brawlhalla match): Legend ${summary.legendId}, stance ${summary.stanceId} [STR ${summary.legendStats.strength}/DEX ${summary.legendStats.dexterity}/DEF ${summary.legendStats.defense}/SPD ${summary.legendStats.speed}], stage ${summary.stageId}, scenario ${summary.scenario}; ${summary.simulatedSeconds}s simulated at 60 Hz; ${summary.jumps} jumps (${summary.airJumps} aerial, ${summary.wallJumps} wall); ${summary.dashes} dashes (${summary.dashJumps} dash-jumps); ${summary.landings} landings; ${summary.falls} stage resets; peak horizontal speed ${summary.maxSpeed} sandbox units/frame; maximum height ${summary.maxHeight}px; distance ${summary.distance}px; ${summary.circuitCheckpoints}/${summary.circuitTotal} circuit checkpoints.${summary.challenge ? ` Challenge ${summary.challenge.challengeLabel}: ${summary.challenge.executionGrade}, ${summary.challenge.elapsedSeconds}s, ${summary.challenge.falls} resets, ${summary.challenge.missedCheckpoints} missed checkpoints; ${summary.challenge.personalBestLabel}. Coaching: ${summary.challenge.coachFeedback}` : ""}${trainingRoomNote}`
    });
    const saved = persistProgress();
    if (summary.trainingRoom) {
      saveTrainingRoomSummary({ ...summary.trainingRoom, loggedAt: new Date().toISOString() }, browserStorage);
    }
    renderProgressPage();
    return saved;
  }
});

document.querySelector("#progress-clear").addEventListener("click", () => {
  if (!window.confirm("Clear all saved Forge grades, module completions, session logs, reflections, practice cycles, Adaptive Coach data and Competitive Academy goals and assessments from this browser?")) return;
  progressStore = { schemaVersion: 3, grades: [], drills: {}, sessions: [], updatedAt: new Date().toISOString() };
  state.practiceCycleStore = { schemaVersion: 1, activeCycleId: null, cycles: [], updatedAt: new Date().toISOString() };
  savePracticeCycleState(state.practiceCycleStore, browserStorage);
  state.adaptiveCoachStore = { schemaVersion: 1, activePlanId: null, plans: [], feedback: [], updatedAt: new Date().toISOString() };
  persistAdaptiveCoach();
  state.academyStore = loadAcademyState(null);
  persistAcademyState();
  state.playerDevelopmentStore = loadPlayerDevelopmentState(null);
  persistPlayerDevelopment();
  state.academyRun = null;
  renderCompetitiveAcademy();
  state.graded = [];
  state.scoreTotal = 0;
  state.trainingProgramChecks = [];
  state.trainingProgramStatus = "";
  persistProgress();
  renderStats();
  renderTrainingPrograms();
  renderTrainingDrills();
  renderTrainingDrillDetail();
  renderPlayerDevelopment();
  renderProgressPage();
  renderOverview();
});

document.querySelector("#progress-export").addEventListener("click", () => {
  const backup = {
    format: "forge-training-backup",
    version: 2,
    exportedAt: new Date().toISOString(),
    progress: progressStore,
    practiceCycles: state.practiceCycleStore,
    adaptiveCoach: state.adaptiveCoachStore,
    competitiveAcademy: state.academyStore,
    playerDevelopment: createPlayerDevelopmentBackup(state.playerDevelopmentStore)
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `forge-training-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});
const practiceFocusSelect = document.querySelector("#practice-focus");
for (const focus of PRACTICE_FOCUSES) {
  const option = document.createElement("option");
  option.value = focus;
  option.textContent = focus;
  practiceFocusSelect.append(option);
}
document.querySelector("#practice-session-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const status = document.querySelector("#practice-session-status");
  try {
    progressStore = logPracticeSession(progressStore, {
      focus: practiceFocusSelect.value,
      minutes: Number(document.querySelector("#practice-minutes").value),
      note: document.querySelector("#practice-note").value.trim()
    });
    persistProgress();
    document.querySelector("#practice-note").value = "";
    status.textContent = "Practice session saved locally.";
    renderProgressPage();
  } catch (error) {
    status.textContent = error.message;
  }
});
document.querySelector("#practice-next-open").addEventListener("click", () => {
  const recommendation = recommendNextDrill(progressStore);
  state.selectedTrainingDrillId = recommendation.drill.id;
  renderTrainingDrills();
  renderTrainingDrillDetail();
  navigate("library");
});
setupPlayerDevelopmentJournal();
renderProgressPage();

function adaptiveEvidenceLabel(value) {
  return ({ replay: "REPLAY EVIDENCE", history: "PRACTICE HISTORY", reflection: "YOUR FEEDBACK", foundation: "FOUNDATION" })[value] ?? "FOUNDATION";
}

function getCurrentAdaptiveRecommendation() {
  let replaySnapshot = null;
  if (state.currentReplay && state.selectedCoachPlayerId !== null && state.selectedCoachPlayerId !== undefined) {
    try { replaySnapshot = createPracticeReplaySnapshot(state.currentReplay, state.selectedCoachPlayerId); } catch { replaySnapshot = null; }
  }
  const base = buildAdaptiveRecommendation({
    replaySnapshot,
    progress: progressStore,
    cycles: state.practiceCycleStore.cycles,
    feedback: state.adaptiveCoachStore.feedback
  });
  // An active practice cycle remains the highest priority. Otherwise, continue
  // the most recent active Academy objective that already has a personal goal.
  if (base.source === "active-cycle") return base;
  const linked = getLearningWorkflowSnapshot().workflows.find((item) => (
    item.assignment.status === "active" && item.developmentGoal?.status === "active"
  ));
  if (!linked) return base;
  const assignment = linked.assignment;
  const evidenceParts = [];
  if (linked.linkedReportIds.length) evidenceParts.push(`${linked.linkedReportIds.length} source report(s)`);
  if (linked.journalEntries.length) evidenceParts.push(`${linked.journalEntries.length} journal reflection(s)`);
  if (linked.practiceCycles.length) evidenceParts.push(`${linked.practiceCycles.length} practice cycle(s)`);
  const evidenceSummary = evidenceParts.length ? evidenceParts.join(", ") : "a linked personal goal";
  return {
    ...base,
    title: `Continue linked objective: ${assignment.title}`,
    reason: `Your active Academy objective already connects to ${evidenceSummary}. This session keeps that learning thread together; the underlying practice blueprint remains a suggestion you can change.`,
    evidenceLabel: "history",
    source: "learning-workflow",
    academyAssignmentId: assignment.id,
    developmentGoalId: linked.developmentGoal.id,
    sourceReportIds: linked.linkedReportIds
  };
}

function renderAdaptiveStudio() {
  const root = document.querySelector("#adaptive-studio");
  if (!root) return;
  const active = getActiveAdaptiveSession(state.adaptiveCoachStore);
  const history = [...state.adaptiveCoachStore.plans].slice(-4).reverse();
  const historyMarkup = history.length ? `
    <div class="adaptive-history"><div class="eyebrow">RECENT STUDIO SESSIONS</div>
      ${history.map((item) => `<article class="adaptive-history-row"><div><strong>${escapeHtml(item.title)}</strong><small>${item.duration} min · ${escapeHtml(item.focus)}</small></div><span class="adaptive-history-status ${item.status}">${item.status.toUpperCase()}</span></article>`).join("")}
    </div>` : "";

  if (active) {
    const totalTasks = active.blocks.reduce((sum, block) => sum + block.steps.length, 0);
    const initiallyDone = active.checkedTasks.filter(Boolean).length;
    let flatTaskIndex = 0;
    const blockMarkup = active.blocks.map((block, blockIndex) => {
      const taskMarkup = block.steps.map((step) => {
        const taskIndex = flatTaskIndex++;
        return `<label><input type="checkbox" data-adaptive-task="${taskIndex}" ${active.checkedTasks[taskIndex] ? "checked" : ""}><span>${escapeHtml(step)}</span></label>`;
      }).join("");
      return `<section class="adaptive-block"><div class="adaptive-block-top"><span>${String(blockIndex + 1).padStart(2, "0")}</span><strong>${escapeHtml(block.title)}</strong><small>${block.minutes} MIN</small></div><p>${escapeHtml(block.purpose)}</p><div class="adaptive-task-list">${taskMarkup}</div></section>`;
    }).join("");
    root.innerHTML = `
      <div class="adaptive-head"><div><div class="eyebrow">ACTIVE SESSION · ${active.duration} MINUTES</div><h3>${escapeHtml(active.title)}</h3><p>${escapeHtml(active.recommendationReason)}</p></div><span class="adaptive-status active">IN PROGRESS</span></div>
      <div class="adaptive-block-grid">${blockMarkup}</div>
      <div class="adaptive-complete-row"><label for="adaptive-session-reflection">Session reflection<textarea id="adaptive-session-reflection" maxlength="400" rows="2" placeholder="What was clearer? What remains uncertain?"></textarea></label><div><button id="adaptive-session-complete" class="button button-primary" type="button" ${initiallyDone === totalTasks ? "" : "disabled"}>Complete all tasks (${initiallyDone}/${totalTasks})</button><button id="adaptive-session-discard" class="button button-quiet" type="button">Discard session</button></div></div>
      <p class="adaptive-status-note" id="adaptive-session-status" role="status">Check off each task as you complete it. Completion records the planned duration and reflection in local Progress.</p>
      ${historyMarkup}`;
    const checks = [...root.querySelectorAll("[data-adaptive-task]")];
    const completeButton = root.querySelector("#adaptive-session-complete");
    const refresh = () => {
      const done = checks.filter((input) => input.checked).length;
      completeButton.disabled = done !== checks.length;
      completeButton.textContent = `Complete all tasks (${done}/${checks.length})`;
    };
    checks.forEach((input) => input.addEventListener("change", () => {
      try {
        state.adaptiveCoachStore = setAdaptiveSessionTask(state.adaptiveCoachStore, active.id, Number(input.dataset.adaptiveTask), input.checked);
        persistAdaptiveCoach();
        refresh();
      } catch (error) {
        root.querySelector("#adaptive-session-status").textContent = error.message;
      }
    }));
    completeButton.addEventListener("click", () => {
      try {
        const reflection = root.querySelector("#adaptive-session-reflection").value.trim();
        state.adaptiveCoachStore = completeAdaptiveSession(state.adaptiveCoachStore, active.id, reflection);
        progressStore = logPracticeSession(progressStore, {
          focus: active.focus,
          minutes: active.duration,
          note: `Adaptive Studio · ${active.title}${reflection ? `: ${reflection}` : " completed"}`.slice(0, 300)
        });
        let linkedReflectionSaved = false;
        if (active.academyAssignmentId) {
          const assignment = state.academyStore.assignments.find((item) => item.id === active.academyAssignmentId);
          const goal = state.playerDevelopmentStore.goals.find((item) => item.id === active.developmentGoalId
            || item.academyAssignmentId === active.academyAssignmentId);
          if (assignment) {
            const focusArea = ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS[assignment.track] ?? "review-habits";
            state.playerDevelopmentStore = recordDevelopmentSession(state.playerDevelopmentStore, {
              sessionType: "training", focusArea,
              plannedMinutes: active.duration, actualMinutes: active.duration,
              beforeFocus: 3, afterFocus: 3, breakTaken: false,
              intention: active.title,
              reflection: reflection || "Adaptive Studio session completed; no additional reflection was entered.",
              nextStep: "Review this objective again and decide whether the same learning focus still applies.",
              goalId: goal?.status === "active" ? goal.id : null,
              academyAssignmentId: assignment.id,
              sourceReportIds: active.sourceReportIds
            });
            const entry = state.playerDevelopmentStore.entries[0];
            state.academyStore = linkAcademyAssignment(state.academyStore, assignment.id, {
              sourceEntryIds: entry ? [entry.id] : [], sourceReportIds: active.sourceReportIds
            });
            if (goal) state.playerDevelopmentStore = linkDevelopmentGoal(state.playerDevelopmentStore, goal.id, {
              academyAssignmentId: assignment.id, sourceReportIds: active.sourceReportIds
            });
            persistPlayerDevelopment();
            persistAcademyState();
            linkedReflectionSaved = Boolean(entry);
          }
        }
        persistAdaptiveCoach();
        persistProgress();
        renderProgressPage();
        renderLearningWorkflowPanel();
        const notice = document.createElement("p");
        notice.className = "adaptive-status-note adaptive-success-note";
        notice.textContent = linkedReflectionSaved
          ? "Session, Progress entry and linked journal reflection saved locally. No replay, video or game input was stored."
          : "Session completed and saved locally. No replay, video or game input was stored.";
        root.prepend(notice);
      } catch (error) {
        root.querySelector("#adaptive-session-status").textContent = error.message;
      }
    });
    root.querySelector("#adaptive-session-discard").addEventListener("click", () => {
      try {
        state.adaptiveCoachStore = discardAdaptiveSession(state.adaptiveCoachStore, active.id);
        persistAdaptiveCoach();
        renderAdaptiveStudio();
      } catch (error) {
        root.querySelector("#adaptive-session-status").textContent = error.message;
      }
    });
    return;
  }

  const recommendation = getCurrentAdaptiveRecommendation();
  const plan = STUDY_PLANS.find((item) => item.id === recommendation.planId) ?? STUDY_PLANS[0];
  const replayPresent = Boolean(state.currentReplay);
  root.innerHTML = `
    <div class="adaptive-recommendation">
      <div class="adaptive-head"><div><div class="eyebrow">${adaptiveEvidenceLabel(recommendation.evidenceLabel)}</div><h3>${escapeHtml(recommendation.title)}</h3><p>${escapeHtml(recommendation.reason)}</p></div><span class="adaptive-status">SUGGESTION</span></div>
      <div class="adaptive-plan-preview"><div><span class="adaptive-plan-meta">${escapeHtml(plan.category)} · ${escapeHtml(plan.level)} · ${plan.minutes} MIN GUIDE</span><strong>${escapeHtml(plan.title)}</strong><p>${escapeHtml(plan.objective)}</p></div><div class="adaptive-plan-tag">${replayPresent ? "REPLAY LOADED" : "LOCAL HISTORY"}</div></div>
      <div class="adaptive-controls"><label for="adaptive-duration">Session length<select id="adaptive-duration">${ADAPTIVE_SESSION_DURATIONS.map((value) => `<option value="${value}" ${value === 20 ? "selected" : ""}>${value} minutes</option>`).join("")}</select></label><button id="adaptive-session-build" class="button button-primary" type="button">Build this practice session ↗</button></div>
      <div class="adaptive-feedback"><span>Was this recommendation useful?</span><div><button type="button" data-adaptive-feedback="helpful">Useful</button><button type="button" data-adaptive-feedback="not-useful">Not useful</button><button type="button" data-adaptive-feedback="too-easy">Too easy</button><button type="button" data-adaptive-feedback="too-hard">Too hard</button></div></div>
      <p id="adaptive-recommendation-status" class="adaptive-status-note" role="status">Rules use replay metadata, your saved practice history and feedback. You remain in control of the selected focus.</p>
    </div>
    ${historyMarkup}`;
  root.querySelector("#adaptive-session-build").addEventListener("click", () => {
    const status = root.querySelector("#adaptive-recommendation-status");
    try {
      state.adaptiveCoachStore = createAdaptiveSession(state.adaptiveCoachStore, recommendation, Number(root.querySelector("#adaptive-duration").value));
      persistAdaptiveCoach();
      renderAdaptiveStudio();
    } catch (error) {
      status.textContent = error.message;
    }
  });
  root.querySelectorAll("[data-adaptive-feedback]").forEach((button) => button.addEventListener("click", () => {
    const status = root.querySelector("#adaptive-recommendation-status");
    try {
      state.adaptiveCoachStore = recordAdaptiveRecommendationFeedback(state.adaptiveCoachStore, recommendation, button.dataset.adaptiveFeedback);
      persistAdaptiveCoach();
      renderAdaptiveStudio();
      const nextStatus = root.querySelector("#adaptive-recommendation-status");
      if (nextStatus) nextStatus.textContent = "Feedback saved locally. Future suggestions can adjust their difficulty or learning lens.";
    } catch (error) {
      status.textContent = error.message;
    }
  }));
}

function renderStudyPlans() {
  const grid = document.querySelector("#study-plan-grid");
  const detail = document.querySelector("#study-plan-detail");
  if (!grid || !detail) return;
  grid.innerHTML = STUDY_PLANS.map((plan, index) => `
    <button class="study-plan-card ${plan.id === state.selectedStudyPlanId ? "selected" : ""}" type="button" data-study-plan="${escapeHtml(plan.id)}" aria-pressed="${plan.id === state.selectedStudyPlanId}">
      <span class="study-plan-card-top"><span class="study-plan-index">${String(index + 1).padStart(2, "0")}</span><span class="study-plan-duration">${plan.minutes} MIN</span></span>
      <span class="study-plan-category">${escapeHtml(plan.category)} · ${escapeHtml(plan.level)}</span>
      <strong>${escapeHtml(plan.title)}</strong><small>${escapeHtml(plan.objective)}</small>
    </button>`).join("");
  grid.querySelectorAll("[data-study-plan]").forEach((button) => button.addEventListener("click", () => {
    state.selectedStudyPlanId = button.dataset.studyPlan;
    renderStudyPlans();
  }));
  renderStudyPlanDetail();
}

function renderStudyPlanDetail() {
  const plan = STUDY_PLANS.find((item) => item.id === state.selectedStudyPlanId) ?? STUDY_PLANS[0];
  const detail = document.querySelector("#study-plan-detail");
  if (!plan || !detail) return;
  detail.innerHTML = `
    <div class="eyebrow">GUIDED SESSION · ${escapeHtml(plan.level.toUpperCase())}</div>
    <div class="study-plan-detail-heading"><h3>${escapeHtml(plan.title)}</h3><span class="label label-orange">${plan.minutes} MIN</span></div>
    <p class="study-plan-objective">${escapeHtml(plan.objective)}</p>
    <div class="study-plan-checklist">${plan.steps.map((step, index) => `
      <label class="study-plan-step"><input type="checkbox" data-study-step="${index}"><span><b>${String(index + 1).padStart(2, "0")}</b>${escapeHtml(step)}</span></label>`).join("")}
    </div>
    <label class="study-plan-reflection-label" for="study-plan-reflection">Reflection</label>
    <p class="study-plan-reflection-prompt">${escapeHtml(plan.reflection)}</p>
    <textarea id="study-plan-reflection" maxlength="260" rows="2" placeholder="What did you observe? (optional)"></textarea>
    <button id="study-plan-complete" class="button button-primary" type="button" disabled>Complete all steps to log session</button>
    <p id="study-plan-status" class="study-plan-status" role="status">Tick each step as you finish it. The log stores the plan, duration and optional reflection—not your replay or video.</p>`;
  const checks = [...detail.querySelectorAll("[data-study-step]")];
  const complete = detail.querySelector("#study-plan-complete");
  const status = detail.querySelector("#study-plan-status");
  const refresh = () => {
    const done = checks.filter((input) => input.checked).length;
    complete.disabled = done !== checks.length;
    complete.textContent = done === checks.length ? "Log completed session" : `Complete all steps (${done}/${checks.length})`;
  };
  checks.forEach((input) => input.addEventListener("change", refresh));
  complete.addEventListener("click", () => {
    try {
      const payload = createStudySessionPayload(plan.id, detail.querySelector("#study-plan-reflection").value);
      progressStore = logPracticeSession(progressStore, payload);
      persistProgress();
      renderProgressPage();
      complete.disabled = true;
      complete.textContent = "Session saved";
      status.textContent = "Completed session saved locally in Progress. Replay and video files were not added to the log.";
    } catch (error) {
      status.textContent = error.message;
    }
  });
}
renderStudyPlans();

async function importReplayFile(file) {
  const result = document.querySelector("#file-result");
  if (!file || !result) return;
  result.hidden = false;
  result.innerHTML = `<strong>Inspecting file locally…</strong><p>${escapeHtml(file.name)}</p><span>${formatBytes(file.size)} · No upload</span>`;
  const uploadPanel = document.querySelector(".upload-panel");
  uploadPanel?.classList.add("is-processing");
  try {
    const lowerName = file.name.toLowerCase();
    const replay = lowerName.endsWith(".replay")
      ? await readReplayBinaryFile(file)
      : lowerName.endsWith(".json")
        ? await readReplayJsonFile(file)
        : (() => { throw new Error("Choose a .replay binary file or a compatible .json export."); })();
    state.currentReplay = replay;
    state.replayViewerTimeMs = 0;
    stopReplayDataPlayback();
    if (!replay.players.some((player) => player.entityId === state.selectedCoachPlayerId)) {
      state.selectedCoachPlayerId = replay.players[0]?.entityId ?? null;
    }
    coachChatLog?.replaceChildren();
    if (coachChatLog) {
      const welcome = document.createElement("div");
      welcome.className = "coach-chat-message coach-chat-assistant";
      welcome.textContent = "Replay loaded. Ask about recorded events, movement inputs, jump activity, practice focus or video alignment.";
      coachChatLog.append(welcome);
    }
    renderReplaySummary(result, replay, file.size);
    state.currentReplayDiagnostics = buildCurrentReplayDiagnostics(file.size);
    try {
      state.replayLibrary = recordReplayImport(state.replayLibrary, state.currentReplayDiagnostics);
      saveReplayLibrary(state.replayLibrary, browserStorage);
    } catch (libraryError) {
      console.error("Replay library entry could not be recorded", libraryError);
    }
    renderReplayViewer();
    renderReplayDiagnosticsPanel();
    renderReplayIntelligence();
    renderWatchLab();
    renderReplayStudioPanels();
    renderProgressPage();
    // A successful import should land directly in the viewer. The replay
    // summary remains available in Replay Review if the user navigates back.
    navigate("watch");
  } catch (error) {
    // A failed new import must not destroy a previously valid replay already
    // loaded in the workspace.
    renderReplayViewer();
    renderReplayIntelligence();
    renderWatchLab();
    renderProgressPage();
    const retained = state.currentReplay ? " The previously loaded replay remains available." : "";
    result.innerHTML = `<strong>Replay not analysed</strong><p>${escapeHtml(file.name)}</p><span>${formatBytes(file.size)} · Local file only</span><p class="file-warning">${escapeHtml(error.message || "Could not read this file.")}${retained}</p>`;
  } finally {
    uploadPanel?.classList.remove("is-processing", "is-dragging");
  }
}

document.querySelector("#replay-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (file) await importReplayFile(file);
  event.target.value = "";
});

// Drag-and-drop replay intake uses the same bounded local parser as the file picker.
const replayDropZone = document.querySelector(".upload-panel");
if (replayDropZone) {
  ["dragenter", "dragover"].forEach((type) => replayDropZone.addEventListener(type, (event) => {
    event.preventDefault(); event.stopPropagation(); replayDropZone.classList.add("is-dragging");
  }));
  ["dragleave", "dragend"].forEach((type) => replayDropZone.addEventListener(type, (event) => {
    event.preventDefault(); event.stopPropagation();
    if (!replayDropZone.contains(event.relatedTarget)) replayDropZone.classList.remove("is-dragging");
  }));
  replayDropZone.addEventListener("drop", async (event) => {
    event.preventDefault(); event.stopPropagation();
    replayDropZone.classList.remove("is-dragging");
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    if (event.dataTransfer.files.length > 1) {
      const result = document.querySelector("#file-result");
      result.hidden = false; result.innerHTML = "<strong>Choose one replay at a time.</strong><p>Forge processes one file per review so the selected evidence remains clear.</p>";
      return;
    }
    await importReplayFile(file);
  });
}


function renderReplayQualityPanel(replay) {
  const report = assessReplayQuality(replay);
  const statusLabel = (status) => status === "pass" ? "CHECKED" : status === "warn" ? "REVIEW" : "INFO";
  return `<section class="replay-quality-panel" aria-label="Replay quality assessment">
    <div class="replay-quality-heading"><div><div class="eyebrow">STRUCTURAL EVIDENCE CHECK</div><h4>Replay quality inspector</h4><p>${escapeHtml(report.title)}</p></div><span class="replay-quality-counts">${report.counts.pass} checked · ${report.counts.info} info · ${report.counts.warning} review</span></div>
    <div class="replay-quality-grid">${report.checks.map((item) => `<article class="replay-quality-item ${item.status}"><div><strong>${escapeHtml(item.label)}</strong><span>${statusLabel(item.status)}</span></div><p>${escapeHtml(item.detail)}</p></article>`).join("")}</div>
    ${report.parserWarnings.length ? `<div class="replay-alert"><strong>Parser notes</strong><ul>${report.parserWarnings.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>` : ""}
    <p class="replay-quality-footnote">This checks data structure and evidence coverage only. It does not grade gameplay, rank or player skill.</p>
  </section>`;
}

function renderReplaySummary(container, replay, fileSize) {
  if (replay.source?.binaryParsedByForge) {
    renderBinaryReplaySummary(container, replay, fileSize);
    return;
  }
  const mode = replay.metadata.playlistName || "Mode unavailable";
  const version = replay.source.rawFormatVersion === null ? "unknown" : String(replay.source.rawFormatVersion);
  const players = replay.players.map((player) => `<li><strong>${escapeHtml(player.name)}</strong><span>Entity ${player.entityId} · Hero ID ${player.heroId ?? "unknown"} · ${player.inputCount} input samples</span></li>`).join("");
  const deaths = replay.deaths.slice(0, 8).map((death) => {
    const owner = replay.players.find((player) => player.entityId === death.entityId);
    const timestampMs = death.timestampMs ?? death.timestamp;
    return `<li><span>${escapeHtml(owner?.name || `Unknown entity ${death.entityId}`)}</span><strong>${formatReplayTimestamp(timestampMs)}</strong></li>`;
  }).join("");
  const warnings = replay.warnings.length ? `<p class="file-warning">${replay.warnings.map(escapeHtml).join(" ")}</p>` : "";
  container.innerHTML = `<div class="replay-summary-head"><div><span class="label label-muted">JSON NORMALIZED</span><h3>Replay export inspected</h3></div><strong>${replay.summary.playerCount}<small> players</small></strong></div>
    <p>${escapeHtml(mode)}</p><div class="replay-metrics"><div><small>Deaths</small><strong>${replay.summary.deathCount}</strong></div><div><small>Input samples</small><strong>${replay.summary.inputCount.toLocaleString()}</strong></div><div><small>Format version</small><strong>${escapeHtml(version)}</strong></div></div>
    ${renderReplayQualityPanel(replay)}
    <div class="replay-detail-grid"><div><h4>Players</h4><ul class="replay-player-list">${players}</ul></div><div><h4>Death timeline${replay.summary.deathCount > 8 ? " · first 8" : ""}</h4><ul class="replay-death-list">${deaths || "<li>No death events in export.</li>"}</ul></div></div>
    ${warnings}<p class="file-warning">${replay.limitations.map(escapeHtml).join(" ")}</p><span>${formatBytes(fileSize)} · Processed in this app · Not saved or uploaded</span>`;
}

function renderBinaryReplaySummary(container, replay, fileSize) {
  const meta = replay.metadata;
  const duration = meta.elapsedDurationSeconds === null ? "Unknown" : formatReplayTimestamp(meta.lengthMs);
  const settings = meta.gameSettings;
  const players = replay.players.map((player) => {
    const team = player.team === null ? "Team unknown" : `Team ${player.team}`;
    const heroes = player.heroIds.length ? player.heroIds.map((id) => `Hero ID ${id}`).join(", ") : "Hero unavailable";
    return `<li><strong>${escapeHtml(player.name)}</strong><span>${escapeHtml(team)} · ${escapeHtml(heroes)} · ${player.inputCount.toLocaleString()} samples</span></li>`;
  }).join("");
  const deaths = replay.deaths.slice(0, 12).map((death) => {
    const owner = replay.players.find((player) => player.entityId === death.entityId);
    return `<li><span>${escapeHtml(owner?.name || `Unknown entity ${death.entityId}`)}</span><strong>${formatReplayTimestamp(death.timestampMs)}</strong></li>`;
  }).join("");
  const inputCounts = replay.inputSummary.activeSampleCounts;
  const inputRows = [
    ["Light attack active", inputCounts.lightAttack], ["Heavy attack active", inputCounts.heavyAttack],
    ["Dodge / dash active", inputCounts.dodgeDash], ["Jump active", inputCounts.jump],
    ["Move left active", inputCounts.moveLeft], ["Move right active", inputCounts.moveRight],
    ["Drop active", inputCounts.drop], ["Pickup / throw active", inputCounts.pickupThrow]
  ].map(([label, value]) => `<li><span>${label}</span><strong>${value.toLocaleString()}</strong></li>`).join("");
  const warnings = replay.warnings.length ? `<div class="replay-alert"><strong>Incomplete match evidence</strong><p>${replay.warnings.map(escapeHtml).join(" ")}</p></div>` : "";
  const result = replay.summary.resultEntryCount
    ? `${replay.summary.resultEntryCount} result entries recorded`
    : "Winner unavailable · no result entries";
  const exportId = `forge-export-${Date.now()}`;
  container.innerHTML = `<div class="replay-summary-head"><div><span class="label label-green">NATIVE BINARY DECODED</span><h3>Replay inspected by Forge</h3><span class="replay-subline">Format ${replay.source.rawFormatVersion} · ${replay.integrity.packetStates.length} packet states</span></div><strong>${replay.summary.playerCount}<small> players</small></strong></div>
    <div class="replay-integrity"><span class="integrity-check">✓</span><div><strong>Checksum verified</strong><small>Stored ${replay.integrity.checksumStored} · Calculated ${replay.integrity.checksumCalculated}</small></div><span class="label label-green">VALID</span></div>
    <div class="replay-metrics replay-metrics-four"><div><small>Input samples</small><strong>${replay.summary.inputCount.toLocaleString()}</strong></div><div><small>KO events</small><strong>${replay.summary.deathCount}</strong></div><div><small>Match length</small><strong>${duration}</strong></div><div><small>Format version</small><strong>${replay.source.rawFormatVersion}</strong></div></div>
    ${renderReplayQualityPanel(replay)}
    <div class="replay-detail-grid"><div><h4>Participants</h4><ul class="replay-player-list">${players}</ul><p class="replay-meta-note">${settings.maxPlayers} max players · ${settings.durationSeconds}s time limit · ${settings.startingLives} starting stocks · ${meta.onlineGame ? "Online" : "Offline"}</p></div><div><h4>Recorded KO events</h4><ul class="replay-death-list">${deaths || "<li>No KO events recorded in this replay section.</li>"}</ul><p class="replay-meta-note">${escapeHtml(result)}</p></div></div>
    <div class="replay-input-panel"><div><h4>Decoded input-state samples</h4><p>Counts show samples where each button flag was active, not distinct button presses or confirmed attacks.</p></div><ul class="replay-input-list">${inputRows}</ul></div>
    ${warnings}
    <div class="replay-limitations"><strong>What this replay does not reveal</strong><p>It contains timestamped input-state snapshots, not world positions, hitboxes, damage events or attack hit-confirmation. Forge does not infer combos, dodge reads or a winner from missing evidence. The ${duration} duration is derived from the replay timestamp in milliseconds (÷ 1,000); original match length is ${meta.lengthMs?.toLocaleString() ?? "unknown"} ms.</p></div>
    <div class="replay-export-row"><button class="button button-quiet" id="${exportId}" type="button">Export decoded JSON <span>↓</span></button><button class="button button-primary" id="open-watch-lab" type="button">Open Replay Viewer <span>→</span></button><span>${formatBytes(fileSize)} · Local processing · Not uploaded</span></div>`;
  container.querySelector(`#${exportId}`).addEventListener("click", () => downloadReplayJson(replay));
  container.querySelector("#open-watch-lab").addEventListener("click", () => navigate("watch"));
}

function downloadReplayJson(replay) {
  const safeReplay = structuredClone(replay);
  const json = JSON.stringify(safeReplay, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const basename = (replay.source.filename || "brawlhalla-replay").replace(/\.[^.]+$/, "").replace(/[^a-z0-9-_]+/gi, "-").slice(0, 60) || "brawlhalla-replay";
  anchor.href = url;
  anchor.download = `${basename}.forge.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

// ---------------------------------------------------------------------------
// Match Notebook: private, compact reports and user-authored annotations.
// Original replay/video files and player account IDs are never persisted here.
// ---------------------------------------------------------------------------
const notebookReportList = document.querySelector("#notebook-report-list");
const notebookDetail = document.querySelector("#notebook-report-detail");
const notebookSearch = document.querySelector("#notebook-search");
const notebookSort = document.querySelector("#notebook-sort");
const notebookCompareLeft = document.querySelector("#notebook-compare-left");
const notebookCompareRight = document.querySelector("#notebook-compare-right");
const notebookCompareConfirm = document.querySelector("#notebook-compare-confirm");
const notebookCompareRun = document.querySelector("#notebook-compare-run");
const notebookComparisonResult = document.querySelector("#notebook-comparison-result");
const notebookImportPreview = document.querySelector("#notebook-import-preview");
const notebookFileInput = document.querySelector("#notebook-import-file");

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupNotebookSelects() {
  const focus = document.querySelector("#notebook-report-focus");
  const plan = document.querySelector("#notebook-report-plan");
  if (focus && !focus.options.length) {
    focus.innerHTML = PRACTICE_FOCUSES.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
  }
  if (plan && !plan.options.length) {
    plan.innerHTML = STUDY_PLANS.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${item.minutes} min</option>`).join("");
  }
}

function populateNotebookCompareControls(reports) {
  if (!notebookCompareLeft || !notebookCompareRight) return;
  const options = reports.map((report) => ({
    id: report.id,
    label: `${report.title} · ${report.selectedPlayerName} · ${formatDate(report.createdAt)}`
  }));
  const optionMarkup = options.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.label)}</option>`).join("");
  const previousLeft = state.notebookCompareLeftId;
  const previousRight = state.notebookCompareRightId;
  notebookCompareLeft.innerHTML = optionMarkup || `<option value="">No saved reports</option>`;
  notebookCompareRight.innerHTML = optionMarkup || `<option value="">No saved reports</option>`;
  state.notebookCompareLeftId = options.some((item) => item.id === previousLeft) ? previousLeft : options[0]?.id ?? null;
  state.notebookCompareRightId = options.some((item) => item.id === previousRight) ? previousRight : options[1]?.id ?? options[0]?.id ?? null;
  if (state.notebookCompareLeftId && state.notebookCompareLeftId === state.notebookCompareRightId && options.length > 1) {
    state.notebookCompareRightId = options.find((item) => item.id !== state.notebookCompareLeftId)?.id ?? null;
  }
  if ((previousLeft && previousLeft !== state.notebookCompareLeftId) || (previousRight && previousRight !== state.notebookCompareRightId)) {
    state.notebookCompareConfirmed = false;
  }
  notebookCompareLeft.value = state.notebookCompareLeftId ?? "";
  notebookCompareRight.value = state.notebookCompareRightId ?? "";
  notebookCompareConfirm.checked = state.notebookCompareConfirmed;
  notebookCompareRun.disabled = options.length < 2 || !state.notebookCompareConfirmed || !state.notebookCompareLeftId || !state.notebookCompareRightId || state.notebookCompareLeftId === state.notebookCompareRightId;
  if (options.length < 2) {
    notebookComparisonResult.innerHTML = `<div class="watch-empty-state">Save at least two replay reports to compare their recorded summaries.</div>`;
  } else if (!state.notebookCompareConfirmed) {
    notebookComparisonResult.innerHTML = `<div class="watch-empty-state">Confirm that you selected the same participant in both reports. Re-confirm whenever you change either match selection.</div>`;
  }
}

function comparisonValue(row, value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (row.key === "durationMs") return formatReplayTimestamp(value);
  return `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}${row.unit === "% of samples" ? "%" : row.unit === "samples/min" ? " / min" : row.unit === "ms" ? " ms" : ` ${row.unit}`}`;
}

function renderNotebookComparison() {
  if (!notebookComparisonResult) return;
  if (!state.notebookCompareConfirmed) {
    notebookComparisonResult.innerHTML = `<div class="watch-empty-state">Confirm that you selected the same participant in both reports. Display names are not identity verification.</div>`;
    return;
  }
  const left = state.matchReports.find((report) => report.id === state.notebookCompareLeftId);
  const right = state.matchReports.find((report) => report.id === state.notebookCompareRightId);
  if (!left || !right || left.id === right.id) {
    notebookComparisonResult.innerHTML = `<div class="watch-empty-state">Choose two different saved reports.</div>`;
    return;
  }
  try {
    const comparison = compareMatchReports(left, right, { sameParticipantConfirmed: true });
    const rows = comparison.metrics.map((row) => `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${escapeHtml(comparisonValue(row, row.left))}</td><td>${escapeHtml(comparisonValue(row, row.right))}</td><td>${row.delta === null ? "—" : `${row.delta > 0 ? "+" : ""}${row.delta.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}</td></tr>`).join("");
    const inputRows = comparison.inputActivity.map((row) => `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${row.left === null ? "Unavailable" : `${row.left.toFixed(1)}%`}</td><td>${row.right === null ? "Unavailable" : `${row.right.toFixed(1)}%`}</td><td>${row.delta === null ? "—" : `${row.delta > 0 ? "+" : ""}${row.delta.toFixed(1)} percentage points`}</td></tr>`).join("");
    const contextRows = comparison.contextComparison.map((row) => `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${escapeHtml(row.left)}</td><td>${escapeHtml(row.right)}</td><td><span class="mi-context-status ${row.status}">${row.status.toUpperCase()}</span></td></tr>`).join("");
    const warnings = comparison.warnings.length
      ? `<div class="notebook-compare-warnings"><strong>Context to verify</strong><ul>${comparison.warnings.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>`
      : `<p class="notebook-compare-context">No mismatch was found in the recorded context fields. These labels still do not independently prove participant identity or make the matches identical.</p>`;
    notebookComparisonResult.innerHTML = `
      <div class="notebook-compare-heading"><div><strong>${escapeHtml(left.title)}</strong><small>${escapeHtml(left.selectedPlayerName)} · ${escapeHtml(formatDate(left.createdAt))}</small></div><span>VS</span><div><strong>${escapeHtml(right.title)}</strong><small>${escapeHtml(right.selectedPlayerName)} · ${escapeHtml(formatDate(right.createdAt))}</small></div></div>
      <h4 class="mi-compare-heading">Recorded match metrics</h4><div class="table-scroll"><table class="notebook-compare-table"><thead><tr><th>Recorded metric</th><th>Match A</th><th>Match B</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table></div>
      <h4 class="mi-compare-heading">Input-state coverage and shares</h4><p class="mi-compare-note">A field marked unavailable is not treated as zero. Changes are percentage-point differences in recorded samples, not action success.</p><div class="table-scroll"><table class="notebook-compare-table"><thead><tr><th>Input state</th><th>Match A</th><th>Match B</th><th>Difference</th></tr></thead><tbody>${inputRows}</tbody></table></div>
      <h4 class="mi-compare-heading">Match context check</h4><div class="table-scroll"><table class="notebook-compare-table"><thead><tr><th>Context field</th><th>Match A</th><th>Match B</th><th>Status</th></tr></thead><tbody>${contextRows}</tbody></table></div>
      ${warnings}<p class="notebook-compare-caveat">${escapeHtml(comparison.interpretation)}</p>`;
  } catch (error) {
    notebookComparisonResult.innerHTML = `<p class="notebook-import-error">${escapeHtml(error.message)}</p>`;
  }
}

function renderNotebook() {
  if (!notebookReportList || !notebookDetail) return;
  renderMatchIntelligence();
  setupNotebookSelects();
  const navCount = document.querySelector("#nav-notebook-count");
  if (navCount) navCount.textContent = String(state.matchReports.length);
  renderOverview();
  const currentState = document.querySelector("#notebook-current-state");
  const currentTitle = document.querySelector("#notebook-current-title");
  const currentCopy = document.querySelector("#notebook-current-copy");
  const saveButton = document.querySelector("#notebook-save-current");
  const hasReplay = Boolean(state.currentReplay?.players?.length);
  currentState.textContent = hasReplay ? "REPLAY READY" : "WAITING FOR REPLAY";
  currentState.className = hasReplay ? "label label-green" : "label label-muted";
  currentTitle.textContent = hasReplay ? (state.currentReplay.source?.filename || "Imported replay") : "No replay loaded";
  currentCopy.textContent = hasReplay
    ? `${state.currentReplay.players.length} participant(s) · ${state.currentReplay.summary?.inputCount?.toLocaleString?.() ?? 0} recorded input samples · ${state.currentReplay.summary?.deathCount ?? state.currentReplay.deaths?.length ?? 0} KO marker(s). Save a compact report without storing the raw replay.`
    : "Import a replay in Replay Review first. A notebook report stores match metadata and aggregate input summaries—not the original replay, input timeline, account IDs or video.";
  saveButton.disabled = !hasReplay;

  const allReports = state.matchReports.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  populateNotebookCompareControls(allReports);
  const query = (state.notebookQuery || "").trim().toLowerCase();
  let reports = allReports.filter((report) => !query || [report.title, report.source.fileName, report.selectedPlayerName, report.focus, report.note, report.matchContext?.playlistName].join(" ").toLowerCase().includes(query));
  const sort = state.notebookSort || "recent";
  if (sort === "oldest") reports.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  else if (sort === "longest") reports.sort((a, b) => b.summary.durationMs - a.summary.durationMs);
  else if (sort === "kos") reports.sort((a, b) => b.summary.koCount - a.summary.koCount);
  else if (sort === "samples") reports.sort((a, b) => b.summary.inputCount - a.summary.inputCount);
  if (notebookSearch && notebookSearch.value !== state.notebookQuery) notebookSearch.value = state.notebookQuery;
  if (notebookSort) notebookSort.value = sort;
  document.querySelector("#notebook-report-count").textContent = `${reports.length} shown · ${allReports.length} saved`;
  if (!allReports.length) {
    notebookReportList.innerHTML = `<div class="watch-empty-state">No saved match reviews yet. Import a replay, then save a compact report here.</div>`;
    notebookDetail.innerHTML = `<div class="eyebrow">REPORT DETAIL</div><h3>Your review archive starts here</h3><p>Save a replay summary, add notes at exact timestamps and export a portable notebook backup. Original media is never stored in the notebook.</p>`;
    state.selectedMatchReportId = null;
    return;
  }
  if (!reports.length) {
    notebookReportList.innerHTML = `<div class="watch-empty-state">No saved reviews match that search. Try a different player, focus or source filename.</div>`;
    notebookDetail.innerHTML = `<div class="eyebrow">NO SEARCH MATCHES</div><h3>Nothing found</h3><p>Clear the search or choose another term to return to the saved reviews.</p>`;
    return;
  }
  if (!reports.some((item) => item.id === state.selectedMatchReportId)) state.selectedMatchReportId = reports[0].id;
  notebookReportList.innerHTML = reports.map((report) => `
    <button class="notebook-report-card ${report.id === state.selectedMatchReportId ? "selected" : ""}" data-notebook-report="${escapeHtml(report.id)}" type="button" aria-pressed="${report.id === state.selectedMatchReportId}">
      <span class="notebook-card-top"><span>${escapeHtml(report.source.kind === "native-binary" ? `FORMAT ${report.source.formatVersion ?? "?"}` : "JSON EXPORT")}</span><span>${report.annotations.length} note(s)</span></span>
      <strong>${escapeHtml(report.title)}</strong><small>${escapeHtml(report.selectedPlayerName)} · ${report.summary.koCount} KO · ${formatReplayTimestamp(report.summary.durationMs)}</small>
      <time>${escapeHtml(formatDate(report.createdAt))}${report.matchContext?.playlistName ? ` · ${escapeHtml(report.matchContext.playlistName)}` : ""}</time>
    </button>`).join("");
  notebookReportList.querySelectorAll("[data-notebook-report]").forEach((button) => button.addEventListener("click", () => {
    state.selectedMatchReportId = button.dataset.notebookReport;
    renderNotebook();
  }));
  renderNotebookDetail(reports.find((item) => item.id === state.selectedMatchReportId));
}

function renderNotebookDetail(report) {
  if (!report) return;
  const directions = report.metrics.directionalSamples;
  const findings = report.findings.length
    ? report.findings.map((finding) => `<article class="notebook-finding"><span class="label ${finding.tag === "OBSERVED" ? "label-green" : "label-muted"}">${escapeHtml(finding.tag)}</span><strong>${escapeHtml(finding.heading)}</strong><p>${escapeHtml(finding.body)}</p></article>`).join("")
    : `<div class="watch-empty-state">No coach findings were available for this report.</div>`;
  const events = report.events.length
    ? report.events.map((item) => `<li><time>${formatReplayTimestamp(item.timestampMs)}</time><span>${escapeHtml(item.label)}</span></li>`).join("")
    : `<li><span>No KO markers were recorded.</span></li>`;
  const annotations = report.annotations.length
    ? report.annotations.map((item) => `<article class="notebook-annotation"><div><span class="label label-muted">${escapeHtml(item.type.toUpperCase())}</span><time>${formatReplayTimestamp(item.timestampMs)}</time></div><p>${escapeHtml(item.text)}</p><small>Added ${escapeHtml(formatDate(item.createdAt))}</small></article>`).join("")
    : `<div class="watch-empty-state">No annotations yet. Add a timestamped observation, question or hypothesis below.</div>`;
  notebookDetail.innerHTML = `
    <div class="notebook-detail-head"><div><div class="eyebrow">SAVED MATCH REPORT</div><h2>${escapeHtml(report.title)}</h2><p>${escapeHtml(report.source.fileName)} · ${escapeHtml(report.source.kind)} · ${report.source.formatVersion ?? "Version unavailable"}</p></div><span class="label ${report.source.checksumState === "verified" ? "label-green" : "label-muted"}">${escapeHtml(report.source.checksumState.toUpperCase())}</span></div>
    <div class="notebook-stats"><div><small>DURATION</small><strong>${formatReplayTimestamp(report.summary.durationMs)}</strong></div><div><small>PARTICIPANTS</small><strong>${report.summary.playerCount}</strong></div><div><small>INPUT SAMPLES</small><strong>${report.summary.inputCount.toLocaleString()}</strong></div><div><small>KO MARKERS</small><strong>${report.summary.koCount}</strong></div></div>
    <div class="notebook-player-row"><span>Selected participant</span><strong>${escapeHtml(report.selectedPlayerName)}</strong><span>Focus</span><strong>${escapeHtml(report.focus)}</strong></div>
    <div class="notebook-player-row"><span>Mode</span><strong>${escapeHtml(report.matchContext?.playlistName || "Not recorded")}</strong><span>Map ID</span><strong>${report.matchContext?.mapId ?? "Not recorded"}</strong></div>
    <div class="notebook-detail-grid"><section><div class="eyebrow">INPUT SUMMARY</div><h3>Recorded activity</h3><div class="notebook-metric-list"><span>Sample records<strong>${report.metrics.sampleCount.toLocaleString()}</strong></span><span>Median sample interval<strong>${report.metrics.medianIntervalMs === null ? "—" : `${report.metrics.medianIntervalMs} ms`}</strong></span><span>90th percentile interval<strong>${report.metrics.p90IntervalMs === null ? "—" : `${report.metrics.p90IntervalMs} ms`}</strong></span><span>Directional state changes<strong>${report.metrics.directionalChanges}</strong></span><span>Direction samples<strong>L ${directions.left} · R ${directions.right} · N ${directions.neutral} · Both ${directions.both}</strong></span></div></section><section><div class="eyebrow">RECORDED MOMENTS</div><h3>KO timeline</h3><ul class="notebook-event-list">${events}</ul></section></div>
    ${report.note ? `<div class="notebook-user-note"><div class="eyebrow">ORIGINAL REVIEW NOTE</div><p>${escapeHtml(report.note)}</p></div>` : ""}
    <section class="notebook-findings"><div class="eyebrow">LOCAL COACH SUMMARY</div><h3>Evidence notes</h3>${findings}<p class="notebook-caveat">Input samples and timestamp intervals are recorded data only. They do not reveal position, intent, successful actions, reaction time or controller latency.</p></section>
    <section class="notebook-annotations"><div class="eyebrow">YOUR REVIEW</div><h3>Timestamp annotations (${report.annotations.length})</h3><div class="notebook-annotation-list">${annotations}</div>
      <form id="notebook-annotation-form" class="notebook-annotation-form">
        <label>Replay time (seconds)<input name="timeSeconds" type="number" min="0" ${report.summary.durationMs > 0 ? `max="${(report.summary.durationMs / 1000).toFixed(3)}"` : `max="14400"`} step="0.001" value="0" required></label>
        <label>Label<select name="type"><option value="observation">Observation</option><option value="question">Question</option><option value="hypothesis">Hypothesis</option></select></label>
        <label class="notebook-annotation-text">Note<textarea name="text" maxlength="400" rows="2" placeholder="Describe what you saw, what you want to check, or a hypothesis to test." required></textarea></label>
        <button class="button button-primary" type="submit">Add timestamp note</button><p id="notebook-annotation-status" role="status"></p>
      </form>
    </section>
    <div class="notebook-detail-actions"><button class="button button-quiet" id="notebook-open-plan" type="button">Open linked study plan</button><button class="button button-quiet" id="notebook-export-one" type="button">Export this report</button><button class="button button-quiet" id="notebook-delete-one" type="button">Delete report</button></div>`;

  notebookDetail.querySelector("#notebook-annotation-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector("#notebook-annotation-status");
    try {
      const timeSeconds = Number(new FormData(form).get("timeSeconds"));
      state.matchReports = addMatchAnnotation(state.matchReports, report.id, {
        timestampMs: Math.round(timeSeconds * 1000),
        type: new FormData(form).get("type"),
        text: new FormData(form).get("text")
      });
      if (!saveMatchReports(state.matchReports, browserStorage)) throw new Error("Could not save the annotation. Browser storage may be full or unavailable.");
      renderNotebook();
    } catch (error) { status.textContent = error.message; }
  });
  notebookDetail.querySelector("#notebook-open-plan").addEventListener("click", () => {
    state.selectedStudyPlanId = report.studyPlanId;
    renderStudyPlans();
    navigate("pro");
  });
  notebookDetail.querySelector("#notebook-export-one").addEventListener("click", () => {
    try { downloadJson(`forge-match-report-${report.createdAt.slice(0, 10)}.json`, createMatchNotebookPack([report])); }
    catch (error) { document.querySelector("#notebook-save-status").textContent = error.message; }
  });
  notebookDetail.querySelector("#notebook-delete-one").addEventListener("click", () => {
    if (!window.confirm(`Delete the saved report “${report.title}” and its annotations?`)) return;
    state.matchReports = deleteMatchReport(state.matchReports, report.id);
    if (!saveMatchReports(state.matchReports, browserStorage)) {
      document.querySelector("#notebook-save-status").textContent = "Could not update browser storage.";
      return;
    }
    state.selectedMatchReportId = state.matchReports[0]?.id ?? null;
    state.riSelectedReportIds = state.riSelectedReportIds.filter((id) => state.matchReports.some((item) => item.id === id));
    state.riCrossMatchResult = null;
    renderNotebook();
    renderRiReportPicker();
  });
}

notebookSearch?.addEventListener("input", () => { state.notebookQuery = notebookSearch.value; renderNotebook(); });
notebookSort?.addEventListener("change", () => { state.notebookSort = notebookSort.value; renderNotebook(); });
function resetNotebookCompareConfirmation() {
  state.notebookCompareConfirmed = false;
  if (notebookCompareConfirm) notebookCompareConfirm.checked = false;
  if (notebookCompareRun) notebookCompareRun.disabled = true;
  if (notebookComparisonResult) notebookComparisonResult.innerHTML = `<div class="watch-empty-state">The report selection changed. Re-confirm that both reports represent the same participant before comparing.</div>`;
}
notebookCompareLeft?.addEventListener("change", () => {
  state.notebookCompareLeftId = notebookCompareLeft.value;
  resetNotebookCompareConfirmation();
});
notebookCompareRight?.addEventListener("change", () => {
  state.notebookCompareRightId = notebookCompareRight.value;
  resetNotebookCompareConfirmation();
});
notebookCompareConfirm?.addEventListener("change", () => {
  state.notebookCompareConfirmed = notebookCompareConfirm.checked;
  notebookCompareRun.disabled = !(state.notebookCompareConfirmed && state.notebookCompareLeftId && state.notebookCompareRightId && state.notebookCompareLeftId !== state.notebookCompareRightId && state.matchReports.length >= 2);
  notebookComparisonResult.innerHTML = state.notebookCompareConfirmed
    ? `<div class="watch-empty-state">Participant confirmation recorded for this comparison. Run the comparison to inspect differences.</div>`
    : `<div class="watch-empty-state">Confirm that you selected the same participant in both reports. Display names are not identity verification.</div>`;
});
notebookCompareRun?.addEventListener("click", renderNotebookComparison);

function initialiseNotebook() {
  setupNotebookSelects();
  document.querySelector("#notebook-save-current").addEventListener("click", () => {
    const status = document.querySelector("#notebook-save-status");
    if (!state.currentReplay) { status.textContent = "Import a replay before saving a report."; return; }
    try {
      const report = createMatchReport(state.currentReplay, {
        entityId: state.selectedCoachPlayerId,
        focus: document.querySelector("#notebook-report-focus").value,
        studyPlanId: document.querySelector("#notebook-report-plan").value,
        note: document.querySelector("#notebook-current-note").value,
        videoOffsetSeconds: activeVideoOffsetSeconds()
      });
      if (state.matchReports.length >= 300) throw new Error("The notebook has reached 300 reports. Export a backup and delete older reports before adding more.");
      state.matchReports.unshift(report);
      state.matchReports = state.matchReports.slice(0, 300);
      if (!saveMatchReports(state.matchReports, browserStorage)) {
        state.matchReports = state.matchReports.filter((item) => item.id !== report.id);
        throw new Error("Could not save the report. Browser storage may be full or unavailable.");
      }
      state.selectedMatchReportId = report.id;
      document.querySelector("#notebook-current-note").value = "";
      status.textContent = "Replay report saved locally. Original replay and video files were not stored.";
      state.riCrossMatchResult = null;
      renderNotebook();
      renderRiReportPicker();
    } catch (error) { status.textContent = error.message; }
  });
  document.querySelector("#notebook-export-all").addEventListener("click", () => {
    try { downloadJson(`forge-match-notebook-${new Date().toISOString().slice(0, 10)}.json`, createMatchNotebookPack(state.matchReports)); }
    catch (error) { document.querySelector("#notebook-save-status").textContent = error.message; }
  });
  document.querySelector("#notebook-import-open").addEventListener("click", () => notebookFileInput.click());
  notebookFileInput.addEventListener("change", async () => {
    const file = notebookFileInput.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("Notebook backup exceeds the 1 MB import limit.");
      const incoming = parseMatchNotebookPack(await file.text());
      const preview = previewMatchNotebookImport(state.matchReports, incoming);
      state.pendingNotebookImport = incoming;
      notebookImportPreview.hidden = false;
      notebookImportPreview.innerHTML = `<strong>Import preview</strong><p>${preview.additions.length} new · ${preview.duplicates.length} identical duplicate(s) · ${preview.conflicts.length} conflict(s)</p>${preview.conflicts.length ? `<p class="notebook-import-error">Conflicting report IDs detected. Nothing can be imported until the source backup is corrected.</p>` : `<button id="notebook-import-confirm" class="button button-primary" type="button">Import ${preview.additions.length} new report(s)</button>`}`;
      notebookImportPreview.querySelector("#notebook-import-confirm")?.addEventListener("click", () => {
        try {
          state.matchReports = mergeMatchNotebookReports(state.matchReports, state.pendingNotebookImport);
          if (!saveMatchReports(state.matchReports, browserStorage)) throw new Error("Import could not be saved. Check available browser storage.");
          state.pendingNotebookImport = null;
          state.riCrossMatchResult = null;
          notebookImportPreview.innerHTML = `<strong>Import complete</strong><p>New reports were added. Existing reports were preserved.</p>`;
          renderNotebook();
          renderRiReportPicker();
        } catch (error) { notebookImportPreview.innerHTML = `<p class="notebook-import-error">${escapeHtml(error.message)}</p>`; }
      });
    } catch (error) {
      state.pendingNotebookImport = null;
      notebookImportPreview.hidden = false;
      notebookImportPreview.innerHTML = `<p class="notebook-import-error">${escapeHtml(error.message)}</p>`;
    } finally { notebookFileInput.value = ""; }
  });
  renderNotebook();
}
initialiseNotebook();

// ---------------------------------------------------------------------------
// Replay Intelligence 3.0: participant comparison, KO context, event lanes and
// cross-match trend analysis from saved Match Vault summaries.
// ---------------------------------------------------------------------------
function riPercent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : "—";
}

function riMetric(value, suffix = "") {
  return Number.isFinite(value) ? `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}${suffix}` : "—";
}

function renderRiParticipantComparison(snapshot) {
  const container = document.querySelector("#ri3-participant-comparison");
  if (!container) return;
  if (!snapshot?.participants?.length) {
    container.innerHTML = `<div class="ri3-empty">Import a replay to compare the participants' recorded inputs.</div>`;
    return;
  }
  const rows = snapshot.participants.map((player) => `<tr>
    <th scope="row"><strong>${escapeHtml(player.name)}</strong><small>${player.team === null ? "Team unavailable" : `Team ${player.team}`}</small></th>
    <td>${numberText(player.sampleCount)}</td><td>${numberText(player.recordedKoCount)}</td>
    <td>${riPercent(player.directionShares.left)}</td><td>${riPercent(player.directionShares.right)}</td>
    <td>${riPercent(player.inputActivity.jump?.percent)}</td><td>${riPercent(player.inputActivity.dodgeDash?.percent)}</td>
    <td>${riMetric(player.directionChangesPerMinute, "/min")}</td><td>${riMetric(player.medianSampleIntervalMs, " ms")}</td>
  </tr>`).join("");
  container.innerHTML = `<div class="ri3-table-scroll"><table class="ri3-table"><thead><tr><th>Participant</th><th>Samples</th><th>KO markers</th><th>Left</th><th>Right</th><th>Jump active</th><th>Dodge/dash active</th><th>Direction state changes</th><th>Median sample interval</th></tr></thead><tbody>${rows}</tbody></table></div><p class="ri3-footnote">Percentages use each participant's recorded input samples as the denominator. Different sample counts and replay coverage affect comparisons; they are not player rankings.</p>`;
}

function renderRiKoContexts(snapshot) {
  const container = document.querySelector("#ri3-ko-contexts");
  if (!container) return;
  const contexts = snapshot?.koContexts ?? [];
  if (!contexts.length) {
    container.innerHTML = `<div class="ri3-empty">No KO markers were recorded in the current replay.</div>`;
    return;
  }
  container.innerHTML = contexts.map((context) => {
    const participants = context.participantWindows.map((item) => `<tr><th scope="row">${escapeHtml(item.name)}${item.isRecordedVictim ? " · recorded victim" : ""}</th><td>${numberText(item.before.sampleCount)}</td><td>${numberText(item.before.counts.jump)}</td><td>${numberText(item.before.counts.dodgeDash)}</td><td>${numberText(item.after.sampleCount)}</td><td>${numberText(item.after.counts.jump)}</td><td>${numberText(item.after.counts.dodgeDash)}</td></tr>`).join("");
    return `<details class="ri3-ko-card"><summary><span><strong>${escapeHtml(context.victimName)}</strong><small>${formatReplayTimestamp(context.timestampMs)} · ${Math.round(context.beforeMs / 1000)}s before / ${Math.round(context.afterMs / 1000)}s after</small></span><span class="ri3-ko-chevron">+</span></summary><div class="ri3-ko-detail"><div class="ri3-table-scroll"><table class="ri3-table ri3-ko-table"><thead><tr><th>Participant</th><th>Before samples</th><th>Jump before</th><th>Dodge/dash before</th><th>After samples</th><th>Jump after</th><th>Dodge/dash after</th></tr></thead><tbody>${participants}</tbody></table></div><p class="ri3-footnote">This window describes input-state samples around the marker. It does not identify the cause of the KO or confirm an attack, hit or positional change.</p><button class="button button-quiet" type="button" data-ri-review-ko="${escapeHtml(context.id)}">Review in Replay Viewer</button></div></details>`;
  }).join("");
  container.querySelectorAll("[data-ri-review-ko]").forEach((button) => button.addEventListener("click", () => {
    const context = contexts.find((item) => item.id === button.dataset.riReviewKo);
    if (!context) return;
    navigate("watch");
    startPreKoLoop({ kind: "ko", timestampMs: context.timestampMs, playerName: context.victimName, label: `KO · ${context.victimName}` });
  }));
}

function renderRiTimeline(snapshot) {
  const container = document.querySelector("#ri3-timeline");
  const count = document.querySelector("#ri3-timeline-count");
  if (!container || !count) return;
  const events = snapshot?.events ?? [];
  const durationMs = snapshot?.durationMs ?? Math.max(0, ...events.map((item) => item.timestampMs));
  count.textContent = events.length ? `${events.length} MARKERS` : "NO EVENTS";
  if (!events.length) {
    container.innerHTML = `<div class="ri3-empty">No recorded KO or sampled input-state transitions are available.</div>`;
    return;
  }
  const lanes = [
    { id: "match", label: "Match events", events: events.filter((item) => item.kind === "ko") },
    ...(snapshot.participants ?? []).map((player) => ({ id: String(player.entityId), label: player.name, events: events.filter((item) => item.kind === "input" && String(item.entityId) === String(player.entityId)) }))
  ].filter((lane) => lane.events.length);
  container.innerHTML = lanes.map((lane) => `<div class="ri3-timeline-lane"><div class="ri3-lane-label">${escapeHtml(lane.label)}<small>${lane.events.length} marker(s)</small></div><div class="ri3-lane-track"><span class="ri3-lane-baseline"></span>${lane.events.map((event) => {
    const position = durationMs > 0 ? Math.max(0, Math.min(100, event.timestampMs / durationMs * 100)) : 0;
    const eventIndex = events.indexOf(event);
    return `<button type="button" class="ri3-lane-marker ${event.kind === "ko" ? "ko" : "input"}" style="left:${position.toFixed(3)}%" data-ri-timeline-event="${eventIndex}" title="${escapeHtml(`${formatReplayTimestamp(event.timestampMs)} · ${event.label}`)}" aria-label="${escapeHtml(`${formatReplayTimestamp(event.timestampMs)} · ${event.label}`)}"></button>`;
  }).join("")}</div></div>`).join("");
  const list = `<div class="ri3-event-list">${events.slice(0, 90).map((event, index) => `<div class="ri3-event-row"><time>${formatReplayTimestamp(event.timestampMs)}</time><div><strong>${escapeHtml(event.label)}</strong><small>${escapeHtml(event.evidence)}</small></div><button type="button" class="button button-quiet" data-ri-event-open="${index}">Open in Video Review</button></div>`).join("")}</div>`;
  container.insertAdjacentHTML("beforeend", list);
  const openEvent = (eventIndex) => {
    const event = events[eventIndex];
    if (!event) return;
    navigate("watch");
    seekToReplayEvent(event, false);
  };
  container.querySelectorAll("[data-ri-timeline-event]").forEach((button) => button.addEventListener("click", () => openEvent(Number(button.dataset.riTimelineEvent))));
  container.querySelectorAll("[data-ri-event-open]").forEach((button) => button.addEventListener("click", () => openEvent(Number(button.dataset.riEventOpen))));
}

function renderRiReportPicker() {
  const container = document.querySelector("#ri3-report-picker");
  const total = document.querySelector("#ri3-report-total");
  const button = document.querySelector("#ri3-build-trends");
  const confirm = document.querySelector("#ri3-same-participant");
  const status = document.querySelector("#ri3-analysis-status");
  if (!container || !total || !button || !confirm || !status) return;
  const reports = [...state.matchReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  state.riSelectedReportIds = state.riSelectedReportIds.filter((id) => reports.some((report) => report.id === id));
  total.textContent = `${reports.length} saved report(s)`;
  if (!reports.length) {
    container.innerHTML = `<div class="ri3-empty">Save reports in Match Vault first. The original replay files are not required for aggregate cross-match analysis.</div>`;
  } else {
    container.innerHTML = reports.slice(0, 100).map((report) => {
      const checked = state.riSelectedReportIds.includes(report.id);
      const mode = report.matchContext.playlistName || "Mode unavailable";
      const map = report.matchContext.mapId === null ? "Map unavailable" : `Map ${report.matchContext.mapId}`;
      return `<label class="ri3-report-option ${checked ? "selected" : ""}"><input type="checkbox" data-ri-report-check="${escapeHtml(report.id)}" ${checked ? "checked" : ""}><span class="ri3-report-option-copy"><strong>${escapeHtml(report.title)}</strong><small>${escapeHtml(report.selectedPlayerName)} · ${escapeHtml(formatDate(report.createdAt))}</small><small>${escapeHtml(mode)} · ${escapeHtml(map)} · ${numberText(report.metrics.sampleCount)} input samples</small></span><span class="ri3-report-format">${escapeHtml(report.source.formatVersion === null ? "FORMAT ?" : `FMT ${report.source.formatVersion}`)}</span></label>`;
    }).join("");
  }
  confirm.checked = state.riSameParticipantConfirmed;
  button.disabled = state.riSelectedReportIds.length < 3 || state.riSelectedReportIds.length > 30 || !state.riSameParticipantConfirmed;
  if (state.riSelectedReportIds.length < 3) status.textContent = `Select at least three different reports (${state.riSelectedReportIds.length} selected).`;
  else if (!state.riSameParticipantConfirmed) status.textContent = "Confirm that these reports contain the same participant. Display names are not identity verification.";
  else status.textContent = `${state.riSelectedReportIds.length} reports selected. Generate descriptive trends and review context differences before interpreting them.`;
}

function renderRiCrossMatchResult() {
  const container = document.querySelector("#ri3-cross-match-result");
  if (!container) return;
  const result = state.riCrossMatchResult;
  if (!result) {
    container.innerHTML = `<div class="ri3-empty">Cross-match findings will appear here after analysis.</div>`;
    return;
  }
  const metricRows = result.metrics.map((item) => `<tr><th scope="row">${escapeHtml(item.label)}</th><td>${riMetric(item.average, item.unit === "ms" ? " ms" : item.unit === "changes/min" ? " /min" : "")}</td><td>${riMetric(item.min, item.unit === "ms" ? " ms" : "")}</td><td>${riMetric(item.max, item.unit === "ms" ? " ms" : "")}</td><td>${item.observedChange === null ? "—" : `${item.observedChange > 0 ? "+" : ""}${riMetric(item.observedChange, item.unit === "ms" ? " ms" : "")}`}</td><td>${item.availableMatches}/${result.matchesAnalysed}</td></tr>`).join("");
  const activityRows = result.inputActivity.map((item) => `<tr><th scope="row">${escapeHtml(item.label)}</th><td>${riPercent(item.averageActiveShare)}</td><td>${riPercent(item.minActiveShare)}</td><td>${riPercent(item.maxActiveShare)}</td><td>${item.availableMatches}/${result.matchesAnalysed}</td></tr>`).join("");
  const directionRows = result.directionalActivity.map((item) => `<tr><th scope="row">${escapeHtml(item.label)}</th><td>${riPercent(item.averageShare)}</td><td>${item.availableMatches}/${result.matchesAnalysed}</td></tr>`).join("");
  const warnings = result.warnings.length ? `<div class="ri3-warning-list"><strong>Context warnings</strong><ul>${result.warnings.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>` : `<p class="ri3-footnote">No context mismatch was detected in the stored fields. Missing context cannot be treated as a match.</p>`;
  const reviewCandidate = [...result.inputActivity].filter((item) => item.shareRange !== null && item.availableMatches >= 3).sort((a, b) => b.shareRange - a.shareRange)[0] ?? null;
  const candidateMarkup = reviewCandidate ? `<div class="ri3-review-candidate"><div><span class="eyebrow">REVIEW CANDIDATE · NOT A WEAKNESS SCORE</span><strong>${escapeHtml(reviewCandidate.label)}</strong><p>Its active-sample share ranged from ${riPercent(reviewCandidate.minActiveShare)} to ${riPercent(reviewCandidate.maxActiveShare)} across the selected matches. Review the videos and mode/context before deciding whether this variation matters.</p></div><button id="ri3-send-academy" class="button button-primary" type="button">Send review task to Academy ↗</button></div>` : `<div class="ri3-review-candidate"><div><span class="eyebrow">NEXT STEP</span><strong>Review comparable samples</strong><p>There is not enough consistent input coverage to identify a useful review candidate. Save more reports with timestamped input summaries.</p></div></div>`;
  container.innerHTML = `<div class="ri3-analysis-header"><div><strong>${result.matchesAnalysed} matches analysed</strong><small>${escapeHtml(formatDate(result.period.firstMatchAt))} → ${escapeHtml(formatDate(result.period.lastMatchAt))} · participant confirmation recorded</small></div><span class="label label-green">DESCRIPTIVE TRENDS</span></div>
    ${warnings}
    <div class="ri3-trend-table-wrap"><h3>Cross-match metrics</h3><div class="ri3-table-scroll"><table class="ri3-table"><thead><tr><th>Metric</th><th>Average</th><th>Min</th><th>Max</th><th>First → latest change</th><th>Coverage</th></tr></thead><tbody>${metricRows}</tbody></table></div></div>
    <div class="ri3-trend-two"><div><h3>Input activity shares</h3><div class="ri3-table-scroll"><table class="ri3-table"><thead><tr><th>Input state</th><th>Average active share</th><th>Min</th><th>Max</th><th>Coverage</th></tr></thead><tbody>${activityRows}</tbody></table></div></div><div><h3>Directional input distribution</h3><div class="ri3-table-scroll"><table class="ri3-table"><thead><tr><th>State</th><th>Average share</th><th>Coverage</th></tr></thead><tbody>${directionRows}</tbody></table></div></div></div>
    ${candidateMarkup}<p class="ri3-footnote">${escapeHtml(result.interpretation)}</p>`;
  container.querySelector("#ri3-send-academy")?.addEventListener("click", () => {
    if (!reviewCandidate) return;
    try {
      const description = `Across ${result.matchesAnalysed} saved reports, ${reviewCandidate.label.toLowerCase()} was active in ${riPercent(reviewCandidate.minActiveShare)} to ${riPercent(reviewCandidate.maxActiveShare)} of recorded input samples. Review at least two representative videos, note the mode/map context and record counterexamples before deciding whether this variation matters. The input-state percentages do not measure skill, intent or successful actions.`;
      state.academyStore = createAcademyAssignment(state.academyStore, {
        track: "game-sense",
        title: `Cross-match review · ${reviewCandidate.label}`,
        description,
        sourceReportIds: state.riSelectedReportIds
      });
      persistAcademyState();
      navigate("academy");
      const assignmentCount = document.querySelector("#academy-assignment-count");
      if (assignmentCount) assignmentCount.textContent = `${state.academyStore.assignments.filter((item) => item.status === "active").length} active`;
    } catch (error) {
      const status = document.querySelector("#ri3-analysis-status");
      status.textContent = error.message;
    }
  });
}

function buildRiCrossMatchAnalysis() {
  const status = document.querySelector("#ri3-analysis-status");
  try {
    state.riCrossMatchResult = buildCrossMatchTrends(state.matchReports, state.riSelectedReportIds, {
      sameParticipantConfirmed: state.riSameParticipantConfirmed
    });
    renderRiCrossMatchResult();
    status.textContent = `Built descriptive trends from ${state.riCrossMatchResult.matchesAnalysed} saved reports. Review warnings and sample coverage before drawing conclusions.`;
  } catch (error) {
    state.riCrossMatchResult = null;
    renderRiCrossMatchResult();
    status.textContent = error.message;
  }
  renderRiReportPicker();
}

function renderReplayIntelligence() {
  const snapshot = state.currentReplay
    ? buildReplayIntelligenceSnapshot(state.currentReplay, state.selectedCoachPlayerId)
    : null;
  state.replayIntelligence = snapshot;
  const setText = (selector, value) => { const node = document.querySelector(selector); if (node) node.textContent = value; };
  setText("#ri3-current-state", snapshot ? "Loaded" : "Not loaded");
  setText("#ri3-current-file", snapshot ? state.currentReplay.source?.filename || "Imported replay" : "Import a replay in Replay Review");
  setText("#ri3-participant-count", snapshot ? String(snapshot.participantCount) : "—");
  setText("#ri3-input-count", snapshot ? numberText(snapshot.inputSampleCount) : "—");
  setText("#ri3-ko-count", snapshot ? String(snapshot.koEventCount) : "—");
  renderRiParticipantComparison(snapshot);
  renderRiKoContexts(snapshot);
  renderRiTimeline(snapshot);
  renderRiReportPicker();
  renderRiCrossMatchResult();
  renderMatchIntelligence();
}

function miReportOptionsMarkup(selectedId = "") {
  const reports = [...state.matchReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!reports.length) return `<option value="">No saved reports available</option>`;
  return `<option value="">Choose a saved report</option>${reports.map((report) => `<option value="${escapeHtml(report.id)}" ${report.id === selectedId ? "selected" : ""}>${escapeHtml(report.title)} · ${escapeHtml(report.selectedPlayerName)} · ${escapeHtml(formatDate(report.createdAt))}</option>`).join("")}`;
}

function renderMatchIntelligence() {
  const summaryNode = document.querySelector("#mi-summary");
  const ledgerNode = document.querySelector("#mi-opponent-ledger");
  if (!summaryNode || !ledgerNode) return;
  const store = state.matchIntelligenceStore;
  const summary = buildOpponentReviewSummary(store, state.matchReports);
  summaryNode.innerHTML = [
    [summary.opponentCount, "OPPONENT LABELS"],
    [summary.observationCount, "OBSERVATIONS"],
    [summary.statusCounts.repeated, "REPEATED · EVIDENCE-LINKED"],
    [summary.missingEvidenceCount, "MISSING REPORT LINKS"]
  ].map(([value, label]) => `<article><strong>${Number(value).toLocaleString()}</strong><small>${label}</small></article>`).join("");

  const categorySelect = document.querySelector("#mi-category");
  if (categorySelect && !categorySelect.options.length) {
    categorySelect.innerHTML = TENDENCY_CATEGORIES.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.label)}</option>`).join("");
  }
  for (const id of ["mi-source-report", "mi-evidence-report"]) {
    const select = document.querySelector(`#${id}`);
    if (select) {
      const selected = select.value;
      select.innerHTML = miReportOptionsMarkup(selected);
      if (selected && [...select.options].some((option) => option.value === selected)) select.value = selected;
    }
  }
  const observationSelect = document.querySelector("#mi-evidence-observation");
  if (observationSelect) {
    const previous = observationSelect.value;
    observationSelect.innerHTML = store.observations.length
      ? `<option value="">Choose an observation</option>${[...store.observations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((item) => {
        const opponent = store.opponents.find((entry) => entry.id === item.opponentId);
        return `<option value="${escapeHtml(item.id)}">${escapeHtml(opponent?.label ?? "Unknown label")} · ${escapeHtml(item.statement.slice(0, 72))}</option>`;
      }).join("")}`
      : `<option value="">No observations available</option>`;
    if ([...observationSelect.options].some((option) => option.value === previous)) observationSelect.value = previous;
  }

  const count = document.querySelector("#mi-observation-count");
  if (count) count.textContent = `${store.observations.length} observation${store.observations.length === 1 ? "" : "s"}`;
  if (!store.observations.length) {
    ledgerNode.innerHTML = `<div class="ri3-empty">No opponent observations yet. Add a pseudonymous label and link a saved Match Vault moment.</div>`;
  } else {
    ledgerNode.innerHTML = [...store.opponents].map((opponent) => {
      const observations = store.observations.filter((item) => item.opponentId === opponent.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      if (!observations.length) return "";
      return `<section class="mi-opponent-group"><div class="mi-opponent-group-head"><div><strong>${escapeHtml(opponent.label)}</strong><small>${observations.length} saved observation${observations.length === 1 ? "" : "s"}</small></div></div>
        ${observations.map((item) => {
          const category = TENDENCY_CATEGORIES.find((entry) => entry.id === item.category)?.label ?? "Other observation";
          const support = item.evidence.filter((entry) => entry.kind === "support");
          const counter = item.evidence.filter((entry) => entry.kind === "counterexample");
          const distinctSupportReports = new Set(support.map((entry) => entry.reportId)).size;
          const statusOptions = [
            ["hypothesis", "Hypothesis", false],
            ["repeated", "Repeated", distinctSupportReports < 2],
            ["challenged", "Challenged", counter.length < 1],
            ["retired", "Retired", false]
          ].map(([value, label, disabled]) => `<option value="${value}" ${item.status === value ? "selected" : ""} ${disabled ? "disabled" : ""}>${label}${disabled ? " · needs evidence" : ""}</option>`).join("");
          const evidenceMarkup = item.evidence.map((evidence) => {
            const report = state.matchReports.find((entry) => entry.id === evidence.reportId);
            return `<li><span class="mi-evidence-type ${evidence.kind}">${evidence.kind === "support" ? "SUPPORT" : "COUNTEREXAMPLE"}</span><span>${escapeHtml(report?.title ?? "Missing Match Vault report")} · ${formatReplayTimestamp(evidence.timestampMs)}</span><button type="button" class="button button-quiet" data-mi-open-report="${escapeHtml(evidence.reportId)}" ${report ? "" : "disabled"}>Open report</button>${evidence.note ? `<small>${escapeHtml(evidence.note)}</small>` : ""}</li>`;
          }).join("");
          return `<article class="mi-observation-card" data-mi-observation="${escapeHtml(item.id)}">
            <div class="mi-observation-top"><span class="mi-category">${escapeHtml(category)}</span><span class="mi-confidence">CONFIDENCE · ${escapeHtml(item.confidence.toUpperCase())}</span></div>
            <p class="mi-observation-statement">${escapeHtml(item.statement)}</p>
            ${item.context ? `<p class="mi-observation-context">${escapeHtml(item.context)}</p>` : ""}
            <div class="mi-observation-meta"><span>${support.length} supporting</span><span>${counter.length} counterexample${counter.length === 1 ? "" : "s"}</span><span>${distinctSupportReports} supporting match${distinctSupportReports === 1 ? "" : "es"}</span></div>
            <ul class="mi-evidence-links">${evidenceMarkup}</ul>
            ${item.referenceUrl ? `<a class="mi-reference-link" href="${escapeHtml(item.referenceUrl)}" target="_blank" rel="noopener noreferrer">Open companion video / reference ↗</a>` : ""}
            <div class="mi-observation-actions"><label>Status<select data-mi-status="${escapeHtml(item.id)}">${statusOptions}</select></label><button class="button button-quiet" type="button" data-mi-delete="${escapeHtml(item.id)}">Delete observation</button></div>
          </article>`;
        }).join("")}
      </section>`;
    }).join("") || `<div class="ri3-empty">Opponent labels are ready. Add an observation to begin tracking review evidence.</div>`;
  }

  const timeline = buildMatchReviewTimeline(state.matchReports, { limit: 200 });
  const timelineNode = document.querySelector("#mi-review-timeline");
  const timelineCount = document.querySelector("#mi-timeline-count");
  if (timelineCount) timelineCount.textContent = `${timeline.length} moments`;
  if (timelineNode) {
    timelineNode.innerHTML = timeline.length
      ? timeline.map((item) => `<article class="mi-timeline-item"><div class="mi-timeline-time"><strong>${formatReplayTimestamp(item.timestampMs)}</strong><small>${escapeHtml(formatDate(item.matchCreatedAt))}</small></div><div class="mi-timeline-copy"><span>${escapeHtml(item.kind.replaceAll("-", " ").toUpperCase())}</span><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.reportTitle)} · ${escapeHtml(item.evidence)}</small></div><button class="button button-quiet" type="button" data-mi-open-report="${escapeHtml(item.reportId)}">Open match ↗</button></article>`).join("")
      : `<div class="ri3-empty">Save a match report or add a timestamp annotation to build the review timeline.</div>`;
  }
  const openButton = document.querySelector("#mi-import-open");
  if (openButton) openButton.disabled = false;
}

function persistMatchIntelligence(statusSelector) {
  if (!saveMatchIntelligenceStore(state.matchIntelligenceStore, browserStorage)) {
    throw new Error("Could not save the opponent notebook. Browser storage may be full or unavailable.");
  }
  renderMatchIntelligence();
  const status = statusSelector ? document.querySelector(statusSelector) : null;
  if (status) status.textContent = "Saved locally on this device.";
}

function setupMatchIntelligence() {
  const root = document.querySelector("#view-intelligence");
  if (!root || root.dataset.miBound) return;
  root.dataset.miBound = "1";
  const observationForm = root.querySelector("#mi-observation-form");
  observationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#mi-observation-status");
    try {
      const data = Object.fromEntries(new FormData(observationForm).entries());
      const profile = createOpponentProfile(state.matchIntelligenceStore, { label: data.opponentLabel });
      const created = createTendencyObservation(profile.store, {
        opponentId: profile.opponent.id,
        category: data.category,
        statement: data.statement,
        context: data.context,
        confidence: data.confidence,
        reportId: data.reportId,
        timestampMs: Number(data.timestampSeconds) * 1000,
        evidenceNote: data.evidenceNote,
        referenceUrl: data.referenceUrl
      }, state.matchReports);
      if (data.referenceUrl && !created.observations.at(-1)?.referenceUrl) {
        throw new Error("Companion links must use a valid HTTPS URL.");
      }
      state.matchIntelligenceStore = created;
      persistMatchIntelligence("#mi-observation-status");
      observationForm.reset();
      renderMatchIntelligence();
      status.textContent = "Observation saved as a hypothesis and linked to the selected Match Vault timestamp.";
    } catch (error) { status.textContent = error.message; }
  });

  const evidenceForm = root.querySelector("#mi-evidence-form");
  evidenceForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#mi-evidence-status");
    try {
      const data = Object.fromEntries(new FormData(evidenceForm).entries());
      state.matchIntelligenceStore = addTendencyEvidence(state.matchIntelligenceStore, data.observationId, {
        kind: data.kind,
        reportId: data.reportId,
        timestampMs: Number(data.timestampSeconds) * 1000,
        note: data.note
      }, state.matchReports);
      persistMatchIntelligence("#mi-evidence-status");
      evidenceForm.reset();
      renderMatchIntelligence();
      status.textContent = "Evidence linked. Review status has returned to Hypothesis until you reassess it.";
    } catch (error) { status.textContent = error.message; }
  });

  const ledger = root.querySelector("#mi-opponent-ledger");
  ledger.addEventListener("click", (event) => {
    const open = event.target.closest("[data-mi-open-report]");
    const remove = event.target.closest("[data-mi-delete]");
    if (open) {
      const id = open.dataset.miOpenReport;
      if (!state.matchReports.some((item) => item.id === id)) return;
      state.selectedMatchReportId = id;
      navigate("notebook");
      return;
    }
    if (remove) {
      if (!window.confirm("Delete this observation and its evidence links? The Match Vault reports will remain unchanged.")) return;
      state.matchIntelligenceStore = deleteTendencyObservation(state.matchIntelligenceStore, remove.dataset.miDelete);
      try { persistMatchIntelligence(); } catch (error) { root.querySelector("#mi-evidence-status").textContent = error.message; }
    }
  });
  ledger.addEventListener("change", (event) => {
    const select = event.target.closest("[data-mi-status]");
    if (!select) return;
    try {
      state.matchIntelligenceStore = setTendencyStatus(state.matchIntelligenceStore, select.dataset.miStatus, select.value);
      persistMatchIntelligence();
      root.querySelector("#mi-evidence-status").textContent = "Review status updated. Status labels are manually selected, not automatically inferred.";
    } catch (error) {
      root.querySelector("#mi-evidence-status").textContent = error.message;
      renderMatchIntelligence();
    }
  });

  root.querySelector("#mi-review-timeline").addEventListener("click", (event) => {
    const open = event.target.closest("[data-mi-open-report]");
    if (!open || !state.matchReports.some((item) => item.id === open.dataset.miOpenReport)) return;
    state.selectedMatchReportId = open.dataset.miOpenReport;
    navigate("notebook");
  });

  root.querySelector("#mi-export").addEventListener("click", () => {
    try {
      downloadJson(`forge-match-intelligence-${new Date().toISOString().slice(0, 10)}.json`, createMatchIntelligencePack(state.matchIntelligenceStore));
      root.querySelector("#mi-evidence-status").textContent = "Opponent notebook backup exported. Match Vault reports are exported separately.";
    } catch (error) { root.querySelector("#mi-evidence-status").textContent = error.message; }
  });
  const importInput = root.querySelector("#mi-import-file");
  root.querySelector("#mi-import-open").addEventListener("click", () => importInput.click());
  importInput.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    const previewNode = root.querySelector("#mi-import-preview");
    if (!file) return;
    try {
      const incoming = parseMatchIntelligencePack(await file.text());
      const preview = previewMatchIntelligenceImport(state.matchIntelligenceStore, incoming);
      state.pendingMatchIntelligenceImport = incoming;
      previewNode.hidden = false;
      previewNode.innerHTML = `<strong>Opponent notebook import preview</strong><p>${preview.additions.opponents.length} new label(s) · ${preview.additions.observations.length} new observation(s) · ${preview.duplicates.opponents.length + preview.duplicates.observations.length} identical duplicate(s) · ${preview.conflicts.length} conflict(s)</p>${preview.conflicts.length ? `<p class="notebook-import-error">Conflicts detected. Nothing will be imported until IDs and linked labels are reconciled.</p>` : `<button id="mi-import-confirm" class="button button-primary" type="button">Merge ${preview.additions.observations.length} observation(s)</button>`}`;
      previewNode.querySelector("#mi-import-confirm")?.addEventListener("click", () => {
        try {
          state.matchIntelligenceStore = mergeMatchIntelligenceImport(state.matchIntelligenceStore, state.pendingMatchIntelligenceImport);
          persistMatchIntelligence();
          state.pendingMatchIntelligenceImport = null;
          previewNode.innerHTML = `<strong>Import complete</strong><p>New opponent labels and observations were merged. Existing records were preserved.</p>`;
          root.querySelector("#mi-evidence-status").textContent = "Opponent notebook restored successfully.";
        } catch (error) { previewNode.innerHTML = `<p class="notebook-import-error">${escapeHtml(error.message)}</p>`; }
      });
    } catch (error) {
      state.pendingMatchIntelligenceImport = null;
      previewNode.hidden = false;
      previewNode.innerHTML = `<p class="notebook-import-error">${escapeHtml(error.message)}</p>`;
    } finally { importInput.value = ""; }
  });
  renderMatchIntelligence();
}

function setupReplayIntelligence() {
  const root = document.querySelector("#view-intelligence");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  root.querySelector("#ri3-report-picker").addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-ri-report-check]");
    if (!checkbox) return;
    const id = checkbox.dataset.riReportCheck;
    state.riSelectedReportIds = checkbox.checked
      ? [...new Set([...state.riSelectedReportIds, id])].slice(0, 30)
      : state.riSelectedReportIds.filter((item) => item !== id);
    state.riSameParticipantConfirmed = false;
    state.riCrossMatchResult = null;
    renderRiReportPicker();
    renderRiCrossMatchResult();
  });
  root.querySelector("#ri3-same-participant").addEventListener("change", (event) => {
    state.riSameParticipantConfirmed = event.target.checked;
    state.riCrossMatchResult = null;
    renderRiReportPicker();
    renderRiCrossMatchResult();
  });
  root.querySelector("#ri3-select-recent").addEventListener("click", () => {
    state.riSelectedReportIds = [...state.matchReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3).map((item) => item.id);
    state.riSameParticipantConfirmed = false;
    state.riCrossMatchResult = null;
    renderRiReportPicker();
    renderRiCrossMatchResult();
  });
  root.querySelector("#ri3-clear-selection").addEventListener("click", () => {
    state.riSelectedReportIds = [];
    state.riSameParticipantConfirmed = false;
    state.riCrossMatchResult = null;
    renderRiReportPicker();
    renderRiCrossMatchResult();
  });
  root.querySelector("#ri3-build-trends").addEventListener("click", buildRiCrossMatchAnalysis);
}

// ---------------------------------------------------------------------------
// Replay Data Viewer: scrub recorded input snapshots independently of video.
// Optional companion footage is synchronised when a local video is supplied.
// ---------------------------------------------------------------------------
const replayViewerState = document.querySelector("#replay-viewer-state");
const replayViewerPlayButton = document.querySelector("#replay-viewer-play");
const replayViewerPreviousButton = document.querySelector("#replay-viewer-prev");
const replayViewerNextButton = document.querySelector("#replay-viewer-next");
const replayViewerSpeedSelect = document.querySelector("#replay-viewer-speed");
const replayViewerScrubber = document.querySelector("#replay-viewer-scrubber");
const replayViewerTimeLabel = document.querySelector("#replay-viewer-time");
const replayViewerDurationLabel = document.querySelector("#replay-viewer-duration");
const replayViewerPositionLabel = document.querySelector("#replay-viewer-position-label");
const replayViewerCounts = document.querySelector("#replay-viewer-counts");
const replayViewerWarning = document.querySelector("#replay-viewer-warning");
const replayViewerSnapshots = document.querySelector("#replay-viewer-snapshots");
let replayViewerTimer = null;
let replayViewerLastTick = 0;

let replayViewerProgrammaticVideoPause = false;

function pauseCompanionVideoForData() {
  if (watchVideo && !watchVideo.paused) {
    replayViewerProgrammaticVideoPause = true;
    watchVideo.pause();
  }
}

function stopReplayDataPlayback() {
  if (replayViewerTimer !== null) clearInterval(replayViewerTimer);
  replayViewerTimer = null;
  replayViewerLastTick = 0;
  state.companionSyncEnabled = false;
  if (replayViewerPlayButton) replayViewerPlayButton.textContent = "Play data";
  pauseCompanionVideoForData();
}

function syncCompanionVideoAt(timestampMs, forceSeek = false) {
  if (!state.watchVideoReady || !watchVideo?.src || !Number.isFinite(timestampMs)) return false;
  const mapped = mapReplayTimeToCompanionVideo(timestampMs, activeVideoOffsetSeconds(), watchVideo.duration);
  if (mapped.status !== "ready") return false;
  const target = mapped.currentTimeSeconds;
  if (forceSeek || Math.abs(watchVideo.currentTime - target) > 0.3) watchVideo.currentTime = target;
  return true;
}

function syncCompanionVideoPlaybackAt(timestampMs) {
  if (!state.companionSyncEnabled || !state.watchVideoReady || !watchVideo?.src || !Number.isFinite(timestampMs)) return false;
  const mapped = mapReplayTimeToCompanionVideo(timestampMs, activeVideoOffsetSeconds(), watchVideo.duration);
  if (mapped.status === "before-video") {
    // The recording begins after the replay clock. Wait until the offset is reached.
    pauseCompanionVideoForData();
    return true;
  }
  if (mapped.status !== "ready") {
    pauseCompanionVideoForData();
    state.companionSyncEnabled = false;
    return false;
  }
  const target = mapped.currentTimeSeconds;
  if (Math.abs(watchVideo.currentTime - target) > 0.3) watchVideo.currentTime = target;
  watchVideo.playbackRate = state.replayViewerSpeed;
  if (watchVideo.paused) {
    watchVideo.play().catch(() => {
      state.companionSyncEnabled = false;
      document.querySelector("#watch-current-event").textContent = "The browser blocked synchronized video playback. The replay data player will continue; press play on the companion video to resume it.";
    });
  }
  return true;
}

function setReplayViewerTime(timestampMs, { syncVideo = true, stopPlayback = true } = {}) {
  if (!state.currentReplay) return;
  if (stopPlayback) stopReplayDataPlayback();
  const durationMs = getReplayViewerDurationMs(state.currentReplay);
  const next = Number.isFinite(timestampMs) ? Math.max(0, Math.min(durationMs, timestampMs)) : 0;
  state.replayViewerTimeMs = next;
  renderReplayViewer();
  if (syncVideo) syncCompanionVideoAt(next, true);
}

function renderReplayViewer() {
  const replay = state.currentReplay;
  if (!replay) {
    replayViewerState.textContent = "NO REPLAY LOADED";
    replayViewerState.className = "label label-muted";
    replayViewerPlayButton.disabled = true;
    replayViewerPreviousButton.disabled = true;
    replayViewerNextButton.disabled = true;
    replayViewerSpeedSelect.disabled = true;
    replayViewerScrubber.disabled = true;
    replayViewerScrubber.value = "0";
    replayViewerScrubber.max = "0";
    replayViewerTimeLabel.textContent = "00:00.000";
    replayViewerDurationLabel.textContent = "00:00.000";
    replayViewerPositionLabel.textContent = "Import a replay in Replay Review to begin.";
    replayViewerCounts.textContent = "No input samples";
    replayViewerWarning.hidden = true;
    replayViewerSnapshots.innerHTML = `<div class="watch-empty-state">The data viewer is ready. Import a Brawlhalla replay to inspect recorded participant input states.<p><button id="replay-viewer-open-import" class="button button-primary" type="button">Open Replay Review</button></p></div>`;
    drawReplayStageCanvas(null);
    updateReplayStudioPlayheadLabels();
    return;
  }

  const snapshot = buildReplayViewerSnapshot(replay, state.replayViewerTimeMs);
  state.replayViewerTimeMs = snapshot.positionMs;
  const hasSamples = snapshot.totalInputSamples > 0;
  replayViewerState.textContent = replay.source?.binaryParsedByForge ? `FORMAT ${replay.source.rawFormatVersion} · CHECKSUM VERIFIED` : "JSON DATA · NOT BINARY VERIFIED";
  replayViewerState.className = replay.source?.binaryParsedByForge ? "label label-green" : "label label-orange";
  const hasMoments = hasSamples || snapshot.koCount > 0;
  const previousMoment = findAdjacentReplayMoment(replay, snapshot.positionMs, -1);
  const nextMoment = findAdjacentReplayMoment(replay, snapshot.positionMs, 1);
  replayViewerPlayButton.disabled = !hasSamples || snapshot.durationMs <= 0;
  replayViewerPreviousButton.disabled = !hasMoments || previousMoment === null;
  replayViewerNextButton.disabled = !hasMoments || nextMoment === null;
  replayViewerSpeedSelect.disabled = !hasSamples;
  replayViewerSpeedSelect.value = String(state.replayViewerSpeed);
  replayViewerScrubber.disabled = !hasMoments;
  replayViewerScrubber.min = "0";
  replayViewerScrubber.max = String(Math.max(1, snapshot.durationMs));
  replayViewerScrubber.value = String(snapshot.positionMs);
  replayViewerTimeLabel.textContent = formatReplayTimestamp(snapshot.positionMs);
  replayViewerDurationLabel.textContent = formatReplayTimestamp(snapshot.durationMs);
  replayViewerPositionLabel.textContent = `${snapshot.playerCount} participants · ${snapshot.koCount} recorded KO markers · selected data time`;
  replayViewerCounts.textContent = `${snapshot.totalInputSamples.toLocaleString()} raw input samples · ${replay.source?.filename ?? "current replay"}`;

  const declaredDuration = replay.metadata?.lengthMs;
  if (Number.isFinite(declaredDuration) && snapshot.durationMs > declaredDuration) {
    const extension = snapshot.durationMs - declaredDuration;
    replayViewerWarning.hidden = false;
    replayViewerWarning.textContent = `Recorded input/KO timestamps extend ${formatReplayTimestamp(extension)} beyond the replay's declared match length. The viewer extends its timeline to include every recorded timestamp instead of clipping those final samples.`;
  } else {
    replayViewerWarning.hidden = true;
    replayViewerWarning.textContent = "";
  }
  drawReplayStageCanvas(replay);
  updateReplayStudioPlayheadLabels();

  const controlDefinitions = getReplayViewerControls();
  replayViewerSnapshots.innerHTML = snapshot.players.map((player) => {
    const flags = player.flags;
    const chips = flags
      ? controlDefinitions.map((control) => `<span class="replay-viewer-flag ${flags[control.key] ? "active" : ""}">${escapeHtml(control.label)}</span>`).join("")
      : `<span class="label label-muted">No input sample at this timestamp</span>`;
    const taunt = flags?.taunt ? `<span class="replay-viewer-flag active">Taunt ${flags.taunt}</span>` : "";
    const metadata = [
      player.team === null ? "Team unknown" : `Team ${player.team}`,
      player.heroIds.length ? `Hero ID ${player.heroIds.join(", ")}` : "Hero ID unavailable",
      `Entity ${player.entityId}`
    ].join(" · ");
    const sampleInfo = player.sampleTimestampMs === null
      ? "No prior sample"
      : `Sample ${player.sampleIndex.toLocaleString()} / ${player.sampleCount.toLocaleString()} · ${formatReplayTimestamp(player.sampleTimestampMs)} · ${player.sampleAgeMs.toLocaleString()} ms old`;
    return `<article class="replay-viewer-player"><div class="replay-viewer-player-head"><div><strong>${escapeHtml(player.name)}</strong><small>${escapeHtml(metadata)}</small></div><span class="label ${player.flags ? "label-green" : "label-muted"}">${player.flags ? "SAMPLED" : "NO SAMPLE"}</span></div><p class="replay-viewer-player-status">${escapeHtml(player.status)}</p><div class="replay-viewer-flags">${chips}${taunt}</div><div class="replay-viewer-player-foot"><span>${escapeHtml(sampleInfo)}</span><span>${player.inputStateHex ? `State ${player.inputStateHex}` : "State unavailable"}</span></div></article>`;
  }).join("");

  if (!hasSamples) {
    replayViewerPlayButton.disabled = true;
    replayViewerSnapshots.insertAdjacentHTML("beforeend", `<div class="watch-empty-state">This import has no timestamped input samples. Recorded KO markers and match metadata remain available in Replay Review, but input-state playback cannot run for this file.</div>`);
  }
}

function stepReplayViewer(direction) {
  if (!state.currentReplay) return;
  const next = findAdjacentReplayMoment(state.currentReplay, state.replayViewerTimeMs, direction);
  if (next === null) return;
  setReplayViewerTime(next);
}

function toggleReplayDataPlayback() {
  if (!state.currentReplay || !getReplayViewerDurationMs(state.currentReplay)) return;
  if (replayViewerTimer !== null) {
    stopReplayDataPlayback();
    return;
  }
  const durationMs = getReplayViewerDurationMs(state.currentReplay);
  if (state.replayViewerTimeMs >= durationMs) state.replayViewerTimeMs = 0;
  replayViewerLastTick = performance.now();
  replayViewerPlayButton.textContent = "Pause data";
  state.companionSyncEnabled = state.watchVideoReady;
  if (state.companionSyncEnabled) {
    syncCompanionVideoAt(state.replayViewerTimeMs, true);
    syncCompanionVideoPlaybackAt(state.replayViewerTimeMs);
  }
  replayViewerTimer = setInterval(() => {
    const now = performance.now();
    const delta = Math.max(0, now - replayViewerLastTick);
    replayViewerLastTick = now;
    const next = state.replayViewerTimeMs + delta * state.replayViewerSpeed;
    if (next >= durationMs) {
      state.replayViewerTimeMs = durationMs;
      renderReplayViewer();
      stopReplayDataPlayback();
      return;
    }
    state.replayViewerTimeMs = next;
    renderReplayViewer();
    syncCompanionVideoPlaybackAt(next);
  }, 100);
}

replayViewerSnapshots.addEventListener("click", (event) => {
  if (event.target.closest("#replay-viewer-open-import")) navigate("replays");
});
replayViewerPlayButton.addEventListener("click", toggleReplayDataPlayback);
replayViewerPreviousButton.addEventListener("click", () => stepReplayViewer(-1));
replayViewerNextButton.addEventListener("click", () => stepReplayViewer(1));
replayViewerScrubber.addEventListener("input", () => setReplayViewerTime(Number(replayViewerScrubber.value)));
replayViewerSpeedSelect.addEventListener("change", () => {
  const speed = Number(replayViewerSpeedSelect.value);
  state.replayViewerSpeed = [0.25, 0.5, 1, 2, 4].includes(speed) ? speed : 1;
  if (state.watchVideoReady) watchVideo.playbackRate = state.replayViewerSpeed;
});

// ---------------------------------------------------------------------------
// Replay Studio tools (Master Spec §6.3): stage visualization, annotation
// layer, clip book, import diagnostics, replay library and review report.
// All of them read the same normalized replay as the data player and store
// only user-authored metadata locally.
// ---------------------------------------------------------------------------
function getReplayIdentity(replay) {
  const checksum = replay?.integrity?.checksumStored;
  if (typeof checksum === "string" && checksum) return `sha256:${checksum}`;
  const filename = replay?.source?.filename;
  return `file:${typeof filename === "string" && filename ? filename : "unknown"}`;
}

function buildCurrentReplayDiagnostics(fileSizeBytes) {
  const replay = state.currentReplay;
  if (!replay) return null;
  const diagnostics = buildReplayDiagnostics(replay, { fileSizeBytes });
  return attachChecksumIdentity(diagnostics, replay.integrity?.checksumStored);
}

// --- Stage: recorded input lanes around the playhead -----------------------
const replayStageCanvas = document.querySelector("#replay-stage-canvas");
const replayStageStatus = document.querySelector("#replay-stage-status");

function drawReplayStageCanvas(replay) {
  if (!replayStageCanvas) return;
  try {
    if (!replay || !getReplayViewerDurationMs(replay)) {
      replayStageCanvas.getContext("2d")?.clearRect(0, 0, replayStageCanvas.width, replayStageCanvas.height);
      if (replayStageStatus) replayStageStatus.textContent = "Stage ready — import a replay to draw its recorded input lanes.";
      return;
    }
    const model = buildReplayStageModel(replay, state.replayViewerTimeMs);
    const scale = window.devicePixelRatio || 1;
    const targetWidth = Math.max(320, replayStageCanvas.clientWidth || 640);
    const targetHeight = 150;
    const pixelWidth = Math.round(targetWidth * scale);
    const pixelHeight = Math.round(targetHeight * scale);
    if (replayStageCanvas.width !== pixelWidth) replayStageCanvas.width = pixelWidth;
    if (replayStageCanvas.height !== pixelHeight) replayStageCanvas.height = pixelHeight;
    const context = replayStageCanvas.getContext("2d");
    context.save();
    context.scale(scale, scale);
    const drawn = drawReplayStage(context, model, { width: targetWidth, height: targetHeight, labelFont: "10px Inter, system-ui, sans-serif" });
    context.restore();
    if (replayStageStatus) {
      replayStageStatus.textContent = `Stage window ${formatReplayTimestamp(model.windowStartMs)} – ${formatReplayTimestamp(model.windowEndMs)} · ${model.totalWindowSamples.toLocaleString()} recorded samples in view${drawn.markersDrawn ? ` · ${drawn.markersDrawn} recorded KO marker${drawn.markersDrawn === 1 ? "" : "s"}` : ""}`;
    }
  } catch (error) {
    console.error("Replay stage could not be drawn", error);
  }
}

replayStageCanvas?.addEventListener("click", (event) => {
  if (!state.currentReplay) return;
  const model = buildReplayStageModel(state.currentReplay, state.replayViewerTimeMs);
  const span = model.windowEndMs - model.windowStartMs;
  if (span <= 0) return;
  const bounds = replayStageCanvas.getBoundingClientRect();
  if (!bounds.width) return;
  const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  setReplayViewerTime(Math.round(model.windowStartMs + ratio * span));
});
window.addEventListener("resize", () => {
  if (state.view === "watch") drawReplayStageCanvas(state.currentReplay);
});

function updateReplayStudioPlayheadLabels() {
  const label = formatReplayTimestamp(state.replayViewerTimeMs);
  for (const node of [document.querySelector("#replay-annotation-playhead"), document.querySelector("#replay-clip-playhead")]) {
    if (node) node.textContent = label;
  }
}

// --- Annotation layer -------------------------------------------------------
const replayAnnotationForm = document.querySelector("#replay-annotation-form");
const replayAnnotationNote = document.querySelector("#replay-annotation-note");
const replayAnnotationTag = document.querySelector("#replay-annotation-tag");
const replayAnnotationList = document.querySelector("#replay-annotation-list");
const replayAnnotationCount = document.querySelector("#replay-annotation-count");
const replayAnnotationStatus = document.querySelector("#replay-annotation-status");
const replayAnnotationExport = document.querySelector("#replay-annotation-export");
const replayAnnotationImportInput = document.querySelector("#replay-annotation-import");

if (replayAnnotationTag) {
  replayAnnotationTag.innerHTML = ANNOTATION_TAGS.map((tag) => `<option value="${tag.id}">${escapeHtml(tag.label)}</option>`).join("");
}

function setReplayAnnotationControlsDisabled(disabled) {
  replayAnnotationForm?.querySelectorAll("button, textarea, select").forEach((node) => { node.disabled = disabled; });
}

function renderReplayAnnotations() {
  if (!replayAnnotationList) return;
  const replay = state.currentReplay;
  const items = replay ? annotationsForReplay(state.replayAnnotationStore, getReplayIdentity(replay)) : [];
  if (replayAnnotationCount) replayAnnotationCount.textContent = `${items.length} annotation${items.length === 1 ? "" : "s"}`;
  setReplayAnnotationControlsDisabled(!replay);
  if (replayAnnotationExport) replayAnnotationExport.disabled = items.length === 0;
  if (!replay) {
    replayAnnotationList.innerHTML = `<div class="watch-empty-state">Import a replay to attach timestamped annotations.</div>`;
    return;
  }
  if (!items.length) {
    replayAnnotationList.innerHTML = `<div class="watch-empty-state">No annotations for this replay yet. Move the data player to a moment and save your first note.</div>`;
    return;
  }
  replayAnnotationList.innerHTML = items.map((item) => `
    <div class="studio-annotation">
      <div class="studio-annotation-head">
        <button type="button" class="studio-annotation-time" data-annotation-seek="${item.timestampMs}" title="Seek the data player to this timestamp">${formatReplayTimestamp(item.timestampMs)}</button>
        <span class="label studio-tag">${escapeHtml(getAnnotationTagLabel(item.tag))}</span>
        <button type="button" class="button button-quiet studio-annotation-delete" data-annotation-delete="${escapeHtml(item.id)}">Remove</button>
      </div>
      <p>${escapeHtml(item.note)}</p>
    </div>`).join("");
}

replayAnnotationForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.currentReplay || !replayAnnotationNote) return;
  try {
    const annotation = createReplayAnnotation({
      replayId: getReplayIdentity(state.currentReplay),
      timestampMs: Math.round(state.replayViewerTimeMs),
      tag: replayAnnotationTag?.value ?? "observation",
      note: replayAnnotationNote.value
    });
    state.replayAnnotationStore = addReplayAnnotation(state.replayAnnotationStore, annotation);
    saveReplayAnnotations(state.replayAnnotationStore, browserStorage);
    replayAnnotationNote.value = "";
    if (replayAnnotationStatus) replayAnnotationStatus.textContent = `Annotation saved at ${formatReplayTimestamp(annotation.timestampMs)}. Notes are your own observations, not replay data.`;
    renderReplayAnnotations();
  } catch (error) {
    if (replayAnnotationStatus) replayAnnotationStatus.textContent = error.message;
  }
});

replayAnnotationList?.addEventListener("click", (event) => {
  const seekButton = event.target.closest("[data-annotation-seek]");
  if (seekButton) {
    setReplayViewerTime(Number(seekButton.dataset.annotationSeek));
    return;
  }
  const deleteButton = event.target.closest("[data-annotation-delete]");
  if (deleteButton) {
    state.replayAnnotationStore = deleteReplayAnnotation(state.replayAnnotationStore, deleteButton.dataset.annotationDelete);
    saveReplayAnnotations(state.replayAnnotationStore, browserStorage);
    renderReplayAnnotations();
  }
});

replayAnnotationExport?.addEventListener("click", () => {
  try {
    downloadJsonFile("forge-replay-annotations.json", createReplayAnnotationPack(state.replayAnnotationStore));
    if (replayAnnotationStatus) replayAnnotationStatus.textContent = "Annotation backup exported. Notes only — no replay or video data is included.";
  } catch (error) {
    if (replayAnnotationStatus) replayAnnotationStatus.textContent = error.message;
  }
});
document.querySelector("#replay-annotation-import-open")?.addEventListener("click", () => replayAnnotationImportInput?.click());
replayAnnotationImportInput?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file || !replayAnnotationStatus) return;
  try {
    const parsed = parseReplayAnnotationPack(await file.text());
    const merge = mergeReplayAnnotationImport(state.replayAnnotationStore, parsed.annotations);
    state.replayAnnotationStore = merge.annotations;
    saveReplayAnnotations(state.replayAnnotationStore, browserStorage);
    replayAnnotationStatus.textContent = `Imported ${merge.added} annotations; ${merge.conflicting} duplicates skipped. Nothing will be overwritten.`;
    renderReplayAnnotations();
  } catch (error) {
    replayAnnotationStatus.textContent = error.message;
  }
});

// --- Clip book ---------------------------------------------------------------
const replayClipForm = document.querySelector("#replay-clip-form");
const replayClipLabel = document.querySelector("#replay-clip-label");
const replayClipList = document.querySelector("#replay-clip-list");
const replayClipCount = document.querySelector("#replay-clip-count");
const replayClipStatus = document.querySelector("#replay-clip-status");
const replayClipExport = document.querySelector("#replay-clip-export");
const replayClipImportInput = document.querySelector("#replay-clip-import");

function setReplayClipControlsDisabled(disabled) {
  replayClipForm?.querySelectorAll("button, input").forEach((node) => { node.disabled = disabled; });
}

function renderReplayClips() {
  if (!replayClipList) return;
  const replay = state.currentReplay;
  const items = replay ? clipsForReplay(state.replayClipStore, getReplayIdentity(replay)) : [];
  if (replayClipCount) replayClipCount.textContent = `${items.length} clip${items.length === 1 ? "" : "s"}`;
  setReplayClipControlsDisabled(!replay);
  if (replayClipExport) replayClipExport.disabled = items.length === 0;
  if (!replay) {
    replayClipList.innerHTML = `<div class="watch-empty-state">Import a replay to save timestamp clips.</div>`;
    return;
  }
  if (!items.length) {
    replayClipList.innerHTML = `<div class="watch-empty-state">No clips for this replay yet. A clip saves a ±4-second interval around the playhead as a review bookmark.</div>`;
    return;
  }
  replayClipList.innerHTML = items.map((item) => `
    <div class="studio-clip">
      <div class="studio-clip-head">
        <button type="button" class="studio-annotation-time" data-clip-seek="${item.startMs}" title="Seek the data player to the clip start">${formatReplayTimestamp(item.startMs)} → ${formatReplayTimestamp(item.endMs)}</button>
        <span class="label studio-clip-duration">${(item.durationMs / 1000).toLocaleString()}s</span>
        <button type="button" class="button button-quiet studio-clip-delete" data-clip-delete="${escapeHtml(item.id)}">Remove</button>
      </div>
      <p><strong>${escapeHtml(item.label)}</strong>${item.note ? ` — ${escapeHtml(item.note)}` : ""}</p>
    </div>`).join("");
}

replayClipForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.currentReplay) return;
  try {
    const clip = createReplayClip({
      replayId: getReplayIdentity(state.currentReplay),
      startMs: Math.round(state.replayViewerTimeMs),
      label: replayClipLabel?.value ?? ""
    });
    state.replayClipStore = addReplayClip(state.replayClipStore, clip);
    saveReplayClips(state.replayClipStore, browserStorage);
    if (replayClipLabel) replayClipLabel.value = "";
    if (replayClipStatus) replayClipStatus.textContent = `Clip saved: ${formatReplayTimestamp(clip.startMs)} → ${formatReplayTimestamp(clip.endMs)}. Clips are bookmarks on the replay clock, not media files.`;
    renderReplayClips();
  } catch (error) {
    if (replayClipStatus) replayClipStatus.textContent = error.message;
  }
});

replayClipList?.addEventListener("click", (event) => {
  const seekButton = event.target.closest("[data-clip-seek]");
  if (seekButton) {
    setReplayViewerTime(Number(seekButton.dataset.clipSeek));
    return;
  }
  const deleteButton = event.target.closest("[data-clip-delete]");
  if (deleteButton) {
    state.replayClipStore = deleteReplayClip(state.replayClipStore, deleteButton.dataset.clipDelete);
    saveReplayClips(state.replayClipStore, browserStorage);
    renderReplayClips();
  }
});

replayClipExport?.addEventListener("click", () => {
  try {
    downloadJsonFile("forge-replay-clips.json", createReplayClipPack(state.replayClipStore));
    if (replayClipStatus) replayClipStatus.textContent = "Clip book exported. Timestamps only — no replay, video or account data is included.";
  } catch (error) {
    if (replayClipStatus) replayClipStatus.textContent = error.message;
  }
});
document.querySelector("#replay-clip-import-open")?.addEventListener("click", () => replayClipImportInput?.click());
replayClipImportInput?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file || !replayClipStatus) return;
  try {
    const parsed = parseReplayClipPack(await file.text());
    const merge = mergeReplayClipImport(state.replayClipStore, parsed.clips);
    state.replayClipStore = merge.clips;
    saveReplayClips(state.replayClipStore, browserStorage);
    replayClipStatus.textContent = `Imported ${merge.added} clips; ${merge.conflicting} duplicates skipped. Nothing will be overwritten.`;
    renderReplayClips();
  } catch (error) {
    replayClipStatus.textContent = error.message;
  }
});

// --- Import diagnostics panel (Replay Review) --------------------------------
function renderReplayDiagnosticsPanel() {
  const panel = document.querySelector("#replay-diagnostics-panel");
  const content = document.querySelector("#replay-diagnostics-content");
  const stateLabel = document.querySelector("#replay-diagnostics-state");
  if (!panel || !content) return;
  const diagnostics = state.currentReplayDiagnostics;
  if (!diagnostics) {
    panel.hidden = true;
    if (stateLabel) stateLabel.textContent = "NO REPLAY";
    return;
  }
  panel.hidden = false;
  if (stateLabel) {
    stateLabel.textContent = diagnostics.parserPath === "native-binary" ? `FORMAT ${diagnostics.formatVersion ?? "?"}` : "JSON IMPORT";
    stateLabel.className = `label ${diagnostics.checksumValid === false ? "label-orange" : "label-green"}`;
  }
  const facts = [
    ["Parser path", diagnostics.parserPath === "native-binary" ? "Native binary reader" : "Normalized JSON import"],
    ["Format version", diagnostics.formatVersion === null ? "Not reported" : String(diagnostics.formatVersion)],
    ["Supported range", diagnostics.parserPath === "native-binary" ? (diagnostics.supportedFormat ? "Inside 268–272" : "Outside 268–272") : "JSON adapter"],
    ["Checksum", diagnostics.checksumValid === true ? "Embedded checksum matched" : diagnostics.checksumValid === false ? "Checksum mismatch" : "Not applicable to JSON imports"],
    ["File size", diagnostics.fileSizeBytes === null ? "Unavailable" : formatBytes(diagnostics.fileSizeBytes)],
    ["Declared length", diagnostics.declaredLengthMs === null ? "Not reported" : formatReplayTimestamp(diagnostics.declaredLengthMs)],
    ["Viewer coverage", formatReplayTimestamp(diagnostics.viewerDurationMs)],
    ["Recorded events", `${diagnostics.deathEventCount} KO markers · ${diagnostics.resultEntryCount ?? "no"} result entries`]
  ];
  const participantRows = diagnostics.participants.map((player) => `
    <tr><td>${escapeHtml(player.name)}</td><td>${player.team === null ? "—" : `Team ${player.team}`}</td><td>${player.sampleCount.toLocaleString()}</td><td>${player.firstSampleMs === null ? "—" : formatReplayTimestamp(player.firstSampleMs)}</td><td>${player.lastSampleMs === null ? "—" : formatReplayTimestamp(player.lastSampleMs)}</td></tr>`).join("");
  const qualityItems = diagnostics.quality.checks.map((check) => `<li class="diagnostics-quality-${check.status}"><strong>${escapeHtml(check.label)}:</strong> ${escapeHtml(check.detail)}</li>`).join("");
  content.innerHTML = `
    <div class="diagnostics-facts">${facts.map(([term, detail]) => `<div class="diagnostics-fact"><span>${escapeHtml(term)}</span><strong>${escapeHtml(detail)}</strong></div>`).join("")}</div>
    <h4>Participant records</h4>
    <div class="ri3-table-wrap"><table class="diagnostics-table"><thead><tr><th>Participant</th><th>Team</th><th>Input samples</th><th>First sample</th><th>Last sample</th></tr></thead><tbody>${participantRows}</tbody></table></div>
    <h4>Quality checks</h4>
    <ul class="diagnostics-quality">${qualityItems}</ul>
    ${diagnostics.coverage.length ? `<h4>Coverage notes</h4><ul class="diagnostics-quality">${diagnostics.coverage.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>` : ""}
    ${diagnostics.warnings.length ? `<h4>Parser warnings</h4><ul class="diagnostics-quality diagnostics-quality-warn">${diagnostics.warnings.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>` : ""}
    <p class="studio-boundary-note">${escapeHtml(diagnostics.boundaries.join(" "))}</p>`;
}

// --- Replay library (import history metadata) --------------------------------
const replayLibraryList = document.querySelector("#replay-library-list");
const replayLibraryCount = document.querySelector("#replay-library-count");
const replayLibraryStatus = document.querySelector("#replay-library-status");
const replayLibraryExport = document.querySelector("#replay-library-export");
const replayLibraryClear = document.querySelector("#replay-library-clear");

function renderReplayLibrary() {
  if (!replayLibraryList) return;
  const entries = sortReplayLibrary(state.replayLibrary);
  if (replayLibraryCount) replayLibraryCount.textContent = `${entries.length} import${entries.length === 1 ? "" : "s"} recorded`;
  if (replayLibraryExport) replayLibraryExport.disabled = entries.length === 0;
  if (replayLibraryClear) replayLibraryClear.disabled = entries.length === 0;
  if (!entries.length) {
    replayLibraryList.innerHTML = `<div class="watch-empty-state">No imports recorded yet. Import metadata (never replay or video contents) is kept here after each successful import.</div>`;
    return;
  }
  replayLibraryList.innerHTML = entries.map((entry) => `
    <div class="studio-library-entry">
      <div class="studio-library-main">
        <strong>${escapeHtml(entry.filename)}</strong>
        <small>${escapeHtml(summarizeReplayDiagnostics(entry))} · imported ${entry.importCount}× · last ${escapeHtml(entry.lastImportedAt ? new Date(entry.lastImportedAt).toLocaleString() : "unknown date")}</small>
      </div>
      <div class="studio-library-tools">
        <select data-library-tag="${escapeHtml(entry.id)}" aria-label="Library tag for ${escapeHtml(entry.filename)}">
          ${REPLAY_LIBRARY_TAGS.map((tag) => `<option value="${tag.id}"${entry.tag === tag.id ? " selected" : ""}>${escapeHtml(tag.label)}</option>`).join("")}
        </select>
        <button type="button" class="button button-quiet" data-library-delete="${escapeHtml(entry.id)}">Remove</button>
      </div>
    </div>`).join("");
}

replayLibraryList?.addEventListener("change", (event) => {
  const select = event.target.closest("[data-library-tag]");
  if (!select) return;
  try {
    state.replayLibrary = setReplayLibraryTag(state.replayLibrary, select.dataset.libraryTag, select.value);
    saveReplayLibrary(state.replayLibrary, browserStorage);
  } catch (error) {
    if (replayLibraryStatus) replayLibraryStatus.textContent = error.message;
  }
});
replayLibraryList?.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-library-delete]");
  if (!deleteButton) return;
  state.replayLibrary = deleteReplayLibraryEntry(state.replayLibrary, deleteButton.dataset.libraryDelete);
  saveReplayLibrary(state.replayLibrary, browserStorage);
  renderReplayLibrary();
});
replayLibraryExport?.addEventListener("click", () => {
  downloadJsonFile("forge-replay-library.json", { format: "forge-replay-library", version: 1, entries: sortReplayLibrary(state.replayLibrary) });
  if (replayLibraryStatus) replayLibraryStatus.textContent = "Library metadata exported. File names and import facts only — replay and video contents are never stored.";
});
replayLibraryClear?.addEventListener("click", () => {
  state.replayLibrary = [];
  saveReplayLibrary(state.replayLibrary, browserStorage);
  if (replayLibraryStatus) replayLibraryStatus.textContent = "Import history cleared. Loaded replays in this session stay available.";
  renderReplayLibrary();
});

// --- Review report ------------------------------------------------------------
const replayReportNote = document.querySelector("#replay-report-note");
const replayReportBuild = document.querySelector("#replay-report-build");
const replayReportCopy = document.querySelector("#replay-report-copy");
const replayReportDownload = document.querySelector("#replay-report-download");
const replayReportExportMd = document.querySelector("#replay-report-export-md");
const replayReportExportCsv = document.querySelector("#replay-report-export-csv");
const replayReportExportHtml = document.querySelector("#replay-report-export-html");
const replayReportOutput = document.querySelector("#replay-report-output");
const replayReportStatus = document.querySelector("#replay-report-status");
let lastReplayReportText = "";
let lastReplayReport = null;

function renderReplayReportPanel() {
  const ready = Boolean(state.currentReplay && state.currentReplayDiagnostics);
  if (replayReportNote) replayReportNote.disabled = !ready;
  if (replayReportBuild) replayReportBuild.disabled = !ready;
  if (replayReportCopy) replayReportCopy.disabled = !lastReplayReportText;
  if (replayReportDownload) replayReportDownload.disabled = !lastReplayReportText;
  const exportReady = Boolean(lastReplayReport);
  if (replayReportExportMd) replayReportExportMd.disabled = !exportReady;
  if (replayReportExportCsv) replayReportExportCsv.disabled = !exportReady;
  if (replayReportExportHtml) replayReportExportHtml.disabled = !exportReady;
  if (!ready && replayReportOutput) {
    replayReportOutput.hidden = true;
    replayReportOutput.textContent = "";
  }
}

replayReportBuild?.addEventListener("click", () => {
  if (!state.currentReplay || !state.currentReplayDiagnostics) return;
  try {
    const report = buildReplayReviewReport({
      diagnostics: state.currentReplayDiagnostics,
      reviewPositionMs: Math.round(state.replayViewerTimeMs),
      note: replayReportNote?.value ?? "",
      annotations: annotationsForReplay(state.replayAnnotationStore, getReplayIdentity(state.currentReplay)),
      clips: clipsForReplay(state.replayClipStore, getReplayIdentity(state.currentReplay))
    });
    lastReplayReportText = renderReplayReviewReportText(report);
    lastReplayReport = report;
    if (replayReportOutput) {
      replayReportOutput.hidden = false;
      replayReportOutput.textContent = lastReplayReportText;
    }
    if (replayReportStatus) replayReportStatus.textContent = `Report built from import facts, ${report.annotationCount} annotations and ${report.clipCount} clips. Exportable as Markdown, CSV and HTML — observations are labelled as yours, not as replay data.`;
  } catch (error) {
    if (replayReportStatus) replayReportStatus.textContent = error.message;
  }
});
replayReportCopy?.addEventListener("click", async () => {
  if (!lastReplayReportText) return;
  try {
    await navigator.clipboard.writeText(lastReplayReportText);
    if (replayReportStatus) replayReportStatus.textContent = "Report copied to the clipboard.";
  } catch (error) {
    if (replayReportStatus) replayReportStatus.textContent = "Clipboard access was refused by the browser. Use the download button instead.";
    console.error("Clipboard write failed", error);
  }
});
replayReportDownload?.addEventListener("click", () => {
  if (!lastReplayReportText) return;
  downloadTextFile("forge-replay-review-report.txt", lastReplayReportText);
});
replayReportExportMd?.addEventListener("click", () => {
  if (!lastReplayReport) return;
  try {
    downloadTextFile("forge-replay-review-report.md", buildReportMarkdown(lastReplayReport));
    if (replayReportStatus) replayReportStatus.textContent = "Markdown export saved — boundaries included in the document.";
  } catch (error) { if (replayReportStatus) replayReportStatus.textContent = `Markdown export failed: ${error.message}`; }
});
replayReportExportCsv?.addEventListener("click", () => {
  if (!lastReplayReport) return;
  try {
    const blob = new Blob([buildReportCsv(lastReplayReport)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "forge-replay-review-report.csv";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    if (replayReportStatus) replayReportStatus.textContent = "CSV export saved — facts, annotations, clips and boundaries as rows.";
  } catch (error) { if (replayReportStatus) replayReportStatus.textContent = `CSV export failed: ${error.message}`; }
});
replayReportExportHtml?.addEventListener("click", () => {
  if (!lastReplayReport) return;
  try {
    const blob = new Blob([buildReportHtml(lastReplayReport)], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "forge-replay-review-report.html";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    if (replayReportStatus) replayReportStatus.textContent = "HTML export saved — open it in any browser; it is a standalone document.";
  } catch (error) { if (replayReportStatus) replayReportStatus.textContent = `HTML export failed: ${error.message}`; }
});

function renderReplayStudioPanels() {
  renderReplayAnnotations();
  renderReplayClips();
  renderReplayReportPanel();
  renderReplayLibrary();
}

// ---------------------------------------------------------------------------
// Companion Video Lab: optional local footage plus the replay-data timeline.
// A .replay file is never misrepresented as a playable video container.
// ---------------------------------------------------------------------------
const watchVideo = document.querySelector("#match-video");
const watchVideoInput = document.querySelector("#watch-video-file");
const watchVideoStatus = document.querySelector("#watch-video-status");
const watchOffsetInput = document.querySelector("#watch-offset");
const watchEventList = document.querySelector("#watch-event-list");
const watchTimelineVisual = document.querySelector("#watch-timeline-visual");
const watchFilterPlayer = document.querySelector("#watch-filter-player");
const watchFilterKind = document.querySelector("#watch-filter-kind");
const watchFilterQuery = document.querySelector("#watch-filter-query");
const coachPlayerSelect = document.querySelector("#coach-player-select");
const coachChatLog = document.querySelector("#coach-chat-log");
let currentCoachSpeech = null;

function activeVideoOffsetSeconds() {
  const value = Number(watchOffsetInput?.value ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function updateWatchVideoState(status = "waiting") {
  const ready = status === "ready";
  const hasSource = Boolean(state.watchVideoUrl);
  state.watchVideoReady = ready;
  document.querySelector("#watch-video-empty").hidden = ready;
  document.querySelector("#watch-rewind").disabled = !ready;
  document.querySelector("#watch-loop-stop").disabled = !ready || !state.activeLoop;
  document.querySelector("#watch-speed").disabled = !ready;
  // A failed video must remain removable; clearing is a source-management action,
  // not a playback action.
  document.querySelector("#watch-video-clear").disabled = !hasSource;
  const label = status === "ready" ? "VIDEO READY" : status === "loading" ? "VIDEO LOADING" : status === "error" ? "VIDEO ERROR" : "WAITING FOR VIDEO";
  document.querySelector("#watch-player-state").textContent = label;
  document.querySelector("#watch-player-state").className = status === "ready" ? "label label-green" : status === "error" ? "label label-orange" : "label label-muted";
}

function stopWatchLoop() {
  state.activeLoop = null;
  document.querySelector("#watch-loop-status").textContent = "Normal playback";
  document.querySelector("#watch-loop-stop").disabled = true;
}

function seekToReplayEvent(event, shouldPlay = true) {
  if (!state.watchVideoReady || !watchVideo?.src) {
    document.querySelector("#watch-current-event").textContent = `Replay data selected at ${formatReplayTimestamp(event.timestampMs)}. Add a supported companion video to view footage at this moment.`;
    setReplayViewerTime(event.timestampMs, { syncVideo: false });
    return;
  }
  setReplayViewerTime(event.timestampMs, { syncVideo: false });
  const mapped = mapReplayTimeToCompanionVideo(event.timestampMs, activeVideoOffsetSeconds(), watchVideo.duration);
  if (mapped.status === "before-video") {
    document.querySelector("#watch-current-event").textContent = "This event is before the selected video's starting point. Reduce the video offset to align it.";
    return;
  }
  if (mapped.status !== "ready") {
    document.querySelector("#watch-current-event").textContent = "This event falls beyond the end of the selected video or has invalid timing. Adjust the offset or choose a longer recording.";
    return;
  }
  stopWatchLoop();
  watchVideo.currentTime = mapped.currentTimeSeconds;
  document.querySelector("#watch-current-event").textContent = `${event.label} · replay ${formatReplayTimestamp(event.timestampMs)} · video ${mapped.currentTimeSeconds.toFixed(2)}s`;
  if (shouldPlay) watchVideo.play().catch(() => {
    document.querySelector("#watch-current-event").textContent += " · Press play if your browser blocked playback.";
  });
}

function startPreKoLoop(event) {
  setReplayViewerTime(event.timestampMs, { syncVideo: false });
  if (event.kind !== "ko") return;
  if (!state.watchVideoReady || !watchVideo?.src) {
    document.querySelector("#watch-current-event").textContent = `KO marker selected at ${formatReplayTimestamp(event.timestampMs)}. The replay data viewer is positioned at this moment; no companion video is loaded.`;
    return;
  }
  const mapped = mapReplayTimeToCompanionVideo(event.timestampMs, activeVideoOffsetSeconds(), watchVideo.duration);
  if (mapped.status !== "ready") {
    document.querySelector("#watch-current-event").textContent = "KO timestamp is outside this video's current alignment. Adjust the video offset.";
    return;
  }
  const koVideoTime = mapped.currentTimeSeconds;
  const start = Math.max(0, koVideoTime - 10);
  const end = koVideoTime;
  if (end - start < 0.25) {
    document.querySelector("#watch-current-event").textContent = "This recording does not contain enough lead-up footage for a useful pre-KO loop.";
    return;
  }
  state.activeLoop = { start, end };
  watchVideo.currentTime = start;
  document.querySelector("#watch-loop-status").textContent = `Looping ${Math.max(0, end - start).toFixed(1)}s before KO`;
  document.querySelector("#watch-loop-stop").disabled = false;
  document.querySelector("#watch-current-event").textContent = `Reviewing the 10-second lead-up to ${event.playerName}'s KO at ${formatReplayTimestamp(event.timestampMs)}.`;
  watchVideo.play().catch(() => {
    document.querySelector("#watch-current-event").textContent += " Press play to begin the loop.";
  });
}

function buildWatchDrill(event) {
  state.activeWatchEvent = event;
  const copy = document.querySelector("#watch-drill-copy");
  const controls = document.querySelector("#watch-drill-controls");
  if (event.kind !== "ko") {
    copy.textContent = `${event.label} was recorded at ${formatReplayTimestamp(event.timestampMs)}. ${state.watchVideoReady ? "Use the companion video to inspect its context" : "The data viewer is positioned at this timestamp; a separate video is required to inspect rendered gameplay"}. An input-state transition is not proof of a hit.`;
    controls.innerHTML = `<span class="label label-muted">INPUT EVENT SELECTED</span>`;
    return;
  }
  copy.textContent = `Review ${event.playerName}'s KO at ${formatReplayTimestamp(event.timestampMs)}. Before judging the decision, identify the opponent's visible threat, your stage position, and the input that followed. This is an observation prompt, not a game-state rewind. ${state.watchVideoReady ? "Use the loaded companion video to inspect the scene." : "Load separate companion footage to inspect the rendered scene."}`;
  controls.innerHTML = `<button class="button button-primary" id="watch-drill-loop" type="button" ${state.watchVideoReady ? "" : "disabled"}>Loop 10 seconds before KO</button><span class="label label-orange">DECISION REVIEW · NO AUTOMATIC GRADE</span>`;
  controls.querySelector("#watch-drill-loop")?.addEventListener("click", () => startPreKoLoop(event));
}

function renderWatchTimeline() {
  if (!state.currentReplay) {
    document.querySelector("#watch-event-count").textContent = "NO REPLAY";
    watchEventList.innerHTML = `<div class="watch-empty-state">Load a replay in Replay Review first. Then come back here to inspect its moments.</div>`;
    watchTimelineVisual.innerHTML = `<div class="watch-timeline-empty">Import a replay to build the timeline.</div>`;
    document.querySelector("#watch-timeline-duration").textContent = "Duration unavailable";
    watchFilterPlayer.innerHTML = `<option value="all">All participants</option>`;
    document.querySelector("#watch-current-event").textContent = "Import a replay to populate the event timeline.";
    document.querySelector("#watch-drill-copy").textContent = "Choose a KO event above to create a short review exercise.";
    document.querySelector("#watch-drill-controls").innerHTML = `<span class="label label-muted">WAITING FOR MATCH MOMENT</span>`;
    return;
  }
  const replay = state.currentReplay;
  const playerOptions = replay.players.map((player) => `<option value="${player.entityId}">${escapeHtml(player.name)}</option>`).join("");
  const optionsMarkup = `<option value="all">All participants</option>${playerOptions}`;
  if (watchFilterPlayer.innerHTML !== optionsMarkup) watchFilterPlayer.innerHTML = optionsMarkup;
  if (!["all", ...replay.players.map((player) => String(player.entityId))].includes(state.watchFilterPlayer)) state.watchFilterPlayer = "all";
  watchFilterPlayer.value = state.watchFilterPlayer;
  watchFilterKind.value = state.watchFilterKind;
  if (watchFilterQuery.value !== state.watchFilterQuery) watchFilterQuery.value = state.watchFilterQuery;

  const allEvents = buildReplayTimelineEvents(replay, 100);
  const baseEvents = allEvents.filter((item) => item.kind === "ko" || item.kind === "input").slice(0, 1000);
  const query = state.watchFilterQuery.trim().toLowerCase();
  const events = baseEvents.filter((item) =>
    (state.watchFilterPlayer === "all" || String(item.entityId) === state.watchFilterPlayer) &&
    (state.watchFilterKind === "all" || item.kind === state.watchFilterKind) &&
    (!query || `${item.label} ${item.evidence} ${item.playerName}`.toLowerCase().includes(query))
  ).sort((a, b) => a.timestampMs - b.timestampMs);
  const durationMs = getReplayViewerDurationMs(replay);
  document.querySelector("#watch-event-count").textContent = `${events.length} / ${baseEvents.length} MOMENTS`;
  document.querySelector("#watch-timeline-duration").textContent = durationMs ? formatReplayTimestamp(durationMs) : "Duration unavailable";
  if (!events.length) {
    watchEventList.innerHTML = `<div class="watch-empty-state">No timeline moments match the selected filters.</div>`;
    watchTimelineVisual.innerHTML = `<div class="watch-timeline-empty">No visible markers for this filter.</div>`;
    return;
  }

  const markerPositions = computeTimelineMarkerOffsets(events, durationMs);
  // Markers are positioned on the visible track bar's scale, not the raw
  // container: the bar is inset 10px per side inside .watch-timeline-visual,
  // so a plain percentage of the container would place edge markers ~10px
  // outside the bar. calc() resolves the inset against the container width.
  const formatMarkerLeft = (percent) => `calc(10px + (100% - 20px) * ${(Math.max(0, Math.min(100, percent)) / 100).toFixed(6)})`;
  watchTimelineVisual.innerHTML = `<div class="watch-timeline-track"></div>${events.map((event, index) => {
    return `<button type="button" class="watch-timeline-marker ${event.kind === "ko" ? "ko" : "input"}" style="left:${formatMarkerLeft(markerPositions[index])}" data-timeline-marker="${index}" aria-label="${escapeHtml(`${formatReplayTimestamp(event.timestampMs)} · ${event.label}`)}" title="${escapeHtml(`${formatReplayTimestamp(event.timestampMs)} · ${event.label}`)}"></button>`;
  }).join("")}`;
  // Positions are also applied through the CSSOM after insertion: attribute
  // parsing has shown timing quirks in some WebViews, and the CSSOM write is
  // the guaranteed path for the marker hit-target separation.
  watchTimelineVisual.querySelectorAll("[data-timeline-marker]").forEach((button) => {
    const index = Number(button.dataset.timelineMarker);
    if (Number.isInteger(index) && markerPositions[index] !== undefined) button.style.left = formatMarkerLeft(markerPositions[index]);
  });
  watchEventList.innerHTML = events.slice(0, 250).map((event, index) => `
    <div class="watch-event-row ${event.kind === "ko" ? "watch-event-ko" : ""}">
      <div class="watch-event-time">${formatReplayTimestamp(event.timestampMs)}</div>
      <div class="watch-event-copy"><strong>${escapeHtml(event.label)}</strong><small>${escapeHtml(event.evidence)}</small></div>
      <div class="watch-event-actions"><button type="button" data-seek-event="${index}" ${state.watchVideoReady ? "" : "disabled"}>Play video</button><button type="button" data-drill-event="${index}">Review</button></div>
    </div>`).join("");
  watchTimelineVisual.querySelectorAll("[data-timeline-marker]").forEach((button) => button.addEventListener("click", () => {
    const event = events[Number(button.dataset.timelineMarker)];
    if (event) seekToReplayEvent(event, false);
  }));
  const eventCache = events.slice(0, 250);
  watchEventList.querySelectorAll("[data-seek-event]").forEach((button) => button.addEventListener("click", () => {
    const event = eventCache[Number(button.dataset.seekEvent)];
    seekToReplayEvent(event);
  }));
  watchEventList.querySelectorAll("[data-drill-event]").forEach((button) => button.addEventListener("click", () => {
    const event = eventCache[Number(button.dataset.drillEvent)];
    setReplayViewerTime(event.timestampMs, { syncVideo: false });
    buildWatchDrill(event);
    if (event.kind === "ko") startPreKoLoop(event);
  }));
}

watchFilterPlayer?.addEventListener("change", () => { state.watchFilterPlayer = watchFilterPlayer.value; renderWatchTimeline(); });
watchFilterKind?.addEventListener("change", () => { state.watchFilterKind = watchFilterKind.value; renderWatchTimeline(); });
watchFilterQuery?.addEventListener("input", () => { state.watchFilterQuery = watchFilterQuery.value; renderWatchTimeline(); });

function renderCoachPanel() {
  const replay = state.currentReplay;
  const title = document.querySelector("#coach-title");
  const select = coachPlayerSelect;
  const summary = document.querySelector("#coach-summary");
  const insights = document.querySelector("#coach-insights");
  const speak = document.querySelector("#coach-speak");
  const ask = document.querySelector("#coach-ask");
  const startCycleButton = document.querySelector("#coach-start-cycle");
  const question = document.querySelector("#coach-question");
  if (!replay?.players?.length) {
    title.textContent = "Waiting for match evidence";
    select.disabled = true;
    select.innerHTML = `<option>Import a replay first</option>`;
    summary.textContent = "Load a replay and Forge will build an input profile, KO review notes and a suggested drill.";
    insights.innerHTML = `<div class="watch-empty-state">No analysis yet.</div>`;
    speak.disabled = true;
    ask.disabled = true;
    question.disabled = true;
    if (startCycleButton) startCycleButton.disabled = true;
    document.querySelector("#watch-style-card").textContent = "A style profile will appear after a replay is loaded. This is a summary of recorded input activity, not a playable AI ghost.";
    return;
  }
  select.disabled = false;
  select.innerHTML = replay.players.map((player) => `<option value="${player.entityId}">${escapeHtml(player.name)} · Team ${player.team ?? "?"}</option>`).join("");
  if (!replay.players.some((player) => player.entityId === state.selectedCoachPlayerId)) state.selectedCoachPlayerId = replay.players[0].entityId;
  select.value = String(state.selectedCoachPlayerId);
  const brief = buildPlayerCoachBrief(replay, state.selectedCoachPlayerId);
  title.textContent = brief.title;
  summary.textContent = brief.summary;
  insights.innerHTML = brief.insights.map((insight) => `
    <article class="coach-insight"><div class="coach-insight-top"><strong>${escapeHtml(insight.heading)}</strong><span class="label ${insight.tag === "OBSERVED" ? "label-green" : "label-muted"}">${escapeHtml(insight.tag)}</span></div><p>${escapeHtml(insight.body)}</p></article>`).join("");
  speak.disabled = false;
  ask.disabled = false;
  question.disabled = false;
  if (startCycleButton) startCycleButton.disabled = false;

  const metrics = brief.metrics;
  const profileText = metrics?.sampleCount
    ? `${brief.focus} has the highest active-sample share among the tracked movement and awareness categories. Direction changes: ${metrics.movement.directionStateChanges}; median input-sample interval: ${metrics.rhythm.medianIntervalMs ?? "unavailable"} ms; dodge/dash active samples: ${metrics.activeSamples.dodgeDash}; jump active samples: ${metrics.activeSamples.jump}. These values describe recorded inputs, not a player's position, intent or skill.`
    : "No input stream was included in this replay export.";
  document.querySelector("#watch-style-card").textContent = profileText;
}

function renderWatchLab() {
  renderReplayViewer();
  renderWatchTimeline();
  renderCoachPanel();
  renderMentorReport();
  renderPracticeCyclePanel();
  renderAdaptiveStudio();
  if (state.currentReplay) {
    document.querySelector("#watch-current-event").textContent = "Replay loaded. Use the data player above; companion footage is optional and must be a separate video recording.";
  }
}

watchVideoInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const extension = file.name.toLowerCase().split(".").at(-1);
  if (!(file.type.startsWith("video/") || ["mp4", "webm", "ogv", "ogg", "mov", "m4v"].includes(extension))) {
    watchVideoStatus.textContent = "Choose a supported video file (MP4/WebM recommended).";
    event.target.value = "";
    return;
  }
  if (state.watchVideoUrl) URL.revokeObjectURL(state.watchVideoUrl);
  state.watchVideoUrl = URL.createObjectURL(file);
  stopWatchLoop();
  watchVideo.src = state.watchVideoUrl;
  watchVideo.load();
  watchVideoStatus.textContent = `${file.name} · ${formatBytes(file.size)} · local only`;
  updateWatchVideoState("loading");
  renderWatchTimeline();
  event.target.value = "";
});

watchVideo.addEventListener("loadedmetadata", () => {
  if (!Number.isFinite(watchVideo.duration) || watchVideo.duration <= 0) {
    watchVideoStatus.textContent = "The selected video does not expose a finite playable duration.";
    updateWatchVideoState("error");
    renderWatchTimeline();
    return;
  }
  updateWatchVideoState("ready");
  if (replayViewerTimer !== null) {
    state.companionSyncEnabled = true;
    syncCompanionVideoPlaybackAt(state.replayViewerTimeMs);
  } else {
    syncCompanionVideoAt(state.replayViewerTimeMs, true);
  }
  if (watchVideo.duration && Number.isFinite(watchVideo.duration)) {
    watchVideoStatus.textContent += ` · ${Math.floor(watchVideo.duration / 60)}:${String(Math.floor(watchVideo.duration % 60)).padStart(2, "0")}`;
  }
});
watchVideo.addEventListener("error", () => {
  state.activeLoop = null;
  state.companionSyncEnabled = false;
  watchVideoStatus.textContent = "The browser could not decode this video. Try an MP4 (H.264/AAC) or WebM recording, or clear this file.";
  updateWatchVideoState("error");
  renderWatchTimeline();
});
watchVideo.addEventListener("pause", () => {
  if (replayViewerProgrammaticVideoPause) {
    replayViewerProgrammaticVideoPause = false;
    return;
  }
  if (replayViewerTimer !== null) state.companionSyncEnabled = false;
});
watchVideo.addEventListener("play", () => {
  if (replayViewerTimer !== null) state.companionSyncEnabled = true;
});
watchVideo.addEventListener("timeupdate", () => {
  const loop = state.activeLoop;
  if (loop && watchVideo.currentTime >= loop.end) {
    watchVideo.currentTime = loop.start;
    watchVideo.play().catch(() => {
      state.activeLoop = null;
      document.querySelector("#watch-loop-status").textContent = "Loop paused by browser";
      document.querySelector("#watch-loop-stop").disabled = true;
      document.querySelector("#watch-current-event").textContent = "The browser blocked loop playback. Use the companion video player's play control to continue reviewing.";
    });
  }
});
document.querySelector("#watch-video-clear").addEventListener("click", () => {
  stopWatchLoop();
  if (state.watchVideoUrl) URL.revokeObjectURL(state.watchVideoUrl);
  state.watchVideoUrl = null;
  state.companionSyncEnabled = false;
  watchVideo.pause();
  watchVideo.removeAttribute("src");
  watchVideo.load();
  watchVideoStatus.textContent = "No video loaded";
  document.querySelector("#watch-loop-status").textContent = "Normal playback";
  updateWatchVideoState("waiting");
  renderWatchTimeline();
});
document.querySelector("#watch-rewind").addEventListener("click", () => {
  if (state.watchVideoReady && watchVideo.src) watchVideo.currentTime = Math.max(0, watchVideo.currentTime - 10);
});
document.querySelector("#watch-loop-stop").addEventListener("click", stopWatchLoop);
document.querySelector("#watch-speed").addEventListener("change", (event) => {
  watchVideo.playbackRate = Number(event.target.value) || 1;
});
watchOffsetInput.addEventListener("change", () => {
  if (state.companionSyncEnabled && replayViewerTimer !== null) {
    syncCompanionVideoPlaybackAt(state.replayViewerTimeMs);
  } else if (state.watchVideoReady) {
    syncCompanionVideoAt(state.replayViewerTimeMs, true);
  }
  document.querySelector("#watch-current-event").textContent = `Video alignment offset set to ${activeVideoOffsetSeconds().toFixed(1)} seconds. The video was re-aligned to the selected replay time.`;
});
coachPlayerSelect.addEventListener("change", () => {
  state.selectedCoachPlayerId = Number(coachPlayerSelect.value);
  renderReplayIntelligence();
  renderCoachPanel();
  renderMentorReport();
  renderPracticeCyclePanel();
  renderAdaptiveStudio();
});
document.querySelector("#coach-start-cycle").addEventListener("click", () => {
  navigate("progress");
  document.querySelector("#practice-cycle-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

function refreshCoachVoices() {
  const select = document.querySelector("#coach-voice-select");
  if (!("speechSynthesis" in window) || !select) return;
  const selected = select.value;
  const voices = window.speechSynthesis.getVoices();
  select.innerHTML = `<option value="">System default voice</option>` + voices.map((voice) =>
    `<option value="${escapeHtml(voice.voiceURI)}">${escapeHtml(voice.name)} · ${escapeHtml(voice.lang)}</option>`
  ).join("");
  if (voices.some((voice) => voice.voiceURI === selected)) select.value = selected;
}

function speakCoachText(text) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    document.querySelector("#coach-voice-status").textContent = "Speech synthesis is unavailable in this browser. Text advice remains available.";
    return;
  }
  window.speechSynthesis.cancel();
  currentCoachSpeech = new SpeechSynthesisUtterance(text);
  const selectedVoiceUri = document.querySelector("#coach-voice-select")?.value;
  const voice = window.speechSynthesis.getVoices().find((item) => item.voiceURI === selectedVoiceUri);
  if (voice) currentCoachSpeech.voice = voice;
  currentCoachSpeech.rate = 0.98;
  currentCoachSpeech.pitch = 0.95;
  currentCoachSpeech.onstart = () => { document.querySelector("#coach-voice-status").textContent = "Forge is speaking your replay briefing."; };
  currentCoachSpeech.onend = () => { document.querySelector("#coach-voice-status").textContent = COACH_EVIDENCE_NOTE; };
  currentCoachSpeech.onerror = () => { document.querySelector("#coach-voice-status").textContent = "Voice playback stopped. Your written briefing is still available."; };
  window.speechSynthesis.speak(currentCoachSpeech);
}

document.querySelector("#coach-speak").addEventListener("click", () => {
  const brief = buildPlayerCoachBrief(state.currentReplay, state.selectedCoachPlayerId);
  speakCoachText(brief.speech);
});
document.querySelector("#coach-stop").addEventListener("click", () => {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  document.querySelector("#coach-voice-status").textContent = COACH_EVIDENCE_NOTE;
});
document.querySelector("#coach-chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#coach-question");
  const question = input.value.trim();
  if (!question || !state.currentReplay) return;
  const reply = answerCoachQuestion(question, state.currentReplay, state.selectedCoachPlayerId);
  const userNode = document.createElement("div");
  userNode.className = "coach-chat-message coach-chat-user";
  userNode.textContent = question;
  const replyNode = document.createElement("div");
  replyNode.className = "coach-chat-message coach-chat-assistant";
  replyNode.textContent = reply;
  const speakReply = document.createElement("button");
  speakReply.type = "button";
  speakReply.className = "coach-reply-speak";
  speakReply.textContent = "▶ Speak reply";
  speakReply.addEventListener("click", () => speakCoachText(reply));
  replyNode.append(speakReply);
  coachChatLog.append(userNode, replyNode);
  coachChatLog.scrollTop = coachChatLog.scrollHeight;
  input.value = "";
});
if ("speechSynthesis" in window) {
  refreshCoachVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshCoachVoices);
}
window.addEventListener("beforeunload", () => {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (state.watchVideoUrl) URL.revokeObjectURL(state.watchVideoUrl);
});
setupCompetitiveWorkspace();
setupCompetitiveAcademy();
setupReplayIntelligence();
setupMatchIntelligence();
renderCompetitiveWorkspace();
renderCompetitiveAcademy();
renderReplayIntelligence();
renderMatchIntelligence();
updateWatchVideoState("waiting");
renderWatchLab();
renderReplayDiagnosticsPanel();
renderReplayLibrary();
renderReplayStudioPanels();
renderStats();
renderScenarioAttemptsSummary();
applyDashboardPlacements();
/* renderOverview() runs lazily when the deck destination opens; the boot
   landing is the artwork coach home. */
navigate("home");
perfRecorder.stop("boot:first-render");
applyPreferences(document.documentElement, loadPreferences(browserStorage));
companionApi = initCompanion({
  root: document.querySelector("#forge-companion"),
  escapeHtml,
  storage: browserStorage,
  getFocus: () => {
    const director = state.currentDirectorState;
    if (!director?.focus?.focus?.statement) return null;
    return { statement: director.focus.focus.statement, category: director.focus.focus.category ?? null };
  },
  sweepIntervalMs: 60_000,
  // The companion has no composer of its own any more (One Coach redesign):
  // everything it says lands in the unified conversation. Messages fired
  // during its boot (missed reminders, check-ins) queue until the coach view
  // exists, then flush in order.
  postCoachMessage: (role, content, note) => {
    coachMessageQueue.push({ role, content, note });
    coachApi?.postCompanionMessage?.(role, content, note);
  }
});
coachApi = initCoachView({
  conversationRoot: document.querySelector("#forge-ai-dock"),
  railRoot: document.querySelector("#coach-rail"),
  focusRoot: document.querySelector("#coach-training-focus"),
  escapeHtml,
  navigate,
  companion: companionApi,
  hasReplay: () => Boolean(state.currentReplay && state.currentReplayDiagnostics),
  getCoachData: buildCoachData,
  buildChatBundle: buildAiChatBundle,
  buildAnalystBundle: () => ({
    director: state.currentDirectorState,
    reports: (state.matchReports ?? []).slice(0, 20).map((report) => ({ id: report.id, title: report.title ?? report.label ?? "Match report", createdAt: report.createdAt ?? null })),
    replaySummaries: state.currentReplay ? [buildReplaySummaryForAi()].filter(Boolean) : [],
    tendencies: state.matchIntelligenceStore
  }),
  buildDebriefRequest: buildAiDebriefRequest,
  findEvidence: (id) => {
    const bundle = buildAiChatBundle();
    try {
      const registry = buildEvidenceRegistry({ reports: bundle.reports, replaySummaries: bundle.replaySummary ? [bundle.replaySummary] : [], tendencies: bundle.tendencies, director: bundle.director });
      return registry.find((entry) => entry.id === id) ?? null;
    } catch { return null; }
  },
  onAnalystFocus: applyAnalystRecommendationToDirector,
  onStatus: updateServicePill
});
for (const queued of coachMessageQueue.splice(0)) coachApi.postCompanionMessage(queued.role, queued.content, queued.note);
initCurriculumUi({
  storage: browserStorage,
  escapeHtml,
  navigate,
  acceptFocus: (recommendation) => {
    const next = acceptFocusRecord(loadFocusStore(browserStorage), { focus: recommendation }, new Date());
    saveFocusStore(next, browserStorage);
    renderTrainingDirector();
  },
});
initAtlasUi({ storage: browserStorage, escapeHtml, navigate, onChanged: renderStats });
initBuilderUi({
  storage: browserStorage,
  escapeHtml,
  navigate,
  // M-A (v12.2.0): the Weapon Matrix pair panel opens the closest matchup
  // doctrine in the companion library (AI Coach destination).
  openMatchupDoctrine: (weaponA, weaponB) => {
    navigate("ai");
    requestAnimationFrame(() => companionApi?.openMatchupDoctrine?.(weaponA, weaponB));
  },
  getLeagueStore: () => {
    try {
      const raw = browserStorage?.getItem?.("forge.practice-league.v1") ?? null;
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && parsed.schema === "forge.practice-league.v1" ? parsed : null;
    } catch {
      return null;
    }
  },
  getCurriculumResults: () => loadCurriculumResults(browserStorage),
});
initForgeScriptUi({
  storage: browserStorage,
  escapeHtml,
  onChanged: () => renderStats(),
  // workspace.read capability: a small, scalar, read-only context — the only
  // app data a ForgeScript can see (fail-closed; everything else stays out).
  workspaceContext: () => {
    let focus = "";
    try {
      const active = loadFocusStore(browserStorage).activeFocus;
      focus = active?.recommendation?.focus?.statement ?? "";
    } catch { focus = ""; }
    return {
      appVersion: APP_VERSION,
      trainingFocus: String(focus).slice(0, 400),
      generatedAt: new Date().toISOString()
    };
  },
  // Python worker honesty check: the sidecar route must itself declare that
  // the opt-in flag is on; anything else renders as disabled. The network
  // calls live in src/forge-script-sidecar.js — app.js stays fetch-free.
  checkPythonWorker: () => probeScriptWorker(),
  runPythonWorker: (code) => runPythonSnippet(code)
});
initProProfilesUi({
  storage: browserStorage,
  escapeHtml,
  onChanged: () => renderStats()
});
initCompetitiveToolsUi({
  storage: browserStorage,
  escapeHtml,
  navigate,
  getReplay: () => state.currentReplay,
  getSelectedEntityId: () => state.selectedCoachPlayerId,
  sendToCompanionVideo: (url) => {
    if (state.watchVideoUrl) URL.revokeObjectURL(state.watchVideoUrl);
    state.watchVideoUrl = url;
    stopWatchLoop();
    watchVideo.src = url;
    watchVideo.load();
    watchVideoStatus.textContent = `forge-replay-render.webm · rendered replay video · local only`;
    updateWatchVideoState("loading");
    renderWatchTimeline();
  },
  onChanged: renderStats
});
initReplayVideoRender();
const atlasCountNode = document.querySelector("#overview-atlas-count");
if (atlasCountNode) atlasCountNode.textContent = `${getAtlasRecordCount()} RECORDS`;
initGlobalSearch();
const noticeBell = document.querySelector("#notice-bell");
const noticePanel = document.querySelector("#notice-panel");
noticeBell?.addEventListener("click", () => {
  if (!noticePanel) return;
  noticePanel.hidden = !noticePanel.hidden;
  renderNotices();
});
document.addEventListener("click", (event) => {
  if (!noticePanel || noticePanel.hidden) return;
  if (event.target instanceof Node && !noticePanel.contains(event.target) && event.target !== noticeBell && !noticeBell?.contains(event.target)) {
    noticePanel.hidden = true;
  }
});
renderNotices();
document.querySelectorAll("[data-technique-filter]").forEach((button) => button.addEventListener("click", () => {
  state.techniqueCategory = button.dataset.techniqueFilter;
  renderTechniqueLibrary();
  document.querySelector("#technique-library")?.scrollIntoView({ behavior: "smooth", block: "start" });
}));


// ---------------------------------------------------------------------------
// R4 React bridge (v9.0.0, additive): a minimal, read-only surface of the
// audited static shell for the React 18 + Vite layer, plus the topbar
// launch buttons. Nothing existing changed shape; the bridge only exposes
// what the React layer needs (active view, replay summary, openView).
// ---------------------------------------------------------------------------
window.ForgeBridge = {
  version: APP_VERSION,
  activeView: () => state.view,
  openView: (view) => {
    if (!sectionNames[view]) return false;
    navigate(view);
    return true;
  },
  replaySummary: () => {
    if (!state.currentReplay) return null;
    return {
      filename: state.currentReplay.source?.filename ?? "replay.replay",
      formatVersion: state.currentReplay.source?.rawFormatVersion ?? null,
      checksumValid: state.currentReplay.integrity?.checksumValid ?? null,
      lengthMs: state.currentReplay.metadata?.lengthMs ?? null,
      players: (state.currentReplay.players ?? []).map((player) => ({
        entityId: player.entityId, name: player.name, inputCount: player.inputCount,
      })),
    };
  },
};
document.querySelector("#forge-r4-launch")?.addEventListener("click", () => {
  window.dispatchEvent(new CustomEvent("forge:open-r4", { detail: {} }));
});
// v12.5.0: the sidebar FORGE Core card opens the same real R4 workspace.
document.querySelector("#forge-core-open")?.addEventListener("click", () => {
  window.dispatchEvent(new CustomEvent("forge:open-r4", { detail: {} }));
});
document.querySelector("#forge-tour-launch")?.addEventListener("click", () => {
  window.dispatchEvent(new CustomEvent("forge:open-tour", { detail: {} }));
});
