// SAGE FORGE v16.0.0 — the v15 support layer: live coaching limiter/cards,
// the Brawlhalla runtime bridge, the evidence provider, Chosen placement +
// difficulty triad, and the patch compatibility record.

import test from "node:test";
import assert from "node:assert/strict";
import {
  createDodgeCoachLimiter, buildDodgeCoachCard, buildPostMatchDodgeDigest, DODGE_CARD_KINDS
} from "../src/dodge-coaching.js";
import {
  createBrawlhallaRuntimeBridge, createManualProbe, normalizeDifficultyTriad,
  BRIDGE_STATES, BRIDGE_CAPABILITY_NOTE, SETUP_INSTRUCTIONS
} from "../src/brawlhalla-runtime-bridge.js";
import {
  createEvidenceProvider, CLEAN_WIN_EVIDENCE_STATUSES, REPLAY_FORMAT_CAPABILITIES
} from "../src/evidence-provider.js";
import {
  createPlacementLedger, COURSE_STAGES, DEFAULT_STAGE_ID, recommendPlacement, defaultPlacement
} from "../src/chosen-placement.js";
import {
  beginAttempt, completeAttempt, setChosenAvailability, setCourseSettings,
  normalizeCourseState, startJourney, COURSE_STORAGE_KEY
} from "../src/chosen-journey.js";
import {
  patchCompatibilityRecord, currentPatchBaseline, attemptPatchTag, adapterStatus, TRAINING_MODE_ADAPTERS
} from "../src/patch-compatibility.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
}

/* --------------------------- live coaching --------------------------- */

test("the coach limiter enforces interval, per-minute cap, quiet mode and kind cooldown", () => {
  const limiter = createDodgeCoachLimiter({ settings: { minIntervalMs: 1000, maxPerMinute: 2, cooldownByKindMs: 5000 } });
  assert.equal(limiter.admit("habit-repeat", 0).allowed, true);
  assert.equal(limiter.admit("habit-repeat", 100).allowed, false, "min interval");
  assert.equal(limiter.admit("wrong-direction", 1500).allowed, true);
  assert.equal(limiter.admit("unnecessary-dodge", 2000).allowed, false, "per-minute cap");
  assert.equal(limiter.admit("habit-repeat", 6000).allowed, false, "cap still holds inside the minute window");
  assert.equal(limiter.admit("habit-repeat", 61000).allowed, true, "beyond the window AND past the kind cooldown");
  const quiet = createDodgeCoachLimiter({ settings: { quietMode: true } });
  assert.equal(quiet.admit("correction-tip", 0).allowed, false);
  assert.match(quiet.admit("correction-tip", 0).reason, /quiet mode/);
  const disabled = createDodgeCoachLimiter({ settings: { enabled: false } });
  assert.equal(disabled.admit("correction-tip", 0).allowed, false);
  assert.throws(() => limiter.admit("not-a-kind", 0), /card kind/);
});

test("coach cards are short, evidence-linked and schema-stamped", () => {
  const card = buildDodgeCoachCard("predicted-direction", {
    prediction: { prediction: "spot-dodge", share: 0.62, sampleCount: 8, confidence: "moderate", disclaimer: "Evidence-based tendency, not certainty." },
    context: "after a light hit"
  });
  assert.equal(card.schema.startsWith("forge.dodge-coaching"), true);
  assert.match(card.headline, /62% of 8/);
  assert.match(card.line, /never certain|hint only/);
  assert.ok(card.headline.length < 120, "live cards stay short");
  const wrong = buildDodgeCoachCard("wrong-direction", { expected: "left", observed: "right" });
  assert.match(wrong.headline, /right.*left|left.*right/);
  assert.throws(() => buildDodgeCoachCard("predicted-direction", {}), /prediction/);
  assert.equal(DODGE_CARD_KINDS.length >= 7, true);
});

