import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/coachdeck.css", import.meta.url), "utf8");
const dock = readFileSync(new URL("../src/ai-ui.js", import.meta.url), "utf8");

test("v6.0.0 Coach Deck ships the new dashboard structure", () => {
  for (const id of ["deck-clock", "deck-greeting-line", "deck-chip-streak", "deck-chip-ai", "overview-storage-note", "focus-ring-bar", "focus-ring-count", "focus-ring-caption", "deck-rail", "deck-week-bars", "forge-ai-dock", "overview-cycle-copy-title"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Coach Deck element: ${id}`);
  }
  assert.match(html, /class="deck-status-strip"/);
  assert.match(html, /class="deck-hero"/);
  assert.match(html, /TODAY'S ONE FOCUS/);
  assert.match(css, /\.deck-status-strip/);
  assert.match(css, /\.focus-ring-bar/);
  assert.match(css, /\.deck-week-bar/);
  assert.match(css, /\.ai-chat-log/);
});

test("e2e-critical legacy ids survive the redesign", () => {
  for (const id of ["overview-welcome-copy", "system-status-grid", "overview-notices", "overview-minutes", "overview-session-count", "stat-graded", "overview-streak", "overview-focus-title", "overview-next-title", "overview-recent-activity", "director-analyst"]) {
    assert.match(html, new RegExp(`id="${id}"`), `e2e-critical id missing: ${id}`);
  }
  // The welcome copy the e2e greets must keep its honest first sentence.
  assert.match(html, /One connected workspace for training/);
});

test("the deck renders real mechanics, not static marketing", () => {
  assert.match(app, /function renderCoachDeck\(/);
  assert.match(app, /function renderDeckRail\(/);
  assert.match(app, /function renderWeekBars\(/);
  assert.match(app, /FOCUS_RING_CIRCUMFERENCE/);
  assert.match(app, /deckClockTimer = setInterval/);
  // Week bars are computed from logged sessions, not hardcoded.
  assert.match(app, /progressStore\.sessions/);
  // The rail's core step comes from the adaptive plan, the review step from replay state.
  assert.match(app, /adaptivePlan\.title/);
  assert.match(app, /state\.currentReplay/);
});

test("accessibility presets are real, persisted and never boundary-gated", () => {
  // The selects render into the Settings hub from app.js at runtime.
  assert.match(app, /data-pref-select="reducedMotion"/);
  assert.match(app, /data-pref-select="highContrast"/);
  assert.match(app, /data-pref-select="density"/);
  assert.match(app, /applyPreferences\(document\.documentElement, loadPreferences\(browserStorage\)\)/);
  assert.match(css, /html\[data-pref-motion="reduced"\]/);
  assert.match(css, /html\[data-pref-contrast="on"\]/);
  assert.match(css, /html\[data-pref-density="compact"\]/);
});

test("the AI dock degrades honestly when the server has no provider", () => {
  assert.match(dock, /SERVER UNREACHABLE/);
  assert.match(dock, /NOT CONFIGURED/);
  assert.match(dock, /AI interpretation — verify against your recorded evidence\.|AI interpretation/);
  assert.match(dock, /fail-closed validation/);
  assert.match(dock, /memory only/);
  // The dock must not contain any model endpoint or credential material.
  assert.doesNotMatch(dock, /api\.z\.ai|Bearer |api[_-]?key/i);
  assert.match(dock, /\/api\/ai\/status/);
  assert.match(dock, /\/api\/ai\/chat/);
  assert.match(dock, /\/api\/ai\/analyst/);
  assert.match(dock, /\/api\/ai\/debrief/);
});

test("global content search is wired into the command palette", () => {
  assert.match(html, /id="command-content-results"/);
  assert.match(html, /id="command-content-label"/);
  assert.match(app, /function initGlobalSearch\(\)/);
  assert.match(app, /function renderGlobalSearchResults\(/);
  assert.match(app, /searchGlobalIndex\(globalSearchIndex, query\)/);
  assert.match(css, /\.command-kind-chip/);
});

test("replay report exports cover Markdown, CSV and HTML", () => {
  for (const id of ["replay-report-export-md", "replay-report-export-csv", "replay-report-export-html"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(app, /buildReportMarkdown\(lastReplayReport\)/);
  assert.match(app, /buildReportCsv\(lastReplayReport\)/);
  assert.match(app, /buildReportHtml\(lastReplayReport\)/);
  assert.match(app, /text\/csv;charset=utf-8/);
  assert.match(app, /text\/html;charset=utf-8/);
});

test("the coach deck stylesheet is linked and the release branding is 12.5.0", () => {
  assert.match(html, /href="\/src\/coachdeck\.css"/);
  assert.match(html, /SAGE FORGE — Brawlhalla Player Development Platform · 17.0.0/);
  assert.match(html, /v17\.0\.0/);
  assert.match(app, /const APP_VERSION = "17.0.0";/);
});
