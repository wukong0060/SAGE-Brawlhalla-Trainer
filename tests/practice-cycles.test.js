import test from "node:test";
import assert from "node:assert/strict";
import {
  PRACTICE_CYCLE_TARGET_SESSIONS,
  abandonPracticeCycle,
  comparePracticeCycle,
  createPracticeReplaySnapshot,
  finishPracticeCycle,
  getActivePracticeCycle,
  loadPracticeCycleState,
  logPracticeCycleSession,
  normalizePracticeCycleState,
  savePracticeCycleState,
  startPracticeCycle,
  suggestPracticePlanForSnapshot
} from "../src/practice-cycles.js";

function makeReplay(seed = 1, hasKo = true) {
  const inputs = [];
  let t = 0;
  for (let index = 0; index < 30; index++) {
    t += 80 + ((index + seed) % 5) * 22;
    inputs.push({ timestampMs: t, inputState: (index + seed) % 4 === 0 ? 0x10 : (index + seed) % 3 === 0 ? 0x04 : 0x08 });
  }
  return {
    source: { rawFormatVersion: 271 },
    metadata: { lengthMs: t + 1000 },
    players: [{ entityId: 7, name: "Local participant" }],
    inputs: { "7": inputs },
    deaths: hasKo ? [{ entityId: 7, timestampMs: 900 + seed }] : []
  };
}

const date = (seconds) => new Date(`2026-11-04T00:00:${String(seconds).padStart(2, "0")}.000Z`);

test("replay snapshots contain bounded aggregate evidence and no participant identity or raw inputs", () => {
  const replay = makeReplay();
  const snapshot = createPracticeReplaySnapshot(replay, 7, date(0));
  assert.equal(snapshot.formatVersion, "271");
  assert.equal(snapshot.inputSampleCount, 30);
  assert.equal(snapshot.koEventsAgainstPlayer, 1);
  assert.match(snapshot.fingerprint, /^[a-f0-9]{8}$/);
  assert.equal("entityId" in snapshot, false);
  assert.equal("name" in snapshot, false);
  assert.equal("inputs" in snapshot, false);
});

test("suggested study plan is based on available evidence, not an assumed weakness", () => {
  const withKo = createPracticeReplaySnapshot(makeReplay(), 7, date(0));
  assert.equal(suggestPracticePlanForSnapshot(withKo).planId, "complete-review");
  const noInput = createPracticeReplaySnapshot({ players: [{ entityId: 1 }], inputs: {}, deaths: [], metadata: {} }, 1, date(0));
  assert.equal(suggestPracticePlanForSnapshot(noInput).planId, "quick-observation");
  assert.match(suggestPracticePlanForSnapshot(noInput).reason, /limited decoded input evidence/);
});

test("starts one active cycle with one goal, a plan, baseline rating and replay snapshot", () => {
  const snapshot = createPracticeReplaySnapshot(makeReplay(), 7, date(0));
  const state = startPracticeCycle(undefined, {
    title: "More deliberate replay reviews",
    planId: "complete-review",
    target: "Identify one verifiable cue and one uncertainty in each review.",
    baselineClarity: 2,
    baselineSnapshot: snapshot
  }, date(1));
  assert.equal(getActivePracticeCycle(state).sessions.length, 0);
  assert.equal(getActivePracticeCycle(state).focus, "Balanced review");
  assert.throws(() => startPracticeCycle(state, { planId: "quick-observation", target: "x", baselineClarity: 2, baselineSnapshot: snapshot }, date(2)), /active practice cycle/);
});