test("the post-match digest picks ONE focus and keeps uncertainty honest", () => {
  const digest = buildPostMatchDodgeDigest({
    sessionId: "m1",
    events: [
      { classification: "spot-dodge", verificationState: "user_confirmed" },
      { classification: "spot-dodge", verificationState: "user_confirmed" },
      { classification: "grounded-directional-dodge", verificationState: "user_confirmed" },
      { classification: "unknown", verificationState: "unverified" }
    ],
    profileSummary: { topHabit: "spot-dodge" }
  });
  assert.equal(digest.primaryImprovementFocus.classification, "spot-dodge");
  assert.equal(digest.uncertainObservations.count, 1);
  assert.match(digest.uncertainObservations.note, /never promotes/);
  assert.equal(digest.reaction.note, "no reaction lab data", "missing labs are stated, not faked");
});

/* --------------------------- runtime bridge --------------------------- */

function fakeProbe({ installed = true, running = false } = {}) {
  let launched = false;
  return {
    supported: true,
    async detectInstall() { return { installed, path: installed ? "C:\\Games\\Brawlhalla\\Brawlhalla.exe" : null, source: "test" }; },
    async validatePath(path) { return { valid: installed && Boolean(path), reason: installed ? null : "not found" }; },
    async launch() { if (!installed) throw new Error("no game"); launched = true; return { launched: true }; },
    async processState() { return { running: launched ? true : running }; },
    _setLaunched: (value) => { launched = value; },
    _launched: () => launched
  };
}

test("bridge lifecycle: detect → launch → running → closed, with session association", async () => {
  const probe = fakeProbe({ installed: true });
  const bridge = createBrawlhallaRuntimeBridge({ probe, storage: memoryStorage() });
  assert.ok(BRIDGE_STATES.includes("not-installed"));
  const detected = await bridge.detect();
  assert.equal(detected.installed, true);
  assert.equal(bridge.state, "not-running");
  await bridge.launch();
  assert.equal(bridge.state, "running");
  const pollRunning = await bridge.poll();
  assert.equal(pollRunning.state, "running");
  const attached = bridge.attachSession({ sessionId: "sess-9", lessonId: "ch12", attemptId: "att-1" });
  assert.equal(attached.sessionId, "sess-9");
  probe._setLaunched(false); // simulate game exit
  const pollClosed = await bridge.poll();
  assert.equal(pollClosed.state, "closed");
  assert.equal(bridge.attachedSession.endedKind, "game-closed", "the session is MARKED interrupted, never corrupted");
  assert.match(bridge.recoveryReport().note, /never a corrupted one/);
});

test("the bridge cannot launch without a settle state and manual mode is honest", async () => {
  const bridge = createBrawlhallaRuntimeBridge({ probe: createManualProbe(), storage: memoryStorage() });
  const detected = await bridge.detect();
  assert.equal(bridge.state, "not-running", "unsupported environments degrade to manual mode");
  assert.match(detected.state, /not-running/);
  await assert.rejects(() => bridge.launch(), /desktop shell/);
  const confirmed = bridge.confirmManualSetup({ path: "C:\\Games\\Brawlhalla\\Brawlhalla.exe", note: "started manually" });
  assert.equal(bridge.latestSetupConfirmation().confirmationId, confirmed.confirmationId);
  const poll = await bridge.poll();
  assert.match(poll.reason, /manual mode/);
  assert.match(bridge.capabilityNote, /cannot pick the bot difficulty/);
});

test("the difficulty triad never presents requested as applied", () => {
  const catalogue = ["pushover", "easy", "medium", "hard", "extreme", "chosen"];
  const triad = normalizeDifficultyTriad({ requestedId: "medium", validIds: catalogue });
  assert.equal(triad.requestedId, "medium");
  assert.equal(triad.confirmedId, null);
  assert.equal(triad.verifiedId, null);
  assert.match(triad.honesty, /REQUESTED ONLY/);
  assert.throws(() => normalizeDifficultyTriad({ requestedId: "impossible", validIds: catalogue }), /catalogue/);
  const confirmed = normalizeDifficultyTriad({ requestedId: "medium", confirmedId: "medium", validIds: catalogue });
  assert.match(confirmed.honesty, /confirmed by the player/);
  const fakeVerified = normalizeDifficultyTriad({ requestedId: "medium", confirmedId: "medium", verifiedId: "medium", verifiedSource: "just-believe-me", validIds: catalogue });
  assert.equal(fakeVerified.verifiedId, null, "verified needs a genuinely strong source");
  const realVerified = normalizeDifficultyTriad({ requestedId: "chosen", confirmedId: "chosen", verifiedId: "chosen", verifiedSource: "recorded-setup-proof", validIds: catalogue });
  assert.equal(realVerified.verifiedId, "chosen");
});

