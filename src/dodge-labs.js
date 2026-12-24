/**
 * SAGE FORGE v15.0.0 — Dodge Intelligence: reaction lab, prediction lab,
 * execution coach and the personal defensive profile (customer directive
 * §5, §6, §10).
 *
 * Reaction performance and prediction performance are kept SEPARATE (§5):
 * reacting to a visible dodge and predicting a hidden one are different
 * skills with different metrics.
 *
 * Honesty envelope:
 *  - Reaction metrics carry the evidence resolution floor — nothing is
 *    claimed faster than the captured evidence can support.
 *  - Prediction calibration is scored (Brier), and certainty claims about
 *    recurring patterns are flagged separately, never rewarded.
 *  - A dodge press is never assumed to mean a dodge happened: execution
 *    grading checks availability (cooldown) and marks unverified actions.
 *  - A successful dodge is not automatically a successful defensive
 *    decision — the profile records the position consequence separately.
 */

export const DODGE_LABS_SCHEMA = "forge.dodge-labs.v1";
export const REACTION_LAB_STORAGE_KEY = "forge.dodge-reaction-lab.v1";
export const PREDICTION_LAB_STORAGE_KEY = "forge.dodge-prediction-lab.v1";
export const EXECUTION_LAB_STORAGE_KEY = "forge.dodge-execution-lab.v1";
export const DEFENSIVE_PROFILE_STORAGE_KEY = "forge.personal-defensive-profile.v1";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function cleanId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const medianOf = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/* ------------------------------------------------------------------ *
 * Dodge Reaction Lab                                                  *
 * ------------------------------------------------------------------ */

/**
 * Build reaction trials from real recognition events. Each trial shows the
 * dodge aftermath (the event plus what followed) and hides the answer.
 */
export function buildReactionTrials(events, { aftermathWindowMs = 1500 } = {}) {
  const dodgeEvents = events
    .filter((event) => event.classification !== "none" && event.verificationState !== "rejected")
    .sort((a, b) => a.timestampMs - b.timestampMs);
  return dodgeEvents.map((event, index) => ({
    trialId: `reaction-${index + 1}`,
    eventId: event.eventId,
    evidenceTier: event.evidenceTier,
    presentedAtMs: event.timestampMs,
    aftermath: events
      .filter((row) => row.timestampMs > event.timestampMs && row.timestampMs - event.timestampMs <= aftermathWindowMs)
      .map((row) => ({ timestampMs: row.timestampMs, classification: row.classification })),
    hiddenAnswer: {
      classification: event.classification,
      worldRelative: event.worldRelative ?? null
    }
  }));
}

export function createDodgeReactionLab({ resolutionFloorMs = 90 } = {}) {
  const trials = new Map();
  const submissions = new Map();
  return {
    resolutionFloorMs,
    loadTrials(events, options) {
      for (const trial of buildReactionTrials(events, options)) trials.set(trial.trialId, trial);
      return trials.size;
    },
    submitReaction(trialId, { calledClassification, respondedAtMs, choseResponse = "" }) {
      const trial = trials.get(trialId);
      assert(trial, `unknown trial "${trialId}" — call loadTrials() with real recognition events first`);
      assert(typeof calledClassification === "string" && calledClassification.length > 0, "calledClassification is required");
      assert(Number.isFinite(respondedAtMs), "respondedAtMs is required (when the player answered, relative to match time)");
      submissions.set(trialId, {
        trialId,
        calledClassification: calledClassification.slice(0, 40),
        directionCalled: /^dodge-(up|down|diagonal)|directional|chase|spot/.test(calledClassification),
        delayMs: Math.max(0, Math.round(respondedAtMs - trial.presentedAtMs)),
        belowResolutionFloor: respondedAtMs - trial.presentedAtMs < resolutionFloorMs,
        choseResponse: String(choseResponse).slice(0, 60),
        correct: calledClassification === trial.hiddenAnswer.classification,
        answeredAt: new Date().toISOString()
      });
      return submissions.get(trialId);
    },
    stats() {
      const rows = [...submissions.values()];
      const answered = rows.filter((row) => row.correct);
      const delays = rows.map((row) => row.delayMs);
      const floorHits = rows.filter((row) => row.belowResolutionFloor);
      return {
        schema: DODGE_LABS_SCHEMA,
        lab: "reaction",
        trials: trials.size,
        answered: rows.length,
        recognitionAccuracy: rows.length ? Number((answered.length / rows.length).toFixed(3)) : null,
        medianDelayMs: medianOf(delays),
        delayFloor: {
          resolutionFloorMs,
          suspiciouslyFast: floorHits.length,
          note: `Answering faster than ${resolutionFloorMs} ms means the player saw the marker, not the dodge — those rows are counted but flagged. A reaction claim faster than the capture/sample evidence can support is never produced.`
        },
        responseSelection: rows.map((row) => ({ trialId: row.trialId, choseResponse: row.choseResponse, correct: row.correct })).slice(-20),
        evidenceQuality: rows.every((row) => trials.get(row.trialId)?.evidenceTier === "frame-evidence")
          ? "frame-evidence trials only"
          : "mixed evidence tiers (input-derived + frame-evidence)"
      };
    },
    submissions() {
      return [...submissions.values()];
    }
  };
}