test("requires three focused practice sessions before accepting a different follow-up replay", () => {
  const baselineReplay = makeReplay(1);
  const followUpReplay = makeReplay(9);
  const baseline = createPracticeReplaySnapshot(baselineReplay, 7, date(0));
  const followUp = createPracticeReplaySnapshot(followUpReplay, 7, date(10));
  let state = startPracticeCycle(undefined, { planId: "complete-review", target: "Write evidence before interpretation.", baselineClarity: 2, baselineSnapshot: baseline }, date(1));
  const cycleId = state.activeCycleId;
  assert.throws(() => finishPracticeCycle(state, cycleId, { followUpSnapshot: followUp, followUpClarity: 3, outcome: "clearer" }, date(2)), /Log 3 focused sessions/);
  for (let index = 0; index < PRACTICE_CYCLE_TARGET_SESSIONS; index++) {
    state = logPracticeCycleSession(state, cycleId, { minutes: 10, clarity: index + 2, note: `Review ${index + 1}` }, date(3 + index));
  }
  assert.throws(() => finishPracticeCycle(state, cycleId, { followUpSnapshot: baseline, followUpClarity: 3, outcome: "clearer" }, date(7)), /different replay/);
  state = finishPracticeCycle(state, cycleId, { followUpSnapshot: followUp, followUpClarity: 4, outcome: "clearer", reflection: "I can now explain what I observed." }, date(8));
  assert.equal(state.activeCycleId, null);
  assert.equal(state.cycles[0].status, "completed");
  const comparison = comparePracticeCycle(state.cycles[0]);
  assert.equal(comparison.clarityDelta, 2);
  assert.ok(comparison.changes.some((item) => item.label === "Input samples"));
  assert.match(comparison.caveat, /not a skill score/);
});

test("storage round-trips valid cycles and drops malformed or overlong data", () => {
  const snapshot = createPracticeReplaySnapshot(makeReplay(), 7, date(0));
  const state = startPracticeCycle(undefined, { planId: "movement-audit", target: "Compare input data to visible context.", baselineClarity: 3, baselineSnapshot: snapshot }, date(1));
  const store = new Map();
  const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  assert.equal(savePracticeCycleState(state, storage), true);
  assert.equal(loadPracticeCycleState(storage).activeCycleId, state.activeCycleId);
  const malformed = normalizePracticeCycleState({ schemaVersion: 1, cycles: [{ id: "bad", status: "active" }], activeCycleId: "bad" });
  assert.equal(malformed.cycles.length, 0);
});

test("abandoning a cycle releases the single-active-cycle lock", () => {
  const snapshot = createPracticeReplaySnapshot(makeReplay(), 7, date(0));
  let state = startPracticeCycle(undefined, { planId: "quick-observation", target: "Record visible facts.", baselineClarity: 1, baselineSnapshot: snapshot }, date(1));
  state = abandonPracticeCycle(state, state.activeCycleId, date(2));
  assert.equal(state.activeCycleId, null);
  assert.equal(state.cycles[0].status, "abandoned");
});

test("different metadata-only replays can still produce distinct follow-up fingerprints", () => {
  const replayA = { source: { rawFormatVersion: 271 }, metadata: { lengthMs: 10_000 }, players: [{ entityId: 1 }], inputs: {}, deaths: [] };
  const replayB = { source: { rawFormatVersion: 271 }, metadata: { lengthMs: 14_000 }, players: [{ entityId: 1 }], inputs: {}, deaths: [] };
  const a = createPracticeReplaySnapshot(replayA, 1, date(0));
  const b = createPracticeReplaySnapshot(replayB, 1, date(1));
  assert.notEqual(a.fingerprint, b.fingerprint);
});

test("normalization preserves only one active cycle when local data contains duplicates", () => {
  const snapshot = createPracticeReplaySnapshot(makeReplay(), 7, date(0));
  const state = startPracticeCycle(undefined, { planId: "quick-observation", target: "Describe one visible fact.", baselineClarity: 2, baselineSnapshot: snapshot }, date(1));
  const second = { ...state.cycles[0], id: "cycle-second", createdAt: date(2).toISOString() };
  const normalized = normalizePracticeCycleState({ schemaVersion: 1, cycles: [state.cycles[0], second] });
  assert.equal(normalized.cycles.filter((cycle) => cycle.status === "active").length, 1);
  assert.equal(normalized.cycles[1].status, "abandoned");
});
