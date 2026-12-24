import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const adaptive = readFileSync(new URL("../src/adaptive-coach.js", import.meta.url), "utf8");

test("Progress exposes a unified learning workflow and journal relationship selectors", () => {
  assert.match(html, /id="learning-workflow-panel"/);
  assert.match(html, /id="learning-workflow-stats"/);
  assert.match(html, /id="learning-workflow-activity"/);
  assert.match(html, /id="learning-workflow-integrity"/);
  assert.match(html, /id="development-session-assignment"/);
  assert.match(html, /id="development-session-cycle"/);
});

test("Academy, Training Dojo, practice cycles and journal entries share relationship IDs", () => {
  for (const token of [
    "linkTrainingDrillAssignment", "createGoalFromAcademyAssignment", "startPracticeCycleFromAssignment",
    "linkPracticeCycleEntry", "linkDevelopmentGoal", "linkAcademyAssignment", "buildLearningWorkflowSnapshot"
  ]) assert.ok(app.includes(token), `missing workflow integration: ${token}`);
  assert.match(app, /sourceEntryIds/);
  assert.match(app, /practiceCycleIds/);
  assert.match(app, /sourceReportIds/);
});

test("Adaptive Coach uses linked active objectives and carries references into completed reflections", () => {
  assert.match(app, /source: "learning-workflow"/);
  assert.match(app, /academyAssignmentId: assignment\.id/);
  assert.match(app, /linkedReflectionSaved/);
  assert.match(adaptive, /academyAssignmentId: safeText\(recommendation\.academyAssignmentId/);
  assert.match(adaptive, /sourceReportIds: safeIdList\(recommendation\.sourceReportIds\)/);
});
