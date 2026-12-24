import test from "node:test";
import assert from "node:assert/strict";
import { STUDY_PLANS, createStudySessionPayload, getStudyPlan } from "../src/study-room.js";
import { PRACTICE_FOCUSES } from "../src/training-lab.js";

 test("study room provides distinct general-learning practice blueprints", () => {
  assert.equal(STUDY_PLANS.length, 6);
  assert.equal(new Set(STUDY_PLANS.map((plan) => plan.id)).size, STUDY_PLANS.length);
  for (const plan of STUDY_PLANS) {
    assert.ok(plan.title.length > 3);
    assert.ok(plan.objective.length > 15);
    assert.ok(plan.steps.length >= 4);
    assert.ok(plan.reflection.length > 10);
    assert.ok(Number.isInteger(plan.minutes) && plan.minutes >= 1 && plan.minutes <= 180);
    assert.ok(PRACTICE_FOCUSES.includes(plan.focus));
  }
});

test("study plan retrieval returns a defensive copy", () => {
  const plan = getStudyPlan("quick-observation");
  assert.ok(plan);
  plan.steps.pop();
  assert.equal(getStudyPlan("quick-observation").steps.length, 4);
  assert.equal(getStudyPlan("missing-plan"), null);
});

test("completed study plan maps to a valid local practice-session record", () => {
  assert.deepEqual(createStudySessionPayload("stage-space-review", "Clearer at timestamp 2"), {
    focus: "Stage awareness",
    minutes: 10,
    note: "Stage-space review: Clearer at timestamp 2"
  });
  assert.equal(createStudySessionPayload("complete-review", "").note, "Complete post-match review completed");
});

test("study plan session notes are bounded and invalid plan ids fail closed", () => {
  const payload = createStudySessionPayload("quick-observation", "x".repeat(1000));
  assert.ok(payload.note.length <= 300);
  assert.throws(() => createStudySessionPayload("not-a-plan"), /recognised practice blueprint/);
});
