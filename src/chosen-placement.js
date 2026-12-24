/**
 * SAGE FORGE v15.0.0 — Chosen Path placement + difficulty triad
 * (customer directive "Native Chosen Bot Integration" §4, §8).
 *
 * Difference from existing functionality (documented per the directive's
 * audit rule): the v14 course engine (src/chosen-journey.js) is UNCHANGED —
 * same storage key, same schema v2, same gates, same course id. THIS module
 * adds the v15 layer on top:
 *  - the five-stage progression spine with MEDIUM as the default starting
 *    placement (Medium foundation → Hard consistency → Extreme adaptation
 *    → Chosen familiarisation → Chosen capstone);
 *  - the requested/confirmed/verified difficulty triad, keyed by attempt id;
 *  - lower-difficulty selection that never erases progress;
 *  - configurable consistency surfaced per stage (the engine's
 *    setConsistencyTarget stays the single source of truth);
 *  - non-punitive fail handling: losing streaks trigger SUPPORT, never locks.
 *
 * Storage: `forge.chosen-placement.v1` (own key, backup-registered).
 */

import { BOT_DIFFICULTIES } from "./brawlhalla-training-environment.js";
import { JOURNEY_GATES, normalizeCourseState, setConsistencyTarget, consistencySummary } from "./chosen-journey.js";
import { normalizeDifficultyTriad } from "./brawlhalla-runtime-bridge.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export const CHOSEN_PLACEMENT_SCHEMA = "forge.chosen-placement.v1";
export const CHOSEN_PLACEMENT_STORAGE_KEY = "forge.chosen-placement.v1";

/** Native difficulty catalogue ids (preserved — never duplicated). */
export const DIFFICULTY_IDS = Object.freeze(BOT_DIFFICULTIES.map((entry) => entry.id));

/**
 * The five-stage spine (directive §8). Gates map 1:1 onto the existing
 * JOURNEY_GATES ids — familiarisation and capstone are the two phases of the
 * Chosen gate, not new gates and not a second course.
 */
export const COURSE_STAGES = Object.freeze([
  {
    id: "medium-foundation",
    order: 1,
    gateId: "medium",
    name: "Medium foundation",
    goal: "Build the base at the middle bot setting: movement, punish patience, recovery honesty.",
    exit: "the Medium gate's own exit criterion (a won Bot Match with a stock lead)"
  },
  {
    id: "hard-consistency",
    order: 2,
    gateId: "hard",
    name: "Hard consistency",
    goal: "Hold spacing and edge control against active pressure, consistently.",
    exit: "the Hard gate's clean-win requirement"
  },
  {
    id: "extreme-adaptation",
    order: 3,
    gateId: "extreme",
    name: "Extreme adaptation",
    goal: "Adapt between stocks instead of repeating a losing pattern.",
    exit: "the Extreme gate's clean-win requirement"
  },
  {
    id: "chosen-familiarisation",
    order: 4,
    gateId: "chosen",
    name: "Chosen familiarisation",
    goal: "Spar with the Chosen profile to learn its pace — composure rounds, no scoreline pressure.",
    exit: "the Chosen gate's composure drills (sparring rounds + warmup honesty)"
  },
  {
    id: "chosen-capstone",
    order: 5,
    gateId: "chosen",
    name: "Chosen capstone",
    goal: "The full-match rehearsal against the highest named setting — the clean win that closes the path.",
    exit: "one attempt-backed clean win on Chosen (or the recorded availability block)"
  }
]);

export const DEFAULT_STAGE_ID = "medium-foundation";

function stageById(stageId) {
  return COURSE_STAGES.find((stage) => stage.id === stageId) ?? null;
}

/** Fresh placement ledger: the directive's Medium default, timestamped. */
export function defaultPlacement(now = new Date()) {
  return {
    schema: CHOSEN_PLACEMENT_SCHEMA,
    stageId: DEFAULT_STAGE_ID,
    setAt: now.toISOString(),
    note: "Default onboarding placement per the v15 directive: the Medium foundation stage. Lower and higher stages stay selectable; selection never erases progress.",
    manualSelection: false
  };
}

