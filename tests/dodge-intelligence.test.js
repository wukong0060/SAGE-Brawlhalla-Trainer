// SAGE FORGE v16.0.0 — Dodge Intelligence core: recognition engine
// (input + frame tiers), measured detector performance on labelled
// synthetic data, and the opponent dodge profile service.

import test from "node:test";
import assert from "node:assert/strict";
import {
  DODGE_CLASSIFICATIONS, DODGE_CONTEXTS, RECOGNITION_EVENT_SCHEMA,
  createRecognitionEvent, correctRecognitionEvent,
  createDodgeRecognitionEngine, attachOpponentRelative,
  createFrameObservation, recognizeDodgeFromFrameSequence,
  upgradeToDirectionalAirDodge, evaluateAgainstLabels,
  createOpponentDodgeProfileService, deriveDodgeContexts, recencyWeight,
  DEFAULT_PROFILE_CONFIG
} from "../src/dodge-intelligence.js";
import { decodeInputState } from "../src/input-fingerprint.js";

/* Dodge flag = 0x0100. Movement: left 0x0004, right 0x0008, jump 0x0010,
   aimUp 0x0001, drop 0x0002. Light 0x0080, heavy 0x0040. */
const F = {
  none: 0x0000,
  dodge: 0x0100,
  left: 0x0004,
  right: 0x0008,
  jump: 0x0010,
  up: 0x0001,
  drop: 0x0002,
  light: 0x0080,
  heavy: 0x0040
};

function dodgeEngine() {
  return createDodgeRecognitionEngine({ sessionId: "sess-test" });
}

function feedSamples(engine, rows) {
  for (const [timestampMs, state] of rows) engine.processInputSample({ timestampMs, state });
  return engine.finalize().events;
}

test("the recognition vocabulary covers every classification the directive requires", () => {
  for (const classification of ["spot-dodge", "directional-air-dodge", "dodge-toward-opponent", "dodge-away-from-opponent", "dodge-up", "dodge-down", "dodge-diagonal", "chase-dodge", "none", "unknown"]) {
    assert.ok(DODGE_CLASSIFICATIONS.includes(classification), `missing ${classification}`);
  }
  for (const context of ["after-light-hit", "after-launcher", "aerial-interaction", "near-boundary", "landing", "after-missed-attack", "defensive-escape"]) {
    assert.ok(DODGE_CONTEXTS.includes(context), `missing context ${context}`);
  }
});

test("event records carry the full directive identity block", () => {
  const event = createRecognitionEvent({
    eventId: "e1", sessionId: "s1", matchId: "m1", timestampMs: 1234,
    classification: "spot-dodge", confidence: 0.7, evidenceTier: "input-derived",
    startMs: 1234, endMs: 1290, frameRefs: ["f-1234"]
  });
  assert.equal(event.schema, RECOGNITION_EVENT_SCHEMA);
  for (const field of ["eventId", "sessionId", "matchId", "timestampMs", "classification", "subject", "startMs", "endMs", "frameRefs", "detectorVersion", "confidence", "verificationState"]) {
    assert.ok(field in event, `event missing ${field}`);
  }
  assert.equal(event.worldRelative, null, "worldRelative unset stays null");
  assert.equal(event.opponentRelative, null, "opponentRelative stays null without evidence");
});

test("a clean spot dodge is recognised: dodge flag with no movement keys", () => {
  const events = feedSamples(dodgeEngine(), [[1000, F.dodge], [1120, F.none]]);
  assert.equal(events.length, 1);
  assert.equal(events[0].classification, "spot-dodge");
  assert.equal(events[0].worldRelative, "stationary");
  assert.equal(events[0].evidenceTier, "input-derived");
  assert.equal(events[0].endMs, 1120);
});