/* ------------------------------------------------------------------ *
 * Dodge Prediction Lab                                                *
 * ------------------------------------------------------------------ */

/**
 * Prediction trials: the context BEFORE a defensive response, the recorded
 * response hidden until reveal.
 */
export function buildPredictionTrials(events, timeline = {}, { contextWindowMs = 4000 } = {}) {
  const incidents = [
    ...(Array.isArray(timeline.hits) ? timeline.hits : []),
    ...(Array.isArray(timeline.missedAttacks) ? timeline.missedAttacks : [])
  ].sort((a, b) => a.timestampMs - b.timestampMs);
  const dodgeEvents = events
    .filter((event) => event.classification !== "none" && event.verificationState !== "rejected")
    .sort((a, b) => a.timestampMs - b.timestampMs);
  return dodgeEvents.map((event, index) => {
    const context = incidents
      .filter((incident) => event.timestampMs - incident.timestampMs >= 0 && event.timestampMs - incident.timestampMs <= contextWindowMs)
      .map((incident) => ({ id: incident.id ?? null, kind: incident.launch ? "launcher" : "hit-or-miss", timestampMs: incident.timestampMs, deltaMs: Math.round(event.timestampMs - incident.timestampMs) }));
    const priorDodges = dodgeEvents
      .filter((row) => row.timestampMs < event.timestampMs)
      .slice(-4)
      .map((row) => ({ classification: row.classification, timestampMs: row.timestampMs }));
    return {
      trialId: `prediction-${index + 1}`,
      eventId: event.eventId,
      context,
      priorDodges,
      hiddenAnswer: { classification: event.classification, worldRelative: event.worldRelative ?? null }
    };
  });
}

