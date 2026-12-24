import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MOVEMENT_PROGRAMMES,
  createDefaultMovementProgrammeState,
  enrolProgramme,
  completeProgrammeSession,
  getProgrammeProgress,
  loadMovementProgrammeState,
  saveMovementProgrammeState,
  getProgrammeById,
} from "../src/movement-programmes.js";
import { MOVEMENT_CHALLENGES } from "../src/movement-challenges.js";

test("both missing programmes exist and reference real simulator challenges", () => {
  const ids = MOVEMENT_PROGRAMMES.map((programme) => programme.id);
  assert.deepEqual(ids.sort(), ["anti-passive-initiative", "edgeguard-stage-return"].sort());
  const challengeIds = new Set(MOVEMENT_CHALLENGES.map((challenge) => challenge.id));
  for (const programme of MOVEMENT_PROGRAMMES) {
    assert.ok(programme.conceptId, "programme cites its register concept");
    assert.ok(programme.boundary.length > 20, "programme states its boundary");
    for (const sessionDef of programme.sessions) {
      assert.ok(challengeIds.has(sessionDef.challengeId), `session ${sessionDef.id} uses a real challenge`);
      assert.ok(sessionDef.checks.length >= 2, "self-review checkpoints are required");
    }
  }
});

test("enrol resets progress and persists", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  let state = enrolProgramme(createDefaultMovementProgrammeState(), "anti-passive-initiative");
  assert.equal(state.enrolledProgrammeId, "anti-passive-initiative");
  assert.equal(saveMovementProgrammeState(state, storage), true);
  const loaded = loadMovementProgrammeState(storage);
  assert.equal(loaded.enrolledProgrammeId, "anti-passive-initiative");
  store.set("forge.movement-programmes.v1", "bogus");
  assert.deepEqual(loadMovementProgrammeState(storage), createDefaultMovementProgrammeState());
});

test("sessions cannot complete until every self-check is confirmed", () => {
  let state = enrolProgramme(createDefaultMovementProgrammeState(), "edgeguard-stage-return");
  const programme = getProgrammeById("edgeguard-stage-return");
  const [first, second, third] = programme.sessions;

  const blocked = completeProgrammeSession(state, "edgeguard-stage-return", first.id, { [first.checks[0]]: true });
  assert.equal(blocked.error, "Confirm every self-check before marking the session done.");

  const ok = completeProgrammeSession(state, "edgeguard-stage-return", first.id, {
    [first.checks[0]]: true,
    [first.checks[1]]: true,
    note: "Wall route is my default.",
  });
  assert.equal(ok.error, null);
  state = ok.state;
  assert.equal(getProgrammeProgress(state, "edgeguard-stage-return").done, 1);

  const duplicate = completeProgrammeSession(state, "edgeguard-stage-return", first.id, {
    [first.checks[0]]: true,
    [first.checks[1]]: true,
  });
  assert.equal(duplicate.error, "Session already completed.");

  state = completeProgrammeSession(state, "edgeguard-stage-return", second.id, {
    [second.checks[0]]: true,
    [second.checks[1]]: true,
  }).state;
  const final = completeProgrammeSession(state, "edgeguard-stage-return", third.id, {
    [third.checks[0]]: true,
    [third.checks[1]]: true,
  });
  assert.equal(final.state.completedAt !== null, true);
  assert.equal(getProgrammeProgress(final.state, "edgeguard-stage-return").complete, true);
});

test("completing a session without enrolling is rejected", () => {
  const result = completeProgrammeSession(createDefaultMovementProgrammeState(), "anti-passive-initiative", "ap-1", {});
  assert.equal(result.error, "Enrol in the programme first.");
});
