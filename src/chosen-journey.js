/**
 * SAGE FORGE v14.0.0 — The Chosen Path: course engine (schema v2).
 *
 * Evolves the six-gate Road to Chosen ladder into the full customer course
 * (Chosen Bot Mastery Course Specification v2.0): five acts, sixteen
 * chapters, the Attempt Desk with honest hit-count provenance, observation
 * cards, debriefs, habit/pattern journals, skill lanes, side quests, the
 * configurable consistency endorsement, transfer review, milestone awards
 * and the explicit unlock rules — while the original ladder stays as the
 * gate spine (Pushover → Easy → Medium optional calibration; Hard →
 * Extreme → Chosen the required sequence).
 *
 * Honesty envelope (test-enforced, unchanged from the ladder):
 *  - bot labels describe native Training AI only; Chosen is the highest
 *    named setting, never a player-rank equivalent;
 *  - gate exits are USER_RECORDED evidence; required-gate exits must point
 *    at a stored attempt whose cleanWin derivation actually holds — an
 *    unknown hit count can never become zero, a win with unknown hits is
 *    never a clean win;
 *  - the Forge Training Room numbers referenced by the gates are Forge
 *    calibrations, never extracted game data;
 *  - chapter progress rings derive only from completed chapters;
 *  - nothing auto-passes, nothing is inferred from absence, and a blocked
 *    gate (Chosen unavailable) is recorded as a block, never substituted.
 *
 * Storage: the SAME bounded key as the v1 ladder
 * (`forge.chosen-journey.v1`, backup registry "Road to Chosen" family);
 * schemaVersion 1 states migrate in place, preserving every exit, step and
 * note the player recorded.
 */

export const CHOSEN_JOURNEY_STORAGE_KEY = "forge.chosen-journey.v1";
export const CHOSEN_JOURNEY_SCHEMA_VERSION = 2;
export const COURSE_STORAGE_KEY = CHOSEN_JOURNEY_STORAGE_KEY;

import { BOT_DIFFICULTIES, ENVIRONMENT_PRESETS } from "./brawlhalla-training-environment.js";
import { DIFFICULTY_PROFILES, TRAINING_ROOM_BOUNDARY_LINE } from "./training-room.js";
import {
  COURSE_ID, COURSE_REVISION, COURSE_CHAPTERS, COURSE_ACTS, SKILL_LANES,
  LANE_STATUSES, SIDE_QUESTS, COURSE_AWARDS, AWARD_INDEX, CHAPTER_INDEX,
  CORE_CHAPTER_IDS, validateCourseContent
} from "./chosen-course-content.js";

/** The six gates, in ladder order. Steps reference real Forge surfaces. */
export const JOURNEY_GATES = Object.freeze([
  {
    id: "pushover",
    theme: "Foundations",
    title: "Gate 1 · Pushover — touch and control",
    goal: "Own your own movement before anyone pressures you.",
    optionalTier: true,
    trainingRoom: { difficulty: "pushover", behaviour: "stand", dodgeReaction: "none", attackReaction: "none" },
    environmentPresetId: "stationary-reference",
    drills: [
      "Dash-jump landing drill: cross the Training Room stage with dash-jump fast-falls and land without sliding past your mark — 10 clean reps each direction.",
      "Weapon rhythm: on the stand dummy, run your main weapon's light-chain timing until the swing rhythm is steady for 30 seconds without a dropped input.",
      "Throw timing: land 10 consecutive throws on the still reference and note when each connected relative to the dummy's recovery."
    ],
    exitCriterion: "Complete all three drills in one session and log them. Then play one relaxed Bot Match against a Pushover bot and record the result — winning is not required yet; a full match without accidentally SDing is the bar.",
    steps: [
      { id: "setup", label: "Load the stationary-reference setup (Training Room + in-game preset)" },
      { id: "drills", label: "Run the three foundation drills in one session" },
      { id: "ingame", label: "Play one relaxed Bot Match vs Pushover" },
      { id: "evidence", label: "Log the exit note with both results" }
    ]
  },
  {
    id: "easy",
    theme: "Rhythm & defense",
    title: "Gate 2 · Easy — dodge rhythm under slow pressure",
    goal: "Replace panic dodges with a deliberate dodge-pause rhythm.",
    optionalTier: true,
    trainingRoom: { difficulty: "easy", behaviour: "bot-ai", dodgeReaction: "random", attackReaction: "random" },
    environmentPresetId: "movement-observation",
    drills: [
      "Dodge-pause metronome: against the Easy profile dummy, dodge only on an internal two-count — never twice inside one breath. Five minutes sustained.",
      "Burst audit: play three Training Room rounds and count your dodge bursts (dodges stacked inside a single short window). Fewer each round is the target.",
      "Whiff watch: let the dummy swing, step out, and punish only after the swing fully misses — 10 clean punishments."
    ],
    exitCriterion: "Zero dodge bursts in your final Training Room round, then win one Bot Match against an Easy bot with any stock lead. Record both.",
    steps: [
      { id: "setup", label: "Set the Training Room dummy to Easy · random reactions" },
      { id: "drills", label: "Run the metronome, burst audit and whiff drills" },
      { id: "ingame", label: "Win one Bot Match vs Easy" },
      { id: "evidence", label: "Log the zero-burst round and the match result" }
    ]
  },
  {
    id: "medium",
    theme: "Punish & patience",
    title: "Gate 3 · Medium — punish what the middle tier gives you",
    goal: "Convert the mid-tier's mistakes instead of racing its pace.",
    optionalTier: true,
    trainingRoom: { difficulty: "medium", behaviour: "bot-ai", dodgeReaction: "random", attackReaction: "random" },
    environmentPresetId: "defensive-awareness",
    drills: [
      "Reaction-window study: with frame step, step through the dummy's swing and mark the earliest frame you could have punished. Five swings marked.",
      "Hold-the-space drill: win a Training Room round landing only punishments — no initiated aggression while the dummy holds position.",
      "Recovery honesty: every time you are launched, return to stage without an avoidable SD. Ten recoveries, zero avoidable SDs."
    ],
    exitCriterion: "Win a Bot Match against a Medium bot while finishing with at least one stock more than the bot took from you. Record the final stock count.",
    steps: [
      { id: "setup", label: "Load the defensive-awareness preset" },
      { id: "drills", label: "Run the frame-step study, hold-the-space and recovery drills" },
      { id: "ingame", label: "Win a Bot Match vs Medium with a stock lead" },
      { id: "evidence", label: "Log the stock count and one punished pattern" }
    ]
  },
  {
    id: "hard",
    theme: "Spacing & edge control",
    title: "Gate 4 · Hard — hold space against active spacing",
    goal: "Keep stage control when the opponent actively contests it.",
    optionalTier: false,
    trainingRoom: { difficulty: "hard", behaviour: "bot-ai", dodgeReaction: "random", attackReaction: "random" },
    environmentPresetId: "advanced-movement",
    drills: [
      "Center-line drill: win a Training Room round where you never fight with your back past the stage center line.",
      "Edge-patience ladder: take the dummy toward the ledge and hold the offstage advantage without over-committing below the lip — three successful holds, zero reverse-edgeguard SDs (the edgeguard lab's own fail rule).",
      "Read tax: against random dodges, call the dodge direction out loud before every punish; five correct calls in a row."
    ],
    exitCriterion: "Win a Bot Match against a Hard bot and log one edgeguard or center-control decision per stock you took. Record the match note.",
    steps: [
      { id: "setup", label: "Set the Training Room to Hard · advanced movement preset" },
      { id: "drills", label: "Run the center-line, edge-patience and read-tax drills" },
      { id: "ingame", label: "Win a Bot Match vs Hard" },
      { id: "evidence", label: "Log one decision per stock taken" }
    ]
  },
  {
    id: "extreme",
    theme: "Speed & adaptation",
    title: "Gate 5 · Extreme — think at advanced-reaction speed",
    goal: "Adapt between stocks instead of repeating a losing pattern.",
    optionalTier: false,
    trainingRoom: { difficulty: "extreme", behaviour: "bot-ai", dodgeReaction: "random", attackReaction: "random" },
    environmentPresetId: "advanced-movement",
    drills: [
      "Speed survival: survive 60 seconds against the Extreme profile without losing your stock in the Training Room.",
      "Dodge-read tree: run your weapon's dodge-read tree (Weapon Lab entries) against random reactions — land each read at least twice.",
      "Between-stock review: after every stock in a practice set, name the one thing the opponent exploited and change exactly one habit next stock."
    ],
    exitCriterion: "Win a Bot Match against an Extreme bot. After the match, write the adaptation you made between stocks — the adaptation is required, the margin is not.",
    steps: [
      { id: "setup", label: "Set the Training Room to Extreme · random reactions" },
      { id: "drills", label: "Run the survival, read-tree and review drills" },
      { id: "ingame", label: "Win a Bot Match vs Extreme" },
      { id: "evidence", label: "Log the between-stock adaptations" }
    ]
  },
  {
    id: "chosen",
    theme: "Full stack",
    title: "Gate 6 · Chosen — the full stack at the top named setting",
    goal: "Hold foundations, rhythm, punishment, spacing and adaptation together against the fastest named bot setting.",
    optionalTier: false,
    trainingRoom: { difficulty: "chosen", behaviour: "bot-ai", dodgeReaction: "random", attackReaction: "random" },
    environmentPresetId: "queue-warmup",
    drills: [
      "Chosen sparring: three Training Room rounds against the Chosen profile. Lose them on purpose if you must — the drill is composure, not the scoreline.",
      "Warmup honesty: run the Daily Dojo 15-minute warmup immediately before your attempt, exactly as you would before ranked.",
      "Full-match rehearsal: one complete Bot Match vs Chosen with your queue routine, no pauses, no do-overs."
    ],
    exitCriterion: "Win one full Bot Match against a Chosen-difficulty bot (or take a set off one in an Offline Tournament run). Record the full match note — what held from every earlier gate, and what still slipped. Chosen here certifies the journey's own ladder; it is never a claim about ranked equivalence.",
    steps: [
      { id: "setup", label: "Set the Training Room to Chosen · run the warmup first" },
      { id: "drills", label: "Run the composure rounds and the full-match rehearsal" },
      { id: "ingame", label: "Win a full Bot Match vs Chosen (or a tournament set)" },
      { id: "evidence", label: "Log the full match note and close the journey" }
    ]
  }
]);

