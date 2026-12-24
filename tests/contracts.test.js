import test from "node:test";
import assert from "node:assert/strict";
import {
  CONTRACTS_VERSION, validateEvidenceRef, validateRecommendation, validateFocusRecord, validateFocusStore
} from "../src/contracts.js";

const VALID_RECOMMENDATION = {
  schema: "forge.recommendation.v1",
  id: "rec-test-1",
  createdAt: "2026-11-07T10:00:00.000Z",
  observation: "Three of four match notes describe losing the second stock to edge-guards.",
  interpretation: "A possible repeated edge-guard vulnerability, pending more evidence.",
  evidence: [{ id: "report-1", kind: "note", label: "Match note", timestampMs: 42000 }],
  confidence: "medium",
  generalLesson: false,
  focus: { statement: "Practise recovery mixups off the blast zone.", category: "F02", drillRef: null },
  successCriterion: "Fewer second-stock edge-guard losses across the next four matches.",
  reviewTrigger: { kind: "next-sessions", value: 2 },
  source: "rule",
  sampleSize: 3
};

test("contract version constant is stable", () => {
  assert.equal(CONTRACTS_VERSION, "forge.contracts.v1");
});

test("a well-formed recommendation validates and normalises", () => {
  const result = validateRecommendation(VALID_RECOMMENDATION);
  assert.equal(result.ok, true, result.errors?.join("; "));
  assert.equal(result.value.evidence[0].timestampMs, 42000);
  assert.equal(result.value.focus.category, "F02");
});

test("the one-focus rule is structural: a focus list cannot validate", () => {
  const result = validateRecommendation({ ...VALID_RECOMMENDATION, focus: [VALID_RECOMMENDATION.focus, VALID_RECOMMENDATION.focus] });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("single object")));
});

test("recommendations without evidence must be explicit general lessons", () => {
  const missingLesson = validateRecommendation({ ...VALID_RECOMMENDATION, evidence: [] });
  assert.equal(missingLesson.ok, false);
  const ok = validateRecommendation({ ...VALID_RECOMMENDATION, evidence: [], generalLesson: true, confidence: "insufficient" });
  assert.equal(ok.ok, true, ok.errors?.join("; "));
  assert.equal(ok.value.generalLesson, true);
});

test("insufficient confidence cannot cite evidence", () => {
  const result = validateRecommendation({ ...VALID_RECOMMENDATION, confidence: "insufficient" });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("insufficient")));
});

test("invented or malformed evidence entries fail closed", () => {
  const badKind = validateEvidenceRef({ id: "x1", kind: "vibes" });
  assert.equal(badKind.ok, false);
  const badTime = validateEvidenceRef({ id: "x1", kind: "note", timestampMs: -5 });
  assert.equal(badTime.ok, false);
  const good = validateEvidenceRef({ id: "x1", kind: "simulator", label: "Arena run", timestampMs: 12500 });
  assert.equal(good.ok, true);
  assert.equal(good.value.timestampMs, 12500);
});

test("focus records enforce the lifecycle state machine", () => {
  const active = validateFocusRecord({
    schema: "forge.focus-record.v1", id: "focus-1", proposedAt: "2026-11-07T10:00:00.000Z",
    recommendation: VALID_RECOMMENDATION, status: "active", reviewNote: ""
  });
  assert.equal(active.ok, true, active.errors?.join("; "));
  const terminalWithoutReview = validateFocusRecord({ ...active.value, status: "worked", reviewedAt: null });
  assert.equal(terminalWithoutReview.ok, false);
  const reviewed = validateFocusRecord({ ...active.value, status: "worked", reviewedAt: "2026-11-08T10:00:00.000Z", reviewNote: "did the reps" });
  assert.equal(reviewed.ok, true);
  const proposedWithReview = validateFocusRecord({ ...active.value, status: "proposed", reviewedAt: "2026-11-08T10:00:00.000Z" });
  assert.equal(proposedWithReview.ok, false);
});

test("focus stores reject active records with terminal statuses", () => {
  const bad = validateFocusStore({
    schema: "forge.focus-store.v1",
    activeFocus: { schema: "forge.focus-record.v1", id: "f", proposedAt: "2026-11-07T10:00:00.000Z", recommendation: VALID_RECOMMENDATION, status: "avoided", reviewedAt: "2026-11-08T10:00:00.000Z", reviewNote: "" },
    history: []
  });
  assert.equal(bad.ok, false);
  const good = validateFocusStore({ schema: "forge.focus-store.v1", activeFocus: null, history: [] });
  assert.equal(good.ok, true);
});
