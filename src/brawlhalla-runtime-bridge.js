/**
 * SAGE FORGE v15.0.0 — BrawlhallaRuntimeBridge, JS state machine
 * (customer directive "Native Chosen Bot Integration" §1, §3).
 *
 * Brawlhalla stays the authoritative runtime. The bridge detects the
 * installed game, launches it on explicit user action, tracks the process
 * state and associates FORGE training sessions with the running game.
 *
 * Hard boundaries (test-enforced):
 *  - no game-memory reading, no DLL injection, no packet manipulation, no
 *    synthetic input injection — discovery is filesystem/process-list only;
 *  - the bridge CANNOT select Chosen (or any bot difficulty) in-game: there
 *    is no documented public bot-control endpoint, and it never pretends to;
 *  - every reported difficulty is one of requested / confirmed / verified
 *    (see src/chosen-journey.js v3) and requested is never shown as applied;
 *  - non-Windows or non-Tauri environments degrade to honest manual mode.
 */

export const RUNTIME_BRIDGE_SCHEMA = "forge.runtime-bridge.v1";
export const RUNTIME_BRIDGE_STORAGE_KEY = "forge.brawlhalla-runtime-bridge.v1";

export const BRIDGE_STATES = Object.freeze([
  "not-installed",
  "not-running",
  "launching",
  "running",
  "closed",
  "error"
]);

export const BRIDGE_CAPABILITY_NOTE = Object.freeze(
  "The bridge can detect, launch and track Brawlhalla. It cannot pick the bot difficulty inside the game — that selection stays yours, and FORGE records what you confirm (requested / confirmed / verified), never assuming a setting was applied."
);