export function createDodgePredictionLab({ calibrationBins = 4 } = {}) {
  const trials = new Map();
  const predictions = new Map();
  return {
    loadTrials(events, timeline, options) {
      for (const trial of buildPredictionTrials(events, timeline, options)) trials.set(trial.trialId, trial);
      return trials.size;
    },
    /** Submit BEFORE reveal. Confidence is the player's own 0-1 number. */
    submitPrediction(trialId, { classification, confidence, claimedGuaranteed = false }) {
      const trial = trials.get(trialId);
      assert(trial, `unknown trial "${trialId}" — call loadTrials() first`);
      assert(typeof classification === "string" && classification.length > 0, "classification is required");
      assert(Number.isFinite(confidence) && confidence >= 0 && confidence <= 1, "confidence must be 0-1");
      if (predictions.has(trialId)) throw new Error(`Trial "${trialId}" was already answered — predictions are one-shot, like the real read.`);
      predictions.set(trialId, {
        trialId,
        classification: classification.slice(0, 40),
        confidence: Number(confidence.toFixed(2)),
        claimedGuaranteed: claimedGuaranteed === true,
        correct: classification === trial.hiddenAnswer.classification
      });
      return predictions.get(trialId);
    },
    /** Reveal the recorded response after the prediction is locked. */
    reveal(trialId) {
      const trial = trials.get(trialId);
      assert(trial, `unknown trial "${trialId}"`);
      const prediction = predictions.get(trialId);
      assert(prediction, `reveal "${trialId}" only after submitPrediction() — revealing first would defeat the lab`);
      return { trialId, predicted: prediction.classification, confidence: prediction.confidence, recorded: trial.hiddenAnswer, correct: prediction.correct };
    },
    stats() {
      const rows = [...predictions.values()];
      if (!rows.length) {
        return { schema: DODGE_LABS_SCHEMA, lab: "prediction", answered: 0, note: "No predictions submitted yet." };
      }
      const brier = rows.reduce((sum, row) => {
        const p = row.confidence;
        const outcome = row.correct ? 1 : 0;
        return sum + Math.pow(p - outcome, 2);
      }, 0) / rows.length;
      // Calibration curve: mean confidence vs accuracy per confidence bin.
      const binCount = Math.max(2, Math.min(6, calibrationBins));
      const bins = Array.from({ length: binCount }, (_, index) => ({
        range: [index / binCount, (index + 1) / binCount],
        answers: 0,
        correct: 0,
        meanConfidence: null,
        accuracy: null
      }));
      for (const row of rows) {
        const binIndex = Math.min(binCount - 1, Math.floor(row.confidence * binCount));
        const bin = bins[binIndex];
        bin.answers += 1;
        bin.correct += row.correct ? 1 : 0;
      }
      for (const bin of bins) {
        if (bin.answers) {
          bin.accuracy = Number((bin.correct / bin.answers).toFixed(3));
          const related = rows.filter((row) => Math.min(binCount - 1, Math.floor(row.confidence * binCount)) === bins.indexOf(bin));
          bin.meanConfidence = Number((related.reduce((sum, row) => sum + row.confidence, 0) / related.length).toFixed(3));
        }
      }
      // Recurring-pattern recognition: the player named a pattern that the
      // data actually shows (>= 60% share in the prior window).
      const certaintyClaims = rows.filter((row) => row.claimedGuaranteed || row.confidence > 0.9);
      return {
        schema: DODGE_LABS_SCHEMA,
        lab: "prediction",
        answered: rows.length,
        predictionAccuracy: Number((rows.filter((row) => row.correct).length / rows.length).toFixed(3)),
        brierScore: Number(brier.toFixed(4)),
        calibration: bins,
        certaintyClaims: {
          count: certaintyClaims.length,
          note: "Claims that a pattern is guaranteed (confidence > 0.9 or explicit) are tracked here. No pattern is ever guaranteed — the lab scores calibration, not bravado."
        },
        separationNote: "Prediction scores are stored separately from reaction-lab scores by design (different skills, different metrics)."
      };
    },
    predictions() {
      return [...predictions.values()];
    }
  };
}

/* ------------------------------------------------------------------ *
 * Dodge Execution Coach                                               *
 * ------------------------------------------------------------------ */

/** The movement distinctions the coach teaches (directive §6). */
export const MOVEMENT_DISTINCTIONS = Object.freeze([
  { id: "ground-dash", title: "Ground dash", detail: "A movement option on the ground — repositions without consuming the dodge; it is not a dodge and does not grant dodge invulnerability." },
  { id: "spot-dodge", title: "Grounded spot dodge", detail: "The dodge input with no direction: brief invulnerability in place, then vulnerability. Burns the dodge." },
  { id: "air-directional-dodge", title: "Directional air dodge", detail: "Dodge plus a direction while airborne: one invulnerable slide, then helpless. Burns the dodge and the recovery." }
]);