/**
 * Recommend a stage from the actual course state. Reads gates/exits/attempts
 * through the untouched v2 engine — nothing is guessed.
 */
export function recommendPlacement(courseState) {
  const normalized = normalizeCourseState(courseState);
  const exited = new Set(normalized.exits.map((exit) => exit.gateId));
  const started = Boolean(normalized.startedAt) || normalized.attempts.length > 0;
  if (!started) return { stageId: DEFAULT_STAGE_ID, reason: "No course activity yet — the default onboarding placement is the Medium foundation stage." };
  if (!exited.has("medium")) return { stageId: "medium-foundation", reason: "The Medium gate has not exited yet — the foundation stage stays the working stage." };
  if (!exited.has("hard")) return { stageId: "hard-consistency", reason: "Medium exited; the Hard consistency stage is next in the spine." };
  if (!exited.has("extreme")) return { stageId: "extreme-adaptation", reason: "Hard exited; the Extreme adaptation stage is next." };
  if (normalized.settings.chosenAvailability !== "available") {
    return { stageId: "chosen-capstone", reason: "Extreme exited and Chosen availability is not confirmed — the capstone records the availability block instead of pretending." };
  }
  const chosenAttempts = normalized.attempts.filter((attempt) => attempt.botDifficultyId === "chosen" && attempt.attemptState !== "abandoned");
  if (!chosenAttempts.length) return { stageId: "chosen-familiarisation", reason: "Extreme exited and Chosen is available — start with the familiarisation sparring rounds." };
  const cleanWin = chosenAttempts.some((attempt) => attempt.cleanWin === true);
  return cleanWin
    ? { stageId: "chosen-capstone", reason: "A Chosen clean win already exists — the capstone is closed or awaiting its review." }
    : { stageId: "chosen-familiarisation", reason: "Chosen attempts exist without a clean win yet — the familiarisation rounds stay the working stage." };
}

/**
 * The placement ledger. `select` allows ANY stage — including a lower one —
 * and never mutates course progress; it only moves the pointer + records who
 * chose it.
 */