test("the bridge refuses sessions before the game is running", () => {
  const bridge = createBrawlhallaRuntimeBridge({ probe: fakeProbe(), storage: memoryStorage() });
  assert.throws(() => bridge.attachSession({ sessionId: "x" }), /attach only while the game is running/);
  assert.equal(bridge.snapshot().setupConfirmations >= 0, true);
});

/* --------------------------- evidence provider --------------------------- */

test("evidence kinds validate fail-closed and provenance stays immutable", () => {
  const provider = createEvidenceProvider({ storage: memoryStorage() });
  assert.throws(() => provider.register({ kind: "alien-scan", ref: {} }), /kind must be one of/);
  assert.throws(() => provider.register({ kind: "video-import", ref: { fileName: "match.mp4" } }), /explicit consent/);
  const video = provider.register({ kind: "video-import", ref: { fileName: "match.mp4", sizeBytes: 42000000 }, consent: true, provenance: { fileName: "match.mp4", recordedAt: "2026-11-26T10:00:00Z" } });
  assert.equal(video.consent, true);
  const replay = provider.register({ kind: "replay-import", ref: { fileName: "match.replay", formatVersion: 272 } });
  assert.equal(replay.ref.formatVersion, 272);
  assert.throws(() => provider.register({ kind: "replay-import", ref: { fileName: "match.replay", formatVersion: 999 } }), /supported range/);
  const amended = provider.amendEvidence(video.evidenceId, { reason: "renamed after re-upload", patch: { fileName: "match-final.mp4" } });
  assert.equal(amended.original.provenance.fileName, "match.mp4", "the original record is untouched");
  assert.equal(provider.query()[0].amendments.length, 1);
  assert.throws(() => provider.amendEvidence(video.evidenceId, { reason: "no" }), /at least 4 characters/);
});

test("clean-win statuses: unknown hit counts stay incomplete/unverified, never verified", () => {
  const provider = createEvidenceProvider({ storage: memoryStorage() });
  assert.deepEqual(CLEAN_WIN_EVIDENCE_STATUSES, ["verified", "manually_confirmed", "provisional", "unverified", "incomplete"]);
  assert.equal(provider.cleanWinEvidenceStatus({ result: "win", hitCount: 0, hitCountSource: "supported_telemetry" }).status, "verified");
  assert.equal(provider.cleanWinEvidenceStatus({ result: "win", hitCount: 0, hitCountSource: "player_confirmed" }).status, "manually_confirmed");
  assert.equal(provider.cleanWinEvidenceStatus({ result: "win", hitCount: 0, hitCountSource: "video_reviewed_player_confirmed", verificationState: "needs_review" }).status, "provisional");
  assert.equal(provider.cleanWinEvidenceStatus({ result: "win", hitCount: 0, hitCountSource: "unknown" }).status, "unverified");
  assert.equal(provider.cleanWinEvidenceStatus({ result: "win", hitCount: null, hitCountSource: "unknown" }).status, "incomplete");
  assert.equal(provider.cleanWinEvidenceStatus({ result: "loss", hitCount: 0, hitCountSource: "supported_telemetry" }).status, null);
  assert.match(REPLAY_FORMAT_CAPABILITIES.note, /nothing else/);
});

