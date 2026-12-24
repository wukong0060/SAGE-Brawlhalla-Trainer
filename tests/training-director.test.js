import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTrainingDirectorState, acceptFocusRecord, reviewFocusRecord, focusLedgerWarnings,
  createEmptyFocusStore, DIRECTOR_RULES
} from "../src/training-director.js";
import { validateRecommendation } from "../src/contracts.js";

const NOW = new Date("2026-11-07T18:00:00.000Z");
const ADAPTIVE = { planId: "complete-review", title: "Complete evidence review", reason: "Balanced coverage recommendation.", evidenceLabel: "history", source: "practice-history", requiresReplay: false };

function repeatedTendencyStore(supports = 2) {
  const evidence = Array.from({ length: supports }, (_, index) => ({
    id: `ev-${index}`, kind: "support", reportId: `report-${index}`, timestampMs: 30000 + index, note: "same habit again", createdAt: "2026-11-01T10:00:00.000Z"
  }));
  return {
    schema: "forge-match-intelligence", version: 1,
    opponents: [{
      id: "opp-1", label: "Rival A", notes: "", createdAt: "2026-11-01T10:00:00.000Z", updatedAt: "2026-11-05T10:00:00.000Z",
      observations: [{
        id: "tend-1", category: "defence", statement: "Dodge rolls away from centre whenever cornered",
        status: "repeated", evidence, createdAt: "2026-11-01T10:00:00.000Z", updatedAt: "2026-11-05T10:00:00.000Z"
      }]
    }]
  };
}

test("director rules keep their documented priority order", () => {
  assert.deepEqual(DIRECTOR_RULES, ["review-due", "user-override", "legend-gameplan", "repeated-tendency", "training-room", "adaptive-fallback", "cold-start"]);
});

test("cold start: no data yields one honest, evidence-free focus", () => {
  const state = buildTrainingDirectorState({ now: NOW });
  assert.equal(state.rule, "cold-start");
  assert.equal(state.focus.evidence.length, 0);
  assert.equal(state.focus.generalLesson, true);
  assert.equal(state.focus.confidence, "insufficient");
  assert.equal(validateRecommendation(state.focus).ok, true);
});

test("adaptive fallback wraps the rule-based recommender and keeps replay evidence honest", () => {
  const withReplay = buildTrainingDirectorState({ adaptive: { ...ADAPTIVE, source: "replay-snapshot" }, now: NOW });
  assert.equal(withReplay.rule, "adaptive-fallback");
  assert.equal(withReplay.focus.confidence, "medium");
  assert.deepEqual(withReplay.focus.evidence.map((item) => item.id), ["replay-snapshot"]);
  const withoutReplay = buildTrainingDirectorState({ adaptive: ADAPTIVE, now: NOW });
  assert.equal(withoutReplay.focus.evidence.length, 0);
  assert.equal(withoutReplay.focus.generalLesson, true);
  assert.equal(withoutReplay.focus.confidence, "low");
});

test("repeated tendency outranks the adaptive fallback and maps confidence to support count", () => {
  const state = buildTrainingDirectorState({ adaptive: ADAPTIVE, tendencies: repeatedTendencyStore(2), reports: [], now: NOW });
  assert.equal(state.rule, "repeated-tendency");
  assert.equal(state.focus.confidence, "medium");
  assert.equal(state.focus.sampleSize, 2);
  assert.ok(state.focus.evidence.some((item) => item.id === "tend-1"));
  assert.ok(state.warnings.some((warning) => warning.includes("provisional")));
  const strong = buildTrainingDirectorState({ tendencies: repeatedTendencyStore(5), now: NOW });
  assert.equal(strong.focus.confidence, "high");
  assert.equal(strong.warnings.length, 0);
});

test("an unreviewed active focus gates all new advice (review-due)", () => {
  const base = buildTrainingDirectorState({ adaptive: ADAPTIVE, tendencies: repeatedTendencyStore(4), now: NOW });
  const ledger = acceptFocusRecord(createEmptyFocusStore(NOW), base, new Date("2026-11-01T10:00:00.000Z"));
  const gated = buildTrainingDirectorState({ adaptive: ADAPTIVE, tendencies: repeatedTendencyStore(4), focusStore: ledger, now: NOW });
  assert.equal(gated.rule, "review-due");
  assert.ok(gated.focus.focus.statement.startsWith("Report back on the previous focus"));
  // Recent evidence recorded after the proposal also triggers the gate.
  const withFreshReport = buildTrainingDirectorState({
    adaptive: ADAPTIVE, focusStore: ledger, reports: [{ id: "report-new", createdAt: "2026-11-02T10:00:00.000Z" }], now: new Date("2026-11-01T20:00:00.000Z")
  });
  assert.equal(withFreshReport.rule, "review-due");
});

test("reviewing the focus reopens the ladder and records the outcome", () => {
  const base = buildTrainingDirectorState({ adaptive: ADAPTIVE, now: NOW });
  let ledger = acceptFocusRecord(createEmptyFocusStore(NOW), base, new Date("2026-11-01T10:00:00.000Z"));
  ledger = reviewFocusRecord(ledger, { outcome: "worked", note: "drilled recovery mixups" }, new Date("2026-11-03T10:00:00.000Z"));
  assert.equal(ledger.activeFocus, null);
  assert.equal(ledger.history[0].status, "worked");
  const after = buildTrainingDirectorState({ adaptive: ADAPTIVE, focusStore: ledger, now: NOW });
  assert.equal(after.rule, "adaptive-fallback");
});