const GATE_IDS = Object.freeze(JOURNEY_GATES.map((gate) => gate.id));
const STEP_IDS = Object.freeze(Object.fromEntries(JOURNEY_GATES.map((gate) => [gate.id, gate.steps.map((step) => step.id)])));
const NOTE_LIMIT = 600;
const MAX_ATTEMPTS = 400;
const MAX_CARDS = 300;
const MAX_JOURNAL = 200;
const MAX_EVENTS = 250;
const REQUIRED_GATE_IDS = Object.freeze(JOURNEY_GATES.filter((gate) => !gate.optionalTier).map((gate) => gate.id));
const OPTIONAL_GATE_IDS = Object.freeze(JOURNEY_GATES.filter((gate) => gate.optionalTier).map((gate) => gate.id));

const RESULT_VALUES = Object.freeze(["win", "loss", "abandoned", "unknown"]);
const HIT_SOURCES = Object.freeze(["player_confirmed", "video_reviewed_player_confirmed", "supported_telemetry", "unknown"]);
const ATTEMPT_STATES = Object.freeze(["draft", "in_progress", "completed", "abandoned", "unknown"]);
const CHECKLIST_STATUSES = Object.freeze(["confirmed", "unavailable", "unknown"]);
const CARD_KINDS = Object.freeze(["general", "neutral", "spacing"]);
const TRANSFER_OUTCOMES = Object.freeze(["supporting", "counter", "insufficient"]);
const AVAILABILITY_VALUES = Object.freeze(["available", "unavailable", "unknown"]);

