// SAGE FORGE v16.0.0 — hard/soft read coaches, reaction & prediction labs,
// execution grading and the personal defensive profile.

import test from "node:test";
import assert from "node:assert/strict";
import {
  createHardReadCoach, createSoftReadCoach, normalizeAttackDescriptor, COVERAGE_AXES
} from "../src/dodge-reads.js";
import {
  buildReactionTrials, createDodgeReactionLab,
  buildPredictionTrials, createDodgePredictionLab,
  EXECUTION_DRILLS, gradeExecutionAttempt, MOVEMENT_DISTINCTIONS,
  createPersonalDefensiveProfile
} from "../src/dodge-labs.js";
import { createRecognitionEvent } from "../src/dodge-intelligence.js";

const makeEvent = (eventId, timestampMs, classification, worldRelative = null) =>
  createRecognitionEvent({ eventId, sessionId: "s", timestampMs, classification, confidence: 0.6, evidenceTier: "input-derived", worldRelative });

test("attack descriptors fail closed without explicit coverage — no generic tables", () => {
  assert.throws(() => normalizeAttackDescriptor({ id: "sword-nlight" }), /coverage axes explicitly/);
  assert.throws(() => normalizeAttackDescriptor({ id: "x", coverage: ["side", "around"] }), /coverage axes explicitly/);
  const attack = normalizeAttackDescriptor({ id: "sword-side-light", coverage: ["left", "right"], recoveryFrames: 18, dataSource: "user-supplied" });
  assert.equal(attack.coverage.length, 2);
  assert.equal(attack.recoveryFrames, 18, "supplied frame data is echoed, not invented");
});

test("a hard read is planned only when the attack can plausibly cover the prediction", () => {
  const coach = createHardReadCoach({});
  const prediction = { prediction: "grounded-directional-dodge", worldRelative: "right", share: 0.6, sampleCount: 9, confidence: "moderate" };
  const read = coach.planHardRead({
    prediction,
    attack: { id: "sword-side-light", coverage: ["left", "right"], startupFrames: 9, activeFrames: 3, recoveryFrames: 18, dataSource: "user-supplied" },
    evidence: [{ eventId: "e1", classification: "grounded-directional-dodge", timestampMs: 1000 }]
  });
  assert.equal(read.kind, "hard");
  assert.equal(read.coverageCheck.ok, true);
  assert.match(read.risk.explanation, /18 recovery frames/);
  assert.throws(() => coach.planHardRead({
    prediction: { prediction: "dodge-up", share: 0.6, sampleCount: 9, confidence: "moderate" },
    attack: { id: "sword-side-light", coverage: ["left", "right"] }
  }), /coverage.*up|does not include/, "an up-read with a horizontal-only attack is rejected, not suggested");
});

test("hard read outcomes track hits and misses separately", () => {
  const coach = createHardReadCoach({});
  const attack = { id: "gauntlets-nlight", coverage: ["left", "right"] };
  const prediction = { prediction: "grounded-directional-dodge", worldRelative: "left", share: 0.7, sampleCount: 8, confidence: "moderate" };
  const r1 = coach.planHardRead({ prediction, attack });
  const r2 = coach.planHardRead({ prediction, attack });
  coach.recordHardReadOutcome(r1.readId, { succeeded: true, actualClassification: "spot-dodge", timestampMs: 2000 });
  coach.recordHardReadOutcome(r2.readId, { succeeded: false, actualClassification: "grounded-directional-dodge", timestampMs: 3000, note: "they dodged right instead" });
  assert.throws(() => coach.recordHardReadOutcome(r1.readId, { succeeded: true }), /already succeeded/);
  const stats = coach.stats();
  assert.equal(stats.succeeded, 1);
  assert.equal(stats.missed, 1);
  assert.equal(stats.successRate, 0.5);
  assert.match(stats.sampleNote, /small/);
  assert.equal(stats.missedReads.length, 1, "misses stay visible");
});

