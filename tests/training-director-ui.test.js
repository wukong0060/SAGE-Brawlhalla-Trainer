import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const server = readFileSync(new URL("../server.mjs", import.meta.url), "utf8");
const director = readFileSync(new URL("../src/training-director.js", import.meta.url), "utf8");
const bridge = readFileSync(new URL("../src/analyst-bridge.js", import.meta.url), "utf8");
const viewer = readFileSync(new URL("../src/replay-viewer.js", import.meta.url), "utf8");

test("Command Centre exposes the Training Director card with complete states", () => {
  for (const id of ["director-focus-title", "director-rationale", "director-rule-label", "director-confidence", "director-evidence", "director-accept", "director-analyst", "director-review", "director-review-outcome", "director-status"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Training Director element: ${id}`);
  }
  assert.match(html, /TRAINING DIRECTOR · ONE FOCUS/);
  assert.match(app, /function renderTrainingDirector\(\)/);
  assert.match(app, /  renderTrainingDirector\(\);/);
});

test("director wiring binds accept and review through the focus ledger only", () => {
  assert.match(app, /acceptFocusRecord\(loadFocusStore\(browserStorage\), state\.currentDirectorState/);
  assert.match(app, /reviewFocusRecord\(loadFocusStore\(browserStorage\), \{ outcome: outcomeSelect\.value/);
  assert.match(director, /A focus is already active/);
  assert.match(director, /outcome must be "worked" or "avoided"/);
});

test("the analyst bridge is optional, validated and fail-closed end to end", () => {
  // The browser never calls the model: the dashboard AI dock routes through
  // the local server's fail-closed endpoints, and the director panel
  // delegates to the dock.
  // v12.5.0 One Coach: the unified coach workspace replaced the bare dock;
  // the director panel still delegates to the coach's analyst entry point.
  assert.match(app, /initCoachView\(/);
  assert.match(app, /coachApi\?\.runAnalyst\?\.\(\)/);
  assert.match(app, /applyAnalystRecommendationToDirector/);
  assert.match(app, /rejected by fail-closed validation|AI analyst focus shown/);
  // The UI renders only validated fields; there is no raw-payload sink.
  assert.doesNotMatch(app, /innerHTML[^\n]*result\.raw/);
  assert.match(server, /"\/api\/ai\/analyst"/);
  assert.match(server, /"\/api\/ai\/chat"/);
  assert.match(server, /"\/api\/ai\/debrief"/);
  assert.match(server, /"\/api\/ai\/status"/);
  assert.match(server, /requestAnalystRecommendation\(body, \{ config \}\)/);
  assert.match(server, /501/);
  assert.match(server, /422/);
  assert.match(bridge, /not in the supplied registry/);
  assert.match(bridge, /FORGE_AI_API_KEY/);
});

test("timeline markers use the cluster-separation model", () => {
  assert.match(app, /computeTimelineMarkerOffsets\(events, durationMs\)/);
  assert.match(viewer, /MARKER_CLUSTER_THRESHOLD_PERCENT/);
  assert.match(viewer, /MARKER_MIN_SEPARATION_PERCENT/);
});

test("director docs and boundaries stay explicit", () => {
  assert.match(director, /"review-due"/);
  assert.match(director, /"user-override"/);
  assert.match(director, /"repeated-tendency"/);
  assert.match(director, /"adaptive-fallback"/);
  assert.match(director, /"cold-start"/);
  assert.match(director, /not a measured weakness/);
});