test("a lateral directional dodge keeps its direction; held jump is a hint, not an air proof", () => {
  const events = feedSamples(dodgeEngine(), [[1000, F.dodge | F.right], [1100, F.none]]);
  assert.equal(events[0].classification, "grounded-directional-dodge");
  assert.equal(events[0].worldRelative, "right");
  const air = feedSamples(dodgeEngine(), [[1000, F.dodge | F.left | F.jump], [1100, F.none]]);
  assert.equal(air[0].classification, "grounded-directional-dodge", "held jump alone never promotes to air-dodge");
  assert.equal(air[0].worldRelative, "left");
  assert.equal(air[0].jumpHeldHint, true, "the jump hint is recorded honestly");
});

test("vertical and diagonal dodges classify from the aim/drop keys", () => {
  const up = feedSamples(dodgeEngine(), [[1000, F.dodge | F.up], [1100, F.none]]);
  assert.equal(up[0].classification, "dodge-up");
  const down = feedSamples(dodgeEngine(), [[2000, F.dodge | F.drop], [2100, F.none]]);
  assert.equal(down[0].classification, "dodge-down");
  const diag = feedSamples(dodgeEngine(), [[3000, F.dodge | F.right | F.up], [3100, F.none]]);
  assert.equal(diag[0].classification, "dodge-diagonal");
  assert.equal(diag[0].worldRelative, "up-right");
});

test("both lateral keys and attack overlaps stay ambiguous — the detector never guesses", () => {
  const both = feedSamples(dodgeEngine(), [[1000, F.dodge | F.left | F.right], [1100, F.none]]);
  assert.equal(both[0].classification, "unknown");
  const overlap = feedSamples(dodgeEngine(), [[2000, F.dodge | F.light], [2100, F.none]]);
  assert.equal(overlap[0].classification, "unknown", "dodge+attack inside the ambiguity window is uncertain");
});

test("a directional dodge right after the player's own attack reads as a chase dodge", () => {
  const engine = dodgeEngine();
  engine.processInputSample({ timestampMs: 500, state: F.light });
  engine.processInputSample({ timestampMs: 700, state: F.none });
  engine.processInputSample({ timestampMs: 900, state: F.dodge | F.left });
  engine.processInputSample({ timestampMs: 1000, state: F.none });
  const events = engine.finalize().events;
  assert.equal(events[0].classification, "chase-dodge");
});

test("a stuck dodge flag is closed instead of swallowing the match", () => {
  const engine = dodgeEngine();
  for (let t = 1000; t <= 3000; t += 100) engine.processInputSample({ timestampMs: t, state: F.dodge });
  engine.processInputSample({ timestampMs: 3100, state: F.none });
  engine.processInputSample({ timestampMs: 3200, state: F.dodge | F.right });
  engine.processInputSample({ timestampMs: 3300, state: F.none });
  const events = engine.finalize().events;
  assert.ok(events.length >= 2, `expected the held flag to close and a second dodge to record, got ${events.length}`);
});

test("samples must arrive in order; shrinking clocks are rejected", () => {
  const engine = dodgeEngine();
  engine.processInputSample({ timestampMs: 1000, state: F.none });
  assert.throws(() => engine.processInputSample({ timestampMs: 900, state: F.none }), /non-decreasing/);
});

test("opponent-relative direction only exists with explicit evidence", () => {
  const [event] = feedSamples(dodgeEngine(), [[1000, F.dodge | F.right], [1100, F.none]]);
  assert.equal(event.opponentRelative, null);
  const annotated = attachOpponentRelative(event, "left", { source: "user-annotation" });
  assert.equal(annotated.opponentRelative, "left");
  assert.throws(() => attachOpponentRelative(event, "diagonal-space"), /direction must be one of/);
});

test("corrections reject events with a reason instead of deleting them", () => {
  const [event] = feedSamples(dodgeEngine(), [[1000, F.dodge], [1100, F.none]]);
  assert.throws(() => correctRecognitionEvent(event, "no"), /at least 4 characters/);
  const corrected = correctRecognitionEvent(event, "it was actually a dash input, not a dodge");
  assert.equal(corrected.verificationState, "rejected");
  assert.match(corrected.correctionReason, /dash input/);
});

