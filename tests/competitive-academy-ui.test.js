import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/competitive-academy.css", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v1.6 Competitive Academy is available in navigation and command palette", () => {
  assert.equal(pkg.version, "16.0.0");
  assert.match(html, /data-view="academy"/);
  assert.match(html, /data-command-view="academy"/);
  assert.match(html, /id="view-academy"/);
  assert.match(app, /if \(resolved === "academy"\) renderCompetitiveAcademy\(\)/);
});

test("Competitive Academy includes rank goals, readiness, assessments and practice blocks", () => {
  for (const id of ["academy-rank-goal-form", "academy-goal-queue", "academy-goal-rating", "academy-rank-goals", "academy-readiness-form", "academy-assessment-track", "academy-assessment-start", "academy-assessment-area", "academy-assessment-history", "academy-track-grid", "academy-practice-filter", "academy-practice-count", "academy-practice-completed-count", "academy-practice-grid", "academy-goal-partner-wrap", "academy-goal-partner", "academy-export", "academy-import-open", "academy-import-file", "academy-import-preview"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
});

test("Competitive Academy integrates with official snapshots and existing Progress", () => {
  for (const token of ["getActiveCompetitiveProfile", "getAcademyQueueSnapshot", "evaluateRankGoal", "recordAssessment", "recordAcademyPractice", "recordReadinessCheck", "logPracticeSession", "persistProgress", "createAcademyPack", "parseAcademyPack", "previewAcademyImport", "mergeAcademyImport", "partnerId", "evaluateRankGoal"]) assert.ok(app.includes(token));
});

test("Competitive Academy styles include responsive layouts and readable assessment states", () => {
  assert.match(html, /src\/competitive-academy\.css/);
  assert.match(css, /@media\(max-width:680px\)/);
  assert.match(css, /academy-option\.correct/);
  assert.match(css, /academy-goal-bar/);
});

test("Competitive Academy exposes six learning paths, track-start actions and a working practice filter", () => {
  for (const id of ["fundamentals", "game-sense", "spacing-positioning", "movement-recovery", "tournament-iq", "mental-performance"]) {
    assert.match(html, new RegExp(`value="${id}"`));
  }
  assert.match(app, /function renderAcademyTrackOverview\(\)/);
  assert.match(app, /data-academy-track-start/);
  assert.match(app, /ACADEMY_PRACTICE_BLOCKS\.filter/);
  assert.match(app, /academy-practice-filter/);
  assert.match(css, /\.academy-track-grid/);
});

test("Progress workspace includes Competitive Academy assessment history", () => {
  assert.match(html, /id="progress-academy-assessments"/);
  assert.match(html, /id="progress-academy-average"/);
  assert.match(app, /state\.academyStore\.assessments\.map/);
  assert.match(app, /if \(resolved === "progress"\) renderProgressPage\(\)/);
});


test("Competitive Academy uses unique IDs for completed and visible practice counts", () => {
  const matches = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const counts = new Map();
  for (const id of matches) counts.set(id, (counts.get(id) ?? 0) + 1);
  assert.equal(counts.get("academy-practice-count"), 1);
  assert.equal(counts.get("academy-practice-completed-count"), 1);
});
