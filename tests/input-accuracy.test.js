// SAGE FORGE v16.0.0 — input accuracy engine, consent gate, privacy report,
// and the misinput decision tree.

import test from "node:test";
import assert from "node:assert/strict";
import {
  createInputAccuracyEngine, normalizePlayerInputProfile, classifyMisinput,
  MISINPUT_CATEGORIES, DIAGNOSIS_CODES, EXPECTATION_STATES, INPUT_ACCURACY_SCHEMA
} from "../src/input-accuracy.js";

const PROFILE = {
  label: "kb-main",
  bindings: {
    dodge: ["space"], jump: ["w"], light: ["j"], heavy: ["k"],
    moveLeft: ["a"], moveRight: ["d"], aimUp: ["r"], drop: ["s"], pickupThrow: ["e"]
  },
  deviceTypes: ["keyboard"]
};

function engine(overrides = {}) {
  return createInputAccuracyEngine({ consent: true, playerInputProfile: PROFILE, sessionId: "inpt-1", ...overrides });
}

test("the engine refuses to exist without explicit consent", () => {
  assert.throws(() => createInputAccuracyEngine({ consent: false, playerInputProfile: PROFILE, sessionId: "x" }), /explicit consent/);
  assert.throws(() => createInputAccuracyEngine({ playerInputProfile: PROFILE, sessionId: "x" }), /explicit consent/);
  assert.throws(() => createInputAccuracyEngine({ consent: true, playerInputProfile: PROFILE, sessionId: "" }), /sessionId/);
});

test("ambiguous bindings are rejected before any session starts", () => {
  assert.throws(() => normalizePlayerInputProfile({
    bindings: { dodge: ["space"], jump: ["space"] }
  }), /bound to both dodge and jump/);
  const clean = normalizePlayerInputProfile(PROFILE);
  assert.equal(clean.bindings.dodge[0], "space");
  assert.ok(clean.deviceTypes.includes("keyboard"));
});

test("collection records only configured controls; everything else is dropped and counted", () => {
  const eng = engine();
  assert.equal(eng.feed({ code: "space", type: "down", timestampMs: 100 }).recorded, true);
  assert.equal(eng.feed({ code: "x", type: "down", timestampMs: 110 }).recorded, false);
  eng.feed({ code: "Q", type: "down", timestampMs: 120 }); // password keystroke simulation — dropped
  eng.feed({ code: "q", type: "up", timestampMs: 130 });
  const report = eng.sessionPrivacyReport();
  assert.equal(report.collectedEvents, 1, "only the bound dodge key is stored");
  assert.equal(report.ignoredOutOfScope, 3, "out-of-scope keys are counted, never stored");
  assert.equal(report.sources.length, 1);
  assert.match(report.storageNote, /never stored/);
});

test("ended sessions refuse further collection", () => {
  const eng = engine();
  eng.endSession();
  assert.equal(eng.collectionEnabled, false);
  assert.throws(() => eng.feed({ code: "space", type: "down", timestampMs: 200 }), /has ended/);
});

test("expectation states stay honest: physical observation is never game confirmation", () => {
  const eng = engine();
  eng.registerExpectation({ timestampMs: 1000, action: "dodge", direction: "left" });
  eng.feed({ code: "space", type: "down", timestampMs: 1020 });
  eng.feed({ code: "space", type: "up", timestampMs: 1080 });
  const rows = eng.matchExpectations();
  assert.equal(rows[0].state, "physically_observed", "state 2");
  assert.equal(rows[0].expectation.state, "physically_observed");
  assert.ok(EXPECTATION_STATES.includes("game_action_unverified"));
  const confirmed = eng.confirmGameAction(rows[0].expectation.expectationId, { recognitionEventId: "dodge-0001" });
  assert.equal(confirmed.state, "game_action_confirmed", "state 3 only via real game evidence");
  assert.throws(() => eng.confirmGameAction(rows[0].expectation.expectationId, { note: "trust me" }), /recognition event id or a capture frame reference/);
});

