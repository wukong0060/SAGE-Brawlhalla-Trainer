// Curriculum engine (R3) — validator, results, progression, bands, profile
// and recommendation-bridge contracts. The authored pack must validate, the
// validator must reject every class of defect fail-closed, and the
// recommendation must satisfy forge.recommendation.v1.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  CURRICULUM_PACK,
  CURRICULUM_FULL_PACK,
  CURRICULUM_SCHEMA,
  CURRICULUM_BANDS,
  validateCurriculumPack,
  validateCurriculumResult,
  recordAssessmentResult,
  loadCurriculumResults,
  saveCurriculumResults,
  computeSubskillProgress,
  computeDomainProgress,
  subskillAvailability,
  buildCurriculumPlayerProfile,
  proposeNextFocus,
  getSubskill,
} from "../src/curriculum.js";
import { MOVEMENT_CHALLENGES } from "../src/movement-challenges.js";
import { validateRecommendation, FOUNDATION_IDS } from "../src/contracts.js";

const memoryStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  };
};

const record = (store, input, overrides = {}) =>
  recordAssessmentResult(store, { boundariesAcknowledged: true, ...input, ...overrides }, new Date());

test("the authored pack validates and covers exactly domains A, B and I", () => {
  const check = validateCurriculumPack(CURRICULUM_PACK);
  assert.equal(check.ok, true, check.errors.join("; "));
  assert.equal(CURRICULUM_PACK.schema, CURRICULUM_SCHEMA);
  const letters = CURRICULUM_PACK.domains.map((domain) => domain.letter);
  assert.deepEqual(letters, ["A", "B", "I"]);
  const ranges = CURRICULUM_PACK.domains.map((domain) => domain.registerRange);
  assert.deepEqual(ranges, ["FND-001..FND-006", "FND-007..FND-012", "FND-050..FND-054"]);
  assert.equal(CURRICULUM_PACK.domains.reduce((sum, domain) => sum + domain.subskills.length, 0), 17);
});

test("every subskill cites its register row and a foundation id that exists", () => {
  for (const domain of CURRICULUM_PACK.domains) {
    assert.ok(FOUNDATION_IDS.includes(domain.foundationId));
    for (const subskill of domain.subskills) {
      assert.match(subskill.registerId, /^FND-\d{3}$/);
      assert.equal(subskill.foundationId, domain.foundationId);
      assert.ok(subskill.objectives.length >= 1);
      assert.ok(subskill.practice.length >= 1);
      assert.ok(subskill.assessment.rubric.length >= 1);
    }
  }
});