/** The supported in-game setup steps the setup wizard walks the player through. */
export const SETUP_INSTRUCTIONS = Object.freeze([
  { step: 1, title: "Launch Brawlhalla", detail: "Start the game from FORGE's launch button or manually — both are equally valid; FORGE tracks the process either way." },
  { step: 2, title: "Open Offline Play → Training", detail: "The native Training environment is the practice space FORGE prepares sessions around." },
  { step: 3, title: "Set the bot difficulty", detail: "Pick the difficulty your FORGE attempt requested (e.g. Medium for the foundation stage). FORGE cannot see this menu — you confirm it in the wizard." },
  { step: 4, title: "Confirm in FORGE", detail: "Return to the Attempt Desk wizard and mark the setup CONFIRMED. That confirmation — not the request — is what the attempt records." }
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function cleanId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * The probe adapter is injected: the Tauri host provides a native probe;
 * tests provide a fake; a plain browser provides createManualProbe().
 */
export function createManualProbe() {
  return {
    supported: false,
    reason: "Native detection/launch needs the FORGE desktop shell (Tauri). In the browser, use manual setup: launch Brawlhalla yourself and confirm the setup in the wizard.",
    async detectInstall() { return { installed: false, path: null, source: "unsupported-environment" }; },
    async validatePath() { return { valid: false, reason: "path validation runs on the Windows host" }; },
    async launch() { throw new Error("Launch requires the FORGE desktop shell. Start Brawlhalla manually, then confirm the setup — sessions track fine either way."); },
    async processState() { return { running: null, reason: "process polling runs on the Windows host" }; }
  };
}

export function createBrawlhallaRuntimeBridge({
  probe,
  sessionId = null,
  storage = globalThis.localStorage,
  nowMs = () => Date.now()
} = {}) {
  assert(probe && typeof probe === "object", "a probe adapter is required (native, manual or test fake)");
  let state = "not-running";
  let install = { installed: false, path: null, source: null };
  let lastError = null;
  let launchStartedAtMs = null;
  const eventLog = [];
  const setupConfirmations = [];
  let attachedSession = null;

  function log(kind, detail) {
    eventLog.push({ at: new Date().toISOString(), kind: String(kind).slice(0, 40), detail: String(detail ?? "").slice(0, 300) });
    if (eventLog.length > 120) eventLog.shift();
  }

  // Restore persisted manual confirmations so a reload keeps the setup.
  try {
    const raw = storage?.getItem(RUNTIME_BRIDGE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && Array.isArray(parsed.setupConfirmations)) setupConfirmations.push(...parsed.setupConfirmations.slice(-20));
  } catch { /* fresh bridge */ }

  function persist() {
    try {
      storage?.setItem(RUNTIME_BRIDGE_STORAGE_KEY, JSON.stringify({
        schema: RUNTIME_BRIDGE_STORAGE_KEY,
        setupConfirmations: setupConfirmations.slice(-20)
      }));
    } catch { /* storage unavailable — session-only bridge */ }
  }

  return {
    get state() { return state; },
    get install() { return { ...install }; },
    get lastError() { return lastError; },
    get attachedSession() { return attachedSession ? { ...attachedSession } : null; },
    capabilityNote: BRIDGE_CAPABILITY_NOTE,
    setupInstructions: SETUP_INSTRUCTIONS,
    eventLog: [...eventLog],

    /** Step 1 of the directive: detect the installed executable. */
    async detect() {
      try {
        const result = await probe.detectInstall();
        install = {
          installed: result.installed === true,
          path: result.path ? String(result.path).slice(0, 260) : null,
          source: String(result.source ?? "unknown").slice(0, 40)
        };
        if (!probe.supported) {
          state = "not-running";
          log("detect", "probe unsupported — manual mode (browser environment)");
        } else {
          state = install.installed ? "not-running" : "not-installed";
          log("detect", install.installed ? `install found via ${install.source}` : "no Brawlhalla install found");
        }
        return { ...install, state };
      } catch (error) {
        lastError = String(error.message ?? error).slice(0, 200);
        state = "error";
        log("error", lastError);
        return { ...install, state, error: lastError };
      }
    },

    /** Manual setup confirmation — the only path in manual mode, always available. */
    confirmManualSetup({ path, note = "" }) {
      const cleanedPath = String(path ?? "").trim().slice(0, 260);
      assert(cleanedPath.length >= 4, "a plausible executable path is required for the manual confirmation");
      const confirmation = {
        confirmationId: cleanId("setup"),
        path: cleanedPath,
        note: String(note).slice(0, 300),
        confirmedAt: new Date().toISOString(),
        kind: probe.supported ? "assisted" : "manual"
      };
      setupConfirmations.push(confirmation);
      persist();
      log("setup-confirmed", cleanedPath);
      return confirmation;
    },

    latestSetupConfirmation() {
      return setupConfirmations.length ? { ...setupConfirmations[setupConfirmations.length - 1] } : null;
    },

    /** Validate a discovered/chosen executable path (fail-closed, honest). */
    async validatePath(path) {
      const target = String(path ?? install.path ?? "");
      if (!probe.supported) return { valid: false, reason: createManualProbe().reason };
      try {
        const result = await probe.validatePath(target);
        log("validate", `${target} → ${result.valid ? "valid" : result.reason ?? "invalid"}`);
        return result;
      } catch (error) {
        return { valid: false, reason: String(error.message ?? error).slice(0, 200) };
      }
    },

    /** Launch on EXPLICIT user action only. */
    async launch() {
      assert(state === "not-running" || state === "closed" || state === "error", `launch requires a settled state, got "${state}"`);
      if (!probe.supported) throw new Error(createManualProbe().reason);
      state = "launching";
      launchStartedAtMs = nowMs();
      log("launching", install.path ?? "manual path");
      try {
        const result = await probe.launch(install.path);
        if (result?.launched !== true) throw new Error(result?.reason ?? "the native probe did not confirm the launch");
        state = "running";
        log("running", "process confirmed by the native probe");
        return { state };
      } catch (error) {
        lastError = String(error.message ?? error).slice(0, 200);
        state = "error";
        log("error", lastError);
        throw new Error(lastError);
      }
    },

    /** Poll the process state; transitions running→closed on game exit. */
    async poll() {
      if (!probe.supported) return { state, process: null, reason: "manual mode — FORGE cannot see the OS process from the browser" };
      try {
        const result = await probe.processState();
        const running = result.running === true;
        if (state === "launching" && running) {
          state = "running";
          log("running", "launch confirmed");
        } else if (state === "running" && !running) {
          state = "closed";
          log("closed", "game process no longer detected");
          if (attachedSession) {
            attachedSession = { ...attachedSession, endedKind: "game-closed", endedAt: new Date().toISOString() };
            log("session-interrupted", `session ${attachedSession.sessionId} marked interrupted (game closed) — attempt history stays intact`);
          }
        } else if ((state === "not-running" || state === "not-installed") && running) {
          state = "running";
          log("running", "already-running game detected");
        }
        return { state, process: result };
      } catch (error) {
        lastError = String(error.message ?? error).slice(0, 200);
        log("error", lastError);
        return { state, process: null, error: lastError };
      }
    },

    /** Associate a FORGE training session with the running game. */
    attachSession({ sessionId, lessonId = null, attemptId = null }) {
      assert(state === "running", `sessions attach only while the game is running — current state "${state}" (in manual mode, confirm the setup first; the wizard records your confirmation honestly)`);
      assert(typeof sessionId === "string" && sessionId.length > 0, "sessionId is required");
      attachedSession = {
        sessionId: sessionId.slice(0, 64),
        lessonId: lessonId ? String(lessonId).slice(0, 64) : null,
        attemptId: attemptId ? String(attemptId).slice(0, 64) : null,
        attachedAt: new Date().toISOString(),
        endedKind: null,
        endedAt: null
      };
      log("session-attached", sessionId);
      return { ...attachedSession };
    },

    detachSession({ endedKind = "user-detached" } = {}) {
      assert(attachedSession, "no session is attached");
      const ended = { ...attachedSession, endedKind: String(endedKind).slice(0, 30), endedAt: new Date().toISOString() };
      attachedSession = null;
      log("session-detached", ended.sessionId);
      return ended;
    },

    /** Interrupted-session recovery check (directive acceptance #12). */
    recoveryReport() {
      return {
        hasAttachedSession: attachedSession !== null,
        endedKind: attachedSession?.endedKind ?? null,
        note: "An interrupted session is a marked session, never a corrupted one: attempts already saved keep their evidence; the bridge only adds the interruption record."
      };
    },

    snapshot() {
      return {
        schema: RUNTIME_BRIDGE_SCHEMA,
        state,
        install: { ...install },
        lastError,
        launchStartedAtMs,
        attachedSession: attachedSession ? { ...attachedSession } : null,
        setupConfirmations: setupConfirmations.length,
        latestConfirmation: this.latestSetupConfirmation(),
        eventLog: eventLog.slice(-20),
        capabilityNote: BRIDGE_CAPABILITY_NOTE
      };
    }
  };
}

/**
 * Difficulty triad vocabulary (directive §4) — normalized here so every
 * consumer shares one honest shape. `requested` is what the player picked in
 * FORGE; `confirmed` is what they confirmed in-game; `verified` exists ONLY
 * when a genuinely authoritative evidence source establishes it.
 */
export function normalizeDifficultyTriad({ requestedId, confirmedId = null, verifiedId = null, verifiedSource = null, validIds }) {
  assert(Array.isArray(validIds) && validIds.length > 0, "validIds (the native difficulty catalogue) is required");
  const requested = validIds.includes(requestedId) ? requestedId : null;
  assert(requested, `requestedId must be one of the catalogue ids (${validIds.join(", ")})`);
  const confirmed = confirmedId && validIds.includes(confirmedId) ? confirmedId : null;
  let verified = null;
  if (verifiedId && validIds.includes(verifiedId)) {
    const strongSources = ["native-game-evidence", "recorded-setup-proof"];
    if (verifiedSource && strongSources.includes(verifiedSource)) verified = verifiedId;
  }
  return {
    requestedId: requested,
    confirmedId: confirmed,
    verifiedId: verified,
    verifiedSource: verified ? String(verifiedSource).slice(0, 40) : null,
    displayRule: "UI labels: requested = your FORGE selection; confirmed = what you confirmed in-game; verified = established by a genuine evidence source. Requested is NEVER displayed as applied.",
    honesty: confirmed === null
      ? "No in-game confirmation recorded yet — the interface must show this attempt as REQUESTED ONLY."
      : verified === null
        ? "In-game difficulty confirmed by the player; independent verification would need a genuine evidence source."
        : "Difficulty verified from recorded evidence."
  };
}