/** Schema-versioned event types (spec §8.5) — never the sole storage record. */
export const COURSE_EVENT_TYPES = Object.freeze([
  "chosen_path.course_started",
  "chosen_path.chapter_opened",
  "chosen_path.setup_confirmed",
  "chosen_path.attempt_started",
  "chosen_path.attempt_saved",
  "chosen_path.clean_attempt_ended",
  "chosen_path.observation_saved",
  "chosen_path.review_completed",
  "chosen_path.gate_cleared",
  "chosen_path.badge_awarded",
  "chosen_path.transfer_reviewed"
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clampText(value, limit) {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

function cleanId(value, prefix) {
  const raw = typeof value === "string" && value.trim() ? value.trim().slice(0, 64) : "";
  return raw || `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** Content integrity is checked once at module load; a broken pack is fatal. */
const CONTENT_CHECK = validateCourseContent();
if (!CONTENT_CHECK.ok) throw new Error(`The Chosen Path course pack is invalid: ${CONTENT_CHECK.errors.join("; ")}`);

export function defaultCourseState() {
  return {
    schemaVersion: CHOSEN_JOURNEY_SCHEMA_VERSION,
    courseId: COURSE_ID,
    courseRevision: COURSE_REVISION,
    // v1 ladder fields (preserved through migration)
    startedAt: null,
    activeGateId: null,
    exits: [],
    steps: {},
    notes: {},
    // v2 course fields
    settings: { orientationAck: false, primaryLegend: "", gameMode: "", focus: [], customSetupNote: "", chosenAvailability: "unknown", chosenAvailabilityNote: "", chosenVerifiedAt: null },
    readiness: {},
    readinessAck: [],
    chapters: {},
    attempts: [],
    observationCards: [],
    habits: [],
    patterns: [],
    debriefs: [],
    reflections: [],
    transfers: [],
    questCompletions: {},
    skillLanes: {},
    awards: [],
    consistency: { targetWins: 3, windowAttempts: 5, custom: false },
    wellbeing: { attemptsSinceBreak: 0, paused: false, blockSize: 4 },
    events: []
  };
}

/* ------------------------------------------------------------------ *
 * Normalization — every stored/hand-shaped value becomes valid or is  *
 * dropped. Unknown ids are never guessed into existence.              *
 * ------------------------------------------------------------------ */

function normalizeExits(input, state) {
  const seen = new Set();
  for (const exit of Array.isArray(input) ? input : []) {
    if (!isRecord(exit) || !GATE_IDS.includes(exit.gateId) || seen.has(exit.gateId)) continue;
    seen.add(exit.gateId);
    state.exits.push({
      gateId: exit.gateId,
      exitedAt: typeof exit.exitedAt === "string" ? exit.exitedAt : null,
      note: clampText(exit.note, NOTE_LIMIT),
      attemptId: typeof exit.attemptId === "string" ? exit.attemptId : null,
      source: exit.source === "attempt" ? "attempt" : "note"
    });
  }
}

function normalizeChecklistItem(item) {
  if (!isRecord(item) || typeof item.id !== "string") return null;
  const status = CHECKLIST_STATUSES.includes(item.status) ? item.status : "unknown";
  return { id: item.id.slice(0, 64), status, note: clampText(item.note, 200), verifiedAt: typeof item.verifiedAt === "string" ? item.verifiedAt : null };
}

function deriveCleanWin(attempt) {
  return attempt.result === "win"
    && typeof attempt.hitCount === "number"
    && attempt.hitCount === 0
    && attempt.hitCountSource !== "unknown";
}

function normalizeAttempt(attempt) {
  if (!isRecord(attempt) || typeof attempt.attemptId !== "string") return null;
  const difficulty = attempt.botDifficultyId;
  if (!GATE_IDS.includes(difficulty)) return null;
  const checklist = (Array.isArray(attempt.setupChecklist) ? attempt.setupChecklist : [])
    .map(normalizeChecklistItem).filter(Boolean);
  const result = RESULT_VALUES.includes(attempt.result) ? attempt.result : "unknown";
  let hitCount = null;
  if (typeof attempt.hitCount === "number" && Number.isFinite(attempt.hitCount) && attempt.hitCount >= 0 && attempt.hitCount <= 999 && Number.isInteger(attempt.hitCount)) {
    hitCount = attempt.hitCount;
  }
  let hitCountSource = HIT_SOURCES.includes(attempt.hitCountSource) ? attempt.hitCountSource : "unknown";
  if (hitCount === null) hitCountSource = "unknown";
  let durationSeconds = null;
  if (typeof attempt.durationSeconds === "number" && Number.isFinite(attempt.durationSeconds) && attempt.durationSeconds >= 0 && attempt.durationSeconds <= 86400) {
    durationSeconds = Math.round(attempt.durationSeconds);
  }
  const attemptState = ATTEMPT_STATES.includes(attempt.attemptState) ? attempt.attemptState : "unknown";
  const clean = deriveCleanWin({ result, hitCount, hitCountSource });
  const explicitVerification = ["self_reported", "evidence_supported", "needs_review"].includes(attempt.verificationState) ? attempt.verificationState : null;
  const normalized = {
    attemptId: attempt.attemptId.slice(0, 64),
    courseId: COURSE_ID,
    courseRevision: COURSE_REVISION,
    chapterId: CHAPTER_INDEX[attempt.chapterId] ? attempt.chapterId : null,
    lessonId: typeof attempt.lessonId === "string" ? attempt.lessonId.slice(0, 64) : null,
    createdAt: typeof attempt.createdAt === "string" ? attempt.createdAt : null,
    completedAt: typeof attempt.completedAt === "string" ? attempt.completedAt : null,
    gameVersion: clampText(attempt.gameVersion, 40),
    patchVersion: clampText(attempt.patchVersion, 40),
    platform: clampText(attempt.platform, 40),
    gameMode: clampText(attempt.gameMode, 60),
    mapRulesNote: clampText(attempt.mapRulesNote, 200),
    legendLoadout: clampText(attempt.legendLoadout, 80),
    botDifficultyId: difficulty,
    setupChecklist: checklist,
    attemptState,
    result,
    hitCount,
    hitCountSource,
    durationSeconds,
    observationCardIds: Array.isArray(attempt.observationCardIds) ? attempt.observationCardIds.filter((id) => typeof id === "string").slice(0, 50) : [],
    reviewNote: clampText(attempt.reviewNote, NOTE_LIMIT),
    selectedAdjustment: clampText(attempt.selectedAdjustment, 300),
    nextExperiment: clampText(attempt.nextExperiment, 300),
    comparableWith: typeof attempt.comparableWith === "string" ? attempt.comparableWith.slice(0, 64) : null,
    comparable: attempt.comparable === true,
    confidence: typeof attempt.confidence === "string" ? clampText(attempt.confidence, 40) : "",
    evidenceRefs: Array.isArray(attempt.evidenceRefs)
      ? attempt.evidenceRefs.filter((ref) => isRecord(ref) && typeof ref.sourceType === "string").slice(0, 20).map((ref) => ({
          sourceType: ref.sourceType.slice(0, 40),
          refId: clampText(ref.refId, 64),
          note: clampText(ref.note, 200),
          consent: ref.consent === true
        }))
      : [],
    // verification derives from the record itself: a manual clean win is at
    // least self-reported; an explicit evidence_supported/needs_review from a
    // correction survives; "unknown" is never carried stale onto a clean win.
    verificationState: explicitVerification ?? (clean ? "self_reported" : "unknown"),
    editHistory: Array.isArray(attempt.editHistory)
      ? attempt.editHistory.slice(-20).map((edit) => isRecord(edit) ? { at: typeof edit.at === "string" ? edit.at : null, reason: clampText(edit.reason, 300), before: clampText(edit.before, 300) } : null).filter(Boolean)
      : []
  };
  normalized.cleanWin = clean;
  return normalized;
}

function normalizeObservationCard(card) {
  if (!isRecord(card) || typeof card.cardId !== "string") return null;
  return {
    cardId: card.cardId.slice(0, 64),
    attemptId: typeof card.attemptId === "string" ? card.attemptId.slice(0, 64) : null,
    kind: CARD_KINDS.includes(card.kind) ? card.kind : "general",
    situation: clampText(card.situation, 400),
    timeNote: clampText(card.timeNote, 120),
    botBehaviour: clampText(card.botBehaviour, 400),
    playerChoice: clampText(card.playerChoice, 400),
    outcome: clampText(card.outcome, 300),
    factVsInterpretation: clampText(card.factVsInterpretation, 400),
    evidenceSource: clampText(card.evidenceSource, 120),
    confidence: clampText(card.confidence, 40),
    createdAt: typeof card.createdAt === "string" ? card.createdAt : null
  };
}

function normalizeHabit(habit) {
  if (!isRecord(habit) || typeof habit.habitId !== "string") return null;
  return {
    habitId: habit.habitId.slice(0, 64),
    hypothesis: clampText(habit.hypothesis, 400),
    supporting: Array.isArray(habit.supporting) ? habit.supporting.slice(0, 40).map((row) => clampText(row, 300)).filter(Boolean) : [],
    counterexamples: Array.isArray(habit.counterexamples) ? habit.counterexamples.slice(0, 40).map((row) => clampText(row, 300)).filter(Boolean) : [],
    adjustment: clampText(habit.adjustment, 300),
    status: ["testing", "repeated", "weakened", "contradicted", "inconclusive"].includes(habit.status) ? habit.status : "testing",
    createdAt: typeof habit.createdAt === "string" ? habit.createdAt : null,
    updatedAt: typeof habit.updatedAt === "string" ? habit.updatedAt : null
  };
}

function normalizePattern(pattern) {
  if (!isRecord(pattern) || typeof pattern.patternId !== "string") return null;
  return {
    patternId: pattern.patternId.slice(0, 64),
    question: clampText(pattern.question, 400),
    attemptRefs: Array.isArray(pattern.attemptRefs) ? pattern.attemptRefs.filter((id) => typeof id === "string").slice(0, 20) : [],
    outcome: ["repeated", "changed", "contradicted", "inconclusive"].includes(pattern.outcome) ? pattern.outcome : "inconclusive",
    confidence: clampText(pattern.confidence, 40),
    nextExperiment: clampText(pattern.nextExperiment, 300),
    createdAt: typeof pattern.createdAt === "string" ? pattern.createdAt : null
  };
}

function normalizeDebrief(debrief) {
  if (!isRecord(debrief) || typeof debrief.debriefId !== "string") return null;
  return {
    debriefId: debrief.debriefId.slice(0, 64),
    attemptId: typeof debrief.attemptId === "string" ? debrief.attemptId.slice(0, 64) : null,
    kind: debrief.kind === "clean-run-review" ? "clean-run-review" : "failed-attempt",
    beforeHit: clampText(debrief.beforeHit, 400),
    observed: clampText(debrief.observed, 400),
    decided: clampText(debrief.decided, 400),
    notKnownAtTime: clampText(debrief.notKnownAtTime, 300),
    decisionQuality: ["early", "late", "repeated", "uncertain", "deliberate", "external-uncertain"].includes(debrief.decisionQuality) ? debrief.decisionQuality : "uncertain",
    adjustment: clampText(debrief.adjustment, 300),
    evidenceQuestion: clampText(debrief.evidenceQuestion, 300),
    retestAttemptId: typeof debrief.retestAttemptId === "string" ? debrief.retestAttemptId.slice(0, 64) : null,
    createdAt: typeof debrief.createdAt === "string" ? debrief.createdAt : null
  };
}

function normalizeReflection(reflection) {
  if (!isRecord(reflection) || typeof reflection.reflectionId !== "string") return null;
  return {
    reflectionId: reflection.reflectionId.slice(0, 64),
    retainedLesson: clampText(reflection.retainedLesson, 400),
    growthArea: clampText(reflection.growthArea, 400),
    comparisonNote: clampText(reflection.comparisonNote, 400),
    confidenceSelfRating: clampText(reflection.confidenceSelfRating, 40),
    createdAt: typeof reflection.createdAt === "string" ? reflection.createdAt : null
  };
}

function normalizeTransfer(transfer) {
  if (!isRecord(transfer) || typeof transfer.transferId !== "string") return null;
  return {
    transferId: transfer.transferId.slice(0, 64),
    lane: SKILL_LANES.some((lane) => lane.id === transfer.lane) ? transfer.lane : null,
    matchRef: clampText(transfer.matchRef, 200),
    sourceKind: ["replay", "video", "self-report"].includes(transfer.sourceKind) ? transfer.sourceKind : "self-report",
    outcome: TRANSFER_OUTCOMES.includes(transfer.outcome) ? transfer.outcome : "insufficient",
    supportingExample: clampText(transfer.supportingExample, 400),
    counterExample: clampText(transfer.counterExample, 400),
    notEnoughEvidenceNote: clampText(transfer.notEnoughEvidenceNote, 300),
    nextObjective: clampText(transfer.nextObjective, 300),
    createdAt: typeof transfer.createdAt === "string" ? transfer.createdAt : null
  };
}

function normalizeSkillLanes(input) {
  const lanes = {};
  for (const lane of SKILL_LANES) {
    const row = isRecord(input) ? input[lane.id] : null;
    lanes[lane.id] = {
      status: LANE_STATUSES.includes(row?.status) ? row.status : "Not assessed",
      evidenceRefs: Array.isArray(row?.evidenceRefs) ? row.evidenceRefs.filter((id) => typeof id === "string").slice(0, 30) : [],
      note: clampText(row?.note, 300),
      lastReviewedAt: typeof row?.lastReviewedAt === "string" ? row.lastReviewedAt : null
    };
  }
  return lanes;
}

function normalizeEvents(input) {
  const rows = [];
  for (const event of Array.isArray(input) ? input.slice(-MAX_EVENTS) : []) {
    if (!isRecord(event) || !COURSE_EVENT_TYPES.includes(event.type)) continue;
    rows.push({
      id: typeof event.id === "string" ? event.id.slice(0, 64) : `${event.type}-${rows.length}`,
      type: event.type,
      schemaVersion: 1,
      at: typeof event.at === "string" ? event.at : null,
      refId: clampText(event.refId, 64)
    });
  }
  const seen = new Set();
  return rows.filter((event) => (seen.has(event.id) ? false : (seen.add(event.id), true)));
}

/**
 * Normalize any stored value into a valid v2 course state. v1 ladder states
 * migrate in place: exits, steps and notes carry over; course collections
 * start empty; the active gate recomputes under the v2 unlock rules.
 */
export function normalizeCourseState(value = {}) {
  const input = isRecord(value) ? value : {};
  const state = defaultCourseState();
  state.startedAt = typeof input.startedAt === "string" ? input.startedAt : null;
  normalizeExits(input.exits, state);

  const steps = isRecord(input.steps) ? input.steps : {};
  for (const gateId of GATE_IDS) {
    const rows = Array.isArray(steps[gateId]) ? steps[gateId].filter((id) => STEP_IDS[gateId].includes(id)) : [];
    if (rows.length) state.steps[gateId] = [...new Set(rows)];
  }
  const notes = isRecord(input.notes) ? input.notes : {};
  for (const gateId of GATE_IDS) {
    if (typeof notes[gateId] === "string" && notes[gateId]) state.notes[gateId] = clampText(notes[gateId], NOTE_LIMIT);
  }

  if (isRecord(input.settings)) {
    const settings = input.settings;
    state.settings.orientationAck = settings.orientationAck === true;
    state.settings.primaryLegend = clampText(settings.primaryLegend, 60);
    state.settings.gameMode = clampText(settings.gameMode, 60);
    state.settings.focus = Array.isArray(settings.focus) ? settings.focus.slice(0, 6).map((row) => clampText(row, 60)).filter(Boolean) : [];
    state.settings.customSetupNote = clampText(settings.customSetupNote, 400);
    state.settings.chosenAvailability = AVAILABILITY_VALUES.includes(settings.chosenAvailability) ? settings.chosenAvailability : "unknown";
    state.settings.chosenAvailabilityNote = clampText(settings.chosenAvailabilityNote, 300);
    state.settings.chosenVerifiedAt = typeof settings.chosenVerifiedAt === "string" ? settings.chosenVerifiedAt : null;
  }
  if (isRecord(input.readiness)) {
    for (const [key, item] of Object.entries(input.readiness)) {
      const normalizedItem = normalizeChecklistItem(isRecord(item) ? { ...item, id: key } : null);
      if (normalizedItem) state.readiness[key] = normalizedItem;
    }
  }
  state.readinessAck = Array.isArray(input.readinessAck) ? input.readinessAck.filter((id) => typeof id === "string").slice(0, 20) : [];

  for (const attempt of Array.isArray(input.attempts) ? input.attempts : []) {
    const normalized = normalizeAttempt(attempt);
    if (normalized && !state.attempts.some((row) => row.attemptId === normalized.attemptId)) state.attempts.push(normalized);
  }
  state.attempts = state.attempts.slice(-MAX_ATTEMPTS);
  for (const card of Array.isArray(input.observationCards) ? input.observationCards : []) {
    const normalized = normalizeObservationCard(card);
    if (normalized && !state.observationCards.some((row) => row.cardId === normalized.cardId)) state.observationCards.push(normalized);
  }
  state.observationCards = state.observationCards.slice(-MAX_CARDS);
  for (const habit of Array.isArray(input.habits) ? input.habits : []) {
    const normalized = normalizeHabit(habit);
    if (normalized) state.habits.push(normalized);
  }
  state.habits = state.habits.slice(-MAX_JOURNAL);
  for (const pattern of Array.isArray(input.patterns) ? input.patterns : []) {
    const normalized = normalizePattern(pattern);
    if (normalized) state.patterns.push(normalized);
  }
  state.patterns = state.patterns.slice(-MAX_JOURNAL);
  for (const debrief of Array.isArray(input.debriefs) ? input.debriefs : []) {
    const normalized = normalizeDebrief(debrief);
    if (normalized) state.debriefs.push(normalized);
  }
  state.debriefs = state.debriefs.slice(-MAX_JOURNAL);
  for (const reflection of Array.isArray(input.reflections) ? input.reflections : []) {
    const normalized = normalizeReflection(reflection);
    if (normalized) state.reflections.push(normalized);
  }
  state.reflections = state.reflections.slice(-40);
  for (const transfer of Array.isArray(input.transfers) ? input.transfers : []) {
    const normalized = normalizeTransfer(transfer);
    if (normalized) state.transfers.push(normalized);
  }
  state.transfers = state.transfers.slice(-60);

  if (isRecord(input.chapters)) {
    for (const [chapterId, row] of Object.entries(input.chapters)) {
      if (!CHAPTER_INDEX[chapterId] || !isRecord(row)) continue;
      const status = ["not_started", "available", "in_progress", "completed", "needs_review", "blocked_by_game_availability"].includes(row.status) ? row.status : "not_started";
      state.chapters[chapterId] = {
        status,
        completedAt: typeof row.completedAt === "string" ? row.completedAt : null,
        evidenceIds: Array.isArray(row.evidenceIds) ? row.evidenceIds.filter((id) => typeof id === "string").slice(0, 30) : []
      };
    }
  }
  if (isRecord(input.questCompletions)) {
    for (const [questId, row] of Object.entries(input.questCompletions)) {
      if (!SIDE_QUESTS.some((quest) => quest.id === questId)) continue;
      state.questCompletions[questId] = { completedAt: typeof row?.completedAt === "string" ? row.completedAt : null, evidenceIds: Array.isArray(row?.evidenceIds) ? row.evidenceIds.filter((id) => typeof id === "string").slice(0, 20) : [] };
    }
  }
  state.skillLanes = normalizeSkillLanes(isRecord(input.skillLanes) ? input.skillLanes : {});
  if (Array.isArray(input.awards)) {
    for (const award of input.awards) {
      if (isRecord(award) && AWARD_INDEX[award.id] && !state.awards.some((row) => row.id === award.id)) {
        state.awards.push({ id: award.id, awardedAt: typeof award.awardedAt === "string" ? award.awardedAt : null });
      }
    }
  }
  if (isRecord(input.consistency)) {
    const consistency = input.consistency;
    const targetWins = typeof consistency.targetWins === "number" && Number.isInteger(consistency.targetWins) && consistency.targetWins >= 1 && consistency.targetWins <= 20 ? consistency.targetWins : 3;
    const windowAttempts = typeof consistency.windowAttempts === "number" && Number.isInteger(consistency.windowAttempts) && windowValid(consistency.windowAttempts, targetWins) ? consistency.windowAttempts : 5;
    state.consistency = { targetWins, windowAttempts, custom: consistency.custom === true };
  }
  if (isRecord(input.wellbeing)) {
    const wellbeing = input.wellbeing;
    const blockSize = typeof wellbeing.blockSize === "number" && Number.isInteger(wellbeing.blockSize) && wellbeing.blockSize >= 3 && wellbeing.blockSize <= 5 ? wellbeing.blockSize : 4;
    state.wellbeing = {
      attemptsSinceBreak: typeof wellbeing.attemptsSinceBreak === "number" && Number.isInteger(wellbeing.attemptsSinceBreak) && wellbeing.attemptsSinceBreak >= 0 ? Math.min(wellbeing.attemptsSinceBreak, 99) : 0,
      paused: wellbeing.paused === true,
      blockSize
    };
  }
  state.events = normalizeEvents(input.events);

  // Active gate resolves under the v2 unlock rules — never an exited or
  // locked gate, and only after the course has started.
  const journeyStarted = Boolean(state.startedAt) || state.exits.length > 0 || state.attempts.length > 0;
  state.activeGateId = journeyStarted ? resolveActiveGate(state) : null;
  return state;
}

function windowValid(windowAttempts, targetWins) {
  return windowAttempts >= targetWins && windowAttempts <= 50;
}

/* ------------------------------------------------------------------ *
 * Unlock rules — explicit and inspectable (spec §9).                  *
 * ------------------------------------------------------------------ */

/** Required-gate sequence: hard → extreme → chosen. Lower tiers are
 *  optional calibration that never blocks and never substitutes. Operates
 *  on an ALREADY-NORMALIZED state (no re-normalization — it is called from
 *  inside normalizeCourseState via resolveActiveGate). */
function gateUnlockedInState(normalized, gateId) {
  const index = GATE_IDS.indexOf(gateId);
  if (index < 0) return false;
  if (OPTIONAL_GATE_IDS.includes(gateId) || gateId === "hard") return true;
  if (gateId === "extreme") return normalized.exits.some((exit) => exit.gateId === "hard");
  if (gateId === "chosen") {
    const extremeExited = normalized.exits.some((exit) => exit.gateId === "extreme");
    const chosenOpen = normalized.settings.chosenAvailability === "available";
    return extremeExited && chosenOpen;
  }
  return false;
}

export function isGateUnlocked(state, gateId) {
  return gateUnlockedInState(normalizeCourseState(state), gateId);
}

function resolveActiveGate(state) {
  const exited = new Set(state.exits.map((exit) => exit.gateId));
  // An explicitly-requested, still-open gate stays active (the player works
  // a chosen rung, including an optional calibration tier); otherwise the
  // first required gate that has not exited becomes the active one.
  const requested = state.activeGateId;
  if (requested && GATE_IDS.includes(requested) && !exited.has(requested) && gateUnlockedInState(state, requested)) return requested;
  for (const gateId of REQUIRED_GATE_IDS) {
    if (!exited.has(gateId)) {
      if (gateId === "chosen" && state.settings.chosenAvailability !== "available") return "extreme";
      return gateId;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Chapter unlock + pass-rule evaluation.                              *
 * ------------------------------------------------------------------ */

export function chapterStatus(state, chapterId) {
  const normalized = normalizeCourseState(state);
  const stored = normalized.chapters[chapterId];
  if (stored?.status === "completed") return "completed";
  if (!isChapterUnlocked(normalized, chapterId)) {
    return chapterId === "ch12" && normalized.settings.chosenAvailability !== "available" && gateExited(normalized, "extreme")
      ? "blocked_by_game_availability"
      : "locked";
  }
  return stored?.status === "in_progress" ? "in_progress" : "available";
}

function gateExited(state, gateId) {
  return state.exits.some((exit) => exit.gateId === gateId);
}

function chapterCompleted(state, chapterId) {
  return state.chapters[chapterId]?.status === "completed";
}

export function isChapterUnlocked(state, chapterId) {
  const normalized = normalizeCourseState(state);
  switch (chapterId) {
    case "ch0": return true;
    case "ch1": return chapterCompleted(normalized, "ch0");
    case "ch2": return chapterCompleted(normalized, "ch1");
    case "ch3": return chapterCompleted(normalized, "ch2");
    case "ch4":
    case "ch5":
    case "ch6":
    case "ch7": return chapterCompleted(normalized, "ch1");
    case "ch8": return chapterCompleted(normalized, "ch0") && chapterCompleted(normalized, "ch1") && chapterCompleted(normalized, "ch2") && chapterCompleted(normalized, "ch3");
    case "ch9": return chapterCompleted(normalized, "ch8");
    case "ch10": return chapterCompleted(normalized, "ch9");
    case "ch11": return chapterCompleted(normalized, "ch10");
    case "ch12": return chapterCompleted(normalized, "ch11") && normalized.settings.chosenAvailability === "available";
    case "ch13": return chapterCompleted(normalized, "ch12");
    case "ch14": return chapterCompleted(normalized, "ch12");
    case "ch15": return chapterCompleted(normalized, "ch13");
    default: return false;
  }
}

function attemptsFor(state, difficulty) {
  return state.attempts.filter((attempt) => attempt.botDifficultyId === difficulty && attempt.attemptState === "completed");
}

function checklistFullyRecorded(attempt) {
  // A complete baseline record: a real setup checklist (at least four items —
  // a one-row stub is not a setup record) where every item carries an honest
  // state: confirmed, unavailable (the mode lacks it), or unknown (not checked).
  return attempt.setupChecklist.length >= 4 && attempt.setupChecklist.every((item) => CHECKLIST_STATUSES.includes(item.status));
}

function wonAttempt(state) {
  return state.attempts.some((attempt) => attempt.attemptState === "completed" && attempt.result === "win");
}

function cardOnWonAttempt(state) {
  const won = new Set(state.attempts.filter((attempt) => attempt.result === "win").map((attempt) => attempt.attemptId));
  return state.observationCards.some((card) => won.has(card.attemptId)) || state.attempts.some((attempt) => attempt.result === "win" && attempt.reviewNote);
}

function hasRetestNote(state) {
  return state.attempts.some((attempt) => attempt.nextExperiment) ||
    state.patterns.some((pattern) => pattern.nextExperiment) ||
    state.debriefs.some((debrief) => debrief.evidenceQuestion);
}

function latestTransfer(state) {
  return state.transfers.length ? state.transfers[state.transfers.length - 1] : null;
}

/**
 * Evaluate a chapter's pass rule against ONLY the records the player saved.
 * Returns the satisfied flag, the missing items and the evidence ids —
 * the missing list is what the gate explanation shows (spec §9).
 */
export function evaluateChapter(state, chapterId) {
  const normalized = normalizeCourseState(state);
  const chapter = CHAPTER_INDEX[chapterId];
  if (!chapter) throw new Error("Choose a valid Chosen Path chapter.");
  const rule = chapter.passRule.rule;
  const params = chapter.passRule.params ?? {};
  const evidence = [];
  const missing = [];
  let satisfied = false;

  if (rule === "orientation-complete") {
    satisfied = normalized.settings.orientationAck && normalized.settings.focus.length >= params.minFocus;
    if (!satisfied) missing.push(!normalized.settings.orientationAck ? "the orientation acknowledgement" : "at least one practice focus");
    evidence.push("settings");
  } else if (rule === "baseline-saved") {
    const rows = attemptsFor(normalized, params.difficulty).filter(checklistFullyRecorded);
    satisfied = rows.length >= params.minAttempts;
    if (!satisfied) missing.push(`one completed Hard attempt with every setup item recorded (confirmed / unavailable / unknown) — have ${rows.length}`);
    evidence.push(...rows.map((row) => row.attemptId));
  } else if (rule === "observation-cards") {
    const cards = normalized.observationCards.filter((card) => card.kind !== "neutral" || card.attemptId);
    const distinctAttempts = new Set(cards.filter((card) => card.attemptId).map((card) => card.attemptId));
    satisfied = cards.length >= params.minCards && distinctAttempts.size >= params.minAttempts && (!params.requireWinNote || cardOnWonAttempt(normalized));
    if (cards.length < params.minCards) missing.push(`${params.minCards} observation cards (have ${cards.length})`);
    if (distinctAttempts.size < params.minAttempts) missing.push(`cards spread across ${params.minAttempts} attempts (cover ${distinctAttempts.size})`);
    if (params.requireWinNote && !cardOnWonAttempt(normalized)) missing.push("one observation card or note on a won attempt");
    evidence.push(...cards.map((card) => card.cardId));
  } else if (rule === "adjustment-retest") {
    const completed = normalized.attempts.filter((attempt) => attempt.attemptState === "completed");
    const comparable = completed.filter((attempt) => attempt.comparable);
    const withAdjustment = completed.filter((attempt) => attempt.selectedAdjustment);
    satisfied = completed.length >= params.minAttempts && comparable.length >= 2 && withAdjustment.length >= 1 && (!params.requireRetestNote || hasRetestNote(normalized));
    if (completed.length < params.minAttempts) missing.push(`${params.minAttempts} completed attempts (have ${completed.length})`);
    if (comparable.length < 2) missing.push("two attempts marked comparable");
    if (!withAdjustment.length) missing.push("one declared adjustment");
    if (params.requireRetestNote && !hasRetestNote(normalized)) missing.push("the retest note");
    evidence.push(...completed.map((row) => row.attemptId));
  } else if (rule === "habit-record") {
    const rows = normalized.habits.filter((habit) => habit.hypothesis && (!params.requireCounterexample || habit.counterexamples.length >= 1));
    satisfied = rows.length >= 1;
    if (!satisfied) missing.push("one habit record with at least one counterexample check");
    evidence.push(...rows.map((row) => row.habitId));
  } else if (rule === "neutral-cards") {
    const cards = normalized.observationCards.filter((card) => card.kind === "neutral");
    satisfied = cards.length >= params.minCards && (!params.requireExplanation || normalized.debriefs.some((row) => row.observed) || normalized.attempts.some((attempt) => attempt.reviewNote));
    if (cards.length < params.minCards) missing.push(`${params.minCards} neutral observation cards (have ${cards.length})`);
    if (params.requireExplanation && !(normalized.debriefs.some((row) => row.observed) || normalized.attempts.some((attempt) => attempt.reviewNote))) missing.push("the written explanation in your own words");
    evidence.push(...cards.map((card) => card.cardId));
  } else if (rule === "spacing-retest") {
    const cards = normalized.observationCards.filter((card) => card.kind === "spacing");
    satisfied = cards.length >= params.minAttempts && hasRetestNote(normalized);
    if (cards.length < params.minAttempts) missing.push(`${params.minAttempts} spacing observations (have ${cards.length})`);
    if (!hasRetestNote(normalized)) missing.push("the retest note");
    evidence.push(...cards.map((card) => card.cardId));
  } else if (rule === "pattern-tested") {
    const rows = normalized.patterns.filter((pattern) => pattern.attemptRefs.length >= params.minAttempts && pattern.confidence);
    satisfied = rows.length >= 1;
    if (!satisfied) missing.push(`one pattern record tested over ${params.minAttempts} attempts with a confidence label`);
    evidence.push(...rows.map((row) => row.patternId));
  } else if (rule === "clean-win") {
    const rows = attemptsFor(normalized, params.difficulty).filter((attempt) => attempt.cleanWin);
    satisfied = rows.length >= 1;
    if (!satisfied) {
      const tierRows = attemptsFor(normalized, params.difficulty);
      missing.push(tierRows.length
        ? `one ${params.difficulty} win with a KNOWN zero-hit count (win + hit count 0 + a source that actually knows it) — ${tierRows.length} completed ${params.difficulty} attempt(s) so far, none satisfying the clean rule`
        : `no completed ${params.difficulty} attempt recorded yet`);
    }
    evidence.push(...rows.map((row) => row.attemptId));
  } else if (rule === "debrief-retest") {
    const debriefs = normalized.debriefs.filter((debrief) => debrief.kind === (params.allowCleanRunReview ? debrief.kind : "failed-attempt"));
    const withRetest = debriefs.filter((debrief) => debrief.retestAttemptId && normalized.attempts.some((attempt) => attempt.attemptId === debrief.retestAttemptId));
    const cleanRunReview = normalized.debriefs.filter((debrief) => debrief.kind === "clean-run-review" && debrief.observed);
    satisfied = debriefs.length >= 1 && (withRetest.length >= 1 || (params.allowCleanRunReview && cleanRunReview.length >= 1));
    if (!debriefs.length) missing.push("one debrief (failed-attempt archaeology or a documented clean-run review)");
    else if (!withRetest.length && !(params.allowCleanRunReview && cleanRunReview.length)) missing.push("a later retest attempt linked to the debrief (or a documented clean-run review)");
    evidence.push(...debriefs.map((row) => row.debriefId));
  } else if (rule === "readiness-complete") {
    const confirmed = Object.values(normalized.readiness).filter((item) => item.status !== "unknown" || item.note);
    satisfied = confirmed.length >= 6 && normalized.readinessAck.length >= 1 && normalized.settings.chosenAvailability !== "unknown";
    if (confirmed.length < 6) missing.push("at least six readiness items confirmed or explicitly acknowledged");
    if (normalized.readinessAck.length < 1) missing.push("the acknowledgement of the challenge terms");
    if (normalized.settings.chosenAvailability === "unknown") missing.push("the Chosen availability check");
    evidence.push("readiness");
  } else if (rule === "structured-reflection") {
    const rows = normalized.reflections.filter((row) => (!params.requireLesson || row.retainedLesson) && (!params.requireGrowthArea || row.growthArea));
    satisfied = rows.length >= 1;
    if (!satisfied) missing.push("the structured reflection with one retained lesson and one unresolved growth area");
    evidence.push(...rows.map((row) => row.reflectionId));
  } else if (rule === "consistency") {
    const chosen = attemptsFor(normalized, "chosen");
    const window = chosen.slice(-normalized.consistency.windowAttempts);
    const wins = window.filter((attempt) => attempt.cleanWin).length;
    satisfied = wins >= normalized.consistency.targetWins;
    if (!satisfied) missing.push(`${normalized.consistency.targetWins} clean wins within your last ${normalized.consistency.windowAttempts} recorded Chosen attempts (currently ${wins})`);
    evidence.push(...window.map((row) => row.attemptId));
  } else if (rule === "transfer-review") {
    const transfer = latestTransfer(normalized);
    satisfied = Boolean(transfer) && (!params.requireLane || transfer.lane) && (!params.requireOutcome || TRANSFER_OUTCOMES.includes(transfer.outcome)) && (!params.requireNextObjective || transfer.nextObjective);
    if (!transfer) missing.push("one transfer record");
    else {
      if (params.requireLane && !transfer.lane) missing.push("the chosen skill lane");
      if (params.requireNextObjective && !transfer.nextObjective) missing.push("the next Training Dojo objective");
    }
    evidence.push(transfer ? transfer.transferId : "");
  } else {
    missing.push(`unknown pass rule ${rule}`);
  }
  return { satisfied, missing, evidence: evidence.filter(Boolean), rule };
}

/* ------------------------------------------------------------------ *
 * Mutations — every function returns the next state and throws on     *
 * invalid input; nothing is inferred and nothing auto-passes.         *
 * ------------------------------------------------------------------ */

function pushEvent(state, type, refId, now) {
  state.events = normalizeEvents([...state.events, { id: `${type}-${state.events.length + 1}-${now.getTime().toString(36)}`, type, at: now.toISOString(), refId }]);
}

function grantAward(state, awardId, now) {
  if (!AWARD_INDEX[awardId] || state.awards.some((award) => award.id === awardId)) return false;
  state.awards.push({ id: awardId, awardedAt: now.toISOString() });
  pushEvent(state, "chosen_path.badge_awarded", awardId, now);
  return true;
}

export function setCourseSettings(state, patch = {}, { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const settings = { ...normalized.settings };
  if (typeof patch.orientationAck === "boolean") settings.orientationAck = patch.orientationAck;
  if (typeof patch.primaryLegend === "string") settings.primaryLegend = clampText(patch.primaryLegend, 60);
  if (typeof patch.gameMode === "string") settings.gameMode = clampText(patch.gameMode, 60);
  if (Array.isArray(patch.focus)) settings.focus = patch.focus.slice(0, 6).map((row) => clampText(row, 60)).filter(Boolean);
  if (typeof patch.customSetupNote === "string") settings.customSetupNote = clampText(patch.customSetupNote, 400);
  const next = normalizeCourseState({ ...normalized, settings, startedAt: normalized.startedAt ?? now.toISOString() });
  pushEvent(next, "chosen_path.course_started", COURSE_ID, now);
  return next;
}

export function markChapterOpened(state, chapterId, { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(CHAPTER_INDEX[chapterId], "Choose a valid Chosen Path chapter.");
  assert(isChapterUnlocked(normalized, chapterId), "That chapter is still locked — finish the earlier chapters first.");
  const chapters = { ...normalized.chapters };
  const current = chapters[chapterId];
  if (current?.status !== "completed") {
    chapters[chapterId] = { status: "in_progress", completedAt: current?.completedAt ?? null, evidenceIds: current?.evidenceIds ?? [] };
  }
  const next = normalizeCourseState({ ...normalized, chapters });
  pushEvent(next, "chosen_path.chapter_opened", chapterId, now);
  return next;
}

/** Complete a chapter if — and only if — its pass rule evaluates satisfied. */
export function completeChapter(state, chapterId, { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(CHAPTER_INDEX[chapterId], "Choose a valid Chosen Path chapter.");
  assert(isChapterUnlocked(normalized, chapterId), "That chapter is still locked — finish the earlier chapters first.");
  const evaluation = evaluateChapter(normalized, chapterId);
  assert(evaluation.satisfied, `The chapter's pass rule is not satisfied yet — still missing: ${evaluation.missing.join("; ")}.`);
  const chapters = { ...normalized.chapters };
  chapters[chapterId] = { status: "completed", completedAt: now.toISOString(), evidenceIds: evaluation.evidence };
  const next = normalizeCourseState({ ...normalized, chapters });
  const chapter = CHAPTER_INDEX[chapterId];
  grantAward(next, chapter.reward, now);
  return next;
}

/** Begin an attempt record. Creates a record only — never launches a game. */
export function beginAttempt(state, {
  id, botDifficultyId, chapterId = null, setupChecklist = [],
  gameVersion = "", patchVersion = "", platform = "", gameMode = "",
  mapRulesNote = "", legendLoadout = "", now = new Date()
} = {}) {
  const normalized = normalizeCourseState(state);
  assert(GATE_IDS.includes(botDifficultyId), "Choose a valid native bot difficulty for the attempt.");
  if (chapterId) {
    assert(CHAPTER_INDEX[chapterId], "Unknown chapter for the attempt.");
    assert(isChapterUnlocked(normalized, chapterId), "That chapter is still locked.");
  }
  const active = normalized.attempts.find((attempt) => attempt.botDifficultyId === botDifficultyId && attempt.chapterId === chapterId && (attempt.attemptState === "draft" || attempt.attemptState === "in_progress"));
  assert(!active, active
    ? `An attempt record for this tier and chapter is already open (${active.attemptId}) — finish or abandon it before starting another.`
    : "An attempt record for this tier and chapter is already open — finish or abandon it before starting another.");
  const attemptId = cleanId(id, "att");
  const attempt = normalizeAttempt({
    attemptId,
    chapterId,
    createdAt: now.toISOString(),
    gameVersion, patchVersion, platform, gameMode, mapRulesNote, legendLoadout,
    botDifficultyId,
    setupChecklist: setupChecklist.map((item) => isRecord(item) ? item : { id: String(item) }),
    attemptState: "in_progress"
  });
  assert(attempt, "The attempt record could not be shaped into a valid record.");
  const next = normalizeCourseState({ ...normalized, attempts: [...normalized.attempts, attempt], startedAt: normalized.startedAt ?? now.toISOString() });
  pushEvent(next, "chosen_path.attempt_started", attemptId, now);
  return next;
}

/** Update the setup/reportable fields of an open attempt (pre-completion). */
export function updateOpenAttempt(state, attemptId, patch = {}) {
  const normalized = normalizeCourseState(state);
  const target = normalized.attempts.find((attempt) => attempt.attemptId === attemptId);
  assert(target, "Unknown attempt id.");
  assert(target.attemptState === "draft" || target.attemptState === "in_progress", "Completed attempts are corrected through the audit history, not reopened.");
  const merged = { ...target };
  for (const field of ["gameVersion", "patchVersion", "platform", "gameMode", "mapRulesNote", "legendLoadout", "reviewNote", "selectedAdjustment", "nextExperiment", "confidence"]) {
    if (typeof patch[field] === "string") merged[field] = clampText(patch[field], field === "reviewNote" ? NOTE_LIMIT : 300);
  }
  if (Array.isArray(patch.setupChecklist)) merged.setupChecklist = patch.setupChecklist.map((item) => isRecord(item) ? item : { id: String(item) });
  if (typeof patch.comparable === "boolean") merged.comparable = patch.comparable;
  if (typeof patch.comparableWith === "string") merged.comparableWith = patch.comparableWith.slice(0, 64);
  if (Array.isArray(patch.observationCardIds)) merged.observationCardIds = patch.observationCardIds.filter((id) => typeof id === "string").slice(0, 50);
  if (Array.isArray(patch.evidenceRefs)) merged.evidenceRefs = patch.evidenceRefs.filter((ref) => isRecord(ref) && typeof ref.sourceType === "string").slice(0, 20);
  const attempts = normalized.attempts.map((attempt) => (attempt.attemptId === attemptId ? normalizeAttempt(merged) : attempt));
  return normalizeCourseState({ ...normalized, attempts });
}

/**
 * Complete an attempt with the honest result report. The cleanWin flag is
 * DERIVED (win + hit count exactly 0 + a source that is not unknown) —
 * never typed in, never inferred from absence.
 */
export function completeAttempt(state, attemptId, {
  result = "unknown", hitCount = null, hitCountSource = "unknown",
  durationSeconds = null, note = "", selectedAdjustment = "", nextExperiment = "",
  confidence = "", comparable = undefined, comparableWith = undefined, now = new Date()
} = {}) {
  const normalized = normalizeCourseState(state);
  const target = normalized.attempts.find((attempt) => attempt.attemptId === attemptId);
  assert(target, "Unknown attempt id.");
  assert(target.attemptState === "draft" || target.attemptState === "in_progress", "That attempt is already closed.");
  assert(RESULT_VALUES.includes(result), "Report the result as win, loss, abandoned or unknown.");
  assert(HIT_SOURCES.includes(hitCountSource), "Record where the hit count came from (player_confirmed, video_reviewed_player_confirmed, supported_telemetry, or unknown).");
  let cleanCount = null;
  if (hitCount !== null && hitCount !== undefined) {
    assert(Number.isInteger(hitCount) && hitCount >= 0 && hitCount <= 999, "The hit count is an integer from 0 to 999 — or null for unknown.");
    cleanCount = hitCount;
  }
  if (cleanCount === null && hitCountSource !== "unknown") {
    throw new Error("A null hit count can only carry the 'unknown' source — an unknown count can never borrow a confirmed source.");
  }
  if (result === "abandoned") {
    const attempts = normalized.attempts.map((attempt) => attempt.attemptId === attemptId
      ? normalizeAttempt({ ...attempt, attemptState: "abandoned", result: "abandoned", hitCount: cleanCount, hitCountSource: cleanCount === null ? "unknown" : hitCountSource, completedAt: now.toISOString(), reviewNote: clampText(note, NOTE_LIMIT), selectedAdjustment, nextExperiment, confidence, comparable: comparable === undefined ? attempt.comparable : comparable, comparableWith: comparableWith === undefined ? attempt.comparableWith : comparableWith })
      : attempt);
    const next = normalizeCourseState({ ...normalized, attempts });
    pushEvent(next, "chosen_path.clean_attempt_ended", attemptId, now);
    return applyWellbeingTick(next, now);
  }
  const attempts = normalized.attempts.map((attempt) => attempt.attemptId === attemptId
    ? normalizeAttempt({
        ...attempt,
        attemptState: result === "unknown" ? "unknown" : "completed",
        result,
        hitCount: cleanCount,
        hitCountSource: cleanCount === null ? "unknown" : hitCountSource,
        durationSeconds,
        completedAt: now.toISOString(),
        reviewNote: clampText(note, NOTE_LIMIT),
        selectedAdjustment,
        nextExperiment,
        confidence,
        comparable: comparable === undefined ? attempt.comparable : comparable,
        comparableWith: comparableWith === undefined ? attempt.comparableWith : comparableWith
      })
    : attempt);
  const saved = attempts.find((attempt) => attempt.attemptId === attemptId);
  let next = normalizeCourseState({ ...normalized, attempts });
  pushEvent(next, "chosen_path.attempt_saved", attemptId, now);
  if (saved?.cleanWin) {
    pushEvent(next, "chosen_path.clean_attempt_ended", attemptId, now);
    next = exitGateInternal(next, saved.botDifficultyId, {
      note: note || "Clean win recorded through the Attempt Desk.",
      attemptId,
      source: "attempt",
      exitedAt: now.toISOString()
    }, now);
  }
  return applyWellbeingTick(next, now);
}

/** Correct a CLOSED attempt with an immutable audit trail (spec §11.2). */
export function correctClosedAttempt(state, attemptId, patch = {}, { reason = "", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const target = normalized.attempts.find((attempt) => attempt.attemptId === attemptId);
  assert(target, "Unknown attempt id.");
  assert(target.attemptState !== "draft" && target.attemptState !== "in_progress", "Open attempts are edited directly — corrections are for closed records.");
  assert(reason.trim().length >= 4, "A correction needs an audit reason — silent edits are never allowed.");
  const before = JSON.stringify({ result: target.result, hitCount: target.hitCount, hitCountSource: target.hitCountSource });
  const merged = { ...target };
  if (RESULT_VALUES.includes(patch.result)) merged.result = patch.result;
  if (patch.hitCount === null || (Number.isInteger(patch.hitCount) && patch.hitCount >= 0 && patch.hitCount <= 999)) merged.hitCount = patch.hitCount;
  if (HIT_SOURCES.includes(patch.hitCountSource)) merged.hitCountSource = patch.hitCountSource;
  if (merged.hitCount === null) merged.hitCountSource = "unknown";
  merged.verificationState = "needs_review";
  merged.editHistory = [...target.editHistory, { at: now.toISOString(), reason: clampText(reason, 300), before }];
  const attempts = normalized.attempts.map((attempt) => (attempt.attemptId === attemptId ? normalizeAttempt(merged) : attempt));
  // Re-derive the gate exits the correction may invalidate: a clean-win exit
  // whose attempt no longer satisfies the rule is removed with a note.
  let next = normalizeCourseState({ ...normalized, attempts });
  const saved = next.attempts.find((attempt) => attempt.attemptId === attemptId);
  if (target.cleanWin && !saved.cleanWin) {
    const exits = next.exits.filter((exit) => !(exit.gateId === target.botDifficultyId && exit.attemptId === attemptId));
    next = normalizeCourseState({ ...next, exits, activeGateId: resolveActiveGate({ ...next, exits }) });
  }
  return next;
}

export function abandonAttempt(state, attemptId, { note = "", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const target = normalized.attempts.find((attempt) => attempt.attemptId === attemptId);
  assert(target, "Unknown attempt id.");
  assert(target.attemptState === "draft" || target.attemptState === "in_progress", "Only an open attempt can be abandoned.");
  const attempts = normalized.attempts.map((attempt) => attempt.attemptId === attemptId
    ? normalizeAttempt({ ...attempt, attemptState: "abandoned", result: "abandoned", completedAt: now.toISOString(), reviewNote: clampText(note, NOTE_LIMIT) })
    : attempt);
  const next = normalizeCourseState({ ...normalized, attempts });
  pushEvent(next, "chosen_path.clean_attempt_ended", attemptId, now);
  return next;
}

/** Observation cards — the course's core evidence form (spec ch2/5/6). */
export function addObservationCard(state, {
  id, attemptId = null, kind = "general", situation = "", timeNote = "",
  botBehaviour = "", playerChoice = "", outcome = "", factVsInterpretation = "",
  evidenceSource = "", confidence = "", now = new Date()
} = {}) {
  const normalized = normalizeCourseState(state);
  assert(CARD_KINDS.includes(kind), "The card kind is general, neutral or spacing.");
  if (attemptId) assert(normalized.attempts.some((attempt) => attempt.attemptId === attemptId), "Attach cards to a stored attempt id (or leave the link empty).");
  assert(clampText(situation, 400).trim().length >= 4 || clampText(botBehaviour, 400).trim().length >= 4, "Describe at least the situation or the observed behaviour — an empty card is not evidence.");
  const cardId = cleanId(id, "obs");
  const card = normalizeObservationCard({ cardId, attemptId, kind, situation, timeNote, botBehaviour, playerChoice, outcome, factVsInterpretation, evidenceSource, confidence, createdAt: now.toISOString() });
  const next = normalizeCourseState({ ...normalized, observationCards: [...normalized.observationCards, card] });
  pushEvent(next, "chosen_path.observation_saved", cardId, now);
  return next;
}

export function addHabitRecord(state, { id, hypothesis = "", supporting = [], counterexamples = [], adjustment = "", status = "testing", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(clampText(hypothesis, 400).trim().length >= 8, "State the habit hypothesis as a sentence.");
  const habitId = cleanId(id, "habit");
  const habit = normalizeHabit({ habitId, hypothesis, supporting, counterexamples, adjustment, status, createdAt: now.toISOString(), updatedAt: now.toISOString() });
  return normalizeCourseState({ ...normalized, habits: [...normalized.habits, habit] });
}

export function updateHabitRecord(state, habitId, patch = {}, { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const target = normalized.habits.find((habit) => habit.habitId === habitId);
  assert(target, "Unknown habit record.");
  const merged = { ...target };
  if (typeof patch.hypothesis === "string") merged.hypothesis = clampText(patch.hypothesis, 400);
  if (Array.isArray(patch.supporting)) merged.supporting = patch.supporting.slice(0, 40).map((row) => clampText(row, 300)).filter(Boolean);
  if (Array.isArray(patch.counterexamples)) merged.counterexamples = patch.counterexamples.slice(0, 40).map((row) => clampText(row, 300)).filter(Boolean);
  if (typeof patch.adjustment === "string") merged.adjustment = clampText(patch.adjustment, 300);
  if (["testing", "repeated", "weakened", "contradicted", "inconclusive"].includes(patch.status)) merged.status = patch.status;
  merged.updatedAt = now.toISOString();
  const habits = normalized.habits.map((habit) => (habit.habitId === habitId ? normalizeHabit(merged) : habit));
  return normalizeCourseState({ ...normalized, habits });
}

export function addPatternRecord(state, { id, question = "", attemptRefs = [], outcome = "inconclusive", confidence = "", nextExperiment = "", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(clampText(question, 400).trim().length >= 8, "State the pattern as a question.");
  for (const ref of attemptRefs) {
    assert(normalized.attempts.some((attempt) => attempt.attemptId === ref), `Pattern references unknown attempt ${ref}.`);
  }
  const patternId = cleanId(id, "pat");
  const pattern = normalizePattern({ patternId, question, attemptRefs, outcome, confidence, nextExperiment, createdAt: now.toISOString() });
  return normalizeCourseState({ ...normalized, patterns: [...normalized.patterns, pattern] });
}

export function addDebrief(state, {
  id, attemptId = null, kind = "failed-attempt", beforeHit = "", observed = "",
  decided = "", notKnownAtTime = "", decisionQuality = "uncertain",
  adjustment = "", evidenceQuestion = "", now = new Date()
} = {}) {
  const normalized = normalizeCourseState(state);
  if (attemptId) assert(normalized.attempts.some((attempt) => attempt.attemptId === attemptId), "Debriefs attach to stored attempt ids.");
  assert(clampText(beforeHit, 400).trim().length >= 4 || clampText(observed, 400).trim().length >= 4, "Record what happened immediately before the hit — or what you observed on the clean run.");
  assert(["early", "late", "repeated", "uncertain", "deliberate", "external-uncertain"].includes(decisionQuality), "Label the decision quality honestly (early/late/repeated/uncertain/deliberate/external-uncertain).");
  const debriefId = cleanId(id, "deb");
  const debrief = normalizeDebrief({ debriefId, attemptId, kind, beforeHit, observed, decided, notKnownAtTime, decisionQuality, adjustment, evidenceQuestion, createdAt: now.toISOString() });
  const next = normalizeCourseState({ ...normalized, debriefs: [...normalized.debriefs, debrief] });
  pushEvent(next, "chosen_path.review_completed", debriefId, now);
  return next;
}

export function linkDebriefRetest(state, debriefId, retestAttemptId, { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const target = normalized.debriefs.find((debrief) => debrief.debriefId === debriefId);
  assert(target, "Unknown debrief.");
  const attempt = normalized.attempts.find((row) => row.attemptId === retestAttemptId);
  assert(attempt, "Link a stored attempt as the retest.");
  assert(attempt.createdAt >= (target.createdAt ?? ""), "The retest must come after the debrief — time travel is not evidence.");
  const debriefs = normalized.debriefs.map((debrief) => (debrief.debriefId === debriefId ? normalizeDebrief({ ...debrief, retestAttemptId }) : debrief));
  return normalizeCourseState({ ...normalized, debriefs });
}

export function saveReflection(state, { id, retainedLesson = "", growthArea = "", comparisonNote = "", confidenceSelfRating = "", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(clampText(retainedLesson, 400).trim().length >= 4, "Name one retained lesson.");
  assert(clampText(growthArea, 400).trim().length >= 4, "Name one unresolved growth area.");
  const reflectionId = cleanId(id, "refl");
  const reflection = normalizeReflection({ reflectionId, retainedLesson, growthArea, comparisonNote, confidenceSelfRating, createdAt: now.toISOString() });
  return normalizeCourseState({ ...normalized, reflections: [...normalized.reflections, reflection] });
}

export function addTransferRecord(state, {
  id, lane = null, matchRef = "", sourceKind = "self-report", outcome = "insufficient",
  supportingExample = "", counterExample = "", notEnoughEvidenceNote = "",
  nextObjective = "", now = new Date()
} = {}) {
  const normalized = normalizeCourseState(state);
  assert(SKILL_LANES.some((row) => row.id === lane), "Choose one of the eight skill lanes.");
  assert(TRANSFER_OUTCOMES.includes(outcome), "The outcome is supporting, counter, or insufficient.");
  assert(clampText(matchRef, 200).trim().length >= 3 || clampText(supportingExample, 400).trim().length >= 4 || clampText(notEnoughEvidenceNote, 300).trim().length >= 4, "Reference the match, give the example, or record honestly that the evidence is not enough.");
  const transferId = cleanId(id, "xfer");
  const transfer = normalizeTransfer({ transferId, lane, matchRef, sourceKind, outcome, supportingExample, counterExample, notEnoughEvidenceNote, nextObjective, createdAt: now.toISOString() });
  const next = normalizeCourseState({ ...normalized, transfers: [...normalized.transfers, transfer] });
  pushEvent(next, "chosen_path.transfer_reviewed", transferId, now);
  const transferAward = outcome === "supporting" ? "transfer-confirmed" : "transfer-review-complete";
  grantAward(next, transferAward, now);
  return next;
}

export function setReadinessItem(state, itemId, status, { note = "", verifiedAt, now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(typeof itemId === "string" && itemId.trim(), "Name the readiness item.");
  assert(CHECKLIST_STATUSES.includes(status), "The status is confirmed, unavailable or unknown.");
  const readiness = { ...normalized.readiness };
  readiness[itemId.trim().slice(0, 64)] = normalizeChecklistItem({ id: itemId, status, note, verifiedAt: verifiedAt ?? now.toISOString() });
  return normalizeCourseState({ ...normalized, readiness });
}

export function acknowledgeReadiness(state, itemId, { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(typeof itemId === "string" && itemId.trim(), "Name the acknowledged term.");
  const readinessAck = [...new Set([...normalized.readinessAck, itemId.trim().slice(0, 64)])];
  return normalizeCourseState({ ...normalized, readinessAck });
}

/** Chosen availability — the honest block state for the capstone (ARC-002). */
export function setChosenAvailability(state, availability, { note = "", mode = "", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(AVAILABILITY_VALUES.includes(availability), "Availability is available, unavailable or unknown.");
  const settings = { ...normalized.settings, chosenAvailability: availability, chosenAvailabilityNote: clampText(note, 300), chosenVerifiedAt: now.toISOString() };
  if (mode) settings.gameMode = clampText(mode, 60);
  return normalizeCourseState({ ...normalized, settings });
}

export function setConsistencyTarget(state, { targetWins = 3, windowAttempts = 5, custom = false } = {}) {
  const normalized = normalizeCourseState(state);
  assert(Number.isInteger(targetWins) && targetWins >= 1 && targetWins <= 20, "The target is a whole number of clean wins (1–20).");
  assert(windowValid(windowAttempts, targetWins), "The window must hold at least the target and stay within 50 attempts.");
  return normalizeCourseState({ ...normalized, consistency: { targetWins, windowAttempts, custom: custom === true } });
}

export function setWellbeing(state, patch = {}) {
  const normalized = normalizeCourseState(state);
  const wellbeing = { ...normalized.wellbeing };
  if (patch.blockSize !== undefined) {
    assert(Number.isInteger(patch.blockSize) && patch.blockSize >= 3 && patch.blockSize <= 5,
      "The attempt block size is a whole number between 3 and 5 attempts.");
    wellbeing.blockSize = patch.blockSize;
  }
  if (typeof patch.paused === "boolean") wellbeing.paused = patch.paused;
  if (patch.breakTaken === true) wellbeing.attemptsSinceBreak = 0;
  return normalizeCourseState({ ...normalized, wellbeing });
}

function applyWellbeingTick(state, now) {
  const wellbeing = { ...state.wellbeing, attemptsSinceBreak: state.wellbeing.attemptsSinceBreak + 1 };
  return normalizeCourseState({ ...state, wellbeing });
}

export function completeSideQuest(state, questId, { evidenceIds = [], now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const quest = SIDE_QUESTS.find((row) => row.id === questId);
  assert(quest, "Unknown side quest.");
  const questCompletions = { ...normalized.questCompletions };
  questCompletions[questId] = { completedAt: now.toISOString(), evidenceIds: evidenceIds.filter((id) => typeof id === "string").slice(0, 20) };
  return normalizeCourseState({ ...normalized, questCompletions });
}

export function setSkillLaneStatus(state, laneId, status, { evidenceRefs = [], note = "", now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const lane = SKILL_LANES.find((row) => row.id === laneId);
  assert(lane, "Unknown skill lane.");
  assert(LANE_STATUSES.includes(status), `Lane status is one of the qualitative bands: ${LANE_STATUSES.join(", ")}.`);
  const skillLanes = normalizeSkillLanes(normalized.skillLanes);
  skillLanes[laneId] = { status, evidenceRefs: evidenceRefs.filter((id) => typeof id === "string").slice(0, 30), note: clampText(note, 300), lastReviewedAt: now.toISOString() };
  return normalizeCourseState({ ...normalized, skillLanes });
}

/* ------------------------------------------------------------------ *
 * Ladder exits. Optional tiers exit on the player's dated note; the    *
 * required gates (hard/extreme/chosen) require a stored clean-win      *
 * attempt — the Attempt Desk record is the only path to a gate crest.  *
 * ------------------------------------------------------------------ */

function exitGateInternal(state, gateId, { note, attemptId = null, source = "note", exitedAt }, now) {
  const exits = [...state.exits.filter((exit) => exit.gateId !== gateId), { gateId, exitedAt: exitedAt ?? now.toISOString(), note: clampText(note, NOTE_LIMIT), attemptId, source }];
  const next = normalizeCourseState({ ...state, exits, startedAt: state.startedAt ?? now.toISOString() });
  pushEvent(next, "chosen_path.gate_cleared", gateId, now);
  const awardByGate = { hard: "hard-clear", extreme: "extreme-clear", chosen: "chosen-clear" };
  if (awardByGate[gateId]) grantAward(next, awardByGate[gateId], now);
  return next;
}

/**
 * Record the player's own in-game verification for a gate. Optional
 * calibration tiers accept a dated note; the required gates accept ONLY an
 * attempt-backed exit (the clean-win attempt id) — a bare note cannot clear
 * Hard, Extreme or Chosen.
 */
export function exitGate(state, { gateId, note = "", attemptId = null, now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  const targetGateId = GATE_IDS.includes(gateId) ? gateId : normalized.activeGateId;
  assert(GATE_IDS.includes(targetGateId), "Choose a valid Road to Chosen gate (or start the course first).");
  assert(!normalized.exits.some((exit) => exit.gateId === targetGateId), "That gate is already exited.");
  const trimmed = clampText(note, NOTE_LIMIT).trim();
  assert(trimmed.length >= 10, "Write at least one honest sentence about the run — an empty exit is not evidence.");
  if (REQUIRED_GATE_IDS.includes(targetGateId)) {
    assert(attemptId, `The ${targetGateId} gate requires a stored clean-win attempt — record the attempt in the Attempt Desk first; a note alone cannot clear a required gate.`);
    const attempt = normalized.attempts.find((row) => row.attemptId === attemptId);
    assert(attempt, "That attempt id is not in the course store.");
    assert(attempt.botDifficultyId === targetGateId, "That attempt belongs to a different tier.");
    assert(attempt.cleanWin, "That attempt is not a clean win (win + known zero hits) — the gate stays open.");
  }
  return exitGateInternal(normalized, targetGateId, { note: trimmed, attemptId, source: attemptId ? "attempt" : "note", exitedAt: now.toISOString() }, now);
}

/** Begin the course (or confirm the active gate). Returns the next state. */
export function startJourney(state, gateId = "hard", { now = new Date() } = {}) {
  const normalized = normalizeCourseState(state);
  assert(GATE_IDS.includes(gateId), "Choose a valid Road to Chosen gate.");
  assert(isGateUnlocked(normalized, gateId), "That gate is still locked — clear the earlier required gates first.");
  if (normalized.exits.some((exit) => exit.gateId === gateId)) throw new Error("That gate is already exited.");
  const next = normalizeCourseState({ ...normalized, startedAt: normalized.startedAt ?? now.toISOString(), activeGateId: gateId });
  if (!normalized.startedAt) pushEvent(next, "chosen_path.course_started", COURSE_ID, now);
  return next;
}

export function toggleJourneyStep(state, gateId, stepId) {
  const normalized = normalizeCourseState(state);
  assert(GATE_IDS.includes(gateId) && STEP_IDS[gateId].includes(stepId), "Unknown journey step.");
  assert(gateId === normalized.activeGateId, "Only the active gate's checklist can change.");
  const rows = new Set(normalized.steps[gateId] ?? []);
  if (rows.has(stepId)) rows.delete(stepId);
  else rows.add(stepId);
  return normalizeCourseState({ ...normalized, steps: { ...normalized.steps, [gateId]: [...rows] } });
}

/* ------------------------------------------------------------------ *
 * Summaries.                                                          *
 * ------------------------------------------------------------------ */

function countCompletedChapters(state) {
  return COURSE_CHAPTERS.filter((chapter) => state.chapters[chapter.id]?.status === "completed").length;
}

/** Defined measurement: exited gates ÷ 6 for the ladder; completed
 *  chapters ÷ 16 for the course — nothing invented between them. */
export function journeySummary(state) {
  const normalized = normalizeCourseState(state);
  const exitedCount = normalized.exits.length;
  const percent = Math.round((exitedCount / JOURNEY_GATES.length) * 100);
  const completedChapters = countCompletedChapters(normalized);
  const coursePercent = Math.round((completedChapters / COURSE_CHAPTERS.length) * 100);
  const activeGate = JOURNEY_GATES.find((gate) => gate.id === normalized.activeGateId) ?? null;
  const lastExit = normalized.exits.length ? normalized.exits[normalized.exits.length - 1] : null;
  const gateAward = { hard: "hard-clear", extreme: "extreme-clear", chosen: "chosen-clear" };
  const gateCrests = REQUIRED_GATE_IDS.filter((gateId) => normalized.exits.some((exit) => exit.gateId === gateId));
  return {
    started: Boolean(normalized.startedAt),
    complete: exitedCount === JOURNEY_GATES.length,
    exitedCount,
    total: JOURNEY_GATES.length,
    percent,
    completedChapters,
    totalChapters: COURSE_CHAPTERS.length,
    coursePercent,
    courseStarted: Boolean(normalized.startedAt) || completedChapters > 0,
    activeGate,
    activeSteps: normalized.activeGateId ? (normalized.steps[normalized.activeGateId] ?? []) : [],
    activeNote: normalized.activeGateId ? (normalized.notes[normalized.activeGateId] ?? "") : "",
    lastExit,
    gateCrests,
    chosenAvailability: normalized.settings.chosenAvailability,
    capstoneComplete: normalized.chapters.ch12?.status === "completed",
    consistency: consistencySummary(normalized),
    attemptsOpen: normalized.attempts.filter((attempt) => attempt.attemptState === "draft" || attempt.attemptState === "in_progress").length,
    awards: normalized.awards.length,
    boundary: TRAINING_ROOM_BOUNDARY_LINE
  };
}

export function consistencySummary(state) {
  const chosen = attemptsFor(state, "chosen");
  const window = chosen.slice(-state.consistency.windowAttempts);
  const wins = window.filter((attempt) => attempt.cleanWin).length;
  return {
    targetWins: state.consistency.targetWins,
    windowAttempts: state.consistency.windowAttempts,
    custom: state.consistency.custom,
    cleanWinsInWindow: wins,
    satisfied: wins >= state.consistency.targetWins,
    totalChosenAttempts: chosen.length
  };
}

/** Course-level summary consumed by the coach context and the Progress page. */
export function courseSummary(state) {
  const normalized = normalizeCourseState(state);
  const completedChapters = countCompletedChapters(normalized);
  const nextChapter = COURSE_CHAPTERS.find((chapter) => chapterStatus(normalized, chapter.id) === "available" || chapterStatus(normalized, chapter.id) === "in_progress") ?? null;
  return {
    courseId: COURSE_ID,
    courseRevision: COURSE_REVISION,
    started: Boolean(normalized.startedAt) || completedChapters > 0,
    completedChapters,
    totalChapters: COURSE_CHAPTERS.length,
    coursePercent: Math.round((completedChapters / COURSE_CHAPTERS.length) * 100),
    nextChapter: nextChapter ? { id: nextChapter.id, title: nextChapter.title, act: nextChapter.act } : null,
    gateCrests: REQUIRED_GATE_IDS.filter((gateId) => normalized.exits.some((exit) => exit.gateId === gateId)),
    awards: normalized.awards.map((award) => award.id),
    attemptCount: normalized.attempts.length,
    cleanWinCount: normalized.attempts.filter((attempt) => attempt.cleanWin).length,
    chosenAvailability: normalized.settings.chosenAvailability,
    paused: normalized.wellbeing.paused,
    breakDue: normalized.wellbeing.attemptsSinceBreak >= normalized.wellbeing.blockSize
  };
}

/** One gate + its verified labels from the training-environment module. */
export function describeGate(gateId) {
  const gate = JOURNEY_GATES.find((item) => item.id === gateId);
  if (!gate) throw new Error("Choose a valid Road to Chosen gate.");
  const difficulty = BOT_DIFFICULTIES.find((item) => item.id === gate.id);
  const profile = DIFFICULTY_PROFILES.find((item) => item.id === gate.trainingRoom.difficulty);
  const preset = ENVIRONMENT_PRESETS.find((item) => item.id === gate.environmentPresetId);
  return {
    ...gate,
    difficultyLabel: difficulty?.label ?? gate.id,
    difficultyTier: difficulty?.tier ?? "",
    difficultyDetail: difficulty?.detail ?? "",
    roomProfile: profile
      ? { label: profile.label, reactionDelay: profile.reactionDelay, aggression: profile.aggression, moveSpeed: profile.moveSpeed }
      : null,
    preset: preset ? { id: preset.id, title: preset.title, description: preset.description, config: preset.config } : null
  };
}

/* ------------------------------------------------------------------ *
 * Storage round-trip (same bounded key as v1; migration in place).    *
 * ------------------------------------------------------------------ */

export function loadCourseState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(CHOSEN_JOURNEY_STORAGE_KEY);
    return raw ? normalizeCourseState(JSON.parse(raw)) : normalizeCourseState(defaultCourseState());
  } catch {
    return normalizeCourseState(defaultCourseState());
  }
}

export function saveCourseState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CHOSEN_JOURNEY_STORAGE_KEY, JSON.stringify(normalizeCourseState(state)));
    return true;
  } catch {
    return false;
  }
}

/* v1-compatible aliases — the ladder API the shell and tests already use. */
export { loadCourseState as loadJourneyState, saveCourseState as saveJourneyState, normalizeCourseState as normalizeJourneyState };
export { defaultCourseState as defaultJourneyState };
export { COURSE_ACTS as JOURNEY_ACTS, COURSE_CHAPTERS as JOURNEY_CHAPTERS, SKILL_LANES, LANE_STATUSES, SIDE_QUESTS, COURSE_AWARDS, CHAPTER_INDEX, CORE_CHAPTER_IDS };