test("missed inputs classify as input_delivery_error; late presses as execution_error", () => {
  const eng = engine({ timing: { expectedWindowMs: 150, lateGraceMs: 400, earlyGraceMs: 100 } });
  eng.registerExpectation({ timestampMs: 1000, action: "dodge" }); // nothing pressed
  eng.registerExpectation({ timestampMs: 5000, action: "dodge" });
  eng.feed({ code: "space", type: "down", timestampMs: 5480 }); // late but within grace
  const findings = eng.diagnose().findings;
  const missed = findings.find((row) => row.expectationFor ?? row.code === "missed-input");
  assert.ok(missed, "missed-input finding exists");
  assert.equal(missed.category, "input_delivery_error");
  const late = findings.find((row) => row.code === "late-input");
  assert.ok(late, "late-input finding exists");
  assert.equal(late.category, "execution_error");
});

test("wrong direction, spot-vs-directional confusion and conflicting keys are diagnosed", () => {
  const eng = engine();
  // Expected dodge-left, player held right.
  eng.registerExpectation({ timestampMs: 1000, action: "dodge", direction: "left" });
  eng.feed({ code: "d", type: "down", timestampMs: 990 });
  eng.feed({ code: "space", type: "down", timestampMs: 1000 });
  // Expected dodge-right, player held nothing (spot came out).
  eng.registerExpectation({ timestampMs: 3000, action: "dodge", direction: "right" });
  eng.feed({ code: "space", type: "down", timestampMs: 3010 });
  // Expected spot dodge, player held both laterals.
  eng.registerExpectation({ timestampMs: 6000, action: "dodge", direction: null });
  eng.feed({ code: "a", type: "down", timestampMs: 5980 });
  eng.feed({ code: "d", type: "down", timestampMs: 5990 });
  eng.feed({ code: "space", type: "down", timestampMs: 6010 });
  const findings = eng.diagnose({ nowMs: 9000 }).findings;
  const codes = findings.map((row) => row.code);
  assert.ok(codes.includes("wrong-direction"), `got ${codes.join(",")}`);
  assert.ok(codes.includes("spot-vs-directional-confusion"));
  assert.ok(codes.includes("conflicting-directions"));
  for (const finding of findings) {
    assert.ok(MISINPUT_CATEGORIES.includes(finding.category), `${finding.code} has a real category`);
    assert.ok(finding.explanation.length > 20);
    assert.ok(finding.confidence > 0);
  }
});

test("jump/dodge and attack/dodge overlaps stay unverified pending game evidence", () => {
  const eng = engine();
  eng.registerExpectation({ timestampMs: 1000, action: "dodge", direction: "left" });
  eng.feed({ code: "w", type: "down", timestampMs: 995 });
  eng.feed({ code: "a", type: "down", timestampMs: 998 });
  eng.feed({ code: "space", type: "down", timestampMs: 1000 });
  eng.registerExpectation({ timestampMs: 5000, action: "dodge", direction: "left" });
  eng.feed({ code: "j", type: "down", timestampMs: 5010 });
  eng.feed({ code: "space", type: "down", timestampMs: 5020 });
  const findings = eng.diagnose({ nowMs: 8000 }).findings;
  const codes = findings.map((row) => row.code);
  assert.ok(codes.includes("jump-dodge-overlap"));
  assert.ok(codes.includes("attack-dodge-overlap"));
  assert.ok(findings.filter((row) => row.code.includes("overlap")).every((row) => row.category === "unverified"));
});

test("held inputs and rollover symptoms are flagged as delivery errors", () => {
  const eng = engine();
  eng.feed({ code: "space", type: "down", timestampMs: 100 });
  const findings = eng.diagnose({ nowMs: 3000 }).findings;
  assert.ok(findings.some((row) => row.code === "held-input"), "a 2.9s stuck key is flagged");
  eng.feed({ code: "space", type: "up", timestampMs: 3100 });
  // Rollover: three ups with no downs.
  eng.feed({ code: "a", type: "up", timestampMs: 4000 });
  eng.feed({ code: "d", type: "up", timestampMs: 4100 });
  eng.feed({ code: "w", type: "up", timestampMs: 4200 });
  const later = eng.diagnose({ nowMs: 5000 }).findings;
  assert.ok(later.some((row) => row.code === "rollover-issue"), "ups without downs flag rollover");
});