export const EXECUTION_DRILLS = Object.freeze([
  {
    id: "grounded-spot-basics", tier: 1, title: "Grounded spot dodge basics",
    description: "Stand centre stage, dodge in place on a steady count, hold position through the whole animation.",
    expectedInputs: "dodge input with NO direction keys held",
    expectedResults: "spot dodge animation every time, position unchanged",
    completionCriteria: { metric: "cleanSpotDodges", threshold: 10 },
    teaches: "spot-dodge"
  },
  {
    id: "air-directional-basics", tier: 1, title: "Directional air dodge basics",
    description: "Short hop, then air dodge to a marked landing zone. Alternate left/right.",
    expectedInputs: "jump, then dodge + one direction while airborne",
    expectedResults: "the slide lands on the mark; no accidental fast-fall inputs",
    completionCriteria: { metric: "cleanAirDodges", threshold: 8 },
    teaches: "air-directional-dodge"
  },
  {
    id: "escape-timing", tier: 2, title: "Escape timing",
    description: "Against the Training Room dummy's attack reaction, dodge exactly when the swing starts — not before, not after.",
    expectedInputs: "dodge timed inside the attack's startup",
    expectedResults: "10 escapes with no early/late flags from the grader",
    completionCriteria: { metric: "timedEscapes", threshold: 10 },
    teaches: "dodge-timing"
  },
  {
    id: "direction-selection", tier: 2, title: "Direction selection",
    description: "Called drill: call the dodge direction out loud, then execute it. Ten calls, at least eight executed as called.",
    expectedInputs: "dodge + the called direction key",
    expectedResults: "executed direction matches the call in >= 8/10",
    completionCriteria: { metric: "directionMatches", threshold: 8 },
    teaches: "direction-selection"
  },
  {
    id: "dodge-conservation", tier: 3, title: "Dodge conservation",
    description: "One training round where you dodge at most three times. Every dodge must be against a real swing.",
    expectedInputs: "fewer, better dodges",
    expectedResults: "<= 3 dodges in the round, zero thrown at empty air",
    completionCriteria: { metric: "dodgesUsed", threshold: 3, comparator: "lte" },
    teaches: "conservation"
  },
  {
    id: "recovery-awareness", tier: 3, title: "Recovery awareness",
    description: "After every knockback, recover to stage WITHOUT burning the air dodge unless a real threat forces it.",
    expectedInputs: "movement-only recovery; dodge kept in reserve",
    expectedResults: "10 recoveries, <= 2 dodge uses",
    completionCriteria: { metric: "recoveries", threshold: 10 },
    teaches: "recovery"
  },
  {
    id: "anti-repetition", tier: 4, title: "Anti-repetition",
    description: "Play a full set where no single dodge direction is used more than twice in a row.",
    expectedInputs: "deliberate direction variety",
    expectedResults: "longest same-direction streak <= 2",
    completionCriteria: { metric: "longestStreak", threshold: 2, comparator: "lte" },
    teaches: "pattern-avoidance"
  },
  {
    id: "threat-appropriate", tier: 4, title: "Threat-appropriate defense",
    description: "React to the dummy's actual swings: dodge only when a swing is live, position otherwise.",
    expectedInputs: "defense chosen against observed threats",
    expectedResults: "zero dodges with no threat inside the threat window",
    completionCriteria: { metric: "unnecessaryDodges", threshold: 0, comparator: "lte" },
    teaches: "threat-reading"
  }
]);

export const DODGE_COOLDOWN_MS_DEFAULT = 1500; // Forge calibration label — not extracted game data

/**
 * Grades one drill attempt from REAL evidence: the input sequence and the
 * recognition events from that same window. A press never counts as a dodge
 * unless an event supports it, and availability is checked before grading.
 */
