import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/movement-simulator-ui.js", import.meta.url), "utf8");
const model = readFileSync(new URL("../src/movement-simulator.js", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("movement simulator is reachable from navigation and command palette", () => {
  assert.match(html, /data-view="simulator"/);
  assert.match(html, /data-command-view="simulator"/);
  assert.match(app, /simulator: "Movement simulator"/);
  assert.match(app, /initMovementSimulator/);
});

test("playable movement stage exposes fixed frame stepping and keyboard plus touch controls", () => {
  for (const id of ["movement-sim-canvas", "movement-play", "movement-frame-step", "movement-reset", "movement-scenario", "movement-speed", "movement-log"]) {
    assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  }
  assert.ok(html.includes("Space</kbd> Jump"));
  assert.match(html, /Fast-fall/);
  assert.match(html, /Wall return/);
  for (const stance of ["super-strength", "super-dexterity", "super-defense", "super-speed", "challenge"]) assert.match(html, new RegExp(`value="${stance}"`));
  assert.ok(html.includes('id="movement-metric-wall-jumps"'));
  assert.match(model, /Wall jump from/);
  assert.match(model, /Forward dash/);
  assert.match(model, /Dash jump/);
  assert.match(html, /Shift/);
  assert.match(html, /data-move-hold="dash"/);
  assert.match(html, /data-move-hold="left"/);
  assert.match(ui, /requestAnimationFrame/);
  assert.match(ui, /1000 \/ 60/);
  assert.match(ui, /Advanced exactly one fixed 60 Hz simulation frame/);
});

test("simulator labels physics estimates honestly and bounds the Training Room claims", () => {
  assert.match(html, /MOVEMENT-ONLY SIMULATION/);
  assert.match(html, /not exact engine values/);
  assert.match(html, /Forge simulator calibrations modelled on the documented Training Mode options/);
  assert.match(html, /not extracted game data/);
  assert.match(app, /not a live Brawlhalla match/);
});

test("v13 Training Room panel: dummy controls, overlays, resets and honest boundary", () => {
  for (const id of [
    "training-room-enabled", "training-room-difficulty", "training-room-behaviour",
    "training-room-dodge", "training-room-attack", "training-room-overlay-hitbox",
    "training-room-overlay-hurtbox", "training-room-overlay-stun",
    "training-room-position-reset", "training-room-damage-reset",
    "training-room-damage", "training-room-state", "training-room-habit-dodges",
    "training-room-habit-attacks", "training-room-spacing", "training-room-status"
  ]) {
    assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  }
  assert.match(html, /data-move-hold="attack"/);
  assert.match(html, /data-move-hold="dodge"/);
  assert.match(ui, /stepTrainingDummy/);
  assert.match(ui, /resolvePlayerSwing/);
  assert.match(ui, /applyPositionReset/);
  assert.match(ui, /applyDamageReset/);
  assert.match(ui, /summarizeTrainingRoom/);
  assert.match(ui, /createTrainingDummy/);
  // The boundary sentence must be test-visible in engine + panel + canvas UI.
  assert.match(ui, /TRAINING_ROOM_BOUNDARY_LINE/);
  assert.match(html, /Simulator-local geometry and numbers/);
});

test("calibration controls, scenarios and storage styles are present", () => {
  for (const id of ["movement-ground-accel", "movement-air-accel", "movement-max-speed", "movement-gravity", "movement-jump", "movement-fastfall", "movement-dash-boost", "movement-dash-carry", "movement-save-calibration", "movement-reset-calibration", "movement-presets", "movement-game-value", "movement-game-value-2", "movement-game-value-3", "movement-game-value-4", "movement-game-value-5"]) {
    assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  }
  assert.ok(existsSync(new URL("../src/movement-simulator.css", import.meta.url)));
  assert.match(ui, /saveCalibrationProfile/);
  assert.match(ui, /loadCalibrationProfile/);
  assert.match(ui, /compareMovementTrials/);
  assert.match(ui, /saveMovementComparison/);
  assert.match(ui, /clearComparisonInputs/);
  assert.match(ui, /maximumDashCarrySpeed/);
  assert.match(ui, /dashCarryFrames--/);
  assert.match(ui, /Legend or stance changed/);
  assert.match(ui, /Stage changed/);
  assert.match(ui, /Movement sample changed/);
  assert.match(html, /Spot dodge/);
  assert.match(html, /gravity cancel/);
  assert.match(app, /Forge movement simulator practice/);
  assert.match(app, /summary\.legendStats/);
  assert.match(app, /summary\.dashes/);
  assert.match(app, /summary\.dashJumps/);
});

test("current release metadata aligns to v9.3.0", () => {
  assert.equal(packageJson.version, "16.0.0");
  assert.match(html, /SAGE FORGE — Brawlhalla Player Development Platform · 16.0.0/);
});

test("guided movement challenge loop exposes all five objectives, progress and local history", () => {
  for (const id of [
    "movement-challenge-select", "movement-challenge-start", "movement-challenge-description",
    "movement-challenge-hint", "movement-challenge-progress-bar", "movement-challenge-progress-text",
    "movement-challenge-status", "movement-challenge-result", "movement-challenge-best", "movement-challenge-history"
  ]) assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  for (const challenge of ["platform-circuit", "precision-landing", "stage-return", "wall-return", "dash-jump-landing"]) {
    assert.match(html, new RegExp(`value="${challenge}"`));
  }
  assert.match(ui, /createMovementChallengeAttempt/);
  assert.match(ui, /updateMovementChallengeAttempt/);
  assert.match(ui, /saveMovementChallengeResult/);
  assert.match(ui, /setChallengeControlsLocked\(true\)/);
  assert.match(app, /summary\.challenge\.executionGrade/);
  assert.match(app, /personalBestLabel/);
  assert.match(model, /precisionLandings/);
});

test("current release metadata aligns to v9.3.0", () => {
  assert.equal(packageJson.version, "16.0.0");
  assert.match(html, /SAGE FORGE — Brawlhalla Player Development Platform · 16.0.0/);
});