test("deadzone drift flags from controller values under the configured deadzone", () => {
  const eng = createInputAccuracyEngine({
    consent: true, sessionId: "pad-1",
    playerInputProfile: { ...PROFILE, deviceTypes: ["keyboard", "controller"], deadzonePct: 20 }
  });
  for (let i = 0; i < 4; i++) eng.feed({ code: "space", type: "down", timestampMs: 1000 + i * 100, source: "controller", value: 8 });
  const findings = eng.diagnose({ nowMs: 3000 }).findings;
  assert.ok(findings.some((row) => row.code === "deadzone-issue"));
});

test("the diagnosis timeline is bounded and preserves the sequence for replay", () => {
  const eng = engine();
  for (let i = 0; i < 30; i++) eng.feed({ code: i % 2 ? "a" : "d", type: "down", timestampMs: 100 + i * 10 });
  const timeline = eng.exportDiagnosisTimeline({ limit: 10 });
  assert.equal(timeline.rowCount, 10);
  assert.equal(timeline.truncated, true);
  assert.ok(timeline.rows[0].action);
});

test("classifyMisinput walks the five-category decision tree correctly", () => {
  assert.equal(classifyMisinput({}).category, "unverified");
  const decision = classifyMisinput({ intentDeclared: true, physicalObserved: true, gameConfirmed: true, wrongChoiceMade: true });
  assert.equal(decision.category, "decision_error");
  assert.match(decision.explanation, /chose the wrong defensive response/);
  const delivery = classifyMisinput({ intentDeclared: true, physicalObserved: false });
  assert.equal(delivery.category, "input_delivery_error");
  const restriction = classifyMisinput({ intentDeclared: true, physicalObserved: false, cooldownActive: true });
  assert.equal(restriction.category, "game_state_restriction");
  assert.match(restriction.explanation, /dodge unavailable/);
  const execution = classifyMisinput({ intentDeclared: true, physicalObserved: true, gameConfirmed: true });
  assert.equal(execution.category, "execution_error");
  const honestGap = classifyMisinput({ intentDeclared: true, physicalObserved: true, gameConfirmed: false });
  assert.equal(honestGap.category, "unverified", "a keypress alone never proves the game action");
  assert.match(honestGap.explanation, /cannot prove/);
});

test("unintended dash and dodge-unavailable restrictions are diagnosed", () => {
  const eng = engine();
  // Spot dodge intended, right held: the game dashes instead.
  eng.registerExpectation({ timestampMs: 1000, action: "dodge", direction: null });
  eng.feed({ code: "d", type: "down", timestampMs: 995 });
  eng.feed({ code: "space", type: "down", timestampMs: 1000 });
  const findings = eng.diagnose({ nowMs: 4000 }).findings;
  assert.ok(findings.some((row) => row.code === "unintended-dash"), `got ${findings.map((row) => row.code).join(",")}`);
  // Cooldown-locked expectation: the game could not dodge at all.
  const eng2 = engine();
  eng2.registerExpectation({ timestampMs: 2000, action: "dodge", direction: "left" });
  const restricted = eng2.diagnose({ nowMs: 6000, cooldownWindows: [{ startMs: 800, endMs: 3000 }] }).findings;
  const unavailable = restricted.find((row) => row.code === "dodge-unavailable");
  assert.ok(unavailable, "dodge-unavailable fires inside the cooldown window");
  assert.equal(unavailable.category, "game_state_restriction");
  assert.ok(!restricted.some((row) => row.code === "missed-input"), "a restricted miss is not a missed input");
});

test("the diagnosis catalogue and schemas are complete", () => {
  for (const code of ["wrong-direction", "incorrect-diagonal", "unintended-dash", "spot-vs-directional-confusion", "late-input", "early-input", "missed-input", "repeated-input", "conflicting-directions", "held-input", "jump-dodge-overlap", "attack-dodge-overlap", "dodge-unavailable", "rollover-issue", "deadzone-issue", "invalid-binding"]) {
    assert.ok(DIAGNOSIS_CODES.includes(code), `missing ${code}`);
  }
  assert.deepEqual(MISINPUT_CATEGORIES, ["decision_error", "execution_error", "input_delivery_error", "game_state_restriction", "unverified"]);
});
