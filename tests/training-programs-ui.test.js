import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const training = readFileSync(new URL("../src/training-lab.js", import.meta.url), "utf8");

test("Training Dojo exposes six selectable programmes and a guided checklist detail panel", () => {
  for (const id of ["training-program-grid", "training-program-detail", "training-program-minutes", "training-program-before", "training-program-after", "training-program-reflection", "training-program-save"]) {
    assert.ok(html.includes(`id="${id}"`) || app.includes(`#${id}`), `missing Training Dojo control: ${id}`);
  }
  assert.match(training, /export const TRAINING_PROGRAMS/);
  assert.match(app, /data-select-training-program/);
  assert.match(app, /data-program-block/);
  assert.match(app, /logPracticeSession\(progressStore/);
});

test("Guided session logging requires all blocks and updates saved Progress history", () => {
  assert.match(app, /save\.disabled = count !== program\.blocks\.length/);
  assert.match(app, /completedBlocks: count, totalBlocks: program\.blocks\.length/);
  assert.match(app, /renderProgressPage\(\)/);
  assert.match(html, /personal records/);
  assert.match(html, /progress-program-sessions/);
  assert.match(html, /progress-program-minutes/);
});

test("Training Dojo programmes stay non-weapon-specific and do not claim automatic gameplay measurement", () => {
  const start = training.indexOf("export const TRAINING_PROGRAMS");
  const end = training.indexOf("export const TRAINING_DRILLS");
  const curriculum = training.slice(start, end);
  assert.doesNotMatch(curriculum, /weapon|combo|signature|damage|hitbox/i);
  assert.match(html, /does not control the game or measure execution automatically/);
  assert.match(app, /personal self-ratings|not a skill score/);
});
