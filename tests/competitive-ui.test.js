import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/competitive.css", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v1.5 Competitive Data workspace is exposed through nav and command palette", () => {
  assert.equal(pkg.version, "17.0.0");
  assert.match(html, /data-view="competitive"/);
  assert.match(html, /data-command-view="competitive"/);
  assert.match(html, /id="view-competitive"/);
  assert.match(app, /if \(resolved === "competitive"\) renderCompetitiveWorkspace\(\)/);
});

test("Competitive Data includes account, leaderboard, snapshot, teams and Legend controls", () => {
  for (const id of ["competitive-player-id", "competitive-profile-form", "competitive-sync", "competitive-export", "competitive-remove", "competitive-history-list", "competitive-teams", "competitive-player-legends", "competitive-guild", "competitive-leaderboard-form", "competitive-board-results", "competitive-legends-refresh", "competitive-legend-catalog"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
});

test("Competitive workspace binds profile sync, history, official ranking and static Legend services", () => {
  for (const token of ["fetchPlayerBundle", "buildCompetitiveProfile", "upsertCompetitiveProfile", "fetchRankings", "fetchAllLegends", "saveCompetitiveState", "getObservedSnapshotDelta"]) assert.ok(app.includes(token));
});

test("Competitive CSS provides responsive profile, leaderboard and Legend layouts", () => {
  assert.match(html, /src\/competitive\.css/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:480px\)/);
  assert.match(css, /competitive-legend-catalog/);
});

test("competitive UI describes API snapshots and avoids treating them as individual match history", () => {
  assert.match(html, /not a permanent history/);
  assert.match(html, /not match-by-match API history/);
  assert.match(app, /not a match-by-match history/);
});

test("Replay Review includes structural evidence checks for native and normalized imports", () => {
  assert.match(app, /assessReplayQuality/);
  assert.match(app, /renderReplayQualityPanel\(replay\)/);
  assert.match(app, /Replay quality inspector/);
  assert.match(app, /does not grade gameplay, rank or player skill/);
});


test("Competitive workspace displays separate 1v1 and 3v3 player ratings", () => {
  assert.match(html, /id="competitive-rating"/);
  assert.match(html, /id="competitive-3v3-rating"/);
  assert.match(app, /profile\?\.ranked3v3\?\.rating/);
  assert.match(app, /queueLabel: "3v3"/);
});
