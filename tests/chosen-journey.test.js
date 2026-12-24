/**
 * v16.0.0 The Chosen Path — course engine + UI contract tests.
 *
 * Authored against the customer's Chosen Bot Mastery Course Specification
 * v2.0 and its acceptance matrix (SAGE_FORGE_CHOSEN_BOT_ARC_ACCEPTANCE_MATRIX
 * .csv, ARC-001…024). Engine tests exercise the real module: content
 * integrity, the Hard → Extreme → Chosen gate sequence with optional
 * calibration tiers, the Attempt Desk's honest provenance rules, migration
 * from the v1 ladder store, the pass-rule matrix for all sixteen chapters,
 * the milestone awards, the consistency endorsement, the wellbeing rules
 * and the versioned event log. UI tests pin the shell wiring, the two real
 * handoffs (Training Room event, environment preset), the single-coach
 * integration and the anti-fake-telemetry contract.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  JOURNEY_GATES, CHOSEN_JOURNEY_STORAGE_KEY, CHOSEN_JOURNEY_SCHEMA_VERSION,
  defaultCourseState, normalizeCourseState, loadCourseState, saveCourseState,
  loadJourneyState, saveJourneyState, normalizeJourneyState, defaultJourneyState,
  isGateUnlocked, startJourney, toggleJourneyStep, exitGate, journeySummary, describeGate,
  isChapterUnlocked, chapterStatus, evaluateChapter, completeChapter, markChapterOpened,
  setCourseSettings, beginAttempt, updateOpenAttempt, completeAttempt, abandonAttempt,
  correctClosedAttempt, addObservationCard, addHabitRecord, addPatternRecord,
  addDebrief, linkDebriefRetest, saveReflection, addTransferRecord,
  setReadinessItem, acknowledgeReadiness, setChosenAvailability,
  setConsistencyTarget, setWellbeing, completeSideQuest, setSkillLaneStatus,
  courseSummary, consistencySummary, COURSE_EVENT_TYPES
} from "../src/chosen-journey.js";
import {
  COURSE_ACTS, COURSE_CHAPTERS, CHAPTER_INDEX, SKILL_LANES, LANE_STATUSES,
  SIDE_QUESTS, COURSE_AWARDS, AWARD_INDEX, WELLBEING_RULES, validateCourseContent
} from "../src/chosen-course-content.js";
import { BOT_DIFFICULTIES, ENVIRONMENT_PRESETS } from "../src/brawlhalla-training-environment.js";
import { DIFFICULTY_PROFILES } from "../src/training-room.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/chosen-journey-ui.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/journey.css", import.meta.url), "utf8");
const coachView = readFileSync(new URL("../src/coach-view.js", import.meta.url), "utf8");
const simUi = readFileSync(new URL("../src/movement-simulator-ui.js", import.meta.url), "utf8");
const content = readFileSync(new URL("../src/chosen-course-content.js", import.meta.url), "utf8");

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    get length() { return map.size; },
    key: (index) => [...map.keys()][index] ?? null
  };
}

const T = (h) => new Date(`2026-11-25T${h}Z`);
const NOTE = "Recorded honest exit evidence for this gate after the in-game run.";
const FULL_CHECKLIST = [
  { id: "mode", status: "confirmed", note: "", verifiedAt: null },
  { id: "players", status: "confirmed", note: "", verifiedAt: null },
  { id: "difficulty", status: "confirmed", note: "", verifiedAt: null },
  { id: "stocks", status: "unavailable", note: "mode lacks the setting", verifiedAt: null },
  { id: "gadgets", status: "confirmed", note: "", verifiedAt: null },
  { id: "map", status: "unknown", note: "did not check", verifiedAt: null },
  { id: "legend", status: "confirmed", note: "", verifiedAt: null },
  { id: "version", status: "unknown", note: "", verifiedAt: null }
];

/** Walk the course from zero to a completed chapter id, honestly. */
function reachChapter(state, chapterId) {
  let s = state;
  s = setCourseSettings(s, { orientationAck: true, focus: ["spacing"] }, { now: T("10:00") });
  s = completeChapter(s, "ch0", { now: T("10:05") });
  if (chapterId === "ch0") return s;
  s = beginAttempt(s, { id: "base", botDifficultyId: "hard", chapterId: "ch1", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  s = completeAttempt(s, "base", { result: "loss", hitCount: 2, hitCountSource: "player_confirmed", now: T("11:08") });
  s = completeChapter(s, "ch1", { now: T("11:09") });
  if (chapterId === "ch1") return s;
  s = addObservationCard(s, { id: "o1", attemptId: "base", situation: "bot walked in", botBehaviour: "approach then stop", playerChoice: "waited", outcome: "no exchange", factVsInterpretation: "fact: approach / story: bait", evidenceSource: "self-report", now: T("11:20") });
  s = beginAttempt(s, { id: "won", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:25") });
  s = completeAttempt(s, "won", { result: "win", hitCount: 1, hitCountSource: "player_confirmed", comparable: true, selectedAdjustment: "stopped chasing dodges", now: T("11:35") });
  s = addObservationCard(s, { id: "o2", attemptId: "won", situation: "won the match", botBehaviour: "same approach", playerChoice: "punished recovery", outcome: "won", factVsInterpretation: "fact: punished whiff", evidenceSource: "self-report", now: T("11:36") });
  s = addObservationCard(s, { id: "o3", attemptId: "base", situation: "second exchange", botBehaviour: "dodged left twice", playerChoice: "chased", outcome: "whiffed", factVsInterpretation: "fact: dodged left / story: always left", evidenceSource: "self-report", now: T("11:40") });
  s = completeChapter(s, "ch2", { now: T("11:41") });
  if (chapterId === "ch2") return s;
  s = beginAttempt(s, { id: "retest", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:45") });
  s = completeAttempt(s, "retest", { result: "loss", hitCount: 1, hitCountSource: "player_confirmed", comparable: true, nextExperiment: "wait then punish", now: T("11:55") });
  s = completeChapter(s, "ch3", { now: T("11:56") });
  if (chapterId === "ch3") return s;
  s = beginAttempt(s, { id: "hardclean", botDifficultyId: "hard", chapterId: "ch8", setupChecklist: FULL_CHECKLIST, now: T("12:00") });
  s = completeAttempt(s, "hardclean", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", note: "Clean Hard win - the gate run.", now: T("12:10") });
  s = completeChapter(s, "ch8", { now: T("12:11") });
  if (chapterId === "ch8") return s;
  s = addDebrief(s, { id: "deb", attemptId: "base", kind: "failed-attempt", beforeHit: "swung early on approach", observed: "recovery not finished", decided: "committed anyway", notKnownAtTime: "exact recovery end", decisionQuality: "early", adjustment: "wait for visible recovery", evidenceQuestion: "does waiting cut hits taken", now: T("12:20") });
  s = beginAttempt(s, { id: "retest2", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("12:25") });
  s = completeAttempt(s, "retest2", { result: "loss", hitCount: 0, hitCountSource: "unknown", now: T("12:35") });
  s = linkDebriefRetest(s, "deb", "retest2", { now: T("12:36") });
  s = completeChapter(s, "ch9", { now: T("12:37") });
  if (chapterId === "ch9") return s;
  s = beginAttempt(s, { id: "extremeclean", botDifficultyId: "extreme", chapterId: "ch10", setupChecklist: FULL_CHECKLIST, now: T("13:20") });
  s = completeAttempt(s, "extremeclean", { result: "win", hitCount: 0, hitCountSource: "video_reviewed_player_confirmed", note: "Clean Extreme win on video review.", now: T("13:30") });
  s = completeChapter(s, "ch10", { now: T("13:31") });
  if (chapterId === "ch10") return s;
  for (const item of ["game-version", "chosen-available", "legend-loadout", "rules-gadgets", "one-stock", "notes-visible"]) {
    s = setReadinessItem(s, item, "confirmed", { now: T("14:00") });
  }
  s = acknowledgeReadiness(s, "challenge-terms", { now: T("14:01") });
  s = setChosenAvailability(s, "available", { mode: "Bot Match", note: "confirmed in the installed client", now: T("14:02") });
  s = completeChapter(s, "ch11", { now: T("14:03") });
  if (chapterId === "ch11") return s;
  s = beginAttempt(s, { id: "chosenclean", botDifficultyId: "chosen", chapterId: "ch12", setupChecklist: FULL_CHECKLIST, now: T("15:00") });
  s = completeAttempt(s, "chosenclean", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", note: "The capstone clean win.", now: T("15:20") });
  s = completeChapter(s, "ch12", { now: T("15:21") });
  return s;
}

/* ---------------- ARC-001: content integrity ---------------- */

test("ARC-001: the course pack is valid — sixteen chapters, prologue + five acts, every chapter complete", () => {
  const check = validateCourseContent();
  assert.deepEqual(check.errors, []);
  assert.equal(COURSE_CHAPTERS.length, 16);
  assert.equal(COURSE_ACTS.length, 6, "prologue + five acts");
  const chapterIds = COURSE_ACTS.flatMap((act) => act.chapters);
  assert.deepEqual(new Set(chapterIds).size, 16, "acts partition the chapters exactly once");
  for (const chapter of COURSE_CHAPTERS) {
    for (const field of ["objective", "purpose", "title"]) assert.ok(chapter[field].length >= 10, `${chapter.id} ${field}`);
    assert.ok(chapter.lesson.length >= 2 && chapter.drills.length >= 2 && chapter.reviewPrompts.length >= 1);
    assert.ok(chapter.recoveryPath.length >= 1 && chapter.coachContext.intent);
    assert.equal(chapter.practiceDose.isEstimate, true, `${chapter.id} dose labelled an estimate`);
    assert.ok(AWARD_INDEX[chapter.reward]);
  }
  // the lessons carry no frame numbers, no damage values, no win rates
  assert.doesNotMatch(content, /startup[:\s]+\d+\s*f/i);
  assert.doesNotMatch(content, /\b\d+\s*damage/i);
  assert.doesNotMatch(content, /win ?rate[:\s]*\d+/i);
});

test("ARC-001: every chapter's pass rule is one of the implemented rules", () => {
  const rules = new Set(COURSE_CHAPTERS.map((chapter) => chapter.passRule.rule));
  for (const rule of ["orientation-complete", "baseline-saved", "observation-cards", "adjustment-retest", "habit-record",
    "neutral-cards", "spacing-retest", "pattern-tested", "clean-win", "debrief-retest", "readiness-complete",
    "structured-reflection", "consistency", "transfer-review"]) {
    assert.ok(rules.has(rule), `rule not implemented: ${rule}`);
  }
  assert.equal(COURSE_CHAPTERS.filter((chapter) => chapter.passRule.rule === "clean-win").length, 3, "hard/extreme/chosen gates");
});

/* ---------------- ARC-004/002/003: ladder + gates ---------------- */

test("ARC-004: the ladder mirrors the documented bot difficulties in order with optional/required scoping", () => {
  assert.equal(JOURNEY_GATES.length, BOT_DIFFICULTIES.length);
  JOURNEY_GATES.forEach((gate, index) => {
    assert.equal(gate.id, BOT_DIFFICULTIES[index].id, `gate ${index} must match the documented ladder order`);
    assert.equal(gate.drills.length, 3);
    assert.equal(gate.steps.length, 4);
    assert.ok(gate.exitCriterion.length > 80);
    assert.ok(ENVIRONMENT_PRESETS.some((preset) => preset.id === gate.environmentPresetId));
    assert.ok(DIFFICULTY_PROFILES.some((profile) => profile.id === gate.trainingRoom.difficulty));
    assert.equal(gate.optionalTier, ["pushover", "easy", "medium"].includes(gate.id), `${gate.id} tier scoping`);
  });
  assert.equal(JOURNEY_GATES.at(-1).id, "chosen");
});

test("ARC-002/003: Hard → Extreme → Chosen is the required sequence; lower tiers never gate and never substitute", () => {
  let state = normalizeCourseState(defaultCourseState());
  assert.equal(isGateUnlocked(state, "pushover"), true);
  assert.equal(isGateUnlocked(state, "easy"), true);
  assert.equal(isGateUnlocked(state, "medium"), true);
  assert.equal(isGateUnlocked(state, "hard"), true);
  assert.equal(isGateUnlocked(state, "extreme"), false);
  assert.equal(isGateUnlocked(state, "chosen"), false);
  // Extreme unlocks ONLY through a clean-win attempt at hard.
  state = beginAttempt(state, { id: "a1", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  state = completeAttempt(state, "a1", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", now: T("11:10") });
  assert.equal(isGateUnlocked(state, "extreme"), true);
  // Chosen stays locked until availability is verified, even after Extreme.
  state = beginAttempt(state, { id: "a2", botDifficultyId: "extreme", setupChecklist: FULL_CHECKLIST, now: T("12:00") });
  state = completeAttempt(state, "a2", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", now: T("12:10") });
  assert.equal(isGateUnlocked(state, "chosen"), false, "availability unknown");
  state = setChosenAvailability(state, "available", { note: "verified in the installed game", now: T("12:20") });
  assert.equal(isGateUnlocked(state, "chosen"), true);
  // A blocked availability records the block, never a substitute.
  state = setChosenAvailability(state, "unavailable", { note: "mode lacks it", now: T("12:30") });
  assert.equal(isGateUnlocked(state, "chosen"), false);
  assert.equal(chapterStatus(state, "ch12"), "blocked_by_game_availability", "the capstone records the block truthfully");
  // and a lower tier can never substitute the blocked capstone
  assert.equal(evaluateChapter(state, "ch12").satisfied, false);
});

test("ARC-006: required gates refuse note-only exits — the Attempt Desk is the only path", () => {
  let state = normalizeCourseState(defaultCourseState());
  assert.throws(() => exitGate(state, { gateId: "hard", note: NOTE }), /requires a stored clean-win attempt/);
  state = beginAttempt(state, { id: "a1", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  state = completeAttempt(state, "a1", { result: "loss", hitCount: 0, hitCountSource: "unknown", now: T("11:10") });
  assert.throws(() => exitGate(state, { gateId: "hard", note: NOTE, attemptId: "a1" }), /not a clean win/);
  // optional tiers still exit on the dated note (calibration scope)
  state = exitGate(state, { gateId: "pushover", note: "Calibration session logged: three drills and a relaxed match.", now: T("11:30") });
  assert.equal(state.exits.some((exit) => exit.gateId === "pushover"), true);
  assert.equal(state.exits.find((exit) => exit.gateId === "pushover").source, "note");
});

/* ---------------- ARC-005/018: migration + storage ---------------- */

test("ARC-005/018: v1 ladder stores migrate in place — exits, steps and notes survive", () => {
  const v1 = {
    schemaVersion: 1,
    startedAt: "2026-11-20T10:00:00.000Z",
    activeGateId: "easy",
    exits: [{ gateId: "pushover", exitedAt: "2026-11-20T11:00:00.000Z", note: "Pushover cleared with drills logged." }],
    steps: { pushover: ["setup", "drills"] },
    notes: { pushover: "keep this" }
  };
  const migrated = normalizeCourseState(v1);
  assert.equal(migrated.schemaVersion, CHOSEN_JOURNEY_SCHEMA_VERSION);
  assert.equal(migrated.startedAt, "2026-11-20T10:00:00.000Z");
  assert.equal(migrated.exits.length, 1);
  assert.equal(migrated.exits[0].gateId, "pushover");
  assert.equal(migrated.exits[0].note, "Pushover cleared with drills logged.");
  assert.deepEqual(migrated.steps.pushover, ["setup", "drills"]);
  assert.equal(migrated.notes.pushover, "keep this");
  assert.deepEqual(migrated.attempts, []);
  // the same bounded storage key serves both schemas
  assert.equal(CHOSEN_JOURNEY_STORAGE_KEY, "forge.chosen-journey.v1");
  const storage = memoryStorage();
  storage.setItem(CHOSEN_JOURNEY_STORAGE_KEY, JSON.stringify(v1));
  const loaded = loadCourseState(storage);
  assert.equal(loaded.exits[0].gateId, "pushover");
  assert.equal(loaded.schemaVersion, 2);
});

test("ARC-018: the storage round-trip preserves every course collection", () => {
  const storage = memoryStorage();
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch12");
  assert.equal(saveCourseState(state, storage), true);
  const reloaded = loadCourseState(storage);
  assert.equal(reloaded.attempts.length, state.attempts.length);
  assert.equal(reloaded.observationCards.length, state.observationCards.length);
  assert.equal(reloaded.debriefs.length, state.debriefs.length);
  assert.equal(reloaded.awards.length, state.awards.length);
  assert.equal(reloaded.chapters.ch12.status, "completed");
  assert.equal(reloaded.exits.some((exit) => exit.gateId === "chosen"), true);
});

test("normalize drops unknown gates, duplicate exits, out-of-shape steps and out-of-range numbers", () => {
  const state = normalizeCourseState({
    schemaVersion: 99,
    startedAt: "2026-11-25T10:00:00.000Z",
    exits: [
      { gateId: "pushover", exitedAt: "2026-11-25T11:00:00.000Z", note: "First gate cleared with two logged bot matches." },
      { gateId: "pushover", exitedAt: "2026-11-25T12:00:00.000Z", note: "duplicate must be dropped" },
      { gateId: "not-a-gate", note: "unknown must be dropped" }
    ],
    steps: { pushover: ["setup", "mystery-step"], easy: "not-an-array" },
    notes: { pushover: 42, easy: "kept because it is a string" },
    attempts: [
      { attemptId: "ok", botDifficultyId: "hard", attemptState: "completed", result: "win", hitCount: 0, hitCountSource: "player_confirmed" },
      { attemptId: "bad", botDifficultyId: "not-a-tier", attemptState: "completed", result: "win", hitCount: 0, hitCountSource: "player_confirmed" },
      { attemptId: "dupe", botDifficultyId: "hard", attemptState: "completed", result: "loss", hitCount: 9999, hitCountSource: "player_confirmed" },
      { attemptId: "dupe", botDifficultyId: "hard", attemptState: "completed", result: "loss", hitCount: null, hitCountSource: "player_confirmed" }
    ]
  });
  assert.equal(state.schemaVersion, CHOSEN_JOURNEY_SCHEMA_VERSION);
  assert.equal(state.exits.length, 1);
  assert.deepEqual(state.steps.pushover, ["setup"]);
  assert.equal(state.notes.easy, "kept because it is a string");
  assert.equal(state.attempts.length, 2, "unknown-tier attempts dropped; the dupes collapse to one");
  assert.deepEqual(state.attempts.map((attempt) => attempt.attemptId), ["ok", "dupe"]);
  const clean = state.attempts[0];
  assert.equal(clean.cleanWin, true);
  assert.equal(state.activeGateId === "extreme" || state.activeGateId === "hard", true, "active gate recomputed, never trusted");
});

/* ---------------- ARC-007/006: Attempt Desk workflow ---------------- */

test("ARC-007: the Attempt Desk lifecycle — begin, report, abandon, duplicate guard — persists correctly", () => {
  let state = normalizeCourseState(defaultCourseState());
  state = setCourseSettings(state, { orientationAck: true, focus: ["spacing"] }, { now: T("10:00") });
  state = completeChapter(state, "ch0", { now: T("10:05") });
  state = beginAttempt(state, { id: "a1", botDifficultyId: "hard", chapterId: "ch1", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  assert.equal(state.attempts[0].attemptState, "in_progress");
  assert.throws(() => beginAttempt(state, { botDifficultyId: "hard", chapterId: "ch1" }), /already open/);
  state = abandonAttempt(state, "a1", { note: "stopped for the day", now: T("11:05") });
  assert.equal(state.attempts[0].attemptState, "abandoned", "abandoned records are retained");
  assert.equal(state.attempts[0].result, "abandoned");
  state = beginAttempt(state, { id: "a2", botDifficultyId: "hard", chapterId: "ch1", setupChecklist: FULL_CHECKLIST, now: T("11:10") });
  state = completeAttempt(state, "a2", { result: "loss", hitCount: 3, hitCountSource: "player_confirmed", note: "lost but learned", now: T("11:20") });
  assert.equal(state.attempts[1].attemptState, "completed");
  // begin > 400 attempts is impossible to reach in tests; the cap is normalize-level
  assert.equal(chapterStatus(state, "ch1"), "available");
  state = completeChapter(state, "ch1", { now: T("11:21") });
  assert.equal(chapterStatus(state, "ch1"), "completed");
});

test("ARC-006: the clean-win truth table — unknown never becomes zero", () => {
  let state = normalizeCourseState(defaultCourseState());
  state = beginAttempt(state, { id: "w1", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  state = completeAttempt(state, "w1", { result: "win", now: T("11:05") });
  assert.equal(state.attempts[0].hitCount, null, "empty hit count stays unknown");
  assert.equal(state.attempts[0].cleanWin, false, "win + unknown hits is never a clean win");
  assert.equal(state.exits.some((exit) => exit.gateId === "hard"), false, "no gate exit from an unknown count");

  state = beginAttempt(state, { id: "w2", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:10") });
  state = completeAttempt(state, "w2", { result: "loss", hitCount: 0, hitCountSource: "player_confirmed", now: T("11:15") });
  assert.equal(state.attempts[1].cleanWin, false, "loss + zero hits is never a clean win");

  // a null count can never borrow a confirmed source
  state = beginAttempt(state, { id: "w2b", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:16") });
  assert.throws(() => completeAttempt(state, "w2b", { result: "win", hitCount: null, hitCountSource: "player_confirmed" }),
    /unknown.*source|null hit count/i, "null count cannot borrow a confirmed source");
  state = abandonAttempt(state, "w2b", { note: "ended — reporting mistake", now: T("11:17") });

  state = beginAttempt(state, { id: "w3", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:20") });
  state = completeAttempt(state, "w3", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", note: NOTE, now: T("11:25") });
  assert.equal(state.attempts.find((attempt) => attempt.attemptId === "w3").cleanWin, true, "win + confirmed zero = player-confirmed clean win");
  assert.equal(state.attempts.find((attempt) => attempt.attemptId === "w3").verificationState, "self_reported", "a manual entry is self-reported, never system-verified");
  assert.equal(state.exits.some((exit) => exit.gateId === "hard" && exit.attemptId === "w3"), true, "the gate exit carries the attempt");
});

test("ARC-006: corrections to closed attempts keep an immutable audit trail and can retract a clean-win exit", () => {
  let state = normalizeCourseState(defaultCourseState());
  state = beginAttempt(state, { id: "a1", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  state = completeAttempt(state, "a1", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", now: T("11:05") });
  assert.equal(state.exits.some((exit) => exit.gateId === "hard"), true);
  assert.throws(() => correctClosedAttempt(state, "a1", { hitCount: 1 }, { reason: "" }), /audit reason/);
  state = correctClosedAttempt(state, "a1", { result: "win", hitCount: 1, hitCountSource: "player_confirmed" }, { reason: "miscounted — video shows one hit", now: T("12:00") });
  const corrected = state.attempts.find((attempt) => attempt.attemptId === "a1");
  assert.equal(corrected.cleanWin, false);
  assert.equal(corrected.verificationState, "needs_review");
  assert.equal(corrected.editHistory.length, 1);
  assert.match(corrected.editHistory[0].reason, /miscounted/);
  assert.deepEqual(JSON.parse(corrected.editHistory[0].before), { result: "win", hitCount: 0, hitCountSource: "player_confirmed" });
  assert.equal(state.exits.some((exit) => exit.gateId === "hard" && exit.attemptId === "a1"), false, "the retracted exit is removed with the correction");
});

/* ---------------- chapter pass rules ---------------- */

test("ch0/ch1 pass rules: orientation + a complete baseline record (no clean win required)", () => {
  let state = normalizeCourseState(defaultCourseState());
  assert.equal(evaluateChapter(state, "ch0").satisfied, false);
  state = setCourseSettings(state, { orientationAck: true, focus: ["spacing"] }, { now: T("10:00") });
  assert.equal(evaluateChapter(state, "ch0").satisfied, true);
  state = completeChapter(state, "ch0", { now: T("10:05") });
  assert.equal(chapterStatus(state, "ch0"), "completed");
  assert.ok(state.awards.some((award) => award.id === "initiate"), "the Initiate award comes from the milestone");
  // baseline: checklist not fully recorded → not yet
  state = beginAttempt(state, { id: "b1", botDifficultyId: "hard", chapterId: "ch1", setupChecklist: [{ id: "mode", status: "confirmed" }], now: T("11:00") });
  state = completeAttempt(state, "b1", { result: "loss", hitCount: 2, hitCountSource: "player_confirmed", now: T("11:08") });
  assert.equal(evaluateChapter(state, "ch1").satisfied, false, "an incomplete checklist is not a baseline");
  state = beginAttempt(state, { id: "b2", botDifficultyId: "hard", chapterId: "ch1", setupChecklist: FULL_CHECKLIST, now: T("11:10") });
  state = completeAttempt(state, "b2", { result: "loss", hitCount: 4, hitCountSource: "player_confirmed", now: T("11:18") });
  assert.equal(evaluateChapter(state, "ch1").satisfied, true, "confirmed/unavailable/unknown all recorded — no clean win needed");
  state = completeChapter(state, "ch1", { now: T("11:19") });
  assert.ok(state.awards.some((award) => award.id === "baseline-established"));
});

test("ch2 pass rule: three cards across two attempts plus a win note", () => {
  let state = normalizeCourseState(defaultCourseState());
  state = reachChapter(state, "ch1");
  assert.equal(evaluateChapter(state, "ch2").satisfied, false);
  state = addObservationCard(state, { id: "c1", attemptId: "base", situation: "bot walked in mid stage", botBehaviour: "approach then stop", now: T("11:12") });
  state = addObservationCard(state, { id: "c2", attemptId: "base", situation: "second exchange near edge", botBehaviour: "dodged left", now: T("11:13") });
  assert.equal(evaluateChapter(state, "ch2").missing.join(" ").includes("attempts"), true, "cards must span two attempts");
  state = beginAttempt(state, { id: "won", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:14") });
  state = completeAttempt(state, "won", { result: "win", hitCount: 2, hitCountSource: "player_confirmed", now: T("11:24") });
  state = addObservationCard(state, { id: "c3", attemptId: "won", situation: "winning exchange at centre", botBehaviour: "whiffed recovery", now: T("11:26") });
  const evaluation = evaluateChapter(state, "ch2");
  assert.equal(evaluation.satisfied, true, `cards span attempts + the win note rides on the won attempt: ${evaluation.missing.join("; ")}`);
  state = completeChapter(state, "ch2", { now: T("11:27") });
  assert.ok(state.awards.some((award) => award.id === "watchful"));
});

test("ch4–ch7 pass rules: habits, neutral cards, spacing retest, pattern testing", () => {
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch1");
  state = beginAttempt(state, { id: "won", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:50") });
  state = completeAttempt(state, "won", { result: "win", hitCount: 1, hitCountSource: "player_confirmed", now: T("12:00") });
  // ch4 habit + counterexample
  assert.equal(evaluateChapter(state, "ch4").satisfied, false);
  state = addHabitRecord(state, { id: "h1", hypothesis: "I repeat the same dodge direction under pressure", counterexamples: ["round 3 I dodged in"], now: T("12:00") });
  assert.equal(evaluateChapter(state, "ch4").satisfied, true);
  state = completeChapter(state, "ch4", { now: T("12:01") });
  assert.ok(state.awards.some((award) => award.id === "self-observer"));
  // ch5 neutral cards + a written explanation (the debrief's observed field)
  state = addObservationCard(state, { id: "n1", kind: "neutral", attemptId: "base", situation: "centre exchange", botBehaviour: "held threat range", now: T("12:05") });
  state = addObservationCard(state, { id: "n2", kind: "neutral", attemptId: "won", situation: "edge exchange", botBehaviour: "backed off", now: T("12:06") });
  state = addDebrief(state, { id: "deb-n", attemptId: "base", kind: "failed-attempt", beforeHit: "approached without a plan", observed: "the bot held the threat range every time", decisionQuality: "uncertain", adjustment: "hold centre before engaging", evidenceQuestion: "does holding centre first cut hits taken", now: T("12:07") });
  assert.equal(evaluateChapter(state, "ch5").satisfied, true, "the debrief's observed field is the written explanation");
  state = completeChapter(state, "ch5", { now: T("12:07") });
  assert.ok(state.awards.some((award) => award.id === "neutral-reader"));
  // ch6 spacing cards + retest note
  state = addObservationCard(state, { id: "s1", kind: "spacing", attemptId: "base", situation: "drifted to the edge", botBehaviour: "", now: T("12:10") });
  state = addObservationCard(state, { id: "s2", kind: "spacing", attemptId: "won", situation: "held centre", botBehaviour: "", now: T("12:11") });
  state = completeChapter(state, "ch6", { now: T("12:12") });
  assert.ok(state.awards.some((award) => award.id === "space-keeper"));
  // ch7 pattern over two attempts with confidence
  assert.equal(evaluateChapter(state, "ch7").satisfied, false);
  state = addPatternRecord(state, { id: "p1", question: "Does the bot roll away from my approach?", attemptRefs: ["base", "won"], outcome: "repeated", confidence: "moderate", nextExperiment: "test cross-slash follow-up", now: T("12:15") });
  assert.equal(evaluateChapter(state, "ch7").satisfied, true);
  state = completeChapter(state, "ch7", { now: T("12:16") });
  assert.ok(state.awards.some((award) => award.id === "adaptive"));
});

test("ch8–ch13: gates through the Desk, debrief loop, readiness, capstone, reflection", () => {
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch12");
  assert.ok(state.awards.some((award) => award.id === "hard-clear"));
  assert.ok(state.awards.some((award) => award.id === "review-complete"));
  assert.ok(state.awards.some((award) => award.id === "extreme-clear"));
  assert.ok(state.awards.some((award) => award.id === "chosen-candidate"));
  assert.ok(state.awards.some((award) => award.id === "chosen-clear"));
  assert.equal(chapterStatus(state, "ch12"), "completed");
  // ch13 reflection
  assert.throws(() => saveReflection(state, { retainedLesson: "only a lesson", now: T("16:00") }), /growth area/);
  state = saveReflection(state, { id: "r1", retainedLesson: "wait for visible recovery", growthArea: "edge patience", comparisonNote: "baseline loss vs capstone clean win — comparable setup", confidenceSelfRating: "higher", now: T("16:00") });
  state = completeChapter(state, "ch13", { now: T("16:01") });
  assert.ok(state.awards.some((award) => award.id === "chosen-path-finisher"));
});

test("ch14: the consistency endorsement — default 3/5, configurable, never blocking the core arc", () => {
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch12");
  const before = journeySummary(state);
  assert.equal(before.capstoneComplete, true, "the capstone is already complete without the endorsement");
  assert.equal(consistencySummary(state).targetWins, 3);
  assert.equal(consistencySummary(state).windowAttempts, 5);
  assert.equal(evaluateChapter(state, "ch14").satisfied, false, "one clean win is not three");
  assert.throws(() => setConsistencyTarget(state, { targetWins: 0 }), /whole number/);
  assert.throws(() => setConsistencyTarget(state, { targetWins: 4, windowAttempts: 3 }), /window must hold at least the target/);
  state = setConsistencyTarget(state, { targetWins: 2, windowAttempts: 5, custom: true });
  state = beginAttempt(state, { id: "c1", botDifficultyId: "chosen", setupChecklist: FULL_CHECKLIST, now: T("18:00") });
  state = completeAttempt(state, "c1", { result: "win", hitCount: 0, hitCountSource: "player_confirmed", now: T("18:10") });
  state = completeChapter(state, "ch14", { now: T("18:11") });
  assert.ok(state.awards.some((award) => award.id === "chosen-consistency"));
  assert.equal(state.consistency.custom, true, "the custom target is recorded");
});

test("ch15: transfer review — evidence outcomes decide the award honestly", () => {
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch12");
  state = saveReflection(state, { id: "r-ch13", retainedLesson: "wait for visible recovery", growthArea: "edge patience", comparisonNote: "baseline vs capstone", now: T("16:00") });
  state = completeChapter(state, "ch13", { now: T("16:01") });
  assert.equal(isChapterUnlocked(state, "ch15"), true);
  assert.throws(() => addTransferRecord(state, { lane: "not-a-lane", outcome: "supporting", nextObjective: "x" }), /skill lanes/);
  state = addTransferRecord(state, { id: "x1", lane: "patience", matchRef: "ranked 2026-11-25", sourceKind: "self-report", outcome: "insufficient", notEnoughEvidenceNote: "one match is not enough", nextObjective: "hold edge patience vs humans", now: T("17:00") });
  assert.ok(state.awards.some((award) => award.id === "transfer-review-complete"), "insufficient evidence still completes the review honestly");
  assert.equal(state.awards.some((award) => award.id === "transfer-confirmed"), false);
  state = addTransferRecord(state, { id: "x2", lane: "patience", matchRef: "ranked 2026-11-26", sourceKind: "replay", outcome: "supporting", supportingExample: "waited out two approaches", nextObjective: "keep the habit under tilt", now: T("18:00") });
  assert.ok(state.awards.some((award) => award.id === "transfer-confirmed"), "only genuinely supporting evidence earns the crest");
  state = completeChapter(state, "ch15", { now: T("18:01") });
  const summary = journeySummary(state);
  assert.equal(summary.completedChapters, 11, "ch14 was skipped — the core arc (9 chapters) + ch13 + ch15 completes without it");
});

test("chapter unlock ordering: core lessons gate the Hard chapter; side chapters never block", () => {
  const early = reachChapter(normalizeCourseState(defaultCourseState()), "ch1");
  // side chapters open after the baseline but the gate chapter stays closed
  assert.equal(isChapterUnlocked(early, "ch4"), true);
  assert.equal(isChapterUnlocked(early, "ch5"), true);
  assert.equal(isChapterUnlocked(early, "ch6"), true);
  assert.equal(isChapterUnlocked(early, "ch7"), true);
  assert.equal(isChapterUnlocked(early, "ch8"), false, "the observation + accuracy lessons come first");
  const state = reachChapter(normalizeCourseState(defaultCourseState()), "ch3");
  assert.equal(isChapterUnlocked(state, "ch8"), true, "orientation + baseline + observation + accuracy unlock the Hard chapter");
  assert.equal(isChapterUnlocked(state, "ch9"), false, "the gate must be cleared before the review room");
});

test("ARC-006: completion without evidence throws with the SPECIFIC missing evidence named", () => {
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch3");
  let caught = null;
  try { completeChapter(state, "ch8"); } catch (error) { caught = error; }
  assert.ok(caught, "completing an unready chapter throws");
  assert.match(caught.message, /pass rule is not satisfied|locked/i);
  const missing = evaluateChapter(state, "ch8").missing.join(" ");
  assert.match(missing, /clean|zero-hit/, "the gate explanation names the clean-win requirement");
});

/* ---------------- ARC-012/013/015/017 ---------------- */

test("ARC-012: skill lanes are qualitative bands with evidence refs — no percentage engine exists", () => {
  let state = normalizeCourseState(defaultCourseState());
  assert.throws(() => setSkillLaneStatus(state, "observation", "87%"), /qualitative bands/);
  state = setSkillLaneStatus(state, "observation", "Developing", { evidenceRefs: ["o1", "c3"], note: "cards getting sharper", now: T("12:00") });
  assert.equal(state.skillLanes.observation.status, "Developing");
  assert.deepEqual(state.skillLanes.observation.evidenceRefs, ["o1", "c3"]);
  assert.equal(SKILL_LANES.length, 8);
  assert.equal(LANE_STATUSES.includes("87%"), false);
  assert.doesNotMatch(content, /lane.*percent|percent.*lane/i);
});

test("ARC-013: side quests record evidence and never gate core progression", () => {
  let state = normalizeCourseState(defaultCourseState());
  assert.throws(() => completeSideQuest(state, "not-a-quest"), /Unknown side quest/);
  state = completeSideQuest(state, "three-observation-chain", { evidenceIds: ["c1"], now: T("12:00") });
  assert.ok(state.questCompletions["three-observation-chain"]);
  const summary = journeySummary(state);
  assert.equal(summary.completedChapters, 0, "quests do not complete chapters");
  assert.equal(isChapterUnlocked(state, "ch8"), false, "and they never unlock gates either");
});

test("ARC-017: wellbeing — block counter, break reset, pause; failed attempts never punish", () => {
  let state = normalizeCourseState(defaultCourseState());
  assert.equal(WELLBEING_RULES.autoStartNextAttempt, false);
  assert.equal(WELLBEING_RULES.punishFailedAttempts, false);
  state = beginAttempt(state, { id: "f1", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:00") });
  state = completeAttempt(state, "f1", { result: "loss", hitCount: 5, hitCountSource: "player_confirmed", now: T("11:10") });
  assert.equal(state.wellbeing.attemptsSinceBreak, 1, "a failed attempt still counts as work done, never as a loss of progress");
  assert.equal(state.awards.filter((award) => ["loss", "punish"].includes(award.id)).length, 0);
  state = beginAttempt(state, { id: "f2", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:15") });
  state = completeAttempt(state, "f2", { result: "loss", hitCount: 3, hitCountSource: "player_confirmed", now: T("11:25") });
  assert.throws(() => setWellbeing(state, { blockSize: 2 }), /3.*5|block/i, "the block size honours the spec's 3–5 range");
  state = setWellbeing(state, { blockSize: 3 });
  state = beginAttempt(state, { id: "f3", botDifficultyId: "hard", setupChecklist: FULL_CHECKLIST, now: T("11:30") });
  state = completeAttempt(state, "f3", { result: "loss", hitCount: 2, hitCountSource: "player_confirmed", now: T("11:40") });
  assert.equal(courseSummary(state).breakDue, true, "the block limit suggests a break");
  state = setWellbeing(state, { breakTaken: true });
  assert.equal(state.wellbeing.attemptsSinceBreak, 0);
  state = setWellbeing(state, { paused: true });
  assert.equal(courseSummary(state).paused, true);
  state = setWellbeing(state, { paused: false });
  assert.equal(courseSummary(state).paused, false);
});

/* ---------------- events, summaries, awards ---------------- */

test("course events are schema-versioned, typed, bounded and idempotent — and never the only record", () => {
  let state = reachChapter(normalizeCourseState(defaultCourseState()), "ch12");
  for (const event of state.events) {
    assert.equal(event.schemaVersion, 1);
    assert.ok(COURSE_EVENT_TYPES.includes(event.type));
    assert.ok(event.at && event.id);
  }
  const types = new Set(state.events.map((event) => event.type));
  for (const expected of ["chosen_path.course_started", "chosen_path.attempt_started", "chosen_path.attempt_saved", "chosen_path.clean_attempt_ended", "chosen_path.gate_cleared", "chosen_path.badge_awarded"]) {
    assert.ok(types.has(expected), `expected event type ${expected}`);
  }
  const doubled = normalizeCourseState({ ...state, events: [...state.events, state.events[0]] });
  assert.equal(doubled.events.length, state.events.length, "duplicate event ids collapse");
});

test("journeySummary: the two defined measurements — exited gates ÷ 6, completed chapters ÷ 16", () => {
  let state = normalizeCourseState(defaultCourseState());
  let summary = journeySummary(state);
  assert.equal(summary.percent, 0);
  assert.equal(summary.coursePercent, 0);
  assert.equal(summary.started, false);
  state = reachChapter(state, "ch12");
  summary = journeySummary(state);
  assert.equal(summary.exitedCount, 3, "hard, extreme, chosen exited");
  assert.equal(summary.percent, 50);
  assert.equal(summary.completedChapters, 9, "prologue + two lessons + gate + review + gate + readiness + capstone");
  assert.equal(summary.coursePercent, Math.round((9 / 16) * 100));
  assert.ok(summary.boundary.includes("Forge simulator calibrations"), "the calibration boundary rides with every summary");
  assert.deepEqual(summary.gateCrests, ["hard", "extreme", "chosen"]);
});

test("awards derive from milestones only — never playtime or retries", () => {
  let state = normalizeCourseState(defaultCourseState());
  // grinding attempts without evidence earns nothing
  for (let i = 0; i < 5; i += 1) {
    state = beginAttempt(state, { id: `g${i}`, botDifficultyId: "medium", setupChecklist: FULL_CHECKLIST, now: T(`1${i}:00`) });
    state = completeAttempt(state, `g${i}`, { result: "win", hitCount: 2, hitCountSource: "player_confirmed", now: T(`1${i}:10`) });
  }
  assert.equal(state.awards.length, 0, "five wins with hits grant no award");
  state = reachChapter(state, "ch8");
  const names = state.awards.map((award) => AWARD_INDEX[award.id].name);
  assert.ok(names.includes("Hard Clear"));
  assert.ok(!names.includes("Chosen Clear"), "awards come only from reached milestones");
});

/* ---------------- coach integration (ARC-009/010) ---------------- */

test("ARC-009: Ask Hattori opens the SAME conversation with the chapter's context — never a second surface", () => {
  assert.match(ui, /forge:coach-course-context/);
  assert.match(ui, /journeyNavigate\("ai"\)/);
  assert.match(coachView, /addEventListener\("forge:coach-course-context"/);
  assert.match(coachView, /setCoachSubView\("conversation"\)/, "the chapter context lands in the one conversation view");
  assert.match(coachView, /coach-course-context/);
  assert.doesNotMatch(coachView, /courseChat|secondComposer|journeyChat/);
  // the retired floating chat's store stays retired — one conversation, memory-only
  assert.doesNotMatch(ui, /coach-chat\.v1/);
});

test("ARC-010: the offline mentor route keeps working for course guidance — no provider required", () => {
  // the context handler downgrades adaptive to auto so course guidance is offline-first
  assert.match(coachView, /route === "adaptive"\) route = "auto"/);
  assert.match(coachView, /Offline Mentor/);
  assert.match(coachView, /submitOffline/);
});

/* ---------------- ARC-011/022/023: UI + shell wiring ---------------- */

test("ARC-011: the course view is wired into the shell, tabs, stylesheet and keyboard", () => {
  assert.match(html, /id="view-journey"/);
  assert.match(html, /id="journey-root"/);
  assert.match(html, /The Chosen <em>Path<\/em>/);
  assert.match(app, /journey: "Road to Chosen"/);
  assert.match(app, /if \(resolved === "journey"\) renderChosenJourney\(\{ navigate \}\);/);
  assert.match(app, /j: "journey"/);
  assert.ok((html.match(/data-view="journey"/g) ?? []).length >= 8, "tab bars on every Training Lab view + sidebar + coach focus + progress strips");
  assert.match(html, /href="\/src\/journey.css"/);
  assert.match(css, /\.journey-gate\.is-locked/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@media \(max-width: 760px\)/, "narrow layout rules exist");
  assert.match(html, /16 CHAPTERS · HARD/);
});

test("ARC-011: the six course surfaces render with honest labels pinned", () => {
  assert.match(ui, /THE CHOSEN PATH/);
  assert.match(ui, /Attempt Desk/);
  assert.match(ui, /Review Chamber/);
  assert.match(ui, /USER_RECORDED/, "the evidence contract stays printed");
  assert.match(ui, /not a player-rank equivalent/);
  assert.match(ui, /never a rank claim|never a rank\b|not a player-rank/, "the boundary rides in the UI");
  assert.match(ui, /unknown can never become zero|UNKNOWN HIT|HITS UNKNOWN/i);
  assert.match(ui, /NEVER GATE PROGRESSION/, "side quests stay honest");
  assert.match(ui, /no XP loss|no streaks|no shame language|never punish/i, "wellbeing language is non-punitive");
  assert.match(ui, /PLAYER-CONFIRMED|player-confirmed/, "manual results say who confirmed them");
});

test("ARC-023: Home, Progress and Coach entry points without duplicate navigation", () => {
  // the coach priority rail surfaces the next chapter
  assert.match(app, /The Chosen Path: \$\{course\.nextChapter\.title\}/);
  assert.match(app, /courseSummary\(loadJourneyState\(\)\)/);
  // the Progress page shows genuine course progress, labelled
  assert.match(html, /id="progress-course-chapters"/);
  assert.match(html, /Course progress — completed chapters only/);
  // and the §12 registry stays nine destinations — no new sidebar item
  const destinations = app.match(/const DESTINATIONS = \[([\s\S]*?)\];/)[1];
  assert.equal((destinations.match(/\{ num: /g) ?? []).length, 9);
});

/* ---------------- ARC-020/021: safety + no fake telemetry ---------------- */

test("ARC-020/021: the course never injects input, reads memory, or claims telemetry it cannot have", () => {
  const engine = readFileSync(new URL("../src/chosen-journey.js", import.meta.url), "utf8");
  for (const source of [engine, ui, content]) {
    assert.doesNotMatch(source, /SendInput|WriteProcessMemory|ReadProcessMemory|bypassAntiCheat|anti-cheat bypass/i, "no automation surface");
    assert.doesNotMatch(source, /autoDetect|countHitsFor|watchMatch|observeGame|trackGameplay/i, "no invented observation claims");
  }
  // the ONLY path to a required-gate exit runs through the derived cleanWin
  assert.match(engine, /deriveCleanWin/);
  assert.match(engine, /hitCountSource !== "unknown"/);
  // the attempt record states its provenance classes verbatim
  assert.match(engine, /player_confirmed/);
  assert.match(engine, /video_reviewed_player_confirmed/);
  assert.match(engine, /supported_telemetry/);
});

test("the two handoffs reuse real surfaces: Training Room event and environment preset", () => {
  assert.match(ui, /forge:journey-room-apply/);
  assert.match(simUi, /forge:journey-room-apply/);
  assert.match(simUi, /applyTrainingRoomControlChange\(\)/);
  assert.match(ui, /applyEnvironmentPreset\(loadTrainingEnvironment\(\), gate\.preset\.id\)/);
  assert.match(ui, /journeyNavigate\("simulator"\)/);
  assert.match(ui, /journeyNavigate\("library"\)/);
});

test("describeGate prints the verified labels from the environment and room modules", () => {
  const chosen = describeGate("chosen");
  assert.equal(chosen.difficultyLabel, "Chosen");
  assert.match(chosen.difficultyDetail, /highest named option/);
  assert.equal(chosen.roomProfile.label, "Chosen");
  assert.ok(chosen.roomProfile.reactionDelay[0] < DIFFICULTY_PROFILES[0].reactionDelay[0], "Chosen reacts faster than Pushover in the Forge calibration");
  assert.equal(chosen.preset.id, "queue-warmup");
  assert.throws(() => describeGate("nope"), /valid Road to Chosen gate/);
});

test("v1-compatible ladder API still works: start, steps, optional-tier exits, summary", () => {
  let state = normalizeCourseState(defaultCourseState());
  state = startJourney(state, "hard", { now: T("10:00") });
  assert.equal(state.startedAt, "2026-11-25T10:00:00.000Z");
  assert.throws(() => toggleJourneyStep(state, "chosen", "setup"), /active gate/);
  assert.throws(() => toggleJourneyStep(state, "hard", "mystery"), /Unknown journey step/);
  state = toggleJourneyStep(state, "hard", "setup");
  state = toggleJourneyStep(state, "hard", "setup");
  assert.deepEqual(state.steps.hard ?? [], [], "toggling twice unticks the step");
  assert.throws(() => exitGate(state, { gateId: "hard", note: "" }), /honest sentence/);
  state = exitGate(state, { gateId: "pushover", note: "x".repeat(5000), now: T("10:30") });
  assert.equal(state.exits[0].note.length, 600, "notes are bounded");
  const summary = journeySummary(state);
  assert.equal(summary.activeGate.id, "hard", "the explicitly-set active gate survives normalization while open");
});
