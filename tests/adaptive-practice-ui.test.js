import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const training = readFileSync(new URL("../src/training-lab.js", import.meta.url), "utf8");
const coach = readFileSync(new URL("../src/coach-insights.js", import.meta.url), "utf8");
const engine = readFileSync(new URL("../src/coach-engine.js", import.meta.url), "utf8");

test("v0.5 progress view exposes session logging, streaks and adaptive module recommendation", () => {
  for (const id of ["practice-session-form", "practice-focus", "practice-minutes", "practice-note", "progress-minutes", "progress-days", "progress-streak", "progress-weekly-minutes", "practice-next-open"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing adaptive progress element: ${id}`);
  }
  assert.match(app, /logPracticeSession/);
  assert.match(app, /recommendNextDrill/);
  assert.match(training, /schemaVersion: PROGRESS_SCHEMA_VERSION/);
});

test("Mechanics Lab includes a working synthetic tick explorer", () => {
  for (const id of ["timing-playhead", "timing-tick-value", "timing-step-back", "timing-step-forward", "timing-phase-summary"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing tick explorer element: ${id}`);
  }
  assert.match(app, /describeSyntheticTick/);
});

test("Scenario Lab is an evidence-literacy exercise, not a weapon move guide", () => {
  assert.match(html, /The small-sample assumption/);
  assert.match(html, /scenario-page-label/);
  assert.match(app, /SCENARIO_LIBRARY\.length/);
  assert.match(html, /confidence calibration/i);
  assert.doesNotMatch(html, /Gauntlets|SLight|inward-dodge habit/i);
  assert.match(engine, /evidence[- ]literacy/i);
});

test("Coach Desk labels replay input gaps as sample spacing rather than reaction time", () => {
  assert.match(coach, /not a measurement of reaction time, input latency or player intent/);
  assert.match(coach, /not measured reaction time or controller latency/);
});

test("Study Room exposes guided practice plans with completion checklists and local logging", () => {
  const studyRoom = readFileSync(new URL("../src/study-room.js", import.meta.url), "utf8");
  for (const id of ["study-plan-grid", "study-plan-detail"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Study Room element: ${id}`);
  }
  assert.match(html, /Check every step before logging completion/);
  assert.match(app, /createStudySessionPayload/);
  assert.match(app, /data-study-step/);
  assert.match(app, /renderStudyPlans\(\)/);
  assert.match(studyRoom, /STUDY_PLANS/);
  assert.match(studyRoom, /createStudySessionPayload/);
});


test("v1.2 Adaptive Practice Studio uses replay, progress and explicit feedback to build a structured session", () => {
  const adaptive = readFileSync(new URL("../src/adaptive-coach.js", import.meta.url), "utf8");
  assert.match(html, /id="adaptive-studio"/, "missing Adaptive Studio container");
  assert.match(app, /id="adaptive-duration"/, "missing runtime session duration selector");
  for (const marker of ["adaptive-session-build", "adaptive-session-complete", "adaptive-session-discard", "data-adaptive-feedback"]) {
    assert.match(app, new RegExp(marker));
  }
  assert.match(app, /adaptiveCoach: state\.adaptiveCoachStore/);
  assert.match(app, /setAdaptiveSessionTask/);
  assert.match(app, /logPracticeSession\(progressStore/);
  assert.match(adaptive, /buildAdaptiveRecommendation/);
  assert.match(adaptive, /does not imply that the previous focus is mastered/);
});

test("Adaptive Studio recommendations remain rules-based and explicitly exclude live gameplay automation", () => {
  const adaptive = readFileSync(new URL("../src/adaptive-coach.js", import.meta.url), "utf8");
  assert.match(html, /Transparent local rules · no gameplay automation/);
  assert.match(adaptive, /Transparent recommendation rules/);
  assert.doesNotMatch(adaptive, /child_process|robotjs|SendInput|memory injection|process\.memory/);
});
