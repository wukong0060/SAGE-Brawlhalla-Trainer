// Builder suite shell wiring (v11.0.0) — the four new workspaces and two
// Settings panels are registered in the shell exactly like every other view.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/builder-ui.js", import.meta.url), "utf8");
const search = readFileSync(new URL("../src/global-search.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/valhallan.css", import.meta.url), "utf8");

test("the four v10 workspaces exist as shell views with heading and root", () => {
  for (const view of ["combo-routes", "weapon-matrix", "passport", "graph"]) {
    assert.match(html, new RegExp(`id="view-${view}"`), `section #view-${view}`);
    assert.match(html, new RegExp(`id="${view === "combo-routes" ? "combo-routes" : view === "weapon-matrix" ? "weapon-matrix" : view === "passport" ? "passport" : "graph"}-root"`));
  }
  assert.match(html, /TRAINING LAB · COMBO ROUTE BUILDER/);
  assert.match(html, /COMPETITIVE HUB · WEAPON INTERACTION MATRIX/);
  assert.match(html, /PROGRESS CENTRE · SKILL PASSPORT/);
  assert.match(html, /KNOWLEDGE CODEX · KNOWLEDGE GRAPH/);
});

test("every destination nav of a group lists the new member tab", () => {
  // Training Lab has 7 member sections since v14 (Road to Chosen joins the tab bar); each nav lists combo-routes.
  assert.equal((html.match(/data-view="combo-routes">Combo routes<\/button>/g) ?? []).length, 7);
  assert.equal((html.match(/data-view="weapon-matrix">Weapon matrix<\/button>/g) ?? []).length, 5);
  assert.equal((html.match(/data-view="passport">Skill passport<\/button>/g) ?? []).length, 3);
  assert.equal((html.match(/data-view="graph">Knowledge graph<\/button>/g) ?? []).length, 3);
});

test("the §12 nine-destination registry is unchanged in count and gains only tab members", () => {
  assert.match(app, /\{ num: "03", name: "Training Lab", views: \["pro", "scenario", "library", "curriculum", "simulator", "combo-routes", "journey", "dodge"\] \}/);
  assert.match(app, /\{ num: "06", name: "Knowledge Codex", views: \["codex", "atlas", "graph"\] \}/);
  assert.match(app, /\{ num: "08", name: "Competitive Hub", views: \["competitive", "academy", "striking", "synergy", "weapon-matrix"\] \}/);
  assert.match(app, /\{ num: "09", name: "Progress Centre", views: \["progress", "profile", "passport"\] \}/);
  const destinations = app.match(/const DESTINATIONS = \[([\s\S]*?)\];/)[1];
  assert.equal((destinations.match(/\{ num: /g) ?? []).length, 9, "exactly nine destinations remain");
});

test("navigate() renders the new views and the palette reaches them", () => {
  for (const fn of ["renderComboRoutesPage", "renderWeaponMatrixPage", "renderPassportPage", "renderGraphPage"]) {
    assert.match(app, new RegExp(`if \\(resolved === "${fn === "renderComboRoutesPage" ? "combo-routes" : fn === "renderWeaponMatrixPage" ? "weapon-matrix" : fn === "renderPassportPage" ? "passport" : "graph"}"\\) ${fn}\\(\\)`));
  }
  for (const view of ["combo-routes", "weapon-matrix", "passport", "graph"]) {
    assert.match(html, new RegExp(`data-command-view="${view}"`));
  }
  assert.match(app, /initBuilderUi\(/);
  assert.match(app, /getCurriculumResults: \(\) => loadCurriculumResults\(browserStorage\)/);
});

test("settings hub hosts the ForgeCore registry and Universal File Hub panels", () => {
  assert.match(app, /id="forgecore-panel"/);
  assert.match(app, /id="filehub-panel"/);
  assert.match(app, /renderForgeCorePanel\(\);/);
  assert.match(app, /renderFileHubPanel\(\);/);
  assert.match(ui, /export function renderForgeCorePanel/);
  assert.match(ui, /export function renderFileHubPanel/);
});

test("global search indexes saved routes and capped graph nodes", () => {
  assert.match(search, /\["route", "combo-routes", "routes", "detail"\]/);
  assert.match(search, /\["graph-node", "graph", "graphNodes", "detail"\]/);
  assert.match(app, /routes: loadRoutes\(browserStorage\)/);
  assert.match(app, /graphNodes: buildKnowledgeGraph\(\{\}\)/);
});

test("the builder stylesheet exists with the honest-envelope components", () => {
  for (const marker of [".matrix-grid", ".combo-step", ".passport-band", ".graph-svg", ".builder-callout", ".builder-boundaries"]) {
    assert.ok(css.includes(marker), `${marker} styled`);
  }
});
