import test from "node:test";
import assert from "node:assert/strict";
import { gradeScenarioOne, scenarioOne } from "../src/coach-engine.js";

test("keeping a hypothesis open scores highest in the authored evidence scenario", () => {
  const result = gradeScenarioOne("bait");
  assert.equal(result.score, 92);
  assert.equal(result.isHeuristic, false);
  assert.match(result.rationale, /without treating it as certainty/i);
});

test("pausing to verify the footage is a careful alternative", () => {
  const result = gradeScenarioOne("reset");
  assert.equal(result.score, 82);
  assert.ok(result.score < gradeScenarioOne("bait").score);
});

test("an unconfirmed pattern remains a hypothesis", () => {
  const result = gradeScenarioOne("call");
  assert.equal(result.score, 58);
  assert.match(result.rationale, /do not prove/i);
});

test("custom input requires text", () => {
  assert.throws(() => gradeScenarioOne("custom", "   "), /Describe your reasoning/);
});

test("custom evidence rubric is explicitly marked heuristic", () => {
  const result = gradeScenarioOne("custom", "I bait at range, observe the dodge, then adapt if they jump.");
  assert.equal(result.isHeuristic, true);
  assert.ok(result.score >= 78);
  assert.match(result.rationale, /keyword-based rubric/i);
});

test("unknown choice falls back to custom and requires text", () => {
  assert.throws(() => gradeScenarioOne("unexpected", ""), /Describe your reasoning/);
});

test("all predefined options have bounded scores", () => {
  for (const key of Object.keys(scenarioOne.choices).filter((key) => key !== "custom")) {
    const result = gradeScenarioOne(key);
    assert.ok(result.score >= 0 && result.score <= 100);
  }
});

test("scenario library contains four distinct evidence problems with bounded grading", async () => {
  const { SCENARIO_LIBRARY } = await import("../src/coach-engine.js");
  assert.equal(SCENARIO_LIBRARY.length, 4);
  assert.equal(new Set(SCENARIO_LIBRARY.map((item) => item.id)).size, 4);
  for (const scenario of SCENARIO_LIBRARY) {
    const result = gradeScenarioOne("bait", "", scenario.id);
    assert.equal(result.scenarioId, scenario.id);
    assert.ok(result.score >= 0 && result.score <= 100);
  }
});

test("input-only scenario does not claim to reconstruct character position", () => {
  const result = gradeScenarioOne("bait", "", "input-is-not-outcome-02");
  assert.equal(result.score, 95);
  assert.match(result.rationale, /world state/);
});