test("evidence links to attempts in the Attempt Desk ref shape", () => {
  const provider = createEvidenceProvider({ storage: memoryStorage() });
  const evidence = provider.register({ kind: "manual-observation", ref: { timestampMs: 42000, note: "opponent dodged left after every light hit" } });
  const link = provider.attachToAttempt(evidence.evidenceId, "att-77");
  assert.equal(link.ref.sourceType, "manual-observation");
  assert.equal(link.ref.consent, false);
  assert.equal(provider.linksForAttempt("att-77").length, 1);
  assert.match(provider.snapshot().opponentIntelligenceBoundary, /never downloads, invents, or injects/);
});

/* --------------------------- chosen placement --------------------------- */

test("the five-stage spine exists with Medium as the default placement", () => {
  assert.equal(DEFAULT_STAGE_ID, "medium-foundation");
  assert.deepEqual(COURSE_STAGES.map((stage) => stage.id), [
    "medium-foundation", "hard-consistency", "extreme-adaptation", "chosen-familiarisation", "chosen-capstone"
  ]);
  assert.deepEqual(COURSE_STAGES.map((stage) => stage.gateId), ["medium", "hard", "extreme", "chosen", "chosen"]);
  assert.match(defaultPlacement().note, /Medium foundation/);
});

test("recommendations read real course activity and land on the right stage", () => {
  assert.match(recommendPlacement(normalizeCourseState({})).reason, /Medium foundation/);
  const started = normalizeCourseState({ startedAt: new Date().toISOString() });
  assert.equal(recommendPlacement(started).stageId, "medium-foundation");
  const state = normalizeCourseState({ startedAt: new Date().toISOString(), exits: [{ gateId: "medium" }, { gateId: "hard" }] });
  assert.equal(recommendPlacement(state).stageId, "extreme-adaptation");
  const almostDone = normalizeCourseState({ startedAt: new Date().toISOString(), exits: [{ gateId: "medium" }, { gateId: "hard" }, { gateId: "extreme" }], settings: { chosenAvailability: "available" } });
  assert.equal(recommendPlacement(almostDone).stageId, "chosen-familiarisation");
  const blocked = normalizeCourseState({ startedAt: new Date().toISOString(), exits: [{ gateId: "medium" }, { gateId: "hard" }, { gateId: "extreme" }], settings: { chosenAvailability: "unavailable" } });
  assert.match(recommendPlacement(blocked).reason, /availability block/);
});

test("the placement ledger selects lower stages without touching course progress", () => {
  const storage = memoryStorage();
  const ledger = createPlacementLedger({ storage });
  let course = normalizeCourseState({ startedAt: new Date().toISOString() });
  course = beginAttempt(course, { id: "att-a", botDifficultyId: "medium" });
  course = completeAttempt(course, course.attempts[0].attemptId, { result: "win", hitCount: 5, hitCountSource: "player_confirmed", now: new Date() });
  const attemptsBefore = course.attempts.length;
  const exitsBefore = course.exits.length;
  ledger.select("medium-foundation", { reason: "easing off after a rough session" });
  assert.equal(ledger.current().stageId, "medium-foundation");
  assert.equal(course.attempts.length, attemptsBefore, "selection never mutates attempts");
  assert.equal(course.exits.length, exitsBefore, "selection never mutates exits");
  assert.equal(ledger.history().length, 1);
  // Reload persistence.
  const reloaded = createPlacementLedger({ storage });
  assert.equal(reloaded.current().stageId, "medium-foundation");
});

test("the triad ledger: requested first, confirmation second, never conflated", () => {
  const ledger = createPlacementLedger({ storage: memoryStorage() });
  const course = beginAttempt(normalizeCourseState({}), { id: "att-t", botDifficultyId: "extreme" });
  const attemptId = course.attempts[0].attemptId;
  assert.throws(() => ledger.confirmInGame(attemptId, "extreme"), /REQUESTED difficulty first/);
  const triad = ledger.recordTriad(attemptId, { requestedId: "extreme" });
  assert.equal(triad.confirmedId, null);
  const confirmed = ledger.confirmInGame(attemptId, "extreme", { note: "set in the Training menu" });
  assert.equal(confirmed.confirmedId, "extreme");
  assert.equal(ledger.triadFor(attemptId).verifiedId, null);
  assert.match(ledger.triadFor(attemptId).displayRule, /NEVER displayed as applied/);
});

