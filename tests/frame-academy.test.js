// Frame Academy (v9.3.0) — sourced glossary, frame-time arithmetic,
// synthetic demo labelling, no-invented-frame-data guard, quiz + retention.
import test from "node:test";
import assert from "node:assert/strict";
import {
  getGlossary, validateGlossaryEntry, framesToMs, msToFrames, frameAdvantage,
  syntheticTimingDemo, SYNTHETIC_DEMO_LABEL, buildQuiz, validateQuizRecord,
  retentionView, REFRESH_PRESETS, FRAME_ACADEMY_PATCH_CONTEXT
} from "../src/frame-academy.js";

test("the glossary ships the documented gaming terms with sources and dates", () => {
  const glossary = getGlossary();
  assert.ok(glossary.terms.length >= 24, `glossary has ${glossary.terms.length} terms`);
  const terms = new Set(glossary.terms.map((entry) => entry.term));
  for (const required of ["Frame", "Startup", "Active frames", "Recovery", "Hitbox", "Hurtbox", "Hitstun", "Hitstop",
    "Knockback", "Force", "True combo", "String", "DI", "Invulnerability", "Cooldown", "Whiff",
    "Neutral", "Spacing", "Elo", "Ping", "Jitter", "Rollback", "Dodge window", "Gravity cancel"]) {
    assert.ok(terms.has(required), `missing glossary term: ${required}`);
  }
  for (const entry of glossary.terms) {
    assert.ok(entry.simple.length >= 10);
    assert.ok(entry.advanced.length >= 10);
    assert.match(entry.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(entry.source.length > 4);
    assert.ok(entry.related.length >= 1);
  }
  assert.match(glossary.note, /no per-move frame data/);
  assert.match(FRAME_ACADEMY_PATCH_CONTEXT, /Patch 11\.02/);
});

test("glossary validation rejects invented per-move frame numbers", () => {
  assert.equal(validateGlossaryEntry({ term: "X", simple: "startup: 7f per the wiki page", advanced: "not allowed by the evidence bar", related: ["x"], source: "s", checked: "2026-11-24" }).ok, false);
  assert.equal(validateGlossaryEntry({ term: "", simple: "enough text here", advanced: "more text here too", related: ["x"], source: "s", checked: "2026-11-24" }).ok, false);
  assert.equal(validateGlossaryEntry({ term: "OK", simple: "enough text here", advanced: "more text here too", related: ["x"], source: "s", checked: "2026-11-24" }).ok, true);
});

test("frame-time conversion is real arithmetic at the stated rates", () => {
  assert.equal(framesToMs(1), 16.667);
  assert.equal(framesToMs(60), 1000);
  assert.equal(framesToMs(1, 120), 8.333);
  assert.equal(msToFrames(16.667), 1);
  assert.equal(msToFrames(1000, 60), 60);
  assert.throws(() => framesToMs(-1), /non-negative/);
  assert.throws(() => msToFrames(5, 0), /positive/);
  assert.deepEqual(REFRESH_PRESETS.map((preset) => preset.fps), [60, 120, 144, 240]);
});

test("frame advantage computes only over user-supplied provenance", () => {
  assert.throws(() => frameAdvantage({ attackerStartup: 7, attackerRecovery: 17 }), /needs provenance/);
  const result = frameAdvantage({ attackerStartup: 7, attackerRecovery: 17, defenderHitstun: 30, provenance: "Training-Mode observation 2026-11-24" });
  assert.equal(result.advantageFrames, 6);
  assert.equal(result.band, "attacker-favoured");
  assert.equal(result.label, "user-supplied data · Forge-computed arithmetic");
  const alternative = frameAdvantage({ attackerRecovery: 20, defenderActionable: 18, provenance: "my notes" });
  assert.equal(alternative.advantageFrames, -2);
  assert.equal(alternative.band, "near-neutral");
  assert.throws(() => frameAdvantage({ provenance: "my notes" }), /supply either/);
});

test("synthetic timing demos are permanently labelled synthetic", () => {
  const demo = syntheticTimingDemo({ attackStartupFrames: 12, dodgeInvulnFrames: 6, dodgeStartupFrames: 1 });
  assert.equal(demo.synthetic, true);
  assert.equal(demo.label, SYNTHETIC_DEMO_LABEL);
  assert.equal(demo.latestSafeDodgeStart, 5);
  assert.match(demo.verdict, /frame 5/);
  assert.match(demo.note, /verify in Training Mode/i);
  const unwinnable = syntheticTimingDemo({ attackStartupFrames: 3, dodgeInvulnFrames: 8 });
  assert.equal(unwinunableGuard(unwinnable), true);
  assert.throws(() => syntheticTimingDemo({ attackStartupFrames: 999 }), /between 0 and 120/);
  assert.throws(() => syntheticTimingDemo({ attackStartupFrames: "x", dodgeInvulnFrames: 6 }), /must be a number/);
});

function unwinunableGuard(demo) {
  return demo.verdict.startsWith("In this synthetic setup the dodge window cannot");
}

test("quizzes generate deterministically from the glossary", () => {
  const first = buildQuiz({ count: 5, seed: 42 });
  const second = buildQuiz({ count: 5, seed: 42 });
  assert.deepEqual(first.questions, second.questions);
  assert.equal(first.questions.length, 5);
  for (const question of first.questions) {
    assert.equal(question.options.length, 4);
    assert.ok(question.options.includes(question.answer));
    assert.ok(question.source.length > 4);
  }
});

test("quiz records validate and retention flags double misses", () => {
  assert.equal(validateQuizRecord({ term: "Frame", correct: "yes", answeredAt: "2026-11-24T10:00:00Z" }).ok, false);
  const base = "2026-11-24T10:0";
  const records = [
    { term: "Hitstun", correct: false, answeredAt: `${base}0:00Z` },
    { term: "Hitstun", correct: false, answeredAt: `${base}1:00Z` },
    { term: "Frame", correct: true, answeredAt: `${base}2:00Z` },
    { term: "Elo", correct: false, answeredAt: `${base}3:00Z` }
  ];
  const view = retentionView(records);
  const hitstun = view.find((row) => row.term === "Hitstun");
  assert.equal(hitstun.needsReview, true);
  assert.equal(hitstun.missStreak, 2);
  const frame = view.find((row) => row.term === "Frame");
  assert.equal(frame.needsReview, false);
  const elo = view.find((row) => row.term === "Elo");
  assert.equal(elo.needsReview, true, "a single early miss with few attempts flags review");
});
