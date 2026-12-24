/**
 * SAGE FORGE v15.0.0 — Dodge Intelligence: recognition engine + opponent
 * dodge habit profiles (customer directive "DODGE INTELLIGENCE & INPUT
 * ACCURACY SYSTEM" §1–§2).
 *
 * Two evidence tiers, never mixed up:
 *  1. INPUT-DERIVED — from timestamped replay/capture input states using the
 *     same flag decoder as src/input-fingerprint.js. Inputs prove a dodge
 *     button press and which movement keys were held; they do NOT prove the
 *     on-screen animation, the ground/air state, or where the opponent was.
 *  2. FRAME-EVIDENCE — from user-authorised screen capture (the Live
 *     Companion pipeline). A motion-energy detector over calibrated frame
 *     sequences; uncertainty stays uncertainty.
 *
 * Honesty envelope (directive-enforced):
 *  - No dodge event is invented when the animation or direction is
 *    ambiguous — ambiguous input windows classify as "unknown".
 *  - worldRelative direction is derived from the player's own input axes
 *    (stage-relative axes); replays carry no world coordinates.
 *  - opponentRelative direction is null unless an explicit opponent
 *    reference (manual annotation or capture evidence) is attached.
 *  - Recognition uses frame/_input SEQUENCES, never a single screenshot.
 *  - Small samples are never presented as reliable predictions.
 *  - Predictions are evidence-linked and correctable; certainty is never
 *    claimed about an opponent's next move.
 */

import { decodeInputState } from "./input-fingerprint.js";

export const DODGE_INTELLIGENCE_SCHEMA = "forge.dodge-intelligence.v1";
export const RECOGNITION_EVENT_SCHEMA = "forge.dodge-event.v1";
export const OPPONENT_PROFILE_SCHEMA = "forge.opponent-dodge-profile.v1";
export const DEFAULT_DETECTOR_VERSION = "dodge-recognition.v1";

/** The full recognition vocabulary required by the directive §1. */
export const DODGE_CLASSIFICATIONS = Object.freeze([
  "spot-dodge",
  "directional-air-dodge",
  "grounded-directional-dodge",
  "dodge-toward-opponent",
  "dodge-away-from-opponent",
  "dodge-up",
  "dodge-down",
  "dodge-diagonal",
  "chase-dodge",
  "none",
  "unknown"
]);

/** The seven behaviour contexts required by the directive §2, plus "general". */
export const DODGE_CONTEXTS = Object.freeze([
  "after-light-hit",
  "after-launcher",
  "aerial-interaction",
  "near-boundary",
  "landing",
  "after-missed-attack",
  "defensive-escape",
  "general"
]);

export const VERIFICATION_STATES = Object.freeze([
  "unverified",
  "user_confirmed",
  "visually_confirmed",
  "rejected"
]);

export const EVIDENCE_TIERS = Object.freeze(["input-derived", "frame-evidence"]);