test("soft reads require >=2 plausible options and never relabel a hard read", () => {
  const coach = createSoftReadCoach({});
  assert.throws(() => coach.planSoftRead({ plausibleOptions: ["spot-dodge"], candidateActions: [{ id: "x", coverage: ["stationary"] }] }), /HARD read/);
  const soft = coach.planSoftRead({
    plausibleOptions: ["spot-dodge", "grounded-directional-dodge", "dodge-up"],
    candidateActions: [
      { id: "sword-dlight", coverage: ["left", "right", "stationary"], recoveryFrames: 14 },
      { id: "axe-sair", coverage: ["air", "up"], recoveryFrames: 26 }
    ],
    spacingAdvice: "hold just outside their sword range while the read resolves"
  });
  assert.equal(soft.kind, "soft");
  assert.ok(soft.covers.length >= 1);
  assert.ok(soft.uncoveredOptions.length >= 1, "uncovered options are listed explicitly");
  assert.deepEqual(soft.uncoveredOptions, ["dodge-up"], "the axe pick covers spot+directional but not up");
  assert.match(soft.riskReward.versusHardRead, /trades the biggest punish/);
  assert.ok(soft.recommendedAction.recoveryFrames <= 14, "lowest-recovery candidate wins ties");
});

test("reaction lab: trials hide answers, grade calls, and flag sub-floor delays", () => {
  const events = [
    makeEvent("a", 1000, "spot-dodge"),
    makeEvent("b", 4000, "grounded-directional-dodge", "right"),
    { ...makeEvent("c", 7000, "dodge-up"), verificationState: "rejected" }
  ];
  const trials = buildReactionTrials(events, { aftermathWindowMs: 1200 });
  assert.equal(trials.length, 2, "rejected events never become trials");
  assert.equal(trials[0].hiddenAnswer.classification, "spot-dodge");
  const lab = createDodgeReactionLab({ resolutionFloorMs: 90 });
  lab.loadTrials(events, { aftermathWindowMs: 1200 });
  lab.submitReaction("reaction-1", { calledClassification: "spot-dodge", respondedAtMs: 1150, choseResponse: "step in" });
  lab.submitReaction("reaction-2", { calledClassification: "dodge-up", respondedAtMs: 4050 });
  const stats = lab.stats();
  assert.equal(stats.answered, 2);
  assert.equal(stats.recognitionAccuracy, 0.5);
  assert.ok(stats.medianDelayMs >= 90);
  assert.match(stats.delayFloor.note, /never produced/);
});

test("prediction lab: calibration bins, Brier score, certainty flags, one-shot answers", () => {
  const events = [makeEvent("p1", 1000, "spot-dodge"), makeEvent("p2", 5000, "spot-dodge")];
  const timeline = { hits: [{ id: "h1", timestampMs: 900 }] };
  const lab = createDodgePredictionLab({});
  lab.loadTrials(events, timeline);
  lab.submitPrediction("prediction-1", { classification: "spot-dodge", confidence: 0.8, claimedGuaranteed: true });
  lab.submitPrediction("prediction-2", { classification: "dodge-up", confidence: 0.3 });
  assert.throws(() => lab.submitPrediction("prediction-1", { classification: "spot-dodge", confidence: 0.5 }), /one-shot/);
  const reveal = lab.reveal("prediction-1");
  assert.equal(reveal.correct, true);
  assert.throws(() => lab.reveal("prediction-2a"), /unknown trial/);
  const stats = lab.stats();
  assert.equal(stats.predictionAccuracy, 0.5);
  assert.ok(stats.brierScore > 0);
  assert.ok(stats.calibration.length >= 2);
  assert.equal(stats.certaintyClaims.count, 1, "the guaranteed-claim is tracked, not rewarded");
  assert.match(stats.separationNote, /separately/);
});

test("movement distinctions teach dash vs spot dodge vs air dodge", () => {
  const ids = MOVEMENT_DISTINCTIONS.map((row) => row.id);
  assert.deepEqual(ids, ["ground-dash", "spot-dodge", "air-directional-dodge"]);
  assert.match(MOVEMENT_DISTINCTIONS[0].detail, /does not grant dodge invulnerability/);
});