test("frame-tier detector: a symmetric energy burst reads as a spot dodge", () => {
  const frames = [];
  for (let i = 0; i < 6; i++) {
    const energy = i < 4 ? 0.5 : 0;
    frames.push(createFrameObservation(1000 + i * 33, [energy, energy, energy, energy, energy, energy, energy, energy, energy]));
  }
  const events = recognizeDodgeFromFrameSequence(frames, { sessionId: "sess-frame" });
  assert.equal(events.length, 1);
  assert.equal(events[0].classification, "spot-dodge");
  assert.equal(events[0].evidenceTier, "frame-evidence");
  assert.equal(events[0].startMs, 1000);
  assert.equal(events[0].endMs, 1099);
});

test("frame-tier detector: centroid drift left reads directional; noise stays unclassified", () => {
  const frames = [];
  // Energy migrates from the right columns (early) to the left columns (late).
  const rightHeavy = [0.05, 0.2, 0.6, 0.05, 0.2, 0.6, 0.05, 0.2, 0.6];
  const leftHeavy = [0.6, 0.2, 0.05, 0.6, 0.2, 0.05, 0.6, 0.2, 0.05];
  for (let i = 0; i < 8; i++) {
    const cells = i < 5 ? (i < 2 ? rightHeavy : i < 4 ? leftHeavy : leftHeavy.map((v) => v * 0.3)) : new Array(9).fill(0);
    frames.push(createFrameObservation(2000 + i * 33, cells));
  }
  const events = recognizeDodgeFromFrameSequence(frames, { sessionId: "sess-frame-2" });
  assert.equal(events.length, 1);
  assert.equal(events[0].worldRelative, "left");
  // Sub-threshold noise produces no events at all.
  const quiet = [];
  for (let i = 0; i < 10; i++) quiet.push(createFrameObservation(5000 + i * 33, new Array(9).fill(0.02)));
  assert.equal(recognizeDodgeFromFrameSequence(quiet, { sessionId: "sess-quiet" }).length, 0);
});

test("frame-tier: an ambiguous drifting burst stays unknown with low confidence", () => {
  const frames = [];
  // Diagonal drift with EQUAL x/y magnitude — no dominant axis on purpose.
  const diagonal = [
    [0.5, 0.3, 0.05, 0.3, 0.3, 0.05, 0.05, 0.05, 0.05], // top-left heavy
    [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],      // spread
    [0.05, 0.3, 0.5, 0.05, 0.3, 0.5, 0.05, 0.3, 0.5]    // bottom-right heavy
  ];
  const sequence = [diagonal[0], diagonal[0], diagonal[1], diagonal[2], diagonal[2], diagonal[1]];
  sequence.forEach((cells, i) => frames.push(createFrameObservation(7000 + i * 33, cells)));
  const events = recognizeDodgeFromFrameSequence(frames, { sessionId: "sess-amb" });
  assert.equal(events.length, 1);
  assert.equal(events[0].classification, "unknown");
  assert.ok(events[0].confidence <= 0.3);
});

test("air-dodge upgrades only ride on directional events and only with real sources", () => {
  const [event] = feedSamples(dodgeEngine(), [[1000, F.dodge | F.right], [1100, F.none]]);
  const upgraded = upgradeToDirectionalAirDodge(event, { source: "user-confirmation" });
  assert.equal(upgraded.classification, "directional-air-dodge");
  assert.equal(upgraded.verificationState, "user_confirmed");
  const [spot] = feedSamples(dodgeEngine(), [[2000, F.dodge], [2100, F.none]]);
  assert.throws(() => upgradeToDirectionalAirDodge(spot), /directional dodge event/);
});