test("losing streaks produce support, never locks — attempts stay openable", () => {
  const storage = memoryStorage();
  const ledger = createPlacementLedger({ storage });
  let course = normalizeCourseState({ startedAt: new Date().toISOString() });
  for (let i = 0; i < 5; i++) {
    course = beginAttempt(course, { id: `att-l${i}`, botDifficultyId: "hard" });
    course = completeAttempt(course, course.attempts.at(-1).attemptId, { result: "loss", hitCount: null, hitCountSource: "unknown", now: new Date(Date.now() + i * 1000) });
  }
  const support = ledger.supportCheck(course, "hard");
  assert.equal(support.consecutiveLosses, 5);
  assert.equal(support.action, "support");
  assert.equal(support.locked, false, "there is NO punitive lock");
  assert.ok(support.suggestions.length >= 2);
  // And the gate still accepts a new attempt right after the streak.
  course = beginAttempt(course, { id: "att-after", botDifficultyId: "hard" });
  assert.equal(course.attempts.at(-1).attemptState, "in_progress", "nothing blocked the new attempt");
  const calm = ledger.supportCheck(course, "medium");
  assert.equal(calm.action, "none", "fewer losses than the threshold = no intervention");
});

test("stage consistency stays configurable through the engine's own API", () => {
  const ledger = createPlacementLedger({ storage: memoryStorage() });
  const course = startJourney(normalizeCourseState({ startedAt: new Date().toISOString() }), "hard");
  const updated = ledger.setStageConsistency(course, { targetWins: 2, windowAttempts: 4, custom: true });
  const summary = ledger.stageConsistency(updated);
  assert.equal(summary.targetWins, 2, "consistency requirements are configurable");
  assert.equal(summary.custom, true);
});

test("the course id and storage key are preserved (no second course)", () => {
  assert.equal(COURSE_STORAGE_KEY, "forge.chosen-journey.v1");
  const snapshot = createPlacementLedger({ storage: memoryStorage() }).snapshot();
  assert.equal(snapshot.defaultStage, "medium-foundation");
});

/* --------------------------- patch compatibility --------------------------- */

test("the patch baseline is source-backed and adapters separate shipped from future", () => {
  const baseline = currentPatchBaseline();
  assert.equal(baseline.id, "patch-11-02");
  assert.equal(baseline.releasedAt, "2026-12-08");
  assert.equal(baseline.balanceBaseline, "11.02");
  assert.equal(baseline.checkedAt, "2026-12-24");
  assert.match(baseline.source, /patch-1102-my-hero-academia/, "the baseline carries its source");
  assert.match(baseline.note, /M-E trigger re-arms/);
  const record = patchCompatibilityRecord();
  assert.equal(record.adapters.length, TRAINING_MODE_ADAPTERS.length);
  const active = adapterStatus("training-mode-current");
  assert.equal(active.usable, true);
  const future = adapterStatus("training-mode-future-official-changes");
  assert.equal(future.usable, false, "unshipped features are recorded as unshipped");
  assert.match(future.honestyNote, /not a feature/);
});

test("attempt patch tags: unknown patches stay unknown, never back-filled", () => {
  const tagged = attemptPatchTag({ patchVersion: "Patch 11.02" });
  assert.equal(tagged.matchesBaseline, true);
  assert.match(tagged.comparabilityNote, /reference baseline/);
  const byId = attemptPatchTag({ patchVersion: "patch-11-02" });
  assert.equal(byId.matchesBaseline, true);
  const unknown = attemptPatchTag({});
  assert.equal(unknown.patch, null);
  assert.equal(unknown.displayLabel, "unknown patch");
  assert.match(unknown.comparabilityNote, /no patch recorded/);
  const other = attemptPatchTag({ patchVersion: "Patch 11.00" });
  assert.equal(other.matchesBaseline, false);
  assert.match(other.comparabilityNote, /with care/);
});