const DIRECTION_VALUES = Object.freeze(["left", "right", "up", "down", "up-left", "up-right", "down-left", "down-right", "stationary", "toward", "away"]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function isoOrNull(value) {
  return typeof value === "string" ? value : null;
}

/* ------------------------------------------------------------------ *
 * Event records                                                       *
 * ------------------------------------------------------------------ */

/**
 * Build one recognition event. `details` carries the tier-specific fields;
 * every event carries the full directive §1 identity block.
 */
export function createRecognitionEvent({
  eventId,
  sessionId,
  matchId,
  timestampMs,
  classification,
  subject = { playerId: "player", opponentId: "opponent" },
  startMs = null,
  endMs = null,
  frameRefs = [],
  detectorVersion = DEFAULT_DETECTOR_VERSION,
  confidence,
  verificationState = "unverified",
  evidenceTier,
  worldRelative = null,
  opponentRelative = null,
  jumpHeldHint = false,
  notes = ""
}) {
  assert(typeof eventId === "string" && eventId.length > 0, "eventId is required");
  assert(typeof sessionId === "string" && sessionId.length > 0, "sessionId is required");
  assert(Number.isFinite(timestampMs) && timestampMs >= 0, "timestampMs must be a finite number >= 0");
  assert(DODGE_CLASSIFICATIONS.includes(classification), `classification must be one of: ${DODGE_CLASSIFICATIONS.join(", ")}`);
  assert(Number.isFinite(confidence) && confidence >= 0 && confidence <= 1, "confidence must be 0-1");
  assert(EVIDENCE_TIERS.includes(evidenceTier), `evidenceTier must be one of: ${EVIDENCE_TIERS.join(", ")}`);
  assert(VERIFICATION_STATES.includes(verificationState), `verificationState must be one of: ${VERIFICATION_STATES.join(", ")}`);
  if (worldRelative !== null) {
    assert(DIRECTION_VALUES.includes(worldRelative), `worldRelative must be one of: ${DIRECTION_VALUES.join(", ")}`);
  }
  if (opponentRelative !== null) {
    assert(DIRECTION_VALUES.includes(opponentRelative), `opponentRelative must be one of: ${DIRECTION_VALUES.join(", ")}`);
  }
  return Object.freeze({
    schema: RECOGNITION_EVENT_SCHEMA,
    eventId: eventId.slice(0, 64),
    sessionId: sessionId.slice(0, 64),
    matchId: typeof matchId === "string" ? matchId.slice(0, 64) : null,
    timestampMs: Math.round(timestampMs),
    classification,
    subject: {
      playerId: String(subject?.playerId ?? "player").slice(0, 64),
      opponentId: String(subject?.opponentId ?? "opponent").slice(0, 64)
    },
    startMs: Number.isFinite(startMs) ? Math.round(startMs) : null,
    endMs: Number.isFinite(endMs) ? Math.round(endMs) : null,
    frameRefs: (Array.isArray(frameRefs) ? frameRefs : []).slice(0, 32).map((ref) => String(ref).slice(0, 80)),
    detectorVersion: String(detectorVersion).slice(0, 40),
    confidence: Number(confidence.toFixed(3)),
    verificationState,
    evidenceTier,
    worldRelative,
    opponentRelative,
    jumpHeldHint: jumpHeldHint === true,
    notes: String(notes).slice(0, 300),
    createdAt: isoOrNull(undefined) // set by callers that persist; keeps records self-describing
  });
}

/** User correction flow: a misclassified event is rejected, never deleted. */
export function correctRecognitionEvent(event, reason) {
  const cleaned = String(reason ?? "").trim();
  if (cleaned.length < 4) throw new Error("A correction needs a reason of at least 4 characters so the profile can say why it changed.");
  return { ...event, verificationState: "rejected", correctionReason: cleaned.slice(0, 300) };
}

/* ------------------------------------------------------------------ *
 * Tier 1 — input-derived recognition                                  *
 * ------------------------------------------------------------------ */

const DEFAULT_INPUT_CONFIG = Object.freeze({
  // A second rising edge inside this window is treated as one held dodge
  // (replay sample noise), not two dodges.
  holdGapMs: 90,
  // Beyond this sample gap the detector's timing confidence degrades.
  maxSteadySampleGapMs: 220,
  // Dodge flag overlapping an attack flag this closely is ambiguous.
  attackOverlapMs: 40,
  // A directional dodge this soon after the player's own attack counts as
  // the chase-dodge pattern (dash-cancel family). Configurable, labelled
  // as a Forge calibration — never extracted game data.
  chaseWindowMs: 600
});

function flagsAt(decoded) {
  return {
    left: decoded.moveLeft === true,
    right: decoded.moveRight === true,
    up: decoded.aimUp === true,
    down: decoded.drop === true,
    jump: decoded.jump === true,
    light: decoded.lightAttack === true,
    heavy: decoded.heavyAttack === true,
    dodge: decoded.dodgeDash === true
  };
}

function lateralOf(flags) {
  if (flags.left && !flags.right) return "left";
  if (flags.right && !flags.left) return "right";
  return null;
}

function classifyFromInputs(flags, lastOwnAttackAtMs, timestampMs, config) {
  const lateral = lateralOf(flags);
  const vertical = flags.up && !flags.down ? "up" : flags.down && !flags.up ? "down" : null;
  const bothLateral = flags.left && flags.right;
  const attackOverlap = lastOwnAttackAtMs !== null && timestampMs - lastOwnAttackAtMs <= config.attackOverlapMs;
  if (attackOverlap || bothLateral) {
    return { classification: "unknown", worldRelative: null, confidence: 0.2, reason: attackOverlap ? "dodge flag overlaps an attack flag inside the ambiguity window — spot dodge vs dash/attack input cannot be separated from inputs alone" : "both lateral movement keys held — direction ambiguous" };
  }
  const chase = lastOwnAttackAtMs !== null && timestampMs - lastOwnAttackAtMs <= config.chaseWindowMs && lateral !== null;
  if (chase) {
    return { classification: "chase-dodge", worldRelative: lateral, confidence: 0.62, reason: "directional dodge within the chase window after the player's own attack (Forge calibration window)" };
  }
  if (lateral && vertical) {
    return { classification: "dodge-diagonal", worldRelative: vertical === "up" ? `up-${lateral}` : `down-${lateral}`, confidence: 0.6, reason: "lateral + vertical movement keys held at dodge onset" };
  }
  if (vertical === "up") return { classification: "dodge-up", worldRelative: "up", confidence: 0.6, reason: "aim-up key held at dodge onset, no lateral key" };
  if (vertical === "down") return { classification: "dodge-down", worldRelative: "down", confidence: 0.6, reason: "drop key held at dodge onset, no lateral key" };
  if (lateral) {
    // Air vs grounded cannot be proven from inputs: a held jump key is a hint
    // only. The jump hint is recorded; the air classification needs frame
    // evidence or user confirmation.
    if (flags.jump) {
      return { classification: "grounded-directional-dodge", worldRelative: lateral, confidence: 0.55, reason: "lateral key held at dodge onset; a held jump key suggests (does not prove) an air dodge — upgrade needs frame evidence", jumpHeldHint: true };
    }
    return { classification: "grounded-directional-dodge", worldRelative: lateral, confidence: 0.58, reason: "lateral key held at dodge onset; ground/air state not available from inputs" };
  }
  return { classification: "spot-dodge", worldRelative: "stationary", confidence: 0.66, reason: "no movement keys held at dodge onset" };
}

/**
 * The input-tier engine. Feed every timestamped input sample of a match in
 * order; rising dodge-flag edges become recognition events.
 */
export function createDodgeRecognitionEngine({
  sessionId,
  matchId = null,
  detectorVersion = DEFAULT_DETECTOR_VERSION,
  config = {}
} = {}) {
  assert(typeof sessionId === "string" && sessionId.length > 0, "sessionId is required");
  const cfg = { ...DEFAULT_INPUT_CONFIG, ...config };
  const events = [];
  let dodgeActive = false;
  let activeEvent = null;
  let activeLastHighMs = null;
  let lastOwnAttackAtMs = null;
  let previousTimestampMs = null;
  let counter = 0;

  function closeActive(closedAtMs) {
    if (!activeEvent) return;
    const endMs = activeLastHighMs ?? closedAtMs;
    const heldMs = endMs - activeEvent.startMs;
    const final = createRecognitionEvent({
      ...activeEvent,
      endMs,
      jumpHeldHint: activeEvent.jumpHeldHint === true,
      confidence: Math.min(1, activeEvent.confidence + (heldMs >= cfg.holdGapMs ? 0.05 : -0.1)),
      notes: `${activeEvent.notes}; hold ${Math.max(0, Math.round(heldMs))} ms`
    });
    events.push(final);
    activeEvent = null;
    dodgeActive = false;
    activeLastHighMs = null;
  }

  return {
    detectorVersion,
    config: cfg,
    /** Feed one decoded-able input state. Returns events closed by this sample. */
    processInputSample({ timestampMs, state, decoded = null }) {
      assert(Number.isFinite(timestampMs) && timestampMs >= 0, "timestampMs must be a finite number >= 0");
      if (previousTimestampMs !== null && timestampMs < previousTimestampMs) {
        throw new Error("Input samples must be fed in non-decreasing timestamp order.");
      }
      const closed = [];
      const flags = flagsAt(decoded ?? decodeInputState(state));
      const gap = previousTimestampMs === null ? 0 : timestampMs - previousTimestampMs;

      if (flags.light || flags.heavy) lastOwnAttackAtMs = timestampMs;

      if (flags.dodge && !dodgeActive) {
        // A long sample gap lowers timing confidence but never invents data.
        const gapPenalty = gap > cfg.maxSteadySampleGapMs ? 0.12 : 0;
        counter += 1;
        const call = classifyFromInputs(flags, lastOwnAttackAtMs, timestampMs, cfg);
        activeEvent = {
          eventId: `${sessionId}-dodge-${String(counter).padStart(4, "0")}`,
          sessionId,
          matchId,
          timestampMs,
          startMs: timestampMs,
          classification: call.classification,
          confidence: Math.max(0.1, call.confidence - gapPenalty),
          evidenceTier: "input-derived",
          worldRelative: call.worldRelative,
          opponentRelative: null,
          detectorVersion,
          frameRefs: [],
          notes: `${call.reason}${gapPenalty ? "; wide sample gap degraded timing confidence" : ""}`
        };
        if (call.jumpHeldHint) activeEvent.jumpHeldHint = true;
        dodgeActive = true;
      } else if (flags.dodge && dodgeActive) {
        activeLastHighMs = timestampMs;
        if (activeEvent && timestampMs - activeEvent.startMs > 1500) {
          // Held far beyond any plausible dodge press: close it and re-arm,
          // otherwise one stuck flag would swallow the rest of the match.
          closeActive(timestampMs);
        }
      } else if (!flags.dodge && dodgeActive) {
        closeActive(timestampMs);
        closed.push(events[events.length - 1]);
      }
      previousTimestampMs = timestampMs;
      return { closedEvents: closed, openEvent: activeEvent };
    },

    /** Close any open event at end-of-match. */
    finalize(endMs = null) {
      const closed = [];
      if (activeEvent) {
        closeActive(Number.isFinite(endMs) ? endMs : (activeLastHighMs ?? activeEvent.startMs));
        closed.push(events[events.length - 1]);
      }
      return { closedEvents: closed, events: this.events() };
    },

    events() {
      return [...events];
    },

    summary() {
      const counts = {};
      for (const classification of DODGE_CLASSIFICATIONS) counts[classification] = 0;
      for (const event of events) counts[event.classification] += 1;
      const unknownRate = events.length ? counts.unknown / events.length : 0;
      return {
        schema: "forge.dodge-summary.v1",
        sessionId,
        detectorVersion,
        totalEvents: events.length,
        counts,
        unknownRate: Number(unknownRate.toFixed(3)),
        boundaryNote: "Input-derived events prove dodge-button presses and held movement keys. Ground/air state and opponent-relative direction need frame evidence or user confirmation — never claimed from inputs alone."
      };
    }
  };
}

/** Attach an explicit opponent-relative reference (manual or capture evidence). */
export function attachOpponentRelative(event, direction, { source = "user-annotation" } = {}) {
  assert(DIRECTION_VALUES.includes(direction), `direction must be one of: ${DIRECTION_VALUES.join(", ")}`);
  if (event.evidenceTier !== "frame-evidence" && source === "capture") {
    throw new Error("Capture-sourced opponent-relative direction requires a frame-evidence event.");
  }
  return { ...event, opponentRelative: direction, opponentRelativeSource: String(source).slice(0, 40) };
}

/** Re-classify toward/away once an opponent reference exists. */
export function applyOpponentRelativeClassification(event) {
  if (!event.opponentRelative) return event;
  if (event.opponentRelative === "toward") return { ...event, classification: "dodge-toward-opponent" };
  if (event.opponentRelative === "away") return { ...event, classification: "dodge-away-from-opponent" };
  return event;
}

/* ------------------------------------------------------------------ *
 * Tier 2 — frame-evidence recognition (motion energy over sequences)  *
 * ------------------------------------------------------------------ */

export const FRAME_DETECTOR_VERSION = "dodge-motion-energy.v1";
const FRAME_GRID = 3; // 3x3 motion-energy cells
const DEFAULT_FRAME_CONFIG = Object.freeze({
  energyThreshold: 0.12,      // per-frame mean cell energy for "active"
  minBurstFrames: 3,          // shorter bursts are noise
  maxBurstFrames: 45,         // longer activity is movement, not a dodge
  minPeakEnergy: 0.2,
  directionalRatio: 1.35      // gradient ratio for a directional call
});

/**
 * One frame observation: motion energy per grid cell (0..1), e.g. produced
 * by diffing the capture pipeline's downscaled frames. `cells` length is
 * FRAME_GRID * FRAME_GRID, row-major from top-left.
 */
export function createFrameObservation(timestampMs, cells) {
  assert(Number.isFinite(timestampMs) && timestampMs >= 0, "timestampMs must be a finite number >= 0");
  assert(Array.isArray(cells) && cells.length === FRAME_GRID * FRAME_GRID, `cells must be an array of ${FRAME_GRID * FRAME_GRID} energy values`);
  const normalized = cells.map((value) => {
    const numeric = Number(value);
    assert(Number.isFinite(numeric) && numeric >= 0 && numeric <= 1, "cell energy must be 0-1");
    return numeric;
  });
  return { timestampMs: Math.round(timestampMs), cells: normalized };
}

function frameMeanEnergy(observation) {
  return observation.cells.reduce((sum, value) => sum + value, 0) / observation.cells.length;
}

function frameCentroid(observation) {
  let wx = 0;
  let wy = 0;
  let total = 0;
  for (let y = 0; y < FRAME_GRID; y++) {
    for (let x = 0; x < FRAME_GRID; x++) {
      const energy = observation.cells[y * FRAME_GRID + x];
      wx += (x + 0.5) * energy;
      wy += (y + 0.5) * energy;
      total += energy;
    }
  }
  if (total <= 0) return { x: FRAME_GRID / 2, y: FRAME_GRID / 2 };
  return { x: wx / total, y: wy / total };
}

/**
 * Recognize dodge events from an ordered sequence of frame observations.
 * A dodge is a bounded energy burst; direction comes from the centroid
 * drift across the burst. Ambiguous bursts (weak, too long, drifting
 * without a stable axis) stay "unknown" — the detector never guesses.
 */
export function recognizeDodgeFromFrameSequence(observations, {
  sessionId,
  matchId = null,
  config = {},
  detectorVersion = FRAME_DETECTOR_VERSION
} = {}) {
  assert(Array.isArray(observations), "observations must be an array of createFrameObservation() rows");
  const cfg = { ...DEFAULT_FRAME_CONFIG, ...config };
  const events = [];
  let index = 0;
  let counter = 0;
  while (index < observations.length) {
    const observation = observations[index];
    const mean = frameMeanEnergy(observation);
    if (mean < cfg.energyThreshold) { index += 1; continue; }
    let end = index;
    let peak = 0;
    while (end < observations.length && frameMeanEnergy(observations[end]) >= cfg.energyThreshold) {
      peak = Math.max(peak, frameMeanEnergy(observations[end]));
      end += 1;
    }
    const burst = observations.slice(index, end);
    const spanFrames = burst.length;
    if (spanFrames < cfg.minBurstFrames || spanFrames > cfg.maxBurstFrames || peak < cfg.minPeakEnergy) {
      index = end;
      continue;
    }
    counter += 1;
    const first = frameCentroid(burst[0]);
    const last = frameCentroid(burst[burst.length - 1]);
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    const magnitude = Math.hypot(dx, dy);
    const dominantAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    const axisRatio = dominantAxis === "x"
      ? Math.abs(dx) / Math.max(0.05, Math.abs(dy))
      : Math.abs(dy) / Math.max(0.05, Math.abs(dx));
    let classification = "unknown";
    let worldRelative = null;
    let confidence = 0.3;
    let reason;
    if (magnitude < 0.28) {
      classification = "spot-dodge";
      worldRelative = "stationary";
      confidence = 0.62;
      reason = `energy burst of ${spanFrames} frames with centroid drift ${magnitude.toFixed(2)} cells — no stable drift axis (spot signature)`;
    } else if (axisRatio >= cfg.directionalRatio) {
      const primarySign = dominantAxis === "x" ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      const secondarySign = dominantAxis === "x" ? (dy > 0.12 ? "down" : dy < -0.12 ? "up" : null) : (dx > 0.12 ? "right" : dx < -0.12 ? "left" : null);
      classification = dominantAxis === "x" ? "grounded-directional-dodge" : (primarySign === "down" ? "dodge-down" : "dodge-up");
      worldRelative = secondarySign
        ? (primarySign === "left" || primarySign === "right" ? `${secondarySign}-${primarySign}` : `${primarySign}-${secondarySign}`)
        : primarySign;
      if (secondarySign) classification = "dodge-diagonal";
      confidence = 0.66;
      reason = `energy burst of ${spanFrames} frames; centroid drifts along the ${dominantAxis === "x" ? "horizontal" : "vertical"} axis (ratio ${axisRatio.toFixed(2)})`;
    } else {
      classification = "unknown";
      confidence = 0.25;
      reason = `energy burst of ${spanFrames} frames drifting ${magnitude.toFixed(2)} cells without a dominant axis — ambiguous`;
    }
    events.push(createRecognitionEvent({
      eventId: `${sessionId}-frame-${String(counter).padStart(4, "0")}`,
      sessionId,
      matchId,
      timestampMs: observation.timestampMs,
      startMs: burst[0].timestampMs,
      endMs: burst[burst.length - 1].timestampMs,
      classification,
      confidence,
      evidenceTier: "frame-evidence",
      verificationState: "unverified",
      worldRelative,
      detectorVersion,
      frameRefs: [`${burst[0].timestampMs}..${burst[burst.length - 1].timestampMs}`],
      notes: `${reason} (thresholds: energy ${cfg.energyThreshold}, frames ${cfg.minBurstFrames}-${cfg.maxBurstFrames})`
    }));
    index = end;
  }
  return events;
}

/** Ground/air upgrade: only frame evidence or the user may set air state. */
export function upgradeToDirectionalAirDodge(event, { source = "user-confirmation" } = {}) {
  assert(event.evidenceTier === "frame-evidence" || source === "user-confirmation", "air-state upgrades need frame evidence or explicit user confirmation");
  if (!["grounded-directional-dodge", "dodge-diagonal", "chase-dodge"].includes(event.classification)) {
    throw new Error(`An air-dodge upgrade needs a directional dodge event, got "${event.classification}".`);
  }
  return { ...event, classification: "directional-air-dodge", verificationState: source === "user-confirmation" ? "user_confirmed" : "visually_confirmed", upgradeSource: String(source).slice(0, 40) };
}

/* ------------------------------------------------------------------ *
 * Measured detector performance vs labelled data                      *
 * ------------------------------------------------------------------ */

/**
 * Score recognition output against labelled ground truth. Labels are
 * { timestampMs, classification? } rows produced by the labelling tool
 * (backend/dodge_intelligence.py) or hand-built fixtures. Directional
 * agreement is scored only where a label classification exists.
 */
export function evaluateAgainstLabels(events, labels, { toleranceMs = 150 } = {}) {
  assert(Array.isArray(events) && Array.isArray(labels), "events and labels must be arrays");
  const matchedLabels = new Set();
  let truePositives = 0;
  let falsePositives = 0;
  let directionAgree = 0;
  let directionScored = 0;
  for (const event of events) {
    if (event.classification === "none") continue;
    let best = null;
    labels.forEach((label, labelIndex) => {
      if (matchedLabels.has(labelIndex)) return;
      const delta = Math.abs(label.timestampMs - event.timestampMs);
      if (delta <= toleranceMs && (best === null || delta < best.delta)) best = { delta, labelIndex, label };
    });
    if (best) {
      matchedLabels.add(best.labelIndex);
      truePositives += 1;
      if (best.label.classification) {
        directionScored += 1;
        if (best.label.classification === event.classification) directionAgree += 1;
      }
    } else {
      falsePositives += 1;
    }
  }
  const falseNegatives = labels.length - matchedLabels.size;
  const precision = truePositives + falsePositives > 0 ? truePositives / (truePositives + falsePositives) : null;
  const recall = labels.length > 0 ? truePositives / labels.length : null;
  const round = (value) => value === null ? null : Number(value.toFixed(4));
  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision: round(precision),
    recall: round(recall),
    directionAccuracy: directionScored > 0 ? round(directionAgree / directionScored) : null,
    directionScored,
    toleranceMs,
    basisNote: "Measured on the supplied labelled set only; never generalised into a full-recognition claim."
  };
}