test("execution grading: presses are not dodges, cooldown locks are restrictions", () => {
  const attempt = {
    dodgePresses: [1000, 2600, 2650],
    dodgeEvents: [
      makeEvent("g1", 1000, "spot-dodge", "stationary"),
      makeEvent("g2", 2600, "grounded-directional-dodge", "right")
    ],
    threats: [980, 2580],
    inputSequence: [{ timestampMs: 1000, code: "space", type: "down" }]
  };
  const result = gradeExecutionAttempt("dodge-conservation", attempt);
  assert.equal(result.metrics.dodgesUsed, 2);
  assert.equal(result.passed, true, "2 <= 3 threshold");
  assert.equal(result.availabilityWarnings.length, 1, "the 2650 press is inside the cooldown — flagged, not counted");
  assert.match(result.availabilityWarnings[0].reason, /game_state_restriction/);
  const silentPress = gradeExecutionAttempt("grounded-spot-basics", { dodgePresses: [5000], dodgeEvents: [], threats: [] });
  assert.equal(silentPress.metrics.cleanSpotDodges, 0);
  assert.match(silentPress.availabilityWarnings[0].reason, /UNVERIFIED/, "press without event stays state 4");
  assert.throws(() => gradeExecutionAttempt("not-a-drill", attempt), /drill library is fixed data/);
});

test("drill library: progressive tiers with objective criteria", () => {
  assert.equal(EXECUTION_DRILLS.length, 8);
  const tiers = EXECUTION_DRILLS.map((drill) => drill.tier);
  assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b), "tiers ascend");
  for (const drill of EXECUTION_DRILLS) {
    assert.ok(drill.expectedInputs && drill.expectedResults && drill.completionCriteria?.metric, `${drill.id} needs objective expectations`);
  }
  const antiRep = EXECUTION_DRILLS.find((drill) => drill.id === "anti-repetition");
  assert.equal(antiRep.completionCriteria.comparator, "lte");
});

test("personal defensive profile: distributions, unnecessary dodges, success vs decision split", () => {
  const profile = createPersonalDefensiveProfile({ playerId: "me" });
  profile.ingestSession({
    sessionId: "m1",
    events: [
      makeEvent("d1", 1000, "spot-dodge", "stationary"),
      makeEvent("d2", 3000, "spot-dodge", "stationary"),
      makeEvent("d3", 6000, "grounded-directional-dodge", "right"),
      makeEvent("d4", 9000, "grounded-directional-dodge", "right")
    ],
    threats: [980, 3000],
    presses: [1000, 3000, 6000, 9000, 12000],
    outcomes: [
      { eventTimestampMs: 1000, defensiveSuccess: true, positionConsequence: "same" },
      { eventTimestampMs: 3000, defensiveSuccess: true, positionConsequence: "worse" }
    ],
    inputAccuracy: 0.92
  });
  const session = profile.sessionProfile("m1");
  assert.equal(session.dodgeCount, 4);
  assert.equal(session.directionDistribution["spot-dodge"], 2);
  assert.equal(session.longestRepetition.length, 2);
  assert.equal(session.unnecessaryDodgeAttempts, 2, "d3/d4 had no threat within the window");
  assert.equal(session.availabilityAwareness.unverifiedPresses, 1, "the 12000 press has no event");
  assert.equal(session.defensiveOutcomes.confirmedSuccesses, 2);
  assert.equal(session.defensiveOutcomes.successWithWorsePosition, 1, "a surviving dodge that worsened position counts in both lists");
  assert.equal(session.inputAccuracyLink, 0.92);
  assert.throws(() => profile.sessionProfile("nope"), /unknown session/);
});

test("the profile refuses to judge from a single match", () => {
  const profile = createPersonalDefensiveProfile({});
  profile.ingestSession({ sessionId: "only" });
  const summary = profile.summary();
  assert.equal(summary.ready, false);
  assert.match(summary.note, /at least two sessions/);
  profile.ingestSession({ sessionId: "second" });
  assert.equal(profile.summary().ready, true);
  const comparison = profile.compareSessions("only", "second");
  assert.match(comparison.note, /never a verdict from a single match/);
  assert.equal(comparison.dodgeCount.delta, 0);
});