export function createPlacementLedger({ storage = globalThis.localStorage } = {}) {
  let placement = defaultPlacement();
  const history = [];
  const triad = new Map(); // attemptId -> triad record

  try {
    const raw = storage?.getItem(CHOSEN_PLACEMENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && stageById(parsed.placement?.stageId)) placement = parsed.placement;
    if (parsed && Array.isArray(parsed.history)) history.push(...parsed.history.slice(-30));
    if (parsed && parsed.triad && typeof parsed.triad === "object") {
      for (const [attemptId, record] of Object.entries(parsed.triad).slice(-200)) triad.set(attemptId, record);
    }
  } catch { /* fresh ledger */ }

  function persist() {
    try {
      storage?.setItem(CHOSEN_PLACEMENT_STORAGE_KEY, JSON.stringify({
        schema: CHOSEN_PLACEMENT_SCHEMA,
        placement,
        history: history.slice(-30),
        triad: Object.fromEntries([...triad.entries()].slice(-200))
      }));
    } catch { /* session-only */ }
  }

  return {
    current() {
      return { ...placement, stage: stageById(placement.stageId) };
    },
    recommendation(courseState) {
      return recommendPlacement(courseState);
    },
    /** Manual selection — including a lower stage. Progress is untouched. */
    select(stageId, { reason = "" } = {}) {
      const stage = stageById(stageId);
      if (!stage) throw new Error(`Unknown stage "${stageId}" — the spine is: ${COURSE_STAGES.map((row) => row.id).join(" → ")}.`);
      placement = {
        schema: CHOSEN_PLACEMENT_SCHEMA,
        stageId,
        setAt: new Date().toISOString(),
        note: String(reason || `Manually selected the ${stage.name} stage.`).slice(0, 300),
        manualSelection: true
      };
      history.push({ ...placement });
      persist();
      return this.current();
    },
    history() {
      return history.map((row) => ({ ...row }));
    },

    /**
     * The difficulty triad for one attempt. Requested is validated against
     * the NATIVE catalogue; confirmed exists only after a real confirmation;
     * verified only with a genuine evidence source.
     */
    recordTriad(attemptId, { requestedId, confirmedId = null, verifiedId = null, verifiedSource = null }) {
      assert(typeof attemptId === "string" && attemptId.length > 0, "attemptId is required");
      const triadRecord = normalizeDifficultyTriad({ requestedId, confirmedId, verifiedId, verifiedSource, validIds: DIFFICULTY_IDS });
      triad.set(attemptId, { attemptId: attemptId.slice(0, 64), ...triadRecord, updatedAt: new Date().toISOString() });
      persist();
      return triad.get(attemptId);
    },

    triadFor(attemptId) {
      const record = triad.get(attemptId);
      return record ? { ...record } : null;
    },

    /** The wizard's confirm step — requested can never mutate into confirmed silently. */
    confirmInGame(attemptId, confirmedId, { note = "" } = {}) {
      const existing = triad.get(attemptId);
      assert(existing, "Record the REQUESTED difficulty first (begin the attempt through the wizard).");
      const updated = normalizeDifficultyTriad({
        requestedId: existing.requestedId,
        confirmedId,
        verifiedId: existing.verifiedId,
        verifiedSource: existing.verifiedSource,
        validIds: DIFFICULTY_IDS
      });
      const record = { attemptId: existing.attemptId, ...updated, confirmationNote: String(note).slice(0, 300), updatedAt: new Date().toISOString() };
      triad.set(attemptId, record);
      persist();
      return record;
    },

    /**
     * Non-punitive fail handling: count the recent consecutive losses at a
     * gate and return SUPPORT. There is no lock anywhere in this module —
     * tests pin that attempts stay openable after any loss streak.
     */
    supportCheck(courseState, gateId, { supportThreshold = 3 } = {}) {
      const normalized = normalizeCourseState(courseState);
      const completed = normalized.attempts
        .filter((attempt) => attempt.botDifficultyId === gateId && attempt.attemptState === "completed")
        .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""));
      let losses = 0;
      for (let index = completed.length - 1; index >= 0; index -= 1) {
        if (completed[index].result === "loss") losses += 1;
        else break;
      }
      if (losses < supportThreshold) {
        return { gateId, consecutiveLosses: losses, action: "none", locked: false };
      }
      return {
        gateId,
        consecutiveLosses: losses,
        action: "support",
        locked: false,
        suggestions: [
          "Drop to the previous stage's difficulty for one confidence round — selection never costs progress.",
          "Run one execution drill from the Dodge Execution Lab between attempts.",
          "Consider the wellbeing pause (the course's own break tool) — it is care, not a gate."
        ],
        note: "Repeated failures never lock anything: the gate stays open, the attempt counter stays yours, and the support is advisory."
      };
    },

    /** Configurable consistency, surfaced per stage (engine stays authoritative). */
    setStageConsistency(courseState, config) {
      return setConsistencyTarget(courseState, config);
    },

    stageConsistency(courseState) {
      return consistencySummary(normalizeCourseState(courseState));
    },

    snapshot() {
      return {
        schema: CHOSEN_PLACEMENT_SCHEMA,
        placement: { ...placement },
        history: history.slice(-10),
        triadCount: triad.size,
        stages: COURSE_STAGES,
        defaultStage: DEFAULT_STAGE_ID,
        note: "Placement is a pointer, not progress: selecting any stage — lower included — never mutates gates, exits, attempts or chapters."
      };
    }
  };
}