/* ------------------------------------------------------------------ *
 * Opponent dodge habit profiles (directive §2)                        *
 * ------------------------------------------------------------------ */

export const DEFAULT_PROFILE_CONFIG = Object.freeze({
  halfLifeMs: 180000,          // recency weight halves every 3 minutes of match time
  minSamplesForPattern: 5,     // below this, predictions say "not enough evidence"
  contextWindowsMs: Object.freeze({
    afterLightHit: 2500,
    afterLauncher: 4000,
    aerialInteraction: 3000,
    nearBoundary: 3000,
    landing: 1200,
    afterMissedAttack: 2500,
    defensiveEscape: 2500
  })
});

const CTX_WINDOWS = {
  "after-light-hit": "afterLightHit",
  "after-launcher": "afterLauncher",
  "aerial-interaction": "aerialInteraction",
  "near-boundary": "nearBoundary",
  "landing": "landing",
  "after-missed-attack": "afterMissedAttack",
  "defensive-escape": "defensiveEscape"
};

/**
 * Derive the behaviour contexts of one dodge event from a timeline of
 * match incidents. One dodge can sit in several contexts at once; every
 * derivation records its evidence (the incident id + the window used).
 */
export function deriveDodgeContexts(event, timeline = {}, config = {}) {
  const cfg = { ...DEFAULT_PROFILE_CONFIG, ...config };
  const windows = { ...DEFAULT_PROFILE_CONFIG.contextWindowsMs, ...cfg.contextWindowsMs };
  const hits = Array.isArray(timeline.hits) ? timeline.hits : [];
  const missedAttacks = Array.isArray(timeline.missedAttacks) ? timeline.missedAttacks : [];
  const aerialWindows = Array.isArray(timeline.aerialWindows) ? timeline.aerialWindows : [];
  const boundaryWindows = Array.isArray(timeline.boundaryWindows) ? timeline.boundaryWindows : [];
  const landingWindows = Array.isArray(timeline.landingWindows) ? timeline.landingWindows : [];
  const defensiveWindows = Array.isArray(timeline.defensiveWindows) ? timeline.defensiveWindows : [];
  const contexts = [];

  const within = (timestampMs, startMs, endMs) => timestampMs >= startMs && timestampMs <= endMs;
  const hitCandidates = hits.filter((hit) => event.timestampMs - hit.timestampMs >= 0 && event.timestampMs - hit.timestampMs <= (hit.launch ? windows.afterLauncher : windows.afterLightHit));
  for (const hit of hitCandidates) {
    contexts.push({
      context: hit.launch ? "after-launcher" : "after-light-hit",
      evidence: { incidentId: String(hit.id ?? "hit"), kind: hit.launch ? "launcher" : "light-hit", deltaMs: Math.round(event.timestampMs - hit.timestampMs), windowMs: hit.launch ? windows.afterLauncher : windows.afterLightHit }
    });
  }
  for (const window of missedAttacks) {
    const delta = event.timestampMs - window.timestampMs;
    if (delta >= 0 && delta <= windows.afterMissedAttack) {
      contexts.push({ context: "after-missed-attack", evidence: { incidentId: String(window.id ?? "miss"), deltaMs: Math.round(delta), windowMs: windows.afterMissedAttack } });
    }
  }
  for (const window of aerialWindows) {
    if (within(event.timestampMs, window.startMs, window.endMs)) contexts.push({ context: "aerial-interaction", evidence: { windowStartMs: window.startMs, windowEndMs: window.endMs } });
  }
  for (const window of boundaryWindows) {
    if (within(event.timestampMs, window.startMs, window.endMs)) contexts.push({ context: "near-boundary", evidence: { windowStartMs: window.startMs, windowEndMs: window.endMs, side: String(window.side ?? "unknown").slice(0, 12) } });
  }
  for (const window of landingWindows) {
    if (within(event.timestampMs, window.startMs, window.endMs)) contexts.push({ context: "landing", evidence: { windowStartMs: window.startMs, windowEndMs: window.endMs } });
  }
  for (const window of defensiveWindows) {
    if (within(event.timestampMs, window.startMs, window.endMs)) contexts.push({ context: "defensive-escape", evidence: { windowStartMs: window.startMs, windowEndMs: window.endMs } });
  }
  if (!contexts.length) contexts.push({ context: "general", evidence: { note: "no tagged incident inside any context window" } });
  return contexts;
}