test("two avoided focuses in a row raise a ledger warning", () => {
  const base = buildTrainingDirectorState({ adaptive: ADAPTIVE, now: NOW });
  let ledger = createEmptyFocusStore(NOW);
  for (const day of ["2026-11-01", "2026-11-03"]) {
    ledger = acceptFocusRecord(ledger, base, new Date(`${day}T10:00:00.000Z`));
    ledger = reviewFocusRecord(ledger, { outcome: "avoided", note: "" }, new Date(`${day}T20:00:00.000Z`));
  }
  assert.ok(focusLedgerWarnings(ledger).length > 0);
});

test("user override produces a source=user recommendation", () => {
  const state = buildTrainingDirectorState({ adaptive: ADAPTIVE, overrideFocus: "Practise dash-jump landings", now: NOW });
  assert.equal(state.rule, "user-override");
  assert.equal(state.focus.source, "user");
  assert.equal(state.focus.generalLesson, true);
});

test("every director output is a valid contract recommendation with exactly one focus", () => {
  const states = [
    buildTrainingDirectorState({ now: NOW }),
    buildTrainingDirectorState({ adaptive: ADAPTIVE, now: NOW }),
    buildTrainingDirectorState({ adaptive: ADAPTIVE, tendencies: repeatedTendencyStore(3), now: NOW })
  ];
  for (const state of states) {
    const validated = validateRecommendation(state.focus);
    assert.equal(validated.ok, true, `${state.rule}: ${validated.errors?.join("; ")}`);
    assert.equal(typeof state.focus.focus.statement, "string");
    assert.ok(state.focus.focus.statement.length > 0);
  }
});

// ---- v13.1.0: training-room rule ----
import { DIRECTOR_RULES as RULES_CHECK } from "../src/training-director.js";
import { TRAINING_ROOM_BOUNDARY_LINE } from "../src/training-room.js";

const ROOM_SUMMARY = {
  sampledFrames: 600,
  spacing: { closePercent: 62, midPercent: 26, farPercent: 12, averageDistance: 90, closestDistance: 34 },
  playerHabits: { attacks: 12, attackHits: 3, dodges: 10, gravityCancels: 0, chaseDodges: 0, ledgeCancels: 2 },
  dummyConfig: { difficulty: "medium", behaviour: "bot-ai", dodgeReaction: "out", attackReaction: "attack" },
  loggedAt: "2026-11-25T10:00:00.000Z"
};

test("the training-room rule exists between repeated-tendency and adaptive-fallback", () => {
  const index = RULES_CHECK.indexOf("training-room");
  assert.ok(index > RULES_CHECK.indexOf("repeated-tendency"), "simulator evidence stays below match evidence");
  assert.ok(index < RULES_CHECK.indexOf("adaptive-fallback"), "simulator evidence outranks the generic fallback");
});

test("a habit-gap summary produces a training-room focus capped at low confidence", () => {
  const state = buildTrainingDirectorState({ trainingRoomSummary: ROOM_SUMMARY, now: new Date("2026-11-25T12:00:00Z") });
  assert.equal(state.rule, "training-room");
  assert.match(state.focus.focus.statement, /Training Room/);
  assert.equal(state.focus.confidence, "low", "simulator evidence never claims more than low confidence");
  assert.match(state.focus.observation, /Forge simulator calibrations/);
  assert.match(state.focus.observation, /not game data/);
  assert.ok(state.rationale.includes("training-room"));
});

test("the training-room rule never outranks a repeated match tendency or an override", () => {
  const tendencies = { opponents: [{ id: "op1", observations: [{ id: "obs1", status: "repeated", statement: "floats above ledge", category: "defence", evidence: [{ kind: "support" }, { kind: "support" }], updatedAt: "2026-11-25T09:00:00.000Z" }] }] };
  const state = buildTrainingDirectorState({ trainingRoomSummary: ROOM_SUMMARY, tendencies, now: new Date("2026-11-25T12:00:00Z") });
  assert.equal(state.rule, "repeated-tendency", "match evidence outranks simulator evidence");
});

test("a malformed training-room summary warns instead of silently vanishing", () => {
  const state = buildTrainingDirectorState({ trainingRoomSummary: { sampledFrames: "many" }, now: new Date("2026-11-25T12:00:00Z") });
  assert.ok(state.warnings.some((warning) => warning.includes("Training Room summary was ignored")));
  assert.notEqual(state.rule, "training-room");
});

test("a quiet session (no signal) does not fire the rule", () => {
  const quiet = { ...ROOM_SUMMARY, spacing: { closePercent: 40, midPercent: 40, farPercent: 20 }, playerHabits: { attacks: 6, attackHits: 2, dodges: 4, gravityCancels: 2, chaseDodges: 3, ledgeCancels: 1 } };
  const state = buildTrainingDirectorState({ trainingRoomSummary: quiet, now: new Date("2026-11-25T12:00:00Z") });
  assert.notEqual(state.rule, "training-room");
});

test("the room boundary line rides with every summary normalization", () => {
  const state = buildTrainingDirectorState({ trainingRoomSummary: ROOM_SUMMARY, now: new Date("2026-11-25T12:00:00Z") });
  assert.equal(state.rule, "training-room");
  assert.ok(TRAINING_ROOM_BOUNDARY_LINE.includes("not extracted game data"));
});