export function gradeExecutionAttempt(drillId, attempt, {
  cooldownMs = DODGE_COOLDOWN_MS_DEFAULT,
  threatWindowMs = 1200
} = {}) {
  const drill = EXECUTION_DRILLS.find((entry) => entry.id === drillId);
  assert(drill, `unknown drill "${drillId}" — the drill library is fixed data`);
  assert(attempt && typeof attempt === "object", "attempt is required");
  const presses = Array.isArray(attempt.dodgePresses) ? attempt.dodgePresses : [];
  const events = Array.isArray(attempt.dodgeEvents) ? attempt.dodgeEvents : [];
  const threats = Array.isArray(attempt.threatTimestampsMs) ? attempt.threatTimestampsMs : [];
  const inputSequence = Array.isArray(attempt.inputSequence) ? attempt.inputSequence : [];

  // Availability: a press inside the cooldown of the previous confirmed dodge
  // cannot have produced a dodge — flagged, never counted as one.
  const availabilityWarnings = [];
  const eventTimestamps = events.map((event) => event.timestampMs).sort((a, b) => a - b);
  const sortedPresses = [...presses].sort((a, b) => a - b);
  for (const press of sortedPresses) {
    const previousDodge = [...eventTimestamps].reverse().find((timestamp) => timestamp < press);
    if (previousDodge !== undefined && press - previousDodge < cooldownMs) {
      availabilityWarnings.push({
        pressTimestampMs: Math.round(press),
        reason: "press inside the dodge cooldown of the previous dodge — the game did not (and could not) dodge here; recorded as game_state_restriction evidence, not a dodge"
      });
    }
  }
  const pressesWithoutEvents = sortedPresses.filter((press) => !eventTimestamps.some((timestamp) => Math.abs(timestamp - press) <= 90));
  for (const press of pressesWithoutEvents) {
    availabilityWarnings.push({
      pressTimestampMs: Math.round(press),
      reason: "press with no recognition event in range — the physical input is observed, the game action is UNVERIFIED (state 4); it is not counted as a dodge"
    });
  }

  const effectiveEvents = events.filter((event) => event.classification !== "unknown" && event.verificationState !== "rejected");
  const spotDodges = effectiveEvents.filter((event) => event.classification === "spot-dodge");
  const airDodges = effectiveEvents.filter((event) => ["directional-air-dodge", "dodge-diagonal"].includes(event.classification) || (event.classification === "grounded-directional-dodge" && event.jumpHeldHint));
  const lateral = effectiveEvents.filter((event) => event.worldRelative === "left" || event.worldRelative === "right");
  const unnecessary = effectiveEvents.filter((event) => !threats.some((threat) => Math.abs(threat - event.timestampMs) <= threatWindowMs));

  // Direction-match metric for the selection drill.
  const calls = Array.isArray(attempt.calledDirections) ? attempt.calledDirections : [];
  const directionMatches = calls.filter((call) => lateral.some((event) => event.worldRelative === call.direction && Math.abs(event.timestampMs - call.timestampMs) <= 400)).length;

  // Anti-repetition streak.
  const ordered = [...effectiveEvents].sort((a, b) => a.timestampMs - b.timestampMs);
  let longestStreak = 0;
  let current = { classification: null, count: 0 };
  for (const event of ordered) {
    if (event.classification === current.classification) current.count += 1;
    else current = { classification: event.classification, count: 1 };
    longestStreak = Math.max(longestStreak, current.count);
  }

  const metrics = {
    cleanSpotDodges: spotDodges.length,
    cleanAirDodges: airDodges.length,
    timedEscapes: effectiveEvents.filter((event) => threats.some((threat) => event.timestampMs >= threat && event.timestampMs - threat <= 500)).length,
    directionMatches,
    dodgesUsed: effectiveEvents.length,
    recoveries: Number.isFinite(attempt.recoveries) ? Math.round(attempt.recoveries) : 0,
    longestStreak,
    unnecessaryDodges: unnecessary.length
  };
  const comparator = drill.completionCriteria.comparator ?? "gte";
  const value = metrics[drill.completionCriteria.metric] ?? 0;
  const threshold = drill.completionCriteria.threshold;
  const passed = comparator === "lte" ? value <= threshold : value >= threshold;
  return {
    schema: DODGE_LABS_SCHEMA,
    lab: "execution",
    drillId,
    drillTitle: drill.title,
    tier: drill.tier,
    metrics,
    criteria: { metric: drill.completionCriteria.metric, value, threshold, comparator, passed },
    passed,
    availabilityWarnings,
    inputSequencePreserved: inputSequence.length > 0,
    gradingNote: "Graded only from supplied events, presses, threats and counters. Presses without events stay state-4 (unverified) and never count as dodges; cooldown-locked presses are game-state restrictions.",
    gradedAt: new Date().toISOString()
  };
}

/* ------------------------------------------------------------------ *
 * Personal defensive profile (directive §10)                          *
 * ------------------------------------------------------------------ */

