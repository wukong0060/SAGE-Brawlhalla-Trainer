import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/replay-intelligence.css", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v1.7 exposes Replay Intelligence in navigation and the command palette", () => {
  assert.equal(pkg.version, "16.0.0");
  assert.match(html, /data-view="intelligence"/);
  assert.match(html, /data-command-view="intelligence"/);
  assert.match(html, /id="view-intelligence"/);
  assert.match(app, /intelligence: "Pattern analysis"/);
  assert.match(app, /if \(resolved === "intelligence"\) \{ renderReplayIntelligence\(\); renderMatchIntelligence\(\); \}/);
});

test("Replay Intelligence workspace exposes current match, participant comparison, KO context and event timeline", () => {
  for (const id of ["ri3-current-state", "ri3-participant-comparison", "ri3-ko-contexts", "ri3-timeline", "ri3-timeline-count"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  for (const token of ["buildParticipantComparison", "buildKoContextExplorer", "buildReplayIntelligenceSnapshot", "data-ri-review-ko", "data-ri-timeline-event"]) {
    assert.ok(app.includes(token) || app.includes(token.replace("data-", "")));
  }
});

test("Cross-match UI requires three saved reports and same-participant confirmation", () => {
  for (const id of ["ri3-report-picker", "ri3-same-participant", "ri3-build-trends", "ri3-cross-match-result", "ri3-select-recent", "ri3-clear-selection"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(app, /buildCrossMatchTrends\(state\.matchReports, state\.riSelectedReportIds/);
  assert.match(app, /sameParticipantConfirmed: state\.riSameParticipantConfirmed/);
  assert.match(app, /at least three different reports/);
});

test("Replay Intelligence can send a cross-match review task into Competitive Academy", () => {
  assert.match(app, /createAcademyAssignment\(state\.academyStore/);
  assert.match(app, /navigate\("academy"\)/);
  assert.match(html, /id="academy-assignments"/);
});

test("Replay Intelligence has responsive lane timeline, warnings and accessible state styles", () => {
  assert.match(html, /src\/replay-intelligence\.css/);
  assert.match(css, /\.ri3-timeline-lane/);
  assert.match(css, /\.ri3-ko-card/);
  assert.match(css, /\.ri3-warning-list/);
  assert.match(css, /@media\(max-width:760px\)/);
});
