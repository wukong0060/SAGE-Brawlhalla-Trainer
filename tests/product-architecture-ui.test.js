import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TRAINING_DRILLS } from "../src/training-lab.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const productDoc = readFileSync(new URL("../docs/PRODUCT_ARCHITECTURE.md", import.meta.url), "utf8");

 test("v9.3.0 shell exposes the nine product destinations with honest maturity labels", () => {
  assert.equal(pkg.version, "17.0.0");
  assert.match(html, /id="product-map-title"/);
  assert.match(html, /id="system-status-grid"/);
  assert.match(app, /const SYSTEM_STATUS_ROWS/);
  assert.equal((app.match(/SYSTEM_STATUS_ROWS = \[/g) ?? []).length, 1);
  for (const title of [
    "Main Dashboard", "AI Coach", "Training Lab", "Replay Studio", "Match Intelligence",
    "Knowledge Codex", "Pro Academy", "Competitive Hub", "Progress Centre"
  ]) assert.ok(app.includes(title), `missing product destination row: ${title}`);
  assert.equal(app.match(/\{ id: "/g)?.length >= 9, true);
  assert.match(app, /LIVE/);
});

test("the six-pillar sidebar groups every workspace and every destination stays reachable through the directory", () => {
  // v16.0.0 "Six Pillars" (the product specification's own grouping, mirrored
  // from the workspace AGENTS instructions): pillar heads + grouped entries.
  const pillars = [...html.matchAll(/data-pillar-toggle="([^"]+)"[^>]*><span class="nav-pillar-dot"[^>]*><\/span><span class="nav-pillar-name">([^<]+)<\/span>/g)];
  assert.deepEqual(pillars.map(([, key, label]) => `${key}=${label}`), [
    "command=Command Centre",
    "dojo=Training Dojo",
    "weapon-lab=Weapon &amp; Legend Lab",
    "replay-lab=Match &amp; Replay Lab",
    "pro-study=Pro Study &amp; Tournaments",
    "coach-perf=Adaptive Coach &amp; Performance"
  ]);
  const navItems = [...html.matchAll(/<button class="nav-item nav-dest[^"]*" data-view="([^"]+)"><span class="nav-icon">[^<]*<\/span><span>([^<]+)<\/span><\/button>/g)];
  assert.deepEqual(navItems.map(([, view]) => view), [
    "home", "profile", "progress", "passport", "settings",
    "pro", "scenario", "library", "curriculum", "simulator", "combo-routes", "journey", "academy", "frame", "dodge",
    "codex", "atlas", "graph", "weapon-matrix",
    "replays", "watch", "notebook", "intelligence", "ghost",
    "knowledge", "competitive", "striking", "synergy",
    "ai", "device"
  ]);
  // no numbering, no status chips in the sidebar
  assert.doesNotMatch(html, /nav-dest-num/);
  for (const view of ["overview", "ai", "pro", "replays", "notebook", "codex", "knowledge", "competitive", "progress", "settings", "device", "ghost", "frame"]) {
    assert.match(html, new RegExp(`data-(command-)?view="${view}"`));
    assert.match(app, new RegExp(`${view}:`));
  }
  for (const group of ["01 · FORGE — MAIN DASHBOARD", "02 · FORGE — AI COACH", "03 · FORGE — TRAINING LAB", "04 · FORGE — REPLAY STUDIO", "05 · FORGE — MATCH INTELLIGENCE", "06 · FORGE — KNOWLEDGE CODEX", "07 · FORGE — PRO ACADEMY", "08 · FORGE — COMPETITIVE HUB", "09 · FORGE — PROGRESS CENTRE"]) assert.ok(app.includes(group), `missing navigation destination group: ${group}`);
  // the coach workspace hero replaced the numbered eyebrow (artwork match)
  assert.match(html, /id="coach-hero-band"/);
  assert.match(html, /Train Smart\. Play Better\./);
  assert.match(html, /id="current-system"/);
  assert.match(app, /systemNames/);
  assert.match(app, /const DESTINATIONS/);
  assert.match(app, /NAV_HOME_ALIAS/);
  assert.match(app, /NAV_R4_VIEWS/);
  // v14: the pillar registry + collapse persistence + visible pillar chip
  assert.match(app, /const NAV_PILLARS/);
  assert.match(app, /SIDEBAR_PILLARS_STORAGE_KEY = "forge\.sidebar\.pillars\.v1"/);
  assert.match(app, /bindPillarToggles/);
  assert.match(html, /id="current-pillar"/);
});

test("sidebar mirrors the six pillars and grouped views stay reachable through destination tabs", () => {
  const dests = [
    "01 \u00b7 FORGE \u2014 MAIN DASHBOARD", "02 \u00b7 FORGE \u2014 AI COACH", "03 \u00b7 FORGE \u2014 TRAINING LAB",
    "04 \u00b7 FORGE \u2014 REPLAY STUDIO", "05 \u00b7 FORGE \u2014 MATCH INTELLIGENCE", "06 \u00b7 FORGE \u2014 KNOWLEDGE CODEX",
    "07 \u00b7 FORGE \u2014 PRO ACADEMY", "08 \u00b7 FORGE \u2014 COMPETITIVE HUB", "09 \u00b7 FORGE \u2014 PROGRESS CENTRE"
  ];
  let lastIndex = -1;
  for (const group of dests) {
    const index = app.indexOf(group);
    assert.ok(index > lastIndex, `missing or out-of-order destination in systemNames: ${group}`);
    lastIndex = index;
  }
  // the breadcrumb contract stays in the DOM (hidden); the visible pillar chip
  // carries the six-pillar orientation instead
  assert.match(html, /id="current-system" hidden>/);
  for (const view of ["home", "ai", "replays", "notebook", "device", "codex", "ghost", "frame", "journey", "passport", "profile", "progress", "settings", "watch", "intelligence", "academy", "knowledge", "competitive", "striking", "synergy", "weapon-matrix", "graph", "atlas", "scenario", "library", "curriculum", "simulator", "combo-routes", "pro"]) {
    assert.match(html, new RegExp(`class="nav-item nav-dest[^"]*" data-view="${view}"`));
  }
  for (const view of ["scenario", "library", "simulator", "watch", "intelligence", "academy"]) {
    assert.match(html, new RegExp(`class="dest-tab" data-view="${view}"`), `missing destination tab for ${view}`);
  }
  // the sidebar note points at the directory that owns the remaining surfaces
  assert.match(html, /class="sidebar-note"/);
});

test("current user-facing labels accurately scope the Foundations environment and Session Studio", () => {
  assert.match(html, /Timing & review <em>lab<\/em>/);
  assert.match(html, /synthetic examples/i);
  assert.match(html, /These synthetic examples are for timing vocabulary only/i);
  assert.match(html, /Training <em>studio<\/em>/);
  assert.match(html, /not yet a curated professional-player clip library/i);
  assert.match(html, /Pro Study <em>workspace<\/em>/);
  assert.match(html, /not a curated or verified professional-player, matchup or tournament-set archive/i);
  assert.match(html, /Twelve foundation modules/);
  assert.equal(TRAINING_DRILLS.length, 12);
});

test("product architecture documents distinguish current foundations from missing systems", () => {
  for (const concept of ["world-position reconstruction", "professional-player profiles", "rules-based active", "Release acceptance rules", "Player Development Journal"]) {
    assert.ok(productDoc.toLowerCase().includes(concept.toLowerCase()), `missing architecture boundary: ${concept}`);
  }
});


test("sidebar, breadcrumb and workspace headings follow the same nine-destination architecture", () => {
  for (const mapping of [
    'overview: "01 \u00b7 FORGE \u2014 MAIN DASHBOARD"',
    'ai: "02 \u00b7 FORGE \u2014 AI COACH"',
    'pro: "03 \u00b7 FORGE \u2014 TRAINING LAB"',
    'replays: "04 \u00b7 FORGE \u2014 REPLAY STUDIO"',
    'notebook: "05 \u00b7 FORGE \u2014 MATCH INTELLIGENCE"',
    'codex: "06 \u00b7 FORGE \u2014 KNOWLEDGE CODEX"',
    'knowledge: "07 \u00b7 FORGE \u2014 PRO ACADEMY"',
    'competitive: "08 \u00b7 FORGE \u2014 COMPETITIVE HUB"',
    'progress: "09 \u00b7 FORGE \u2014 PROGRESS CENTRE"'
  ]) assert.ok(app.includes(mapping), `missing breadcrumb system mapping: ${mapping}`);
  assert.match(html, /id="current-system"/);
  assert.match(html, /PRO ACADEMY \u00b7 STUDY WORKSPACE/);
  assert.match(html, /not a curated or verified professional-player, matchup or tournament-set archive/i);
  assert.match(app, /const DESTINATIONS/);
});

test("active UI copy does not expose retired workspace names", () => {
  assert.doesNotMatch(html, /Study Room/);
  assert.doesNotMatch(html, /Mechanics Lab/);
  assert.doesNotMatch(app, /Study Room plan/);
  assert.doesNotMatch(app, /Open full Study Room/);
  assert.match(app, /Open full training plan/);
});