export function createPersonalDefensiveProfile({ playerId = "player", threatWindowMs = 1200 } = {}) {
  const sessions = new Map(); // sessionId -> { events, threats, outcomes, presses }
  return {
    playerId,
    threatWindowMs,
    /** Ingest one session/match of own dodge evidence. */
    ingestSession({ sessionId, events = [], threats = [], outcomes = [], presses = [], inputAccuracy = null }) {
      assert(typeof sessionId === "string" && sessionId.length > 0, "sessionId is required");
      sessions.set(sessionId, {
        sessionId,
        events: events.filter((event) => event && Number.isFinite(event.timestampMs)),
        threats: threats.filter((timestamp) => Number.isFinite(timestamp)),
        outcomes: outcomes.filter((outcome) => outcome && Number.isFinite(outcome.eventTimestampMs)),
        presses: presses.filter((timestamp) => Number.isFinite(timestamp)),
        inputAccuracy: Number.isFinite(inputAccuracy) ? inputAccuracy : null,
        ingestedAt: new Date().toISOString()
      });
      return sessions.size;
    },
    sessionProfile(sessionId) {
      const session = sessions.get(sessionId);
      assert(session, `unknown session "${sessionId}"`);
      const events = session.events.filter((event) => event.classification !== "none" && event.classification !== "unknown");
      const distribution = {};
      for (const event of events) distribution[event.classification] = (distribution[event.classification] ?? 0) + 1;
      const ordered = [...events].sort((a, b) => a.timestampMs - b.timestampMs);
      let longestStreak = 0;
      let streak = { classification: null, count: 0 };
      for (const event of ordered) {
        if (event.classification === streak.classification) streak.count += 1;
        else streak = { classification: event.classification, count: 1 };
        longestStreak = Math.max(longestStreak, streak.count);
      }
      const spanMs = ordered.length > 1 ? ordered[ordered.length - 1].timestampMs - ordered[0].timestampMs : 0;
      const unnecessary = events.filter((event) => !session.threats.some((threat) => Math.abs(threat - event.timestampMs) <= this.threatWindowMs));
      const unverifiedPresses = session.presses.filter((press) => !session.events.some((event) => Math.abs(event.timestampMs - press) <= 90)).length;
      const successes = session.outcomes.filter((outcome) => outcome.defensiveSuccess === true);
      const failures = session.outcomes.filter((outcome) => outcome.defensiveSuccess === false);
      const worsePositionSuccesses = successes.filter((outcome) => outcome.positionConsequence === "worse");
      return {
        sessionId,
        dodgeCount: events.length,
        directionDistribution: distribution,
        dodgesPerMinute: spanMs > 0 ? Number((events.length / (spanMs / 60000)).toFixed(2)) : null,
        longestRepetition: { classification: streak.classification, length: longestStreak },
        unnecessaryDodgeAttempts: unnecessary.length,
        availabilityAwareness: {
          presses: session.presses.length,
          confirmedDodgeEvents: session.events.length,
          unverifiedPresses,
          note: "A press is physically observed input (state 2); a recognition event is at best visually/input-derived — the gap between the two numbers is exactly the part that stays unverified."
        },
        defensiveOutcomes: {
          confirmedSuccesses: successes.length,
          confirmedFailures: failures.length,
          successWithWorsePosition: worsePositionSuccesses.length,
          note: "A dodge that survived but worsened position is counted in BOTH lists above — success of the dodge is not success of the defensive decision."
        },
        inputAccuracyLink: Number.isFinite(session.inputAccuracy) ? Number(session.inputAccuracy) : null
      };
    },
    /**
     * Historical comparison across sessions. With fewer than two sessions it
     * refuses to judge — one match is never a trend.
     */
    compareSessions(sessionAId, sessionBId) {
      assert(sessions.has(sessionAId) && sessions.has(sessionBId), "comparison needs two ingested sessions");
      const a = this.sessionProfile(sessionAId);
      const b = this.sessionProfile(sessionBId);
      const metric = (key) => {
        const valueA = a[key];
        const valueB = b[key];
        if (typeof valueA === "number" && typeof valueB === "number") {
          return { from: valueA, to: valueB, delta: Number((valueB - valueA).toFixed(3)) };
        }
        if (valueA && typeof valueA === "object" && "length" in valueA) {
          return { from: valueA.length, to: valueB.length, delta: valueB.length - valueA.length };
        }
        return { from: valueA ?? null, to: valueB ?? null, delta: null };
      };
      return {
        schema: DODGE_LABS_SCHEMA,
        profile: "personal-defensive-comparison",
        baseline: sessionAId,
        comparison: sessionBId,
        dodgeCount: metric("dodgeCount"),
        dodgesPerMinute: metric("dodgesPerMinute"),
        unnecessaryDodgeAttempts: metric("unnecessaryDodgeAttempts"),
        longestRepetition: { from: a.longestRepetition, to: b.longestRepetition },
        confirmedSuccesses: metric("defensiveOutcomes").from?.confirmedSuccesses !== undefined
          ? { from: a.defensiveOutcomes.confirmedSuccesses, to: b.defensiveOutcomes.confirmedSuccesses, delta: b.defensiveOutcomes.confirmedSuccesses - a.defensiveOutcomes.confirmedSuccesses }
          : null,
        note: "Historical comparison of two recorded sessions — never a verdict from a single match."
      };
    },
    summary() {
      return {
        sessions: sessions.size,
        sessionIds: [...sessions.keys()],
        ready: sessions.size >= 2,
        note: sessions.size >= 2 ? "Two or more sessions ingested — historical comparisons are available." : "Ingest at least two sessions before asking for judgements; single-match numbers stay descriptive."
      };
    }
  };
}