/** Recency weight: exponential decay with a configurable half-life. */
export function recencyWeight(event, nowMs, halfLifeMs) {
  const age = Math.max(0, nowMs - event.timestampMs);
  return Math.pow(0.5, age / Math.max(1, halfLifeMs));
}

/**
 * The profile service. Everything it reports is derived from ingested,
 * correction-aware events. Nothing is invented; small samples are labelled.
 */
export function createOpponentDodgeProfileService({
  opponentId = "opponent",
  config = {},
  halfLifeMs
} = {}) {
  const cfg = { ...DEFAULT_PROFILE_CONFIG, ...config };
  if (Number.isFinite(halfLifeMs)) cfg.halfLifeMs = halfLifeMs;
  const ingested = []; // { event, contexts, previousDodgeAtMs }
  const contextSamples = new Map(); // contextId -> [{ event, evidence }]
  let lastDodgeAtMs = null;
  let counter = 0;

  function addSamples(contexts, event) {
    for (const entry of contexts) {
      if (!contextSamples.has(entry.context)) contextSamples.set(entry.context, []);
      contextSamples.get(entry.context).push({ event, evidence: entry.evidence });
    }
  }

  function replaceEventReference(oldEvent, corrected) {
    for (const rows of contextSamples.values()) {
      for (const row of rows) if (row.event === oldEvent) row.event = corrected;
    }
    const record = ingested.find((row) => row.event === oldEvent);
    if (record) record.event = corrected;
  }

  return {
    opponentId,
    config: cfg,
    /**
     * Ingest one recognition event (input- or frame-tier). Rejected events
     * are recorded but excluded from statistics.
     */
    ingest(event, timeline = {}, nowMs = event.timestampMs) {
      assert(event && event.schema === RECOGNITION_EVENT_SCHEMA, "ingest expects a createRecognitionEvent() record");
      if (event.classification === "none") {
        // Explicit no-dodge rows feed the no-dodge rate without direction stats.
        contextSamples.has("general") || contextSamples.set("general", []);
        return { accepted: true, contexts: [], noDodgeSample: true };
      }
      counter += 1;
      const contexts = deriveDodgeContexts(event, timeline, cfg);
      const record = {
        event,
        contexts,
        previousDodgeAtMs: lastDodgeAtMs,
        gapMs: lastDodgeAtMs === null ? null : event.timestampMs - lastDodgeAtMs
      };
      ingested.push(record);
      addSamples(contexts, event);
      lastDodgeAtMs = event.timestampMs;
      return { accepted: true, contexts, record };
    },

    /** Re-ingest after a correction so statistics stay in sync. */
    replaceEvents(events, timeline = {}) {
      ingested.length = 0;
      contextSamples.clear();
      lastDodgeAtMs = null;
      counter = 0;
      for (const event of events) this.ingest(event, timeline, event.timestampMs);
      return this;
    },

    contextSamples(contextId) {
      return (contextSamples.get(contextId) ?? []).filter((row) => row.event.verificationState !== "rejected");
    },

    /** Full profile for one context: recency-weighted, drift-aware. */
    profile(contextId, nowMs = Date.now()) {
      if (!DODGE_CONTEXTS.includes(contextId)) throw new Error(`context must be one of: ${DODGE_CONTEXTS.join(", ")}`);
      const rows = this.contextSamples(contextId);
      const directions = {};
      let weightSum = 0;
      for (const row of rows) {
        const weight = recencyWeight(row.event, nowMs, cfg.halfLifeMs);
        weightSum += weight;
        const key = row.event.classification;
        directions[key] ??= { weight: 0, rawCount: 0, lastSeenMs: null };
        directions[key].weight += weight;
        directions[key].rawCount += 1;
        directions[key].lastSeenMs = Math.max(directions[key].lastSeenMs ?? 0, row.event.timestampMs);
      }
      const shares = Object.fromEntries(Object.entries(directions).map(([key, value]) => [
        key,
        {
          share: weightSum > 0 ? Number((value.weight / weightSum).toFixed(3)) : 0,
          rawCount: value.rawCount,
          weighted: Number(value.weight.toFixed(3)),
          lastSeenMs: value.lastSeenMs
        }
      ]));
      const gaps = rows.map((row) => row.gapMs).filter((gap) => Number.isFinite(gap)).sort((a, b) => a - b);
      const medianGapMs = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
      // Repeated-direction streaks over recency order.
      const ordered = [...rows].sort((a, b) => a.event.timestampMs - b.event.timestampMs);
      let streak = { classification: null, length: 0 };
      let bestStreak = { classification: null, length: 0 };
      for (const row of ordered) {
        if (row.event.classification === streak.classification) streak.length += 1;
        else streak = { classification: row.event.classification, length: 1 };
        if (streak.length > bestStreak.length) bestStreak = { ...streak };
      }
      // Behaviour drift: recency-weighted share of the dominant direction in
      // the most recent half vs the older half of the window.
      let drift = null;
      if (rows.length >= 6) {
        const sortedByTime = [...rows].sort((a, b) => a.event.timestampMs - b.event.timestampMs);
        const mid = Math.floor(sortedByTime.length / 2);
        const dominantOf = (slice) => {
          const tally = {};
          for (const row of slice) {
            const key = `${row.event.classification}:${row.event.worldRelative ?? "-"}`;
            tally[key] = (tally[key] ?? 0) + 1;
          }
          const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);
          return entries.length ? { classification: entries[0][0].split(":")[0], direction: entries[0][0].split(":")[1] === "-" ? null : entries[0][0].split(":")[1], count: entries[0][1], total: slice.length } : null;
        };
        const older = dominantOf(sortedByTime.slice(0, mid));
        const recent = dominantOf(sortedByTime.slice(mid));
        drift = { older, recent, changed: Boolean(older && recent && (older.classification !== recent.classification || older.direction !== recent.direction)), note: "dominant direction (classification + held direction), older half vs recent half of this context's samples" };
      }
      const rejectedTotal = (contextSamples.get(contextId) ?? []).length - rows.length;
      return {
        schema: OPPONENT_PROFILE_SCHEMA,
        opponentId,
        context: contextId,
        sampleCount: rows.length,
        effectiveSampleSize: Number(weightSum.toFixed(2)),
        reliability: rows.length >= cfg.minSamplesForPattern ? "evidence-backed" : "small-sample",
        directionShares: shares,
        medianGapMs,
        longestStreak: bestStreak,
        drift,
        correctionsExcluded: rejectedTotal,
        halfLifeMs: cfg.halfLifeMs,
        methodNote: "recency-weighted shares (exponential decay, no history discarded); rejected corrections excluded; small samples are labelled, never promoted"
      };
    },

    /**
     * Evidence-linked prediction for one context. Confidence vocabulary is
     * deliberately two-valued: below the sample floor it is always "low".
     * Certainty about the opponent's next move is never produced.
     */
    predict(contextId, nowMs = Date.now()) {
      const profile = this.profile(contextId, nowMs);
      const ranked = Object.entries(profile.directionShares)
        .map(([classification, value]) => ({ classification, ...value }))
        .sort((a, b) => b.weighted - a.weighted);
      const top = ranked[0] ?? null;
      const reliable = profile.sampleCount >= cfg.minSamplesForPattern;
      const confidence = reliable && top && top.share >= 0.5 ? "moderate" : "low";
      const evidence = this.contextSamples(contextId)
        .slice(-8)
        .map((row) => ({ eventId: row.event.eventId, timestampMs: row.event.timestampMs, classification: row.event.classification, evidenceTier: row.event.evidenceTier, contextEvidence: row.evidence }));
      return {
        context: contextId,
        prediction: top ? top.classification : null,
        share: top ? top.share : null,
        confidence,
        alternatives: ranked.slice(1, 4).map((entry) => ({ classification: entry.classification, share: entry.share })),
        evidence,
        sampleCount: profile.sampleCount,
        disclaimer: reliable
          ? "Evidence-based tendency, not certainty — the opponent can always choose differently."
          : `Only ${profile.sampleCount} sample(s) in this context — not enough evidence to treat any direction as a tendency (floor: ${cfg.minSamplesForPattern}).`,
        generatedAtMs: Math.round(nowMs)
      };
    },

    /** Correct one event: rejected rows stay in storage, leave the stats. */
    correct(eventId, reason) {
      const record = ingested.find((row) => row.event.eventId === eventId);
      if (!record) throw new Error(`Unknown event id "${eventId}" — corrections point at ingested events only.`);
      const corrected = correctRecognitionEvent(record.event, reason);
      replaceEventReference(record.event, corrected);
      return corrected;
    },

    summary(nowMs = Date.now()) {
      const active = ingested.filter((row) => row.event.verificationState !== "rejected");
      return {
        schema: "forge.opponent-profile-summary.v1",
        opponentId,
        ingestedEvents: ingested.length,
        activeEvents: active.length,
        corrections: ingested.length - active.length,
        contextsObserved: [...contextSamples.keys()].filter((context) => (contextSamples.get(context) ?? []).some((row) => row.event.verificationState !== "rejected")),
        topHabit: this.predict("general", nowMs).prediction,
        note: "Every number here is derived from ingested events in this session — nothing is assumed about opponents outside the supplied evidence."
      };
    }
  };
}
