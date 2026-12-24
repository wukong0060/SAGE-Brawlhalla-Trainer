/**
 * SAGE FORGE v15.0.0 — Dodge Intelligence: input accuracy engine and the
 * misinput classification decision tree (customer directive §7–§8).
 *
 * Privacy and safety envelope (directive-enforced):
 *  - Collection starts ONLY with explicit consent and a configured player
 *    input profile, and only inside an explicitly enabled training session.
 *  - Only the configured game controls are recorded. Everything else
 *    (typing, passwords, other applications) is not stored — it is dropped
 *    and only counted, so the privacy report stays honest.
 *  - No input injection into Brawlhalla, no gameplay automation, no macros.
 *    This module observes; it never sends.
 *
 * Evidence states (directive §7, kept strictly apart):
 *   1 expected  — what the drill/coach asked for
 *   2 physically_observed — a real down/up event on a bound control
 *   3 game_action_confirmed — a recognition/capture event confirms the game
 *     actually performed the action
 *   4 game_action_unverified — no game-side evidence (default!)
 * A physical keypress NEVER proves the game performed the intended action.
 */

export const INPUT_ACCURACY_SCHEMA = "forge.input-accuracy.v1";
export const INPUT_ACCURACY_STORAGE_KEY = "forge.input-accuracy.v1";

export const EXPECTATION_STATES = Object.freeze([
  "expected",
  "physically_observed",
  "game_action_confirmed",
  "game_action_unverified"
]);

export const MISINPUT_CATEGORIES = Object.freeze([
  "decision_error",
  "execution_error",
  "input_delivery_error",
  "game_state_restriction",
  "unverified"
]);

export const DIAGNOSIS_CODES = Object.freeze([
  "wrong-direction",
  "incorrect-diagonal",
  "unintended-dash",
  "spot-vs-directional-confusion",
  "late-input",
  "early-input",
  "missed-input",
  "repeated-input",
  "conflicting-directions",
  "held-input",
  "jump-dodge-overlap",
  "attack-dodge-overlap",
  "dodge-unavailable",
  "rollover-issue",
  "deadzone-issue",
  "invalid-binding"
]);

