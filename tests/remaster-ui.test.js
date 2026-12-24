import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/remaster.css", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v1.3 remaster adds the responsive workspace shell and command palette", () => {
  assert.equal(pkg.version, "16.0.0");
  assert.match(html, /id="mobile-menu-toggle"/);
  assert.match(html, /id="sidebar-backdrop"/);
  assert.match(html, /id="command-palette"/);
  assert.match(html, /id="command-search"/);
  assert.match(app, /openCommandPalette/);
  assert.match(app, /closeMobileNavigation/);
  assert.match(app, /event\.key\.toLowerCase\(\) === "k"/);
});

test("command palette covers all primary workspaces", () => {
  for (const view of ["overview", "pro", "scenario", "library", "replays", "watch", "notebook", "knowledge", "progress", "settings", "codex"]) {
    assert.match(html, new RegExp(`data-command-view="${view}"`));
  }
});

test("command centre binds its metrics and next-step content to stored practice data", () => {
  for (const id of ["overview-minutes", "overview-session-count", "overview-weekly", "overview-streak", "overview-focus-title", "overview-cycle-progress-fill", "overview-recent-activity", "overview-next-open"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(app, /function renderOverview\(\)/);
  assert.match(app, /summarizeProgress\(progressStore\)/);
  assert.match(app, /getActivePracticeCycle\(state\.practiceCycleStore\)/);
  assert.match(app, /recommendNextDrill\(progressStore\)/);
});

test("remaster stylesheet provides readable typography, responsive navigation and reduced motion", () => {
  assert.ok(existsSync(new URL("../src/remaster.css", import.meta.url)));
  assert.match(html, /src\/remaster\.css/);
  assert.match(css, /@media\(max-width:980px\)/);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /font-size:max\(11px/);
});

test("replay review supports one-file drag and drop through the same local import path", () => {
  assert.match(html, /Drop a replay to begin/);
  assert.match(app, /async function importReplayFile\(file\)/);
  assert.match(app, /dataTransfer\?\.files\?\.\[0\]/);
  assert.match(app, /Local file only/);
  assert.match(app, /renderProgressPage\(\);/);
});


test("v1.4 adds a searchable match vault and safe two-report comparison", () => {
  assert.match(html, /id="notebook-search"/);
  assert.match(html, /id="notebook-sort"/);
  assert.match(html, /id="notebook-compare-left"/);
  assert.match(html, /id="notebook-compare-right"/);
  assert.match(html, /id="notebook-compare-confirm"/);
  assert.match(app, /compareMatchReports\(/);
  assert.match(app, /sameParticipantConfirmed: true/);
  assert.match(app, /notebookCompareConfirmed/);
});

test("v1.4 adds a visual replay timeline with participant, event and text filters", () => {
  for (const id of ["watch-filter-player", "watch-filter-kind", "watch-filter-query", "watch-timeline-visual"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(app, /watch-timeline-marker/);
  assert.match(app, /state\.watchFilterPlayer/);
  assert.match(app, /state\.watchFilterKind/);
  assert.match(app, /state\.watchFilterQuery/);
});