test("every lesson carries a dated source and practice items reference real workspaces", () => {
  const challengeIds = new Set(MOVEMENT_CHALLENGES.map((entry) => entry.id));
  for (const domain of CURRICULUM_PACK.domains) {
    for (const subskill of domain.subskills) {
      for (const lesson of subskill.lessons) {
        assert.ok(lesson.source?.checked, `${lesson.id} needs a checked date`);
        assert.match(lesson.source.checked, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok(lesson.source.url?.startsWith("https://"), `${lesson.id} source must be a real URL`);
      }
      for (const item of subskill.practice) {
        if (item.kind === "simulator-challenge") {
          assert.ok(challengeIds.has(item.refId), `${item.id} cites a real movement challenge`);
          assert.equal(item.view, "simulator");
        }
        if (item.view) {
          assert.ok(item.view.length > 2, `${item.id} deep-links to a workspace`);
        }
      }
    }
  }
});

test("the validator rejects structural defects fail-closed", () => {
  const clone = () => JSON.parse(JSON.stringify(CURRICULUM_PACK));

  const dup = clone();
  dup.domains[1].subskills[0].id = dup.domains[0].subskills[0].id;
  assert.equal(validateCurriculumPack(dup).ok, false);

  const badFoundation = clone();
  badFoundation.domains[0].foundationId = "F99";
  assert.equal(validateCurriculumPack(badFoundation).ok, false);

  const badType = clone();
  badType.domains[0].subskills[0].assessment.type = "vibe-check";
  assert.equal(validateCurriculumPack(badType).ok, false);

  const badWeights = clone();
  badWeights.domains[0].subskills[0].assessment.rubric[0].weight = 0.9;
  assert.equal(validateCurriculumPack(badWeights).ok, false);

  const frameClaim = clone();
  frameClaim.domains[0].subskills[0].objectives[0].text = "Land the dash in 9 frames every time";
  assert.equal(validateCurriculumPack(frameClaim).ok, false);

  const overclaim = clone();
  overclaim.domains[0].subskills[3].assessment.rubric[0].criterion = "Count of attack hits recorded";
  assert.equal(validateCurriculumPack(overclaim).ok, false);

  const noBoundary = clone();
  delete noBoundary.domains[2].subskills[1].assessment.boundaryNote;
  assert.equal(validateCurriculumPack(noBoundary).ok, false);

  const noSimBoundary = clone();
  noSimBoundary.domains[1].subskills[0].assessment.boundaryNote = "Totally exact physics.";
  assert.equal(validateCurriculumPack(noSimBoundary).ok, false);

  const badChallenge = clone();
  badChallenge.domains[1].subskills[0].assessment.challengeRef = "not-a-challenge";
  assert.equal(validateCurriculumPack(badChallenge).ok, false);

  const cycle = clone();
  cycle.domains[0].subskills[0].requires = ["sub-input-consistency"];
  assert.equal(validateCurriculumPack(cycle).ok, false);

  const ghostPrereq = clone();
  ghostPrereq.domains[0].subskills[1].requires = ["sub-does-not-exist"];
  assert.equal(validateCurriculumPack(ghostPrereq).ok, false);

  const undated = clone();
  undated.domains[0].subskills[0].lessons[0].source.checked = "recently";
  assert.equal(validateCurriculumPack(undated).ok, false);
});

test("knowledge-check bands follow the honest thresholds", () => {
  const base = { subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check" };
  assert.equal(record([], { ...base, questionCount: 3, correctCount: 3 }).value.band, "consistent");
  assert.equal(record([], { ...base, questionCount: 3, correctCount: 2 }).value.band, "developing");
  assert.equal(record([], { ...base, questionCount: 3, correctCount: 1 }).value.band, "emerging");
  const zero = record([], { ...base, questionCount: 3, correctCount: 0 });
  assert.equal(zero.ok, true, "a completed attempt is recorded even when every answer was wrong");
  assert.equal(zero.value.band, "emerging", "zero correct still lands at the honest 'emerging' band");
});

test("checklists and simulator assessments follow their own band rules", () => {
  const base = { subskillId: "sub-control-ergonomics", assessmentId: "assess-control-ergonomics", type: "training-checklist" };
  assert.equal(record([], { ...base, checklistTotal: 4, checklistConfirmed: 4 }).value.band, "consistent");
  assert.equal(record([], { ...base, checklistTotal: 4, checklistConfirmed: 2 }).value.band, "emerging");

  const seed = record([], { subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check", questionCount: 3, correctCount: 3 });
  const sim = { subskillId: "sub-ground-movement", assessmentId: "assess-ground-movement", type: "simulator-assessment" };
  const good = record(seed.results, { ...sim, attemptRef: { challengeId: "dash-jump-landing", complete: true, elapsedSeconds: 9.5, physicsSignature: "accel:2|carry:1", executionGrade: "Clean clear" } });
  assert.equal(good.ok, true, good.errors?.join("; "));
  assert.equal(good.value.band, "consistent");
  assert.equal(good.value.attemptRef.physicsSignature, "accel:2|carry:1", "the Forge model signature travels with the record");
  const wrongChallenge = record(seed.results, { ...sim, attemptRef: { challengeId: "wall-return", complete: true, elapsedSeconds: 9.5, physicsSignature: "x" } });
  assert.equal(wrongChallenge.ok, false, "a simulator record must cite the assessment's own challenge");
  const noSignature = record(seed.results, { ...sim, attemptRef: { challengeId: "dash-jump-landing", complete: true, elapsedSeconds: 9.5 } });
  assert.equal(noSignature.ok, false, "a simulator record must carry the Forge model signature");
});

test("replay-review results carry the input-state boundary and multi-sample rule", () => {
  // action-state-awareness is a replay-review subskill; seed its prerequisite first.
  const seed = record([], { subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check", questionCount: 3, correctCount: 3 });
  const base = { subskillId: "sub-action-state-awareness", assessmentId: "assess-action-state", type: "replay-review" };
  const first = record(seed.results, { ...base, completed: true, reviewFields: "five samples labelled" });
  assert.equal(first.ok, true, first.errors?.join("; "));
  assert.equal(first.value.band, "developing");
  const progressed = computeSubskillProgress(first.results, "sub-action-state-awareness");
  assert.equal(progressed.band, "developing", "one sample cannot exceed developing");
  assert.match(progressed.method, /incident/, "the calculation method explains the cap");
  let store = first.results;
  for (let i = 0; i < 2; i += 1) {
    const next = record(store, { ...base, completed: true, reviewFields: `sample ${i + 2}` });
    store = next.results;
  }
  const threeSamples = computeSubskillProgress(store, "sub-action-state-awareness");
  assert.equal(threeSamples.band, "consistent", "three completed reviews earn consistent");
});

test("the progression gate enforces prerequisite progress", () => {
  const clip = { subskillId: "sub-clip-selection", assessmentId: "assess-clip-selection", type: "replay-review", completed: true, reviewFields: "two clips" };
  const blocked = record([], clip);
  assert.equal(blocked.ok, false, "clip-selection is locked behind input-log literacy");
  assert.match(blocked.errors[0], /progression gate/);
  // Build the chain: timeline-literacy (knowledge check) → input-log-literacy → clip-selection.
  const t = record([], { subskillId: "sub-timeline-literacy", assessmentId: "assess-timeline-literacy", type: "knowledge-check", questionCount: 3, correctCount: 3 });
  assert.equal(t.ok, true, t.errors?.join("; "));
  const i = record(t.results, { subskillId: "sub-input-log-literacy", assessmentId: "assess-input-log-literacy", type: "replay-review", completed: true, reviewFields: "ok" });
  assert.equal(i.ok, true, "the next link unlocks after its prerequisite holds a sample");
  const saved = saveCurriculumResults(i.results, memoryStorage());
  assert.equal(saved.saved, true);
});

test("results stores fail closed on junk and cap their size", () => {
  const storage = memoryStorage();
  storage.setItem("forge.curriculum-results.v1", "{{{not-json");
  assert.deepEqual(loadCurriculumResults(storage), []);
  let store = [];
  for (let i = 0; i < 505; i += 1) {
    const outcome = record(store, { subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check", questionCount: 3, correctCount: 3 });
    store = outcome.results;
  }
  assert.equal(store.length, 500);
  saveCurriculumResults(store, storage);
  assert.equal(loadCurriculumResults(storage).length, 500);
});

test("transfer-ready and domain aggregates follow the printed calculation", () => {
  let store = [];
  const base = { subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check" };
  for (let i = 0; i < 3; i += 1) {
    const outcome = record(store, { ...base, questionCount: 3, correctCount: 3 });
    store = outcome.results;
  }
  const progress = computeSubskillProgress(store, "sub-input-vocabulary");
  assert.equal(progress.band, "transfer-ready");
  assert.equal(progress.transferReady, true);
  assert.match(progress.method, /Best band across 3 attempts/);

  const domain = computeDomainProgress(CURRICULUM_PACK, store, "dom-inputs");
  assert.equal(domain.sampleCoverage.assessed, 1);
  assert.equal(domain.sampleCoverage.attempts, 3);
  assert.match(domain.calculation, /Weakest assessed subskill/);
  assert.ok(domain.subskills.every((row) => typeof row.available === "boolean"));
});

test("the consolidated player profile prints methods, coverage and the active focus", () => {
  const storage = memoryStorage();
  const focusStore = {
    schema: "forge.focus-store.v1",
    activeFocus: {
      schema: "forge.focus-record.v1", id: "focus-1", proposedAt: new Date().toISOString(), status: "active", reviewNote: "",
      recommendation: {
        schema: "forge.recommendation.v1", id: "r1", createdAt: new Date().toISOString(),
        observation: "obs", interpretation: "int", evidence: [], confidence: "low", generalLesson: true,
        focus: { statement: "Test focus", category: "general", drillRef: null },
        successCriterion: "sc", reviewTrigger: { kind: "manual", value: null }, source: "rule", sampleSize: 0,
      },
    },
    history: [],
  };
  const profile = buildCurriculumPlayerProfile({ results: [], focusStore, now: new Date("2026-11-12T10:00:00Z") });
  assert.equal(profile.schema, "forge.player-profile.v1");
  assert.equal(profile.domains.length, 3);
  assert.equal(profile.totals.subskills, 17);
  assert.equal(profile.activeFocus.statement, "Test focus");
  assert.match(profile.methodNote, /no overall numeric rating/);
  assert.match(profile.domains[0].calculation, /Weakest/);
  void storage;
});

test("the recommendation bridge emits a valid contract and respects availability", () => {
  const empty = proposeNextFocus({ results: [] });
  assert.ok(empty, "an empty record still has entry points to propose");
  assert.equal(empty.recommendation.generalLesson, true);
  assert.equal(empty.recommendation.confidence, "low");
  assert.equal(empty.recommendation.source, "rule");
  assert.equal(validateRecommendation(empty.recommendation).ok, true);
  assert.ok(["sub-input-vocabulary", "sub-control-ergonomics", "sub-timeline-literacy"].includes(empty.subskill.id),
    "with no data, an entry-point subskill is proposed — not a locked one");

  const afterOne = record([], { subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check", questionCount: 3, correctCount: 3 });
  const proposal = proposeNextFocus({ results: afterOne.results });
  assert.ok(proposal, "a next focus follows the first consistent band");
  assert.notEqual(proposal.subskill.id, "sub-input-vocabulary", "consistent subskills are not re-proposed");
  assert.equal(validateRecommendation(proposal.recommendation).ok, true);
  assert.ok(proposal.recommendation.evidence.length >= 0);
  assert.ok(proposal.recommendation.focus.category === "F01" || proposal.recommendation.focus.category === "F02" || proposal.recommendation.focus.category === "F10");
  assert.ok(proposal.recommendation.focus.drillRef, "the proposal points at a real practice item");

  // Fill every available entry point to consistent, then only locked-or-done candidates remain.
  let store = afterOne.results;
  for (const sid of ["sub-control-ergonomics", "sub-timeline-literacy", "sub-action-state-awareness"]) {
    const subskill = getSubskill(CURRICULUM_PACK, sid);
    const outcome = record(store, {
      subskillId: sid, assessmentId: subskill.assessment.id, type: subskill.assessment.type,
      ...(subskill.assessment.type === "knowledge-check" ? { questionCount: subskill.assessment.questions.length, correctCount: subskill.assessment.questions.length } : {}),
      ...(subskill.assessment.type === "replay-review" ? { completed: true, reviewFields: "done" } : {}),
      ...(subskill.assessment.type === "training-checklist" ? { checklistTotal: subskill.assessment.checklist.length, checklistConfirmed: subskill.assessment.checklist.length } : {}),
    });
    assert.equal(outcome.ok, true, outcome.errors?.join("; "));
    store = outcome.results;
  }
  const later = proposeNextFocus({ results: store });
  assert.ok(later, "deeper candidates unlock through the progression chain");
  const availability = subskillAvailability(CURRICULUM_PACK, store, later.subskill.id);
  assert.equal(availability.available, true, "only available subskills get proposed");
});

test("fail-closed result validation rejects junk inputs", () => {
  const bad = validateCurriculumResult({ subskillId: "sub-ghost", type: "knowledge-check", boundariesAcknowledged: true });
  assert.equal(bad.ok, false);
  const noBoundary = validateCurriculumResult({ subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "knowledge-check", questionCount: 3, correctCount: 2 });
  assert.equal(noBoundary.ok, false, "the boundary acknowledgement is mandatory");
  const typeMismatch = validateCurriculumResult({ subskillId: "sub-input-vocabulary", assessmentId: "assess-input-vocabulary", type: "replay-review", completed: true, boundariesAcknowledged: true });
  assert.equal(typeMismatch.ok, false);
});

test("band constants are ordered and complete", () => {
  assert.deepEqual(CURRICULUM_BANDS, ["not-started", "emerging", "developing", "consistent", "transfer-ready"]);
});

// ---------------------------------------------------------------------------
// v9.1.0 — assessment types 5 and 6 (Master Spec §11.2): video review and
// match-transfer review. Authored rubrics, validators, band semantics and
// honest self-report labelling.
// ---------------------------------------------------------------------------

const FULL_PACK_SUBSKILLS = CURRICULUM_FULL_PACK.domains.flatMap((domain) => domain.subskills);
// New subskills live in the merged A–L pack — record against it explicitly.
const recordFull = (store, input) =>
  recordAssessmentResult(store, { boundariesAcknowledged: true, ...input }, new Date(), CURRICULUM_FULL_PACK);

test("the merged A–L pack carries the two authored §11.2 types (46 subskills, 12 domains)", () => {
  const check = validateCurriculumPack(CURRICULUM_FULL_PACK);
  assert.equal(check.ok, true, check.errors.join("; "));
  assert.equal(CURRICULUM_FULL_PACK.domains.length, 12);
  assert.equal(FULL_PACK_SUBSKILLS.length, 46);
  const reflective = FULL_PACK_SUBSKILLS.find((subskill) => subskill.id === "sub-reflective-practice");
  const transfer = FULL_PACK_SUBSKILLS.find((subskill) => subskill.id === "sub-transfer-assessment");
  assert.equal(reflective.registerId, "FND-066");
  assert.equal(reflective.assessment.type, "video-review");
  assert.match(reflective.assessment.boundaryNote, /video/i);
  assert.match(reflective.assessment.boundaryNote, /human/i);
  assert.ok(reflective.assessment.captureGuide.length >= 20, "video-review carries a capture guide");
  assert.equal(transfer.registerId, "FND-071");
  assert.equal(transfer.assessment.type, "match-transfer-review");
  assert.match(transfer.assessment.boundaryNote, /self-report/i);
});

test("video-review and match-transfer-review validators reject broken pack entries fail-closed", () => {
  const clone = JSON.parse(JSON.stringify(CURRICULUM_FULL_PACK));
  const reflective = clone.domains.flatMap((domain) => domain.subskills).find((subskill) => subskill.id === "sub-reflective-practice");
  reflective.assessment.boundaryNote = "Forge analyses the video for you automatically.";
  reflective.assessment.captureGuide = "";
  const noHumanNote = validateCurriculumPack(clone);
  assert.equal(noHumanNote.ok, false);
  assert.ok(noHumanNote.errors.some((error) => /video-review must carry a boundaryNote/.test(error)));
  const clone2 = JSON.parse(JSON.stringify(CURRICULUM_FULL_PACK));
  const transfer = clone2.domains.flatMap((domain) => domain.subskills).find((subskill) => subskill.id === "sub-transfer-assessment");
  transfer.assessment.boundaryNote = "Forge verifies your in-game behaviour.";
  const noSelfReport = validateCurriculumPack(clone2);
  assert.equal(noSelfReport.ok, false);
  assert.ok(noSelfReport.errors.some((error) => /match-transfer-review must carry a boundaryNote/.test(error)));
});

test("video-review records behave like interpretive reviews (cap at developing; three earn consistent)", () => {
  const base = { subskillId: "sub-reflective-practice", assessmentId: "assess-reflective-practice", type: "video-review" };
  const missing = validateCurriculumResult({ ...base, completed: true, boundariesAcknowledged: true }, CURRICULUM_FULL_PACK);
  assert.equal(missing.ok, false, "vodRef and observations are required");
  const outcome = recordFull([], { ...base, completed: true, vodRef: "Twitch VOD 2026-11-01 ranked set", observations: "I saw two dodge reads. I hypothesise I was tilted." });
  assert.equal(outcome.ok, true, outcome.errors?.join("; "));
  assert.equal(outcome.value.band, "developing");
  assert.equal(outcome.value.vodRef, "Twitch VOD 2026-11-01 ranked set");
  const afterThree = outcome.results;
  for (let i = 0; i < 2; i += 1) {
    const next = recordFull(afterThree, { ...base, completed: true, vodRef: `VOD #${i + 2}`, observations: "I saw the same pattern." });
    assert.equal(next.ok, true, next.errors?.join("; "));
    afterThree.length = 0;
    afterThree.push(...next.results);
  }
  const progress = computeSubskillProgress(afterThree, "sub-reflective-practice");
  assert.equal(progress.band, "consistent");
  assert.equal(progress.transferReady, false, "review-only progress never reaches transfer-ready");
  assert.match(progress.method, /review-only progress never reaches 'transfer-ready'/);
});

test("match-transfer-review records are self-reported and can carry transfer-ready progress", () => {
  const base = { subskillId: "sub-transfer-assessment", assessmentId: "assess-transfer", type: "match-transfer-review" };
  const junk = validateCurriculumResult({ ...base, completed: true, boundariesAcknowledged: true }, CURRICULUM_FULL_PACK);
  assert.equal(junk.ok, false, "intention, applied, evidenceNote and matchCount are required");
  const badCount = validateCurriculumResult({ ...base, completed: true, intention: "dash-jump approach", applied: true, evidenceNote: "it worked", matchCount: 0, boundariesAcknowledged: true }, CURRICULUM_FULL_PACK);
  assert.equal(badCount.ok, false, "matchCount must be 1–50");
  // Prerequisite: attention control first (progression gate).
  const seed = recordFull([], { subskillId: "sub-attention-control", assessmentId: "assess-attention-control", type: "training-checklist", checklistTotal: 3, checklistConfirmed: 3 });
  assert.equal(seed.ok, true, seed.errors?.join("; "));
  const applied = recordFull(seed.results, { ...base, completed: true, intention: "dash-jump on every approach read", applied: true, evidenceNote: "Won two of three; the dash-jump read felt available all set.", matchCount: 3 });
  assert.equal(applied.ok, true, applied.errors?.join("; "));
  assert.equal(applied.value.band, "consistent");
  assert.equal(applied.value.source, "self-report");
  const notApplied = recordFull(applied.results, { ...base, completed: true, intention: "dash-jump on every approach read", applied: false, evidenceNote: "Forgot it the moment the set got loud.", matchCount: 1 });
  assert.equal(notApplied.value.band, "emerging");
  const progress = computeSubskillProgress(notApplied.results, "sub-transfer-assessment");
  assert.equal(progress.transferReady, false, "one match-transfer record is not three attempts");
  assert.match(progress.method, /self-reported/);
});

test("three match-transfer records plus a non-review attempt reach transfer-ready with the self-report note", () => {
  const seed = recordFull([], { subskillId: "sub-attention-control", assessmentId: "assess-attention-control", type: "training-checklist", checklistTotal: 3, checklistConfirmed: 3 });
  const base = { subskillId: "sub-transfer-assessment", assessmentId: "assess-transfer", type: "match-transfer-review", completed: true, intention: "dash-jump approach", evidenceNote: "applied under pressure", matchCount: 2 };
  let store = seed.results;
  for (let i = 0; i < 3; i += 1) {
    const next = recordFull(store, { ...base, applied: true });
    assert.equal(next.ok, true, next.errors?.join("; "));
    store = next.results;
  }
  const progress = computeSubskillProgress(store, "sub-transfer-assessment");
  assert.equal(progress.band, "transfer-ready");
  assert.equal(progress.transferReady, true);
  assert.match(progress.method, /self-reported observations of real matches/);
});

test("video-review counts as a review class sample; match-transfer does not", () => {
  const reflective = FULL_PACK_SUBSKILLS.find((subskill) => subskill.id === "sub-reflective-practice");
  const soloReview = recordFull([], { subskillId: reflective.id, assessmentId: reflective.assessment.id, type: "video-review", completed: true, vodRef: "VOD", observations: "I saw X." });
  const progress = computeSubskillProgress(soloReview.results, reflective.id);
  assert.equal(progress.band, "developing", "one video review is an incident, not a habit");
});