const ACTIONS = Object.freeze(["dodge", "jump", "light", "heavy", "moveLeft", "moveRight", "aimUp", "drop", "pickupThrow"]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function cleanId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_TIMING = Object.freeze({
  expectedWindowMs: 260,     // press must land inside this window around the expectation
  lateGraceMs: 500,          // beyond the window but inside grace => late-input, not missed
  earlyGraceMs: 180,         // pressed before the window opens => early-input
  heldInputMs: 1400,         // down without up longer than this => held-input flag
  overlapMs: 60,             // simultaneous window for overlap diagnoses
  attackOverlapMs: 40,       // attack/dodge overlap window
  cooldownMs: 1500           // Forge calibration label — dodge availability window
});

/**
 * Validate and normalize the player's input profile. Duplicate physical
 * bindings across actions are rejected — that ambiguity would poison every
 * later diagnosis.
 */
export function normalizePlayerInputProfile(profile) {
  assert(profile && typeof profile === "object", "player input profile is required");
  const bindings = {};
  const owner = new Map(); // code -> action
  for (const action of ACTIONS) {
    const raw = profile.bindings?.[action];
    const codes = (Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [])
      .map((code) => String(code).trim().toLowerCase().slice(0, 24))
      .filter(Boolean);
    bindings[action] = codes;
    for (const code of codes) {
      const existing = owner.get(code);
      if (existing && existing !== action) {
        throw new Error(`Invalid binding: "${code}" is bound to both ${existing} and ${action}. Ambiguous bindings are rejected before any session starts.`);
      }
      owner.set(code, action);
    }
  }
  const deviceTypes = (Array.isArray(profile.deviceTypes) ? profile.deviceTypes : ["keyboard"])
    .map((entry) => String(entry).slice(0, 16))
    .filter((entry) => ["keyboard", "controller"].includes(entry));
  return {
    label: String(profile.label ?? "my controls").slice(0, 60),
    bindings,
    deviceTypes,
    deadzonePct: Number.isFinite(profile.deadzonePct) ? Math.min(60, Math.max(0, profile.deadzonePct)) : 15,
    rolloverSuspectCount: Number.isInteger(profile.rolloverSuspectCount) ? Math.max(2, profile.rolloverSuspectCount) : 4,
    note: String(profile.note ?? "").slice(0, 200)
  };
}

/**
 * The engine. Consent is a hard gate: without explicit consent=true the
 * constructor throws, and no collection path exists to bypass it.
 */
export function createInputAccuracyEngine({ consent, playerInputProfile, sessionId, timing = {} } = {}) {
  assert(consent === true, "Input observation needs explicit consent (consent=true). Without it the engine refuses to exist — there is no silent-collection path.");
  const profile = normalizePlayerInputProfile(playerInputProfile);
  assert(typeof sessionId === "string" && sessionId.length > 0, "sessionId is required");
  const cfg = { ...DEFAULT_TIMING, ...timing };

  const codeToAction = new Map();
  for (const [action, codes] of Object.entries(profile.bindings)) {
    for (const code of codes) codeToAction.set(code, action);
  }

  const events = [];       // observed game-control events only
  const downSince = new Map(); // code -> timestampMs
  let ignoredOutOfScope = 0;
  let collectionEnabled = true;
  const expectations = new Map();

  return {
    sessionId,
    profile,
    timing: cfg,
    /** Stop observing (e.g. when the training session ends). */
    endSession() {
      collectionEnabled = false;
      downSince.clear();
      return { endedAt: new Date().toISOString(), collectedEvents: events.length };
    },
    get collectionEnabled() {
      return collectionEnabled;
    },

    /**
     * Feed one physical input event. Out-of-scope codes are dropped and only
     * counted — they are never stored, so typing elsewhere never lands here.
     */
    feed({ code, type, timestampMs, source = "keyboard", value = null }) {
      assert(collectionEnabled, "This input-accuracy session has ended — start a new training session to collect again.");
      const cleaned = String(code ?? "").trim().toLowerCase();
      assert(typeof type === "string" && ["down", "up"].includes(type), "type must be 'down' or 'up'");
      assert(Number.isFinite(timestampMs) && timestampMs >= 0, "timestampMs must be a finite number >= 0");
      assert(profile.deviceTypes.includes(source), `source must be one of the profile's device types (${profile.deviceTypes.join(", ")})`);
      const action = codeToAction.get(cleaned);
      if (!action) {
        ignoredOutOfScope += 1;
        return { recorded: false, reason: "out-of-scope control — dropped, not stored" };
      }
      if (type === "down") {
        if (downSince.has(cleaned)) {
          // Repeat down without up: kept as its own event (repeated-input
          // evidence) AND the hold timer re-arms from this press.
          events.push({ eventId: `inp-${events.length + 1}`, code: cleaned, action, type, timestampMs: Math.round(timestampMs), source, value: Number.isFinite(value) ? value : null, deduped: true });
          downSince.set(cleaned, timestampMs);
          return { recorded: true, action, eventId: `inp-${events.length}`, deduped: true, note: "repeat down without up — kept as its own event (repeated-input evidence)" };
        }
        downSince.set(cleaned, timestampMs);
      } else {
        downSince.delete(cleaned);
      }
      events.push({ eventId: `inp-${events.length + 1}`, code: cleaned, action, type, timestampMs: Math.round(timestampMs), source, value: Number.isFinite(value) ? value : null });
      return { recorded: true, action, eventId: `inp-${events.length}` };
    },

    /** Register what a drill/coach step EXPECTED the player to press. */
    registerExpectation({ timestampMs, action, direction = null, source = "drill", note = "" }) {
      assert(ACTIONS.includes(action), `action must be one of: ${ACTIONS.join(", ")}`);
      assert(Number.isFinite(timestampMs), "timestampMs is required");
      const id = cleanId("exp");
      expectations.set(id, {
        expectationId: id,
        timestampMs: Math.round(timestampMs),
        action,
        direction: direction ? String(direction).slice(0, 12) : null,
        source: String(source).slice(0, 40),
        note: String(note).slice(0, 200),
        state: "expected"
      });
      return expectations.get(id);
    },

    /**
     * Match observed events against expectations. Physical observation is
     * state 2; the game action stays state 4 unless the caller attaches a
     * real recognition/capture event as confirmation (state 3).
     */
    matchExpectations({ windowMs = cfg.expectedWindowMs } = {}) {
      const rows = [];
      for (const expectation of expectations.values()) {
        const candidates = events.filter((event) => event.action === expectation.action);
        const inWindow = candidates.filter((event) => Math.abs(event.timestampMs - expectation.timestampMs) <= windowMs);
        const beforeWindow = candidates.filter((event) => event.timestampMs < expectation.timestampMs - windowMs && event.timestampMs >= expectation.timestampMs - windowMs - cfg.earlyGraceMs);
        const afterWindow = candidates.filter((event) => event.timestampMs > expectation.timestampMs + windowMs && event.timestampMs <= expectation.timestampMs + windowMs + cfg.lateGraceMs);
        let state = "game_action_unverified";
        let observation = null;
        if (inWindow.length) {
          state = "physically_observed";
          observation = { kind: "in-window", presses: inWindow.map((event) => ({ eventId: event.eventId, timestampMs: event.timestampMs, source: event.source })) };
        } else if (afterWindow.length) {
          state = "physically_observed";
          observation = { kind: "late", presses: afterWindow.map((event) => ({ eventId: event.eventId, timestampMs: event.timestampMs })), deltaMs: Math.round(afterWindow[0].timestampMs - expectation.timestampMs) };
        } else if (beforeWindow.length) {
          state = "physically_observed";
          observation = { kind: "early", presses: beforeWindow.map((event) => ({ eventId: event.eventId, timestampMs: event.timestampMs })), deltaMs: Math.round(expectation.timestampMs - beforeWindow[beforeWindow.length - 1].timestampMs) };
        } else {
          observation = { kind: "none", presses: [] };
        }
        expectation.state = state; // stays state 2 even on success — see confirmation API below
        rows.push({ expectation, observation, state });
      }
      return rows;
    },

    /**
     * Confirm the game action from REAL game-side evidence (a recognition
     * event or capture frame reference). This is the only path to state 3.
     */
    confirmGameAction(expectationId, { recognitionEventId = null, frameRef = null, actionTimestampMs = null }) {
      const expectation = expectations.get(expectationId);
      assert(expectation, `unknown expectation "${expectationId}"`);
      assert(recognitionEventId || frameRef, "game-action confirmation needs a recognition event id or a capture frame reference — a keypress alone never confirms the game action");
      expectation.state = "game_action_confirmed";
      expectation.gameConfirmation = {
        recognitionEventId: recognitionEventId ? String(recognitionEventId).slice(0, 64) : null,
        frameRef: frameRef ? String(frameRef).slice(0, 80) : null,
        actionTimestampMs: Number.isFinite(actionTimestampMs) ? Math.round(actionTimestampMs) : null,
        confirmedAt: new Date().toISOString()
      };
      return expectation;
    },

    /**
     * Run the diagnosis catalogue over the session. Every diagnosis carries
     * evidence, a category from the decision tree, confidence and an
     * explanation.
     */
    diagnose({ nowMs = Date.now(), cooldownWindows = [] } = {}) {
      const findings = [];
      const push = (code, category, confidence, evidence, explanation) => findings.push({ diagnosisId: cleanId("dx"), code, category, confidence: Number(confidence.toFixed(2)), evidence, explanation, timestampMs: evidence.timestampMs ?? null });
      const byAction = (action) => events.filter((event) => event.action === action);

      // Direction-level observations (movement semantics).
      const lateralDowns = (t, windowMs = cfg.overlapMs) => ({
        left: byAction("moveLeft").some((event) => event.type === "down" && Math.abs(event.timestampMs - t) <= windowMs),
        right: byAction("moveRight").some((event) => event.type === "down" && Math.abs(event.timestampMs - t) <= windowMs),
        up: byAction("aimUp").some((event) => event.type === "down" && Math.abs(event.timestampMs - t) <= windowMs),
        down: byAction("drop").some((event) => event.type === "down" && Math.abs(event.timestampMs - t) <= windowMs)
      });

      for (const expectation of expectations.values()) {
        const candidates = byAction(expectation.action);
        const inWindow = candidates.filter((event) => Math.abs(event.timestampMs - expectation.timestampMs) <= cfg.expectedWindowMs);
        if (expectation.action === "dodge" || expectation.action === "jump") {
          const lateral = lateralDowns(expectation.timestampMs);
          const directionsHeld = [lateral.left && "left", lateral.right && "right", lateral.up && "up", lateral.down && "down"].filter(Boolean);
          if (inWindow.length > 1) {
            push("repeated-input", "execution_error", 0.7, { timestampMs: expectation.timestampMs, presses: inWindow.map((event) => event.timestampMs) }, `${inWindow.length} presses inside the expected window for ${expectation.action} — extra presses cannot add dodges, only misfires.`);
          }
          if (lateral.left && lateral.right) {
            push("conflicting-directions", "execution_error", 0.85, { timestampMs: expectation.timestampMs }, "Both lateral keys were pressed inside the simultaneous window — the game reads that as no clean direction.");
          }
          if (expectation.action === "dodge" && !directionsHeld.length && expectation.direction) {
            push("spot-vs-directional-confusion", "execution_error", 0.75, { timestampMs: expectation.timestampMs, expected: expectation.direction }, `A directional dodge (${expectation.direction}) was expected but no direction key was held — the spot dodge came out instead.`);
          }
          if (expectation.action === "dodge" && !expectation.direction && directionsHeld.length === 1) {
            push("unintended-dash", "execution_error", 0.7, { timestampMs: expectation.timestampMs, observed: directionsHeld[0] }, `A spot dodge was intended but ${directionsHeld[0]} was held — the game read a dash instead of a dodge.`);
          }
          if (expectation.action === "dodge" && directionsHeld.length === 1 && directionsHeld[0] !== expectation.direction && expectation.direction) {
            push("wrong-direction", "execution_error", 0.8, { timestampMs: expectation.timestampMs, expected: expectation.direction, observed: directionsHeld[0] }, `Expected ${expectation.direction}, but ${directionsHeld[0]} was the held direction.`);
          }
          if (expectation.action === "dodge" && directionsHeld.length === 2 && directionsHeld.includes("up") === false && directionsHeld.includes("down") === false) {
            push("incorrect-diagonal", "execution_error", 0.6, { timestampMs: expectation.timestampMs, observed: directionsHeld }, "Two lateral keys or a lateral pair held — diagonal dodges need one lateral + one vertical key.");
          }
          const jumpNear = byAction("jump").some((event) => event.type === "down" && Math.abs(event.timestampMs - expectation.timestampMs) <= cfg.overlapMs);
          if (expectation.action === "dodge" && jumpNear) {
            push("jump-dodge-overlap", "unverified", 0.5, { timestampMs: expectation.timestampMs }, "Jump and dodge landed inside the overlap window — which action the game executed needs game-side confirmation (state 3), not assumption.");
          }
          const attackNear = byAction("light").concat(byAction("heavy")).some((event) => event.type === "down" && Math.abs(event.timestampMs - expectation.timestampMs) <= cfg.attackOverlapMs);
          if (expectation.action === "dodge" && attackNear) {
            push("attack-dodge-overlap", "unverified", 0.5, { timestampMs: expectation.timestampMs }, "Attack and dodge inside the overlap window — ambiguous whether the dodge or a dash-attack executed; needs game-side confirmation.");
          }
          if (inWindow.length === 0) {
            const locked = cooldownWindows.some((window) => expectation.timestampMs >= window.startMs && expectation.timestampMs <= window.endMs);
            if (locked) {
              push("dodge-unavailable", "game_state_restriction", 0.85, { timestampMs: expectation.timestampMs, window: cooldownWindows.find((w) => expectation.timestampMs >= w.startMs && expectation.timestampMs <= w.endMs) }, "The dodge was on cooldown at that moment — the game could not have dodged here; the miss is a restriction, not a hands error.");
            } else {
              const late = candidates.filter((event) => event.timestampMs > expectation.timestampMs + cfg.expectedWindowMs && event.timestampMs <= expectation.timestampMs + cfg.expectedWindowMs + cfg.lateGraceMs);
              const early = candidates.filter((event) => event.timestampMs < expectation.timestampMs - cfg.expectedWindowMs && event.timestampMs >= expectation.timestampMs - cfg.expectedWindowMs - cfg.earlyGraceMs);
              if (late.length) push("late-input", "execution_error", 0.8, { timestampMs: late[0].timestampMs, deltaMs: Math.round(late[0].timestampMs - expectation.timestampMs) }, "The press landed after the expected window — the intent existed but the timing was late.");
              else if (early.length) push("early-input", "execution_error", 0.8, { timestampMs: early[early.length - 1].timestampMs, deltaMs: Math.round(expectation.timestampMs - early[early.length - 1].timestampMs) }, "The press landed before the expected window opened.");
              else push("missed-input", "input_delivery_error", 0.75, { timestampMs: expectation.timestampMs }, "No press of a bound control anywhere near the expectation — the expected physical control event was never observed.");
            }
          }
        }
      }

      // Session-level checks.
      for (const [code, sinceMs] of downSince.entries()) {
        if (nowMs - sinceMs >= cfg.heldInputMs) {
          push("held-input", "execution_error", 0.6, { code, sinceMs, heldMs: Math.round(nowMs - sinceMs) }, `"${code}" has been down for ${(nowMs - sinceMs) / 1000 | 0}s without an up — stuck/held input (key ghosting or a real hold).`);
        }
      }
      const upsWithoutDown = events.filter((event) => event.type === "up" && !events.some((other) => other.type === "down" && other.code === event.code && other.timestampMs <= event.timestampMs));
      if (upsWithoutDown.length >= 2) {
        push("rollover-issue", "input_delivery_error", 0.65, { orphans: upsWithoutDown.slice(0, 6).map((event) => ({ code: event.code, timestampMs: event.timestampMs })) }, "Up-events with no matching down-event: the OS or the keyboard dropped earlier presses — a classic rollover symptom.");
      }
      const controllerSmall = events.filter((event) => event.source === "controller" && event.value !== null && (event.value / 100) * 100 < profile.deadzonePct && event.value > 0);
      if (controllerSmall.length >= 3) {
        push("deadzone-issue", "input_delivery_error", 0.6, { samples: controllerSmall.slice(0, 6).map((event) => ({ code: event.code, value: event.value })) }, `Repeated stick values under the ${profile.deadzonePct}% deadzone reaching the engine — drift or a too-low deadzone.`);
      }

      return {
        sessionId,
        findings,
        countsByCategory: findings.reduce((tally, finding) => ({ ...tally, [finding.category]: (tally[finding.category] ?? 0) + 1 }), {}),
        note: "Diagnoses only ever combine observed events, expectations and supplied game evidence — nothing is inferred about hardware beyond what the events show."
      };
    },

    /** Bounded timeline for the diagnosis UI (sequence replay). */
    exportDiagnosisTimeline({ fromMs = 0, toMs = Number.POSITIVE_INFINITY, limit = 400 } = {}) {
      const rows = events
        .filter((event) => event.timestampMs >= fromMs && event.timestampMs <= toMs)
        .slice(0, limit)
        .map((event) => ({ eventId: event.eventId, timestampMs: event.timestampMs, action: event.action, type: event.type, source: event.source, value: event.value }));
      return { sessionId, rowCount: rows.length, truncated: events.length > rows.length, rows };
    },

    /** Privacy report for the session (Settings + dodge page both show it). */
    sessionPrivacyReport() {
      const sources = [...new Set(events.map((event) => event.source))];
      return {
        schema: INPUT_ACCURACY_SCHEMA,
        sessionId,
        collectedEvents: events.length,
        ignoredOutOfScope,
        sources,
        consent: true,
        storageNote: "Only configured game controls, inside this enabled session. Out-of-scope keys are dropped and counted, never stored. No injection, no automation, no macros exist in this module.",
        expectationsRegistered: expectations.size
      };
    }
  };
}

/* ------------------------------------------------------------------ *
 * Misinput classification decision tree (directive §8)                *
 * ------------------------------------------------------------------ */

/**
 * Classify one diagnosed problem into exactly one of the five categories.
 * `input` shape: { intentDeclared, expectation: {state, observationKind},
 * gameEvidence: boolean, cooldownActive: boolean, notes? } — every field it
 * needs comes from the engine or the player; nothing is invented.
 */
export function classifyMisinput(input) {
  assert(input && typeof input === "object", "classifyMisinput needs an input record");
  const {
    intentDeclared = false,        // the player says/Drill implies the intent
    physicalObserved = false,      // state 2 reached
    gameConfirmed = false,         // state 3 reached
    cooldownActive = false,        // known game-state restriction
    wrongChoiceMade = false        // the chosen response itself was the mistake
  } = input;
  const evidence = [];
  const explanationParts = [];
  if (!intentDeclared && !physicalObserved && !gameConfirmed) {
    return {
      category: "unverified",
      confidence: 0.3,
      evidence,
      explanation: "No intent, no physical observation and no game evidence — there is not enough here to name a cause, so it stays unverified."
    };
  }
  if (intentDeclared) evidence.push("intent declared");
  if (physicalObserved) evidence.push("physical input observed (state 2)");
  if (gameConfirmed) evidence.push("game action confirmed (state 3)");
  if (cooldownActive) evidence.push("dodge cooldown/state restriction known active");

  if (wrongChoiceMade) {
    return {
      category: "decision_error",
      confidence: 0.7,
      evidence,
      explanation: "The player chose the wrong defensive response — the execution did what was chosen. Decision errors are fixed by reading/prediction practice, not by input drills."
    };
  }
  if (cooldownActive && !physicalObserved) {
    return {
      category: "game_state_restriction",
      confidence: 0.75,
      evidence,
      explanation: "The game did not allow the action at that moment (dodge unavailable) and no new physical event was observed — the restriction caused it, not the hands."
    };
  }
  if (intentDeclared && !physicalObserved) {
    return {
      category: "input_delivery_error",
      confidence: 0.7,
      evidence,
      explanation: "The intent existed but the expected physical control event was never observed — delivery failed (binding, rollover, hardware, or the press never happened)."
    };
  }
  if (intentDeclared && physicalObserved && !gameConfirmed) {
    return {
      category: "unverified",
      confidence: 0.45,
      evidence,
      explanation: "Intent and physical input both exist, but the game action is unverified (state 4) — claiming execution error here would assume what the keypress cannot prove."
    };
  }
  if (intentDeclared && physicalObserved && gameConfirmed) {
    return {
      category: "execution_error",
      confidence: 0.65,
      evidence,
      explanation: "The intended response was chosen, physically performed and confirmed in-game — but the result was wrong (timing, direction or technique). This is the trainable execution case."
    };
  }
  return {
    category: "unverified",
    confidence: 0.3,
    evidence,
    explanation: "The supplied combination does not establish a cause — staying unverified is the honest default."
  };
}