test("measured performance on a labelled synthetic set: detection is exact, direction agrees", () => {
  // Build a labelled sequence: spot, right, up, spot, right.
  const labels = [];
  const inputs = [];
  const plan = [
    [1000, F.dodge],
    [5000, F.dodge | F.right],
    [9000, F.dodge | F.up],
    [13000, F.dodge],
    [17000, F.dodge | F.right]
  ];
  const expected = ["spot-dodge", "grounded-directional-dodge", "dodge-up", "spot-dodge", "grounded-directional-dodge"];
  for (const [timestampMs, state] of plan) {
    inputs.push([timestampMs, state], [timestampMs + 100, F.none]);
    labels.push({ timestampMs, classification: expected[labels.length] });
  }
  const events = feedSamples(dodgeEngine(), inputs);
  const score = evaluateAgainstLabels(events, labels, { toleranceMs: 120 });
  assert.equal(score.truePositives, 5);
  assert.equal(score.falsePositives, 0);
  assert.equal(score.falseNegatives, 0);
  assert.equal(score.precision, 1);
  assert.equal(score.recall, 1);
  assert.equal(score.directionAccuracy, 1);
  assert.match(score.basisNote, /never generalised/);
});

test("evaluateAgainstLabels reports misses and false positives honestly", () => {
  const events = [createRecognitionEvent({ eventId: "a", sessionId: "s", timestampMs: 1000, classification: "spot-dodge", confidence: 0.6, evidenceTier: "input-derived" })];
  const labels = [{ timestampMs: 5000, classification: "dodge-up" }];
  const score = evaluateAgainstLabels(events, labels);
  assert.equal(score.truePositives, 0);
  assert.equal(score.falsePositives, 1);
  assert.equal(score.falseNegatives, 1);
  assert.equal(score.precision, 0);
  assert.equal(score.recall, 0);
});

test("context derivation: hit-followed dodges land in the right contexts with evidence", () => {
  const [event] = feedSamples(dodgeEngine(), [[3000, F.dodge | F.left], [3100, F.none]]);
  const timeline = {
    hits: [{ id: "hit-1", timestampMs: 2600, launch: false }, { id: "hit-2", timestampMs: 2900, launch: true }],
    missedAttacks: [{ id: "miss-1", timestampMs: 2850 }],
    boundaryWindows: [{ startMs: 2800, endMs: 3200, side: "left" }]
  };
  const contexts = deriveDodgeContexts(event, timeline);
  const ids = contexts.map((row) => row.context);
  assert.ok(ids.includes("after-light-hit"));
  assert.ok(ids.includes("after-launcher"));
  assert.ok(ids.includes("after-missed-attack"));
  assert.ok(ids.includes("near-boundary"));
  const launcher = contexts.find((row) => row.context === "after-launcher");
  assert.equal(launcher.evidence.incidentId, "hit-2");
  const untagged = deriveDodgeContexts(event, {});
  assert.deepEqual(untagged.map((row) => row.context), ["general"]);
});

test("profile service: recency-weighted shares without discarding history", () => {
  const service = createOpponentDodgeProfileService({ opponentId: "rival" });
  const events = [];
  const make = (eventId, timestampMs, classification, worldRelative) => createRecognitionEvent({ eventId, sessionId: "s", timestampMs, classification, confidence: 0.6, evidenceTier: "input-derived", worldRelative });
  // 4 early left dodges, 6 recent right dodges in the same context.
  for (let i = 0; i < 4; i++) events.push(make(`l${i}`, 1000 + i * 200, "grounded-directional-dodge", "left"));
  for (let i = 0; i < 6; i++) events.push(make(`r${i}`, 60000 + i * 200, "grounded-directional-dodge", "right"));
  for (const event of events) service.ingest(event, { hits: [{ id: "h", timestampMs: event.timestampMs - 200, launch: false }] });
  const profile = service.profile("after-light-hit", 70000);
  assert.equal(profile.sampleCount, 10, "history is kept (10 samples), decayed by weight");
  assert.ok(profile.effectiveSampleSize < profile.sampleCount, "recency weighting shows in the effective sample size");
  assert.equal(profile.reliability, "evidence-backed");
  assert.equal(profile.directionShares["grounded-directional-dodge"].rawCount, 10);
  assert.equal(profile.drift?.changed, true, "drift detects the left→right change");
  assert.ok(profile.drift.recent.classification === "grounded-directional-dodge");
});

test("predictions below the sample floor stay low-confidence and evidence-linked", () => {
  const service = createOpponentDodgeProfileService({});
  const make = (eventId, timestampMs, classification) => createRecognitionEvent({ eventId, sessionId: "s", timestampMs, classification, confidence: 0.6, evidenceTier: "input-derived" });
  service.ingest(make("one", 1000, "spot-dodge"), {});
  service.ingest(make("two", 2000, "spot-dodge"), {});
  const prediction = service.predict("general", 3000);
  assert.equal(prediction.confidence, "low");
  assert.match(prediction.disclaimer, /2 sample\(s\)/);
  assert.equal(prediction.evidence.length, 2, "evidence rows are attached");
  assert.equal(prediction.evidence[0].eventId, "one");
});

test("moderate confidence requires the sample floor AND a majority share", () => {
  const service = createOpponentDodgeProfileService({});
  const make = (eventId, timestampMs, classification) => createRecognitionEvent({ eventId, sessionId: "s", timestampMs, classification, confidence: 0.6, evidenceTier: "input-derived" });
  for (let i = 0; i < DEFAULT_PROFILE_CONFIG.minSamplesForPattern; i++) {
    service.ingest(make(`spot${i}`, 1000 + i * 1000, "spot-dodge"), {});
  }
  const prediction = service.predict("general", 10000);
  assert.equal(prediction.confidence, "moderate");
  assert.match(prediction.disclaimer, /never certainty|choose differently/);
});

test("corrections flow through: rejected events leave the statistics", () => {
  const service = createOpponentDodgeProfileService({});
  const make = (eventId, timestampMs, classification) => createRecognitionEvent({ eventId, sessionId: "s", timestampMs, classification, confidence: 0.6, evidenceTier: "input-derived" });
  for (let i = 0; i < 6; i++) service.ingest(make(`d${i}`, 1000 + i * 1000, "spot-dodge"), {});
  assert.equal(service.profile("general", 9000).sampleCount, 6);
  service.correct("d3", "misdetect: that was a dash, not a dodge");
  const after = service.profile("general", 9000);
  assert.equal(after.sampleCount, 5);
  assert.equal(after.correctionsExcluded, 1);
});

test("unknown events count in the summary and raise the unknown rate", () => {
  const events = feedSamples(dodgeEngine(), [
    [1000, F.dodge], [1100, F.none],
    [2000, F.dodge | F.left | F.right], [2100, F.none]
  ]);
  const summary = dodgeEngine ? events : null;
  assert.equal(events[1].classification, "unknown");
  const engine = dodgeEngine();
  feedSamples(engine, [[1000, F.dodge], [1100, F.none], [2000, F.dodge | F.left | F.right], [2100, F.none]]);
  const s = engine.summary();
  assert.equal(s.totalEvents, 2);
  assert.equal(s.counts["spot-dodge"], 1);
  assert.equal(s.counts.unknown, 1);
  assert.ok(s.unknownRate > 0);
});

test("recency weight halves across the half-life", () => {
  const make = (timestampMs) => createRecognitionEvent({ eventId: "x", sessionId: "s", timestampMs, classification: "spot-dodge", confidence: 0.6, evidenceTier: "input-derived" });
  const now = 1000000;
  const w0 = recencyWeight(make(now), now, DEFAULT_PROFILE_CONFIG.halfLifeMs);
  const wHalf = recencyWeight(make(now - DEFAULT_PROFILE_CONFIG.halfLifeMs), now, DEFAULT_PROFILE_CONFIG.halfLifeMs);
  assert.ok(Math.abs(w0 - 1) < 1e-6);
  assert.ok(Math.abs(wHalf - 0.5) < 0.01);
});

test("decodeInputState agreement: the dodge flag decode the engine uses is the fingerprint decoder", () => {
  const decoded = decodeInputState(F.dodge | F.right | F.jump);
  assert.equal(decoded.dodgeDash, true);
  assert.equal(decoded.moveRight, true);
  assert.equal(decoded.jump, true);
});
