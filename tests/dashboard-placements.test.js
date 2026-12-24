// Dashboard placements engine (v11.0.0 "Bifrost Rebuild") — the ten-band
// dashboard registry, fail-closed order validation, move helpers, storage
// round-trip, DOM reordering and index.html band coverage.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DASHBOARD_SECTIONS, DEFAULT_PLACEMENT_ORDER, PLACEMENTS_STORE_KEY,
  PLACEMENTS_SCHEMA_VERSION, normalizePlacementOrder, loadPlacements,
  savePlacements, resetPlacements, moveSection, applyPlacements
} from "../src/dashboard-placements.js";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const shell = readFileSync(new URL("../src/remaster.css", import.meta.url), "utf8");

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

function fakeHost() {
  const children = [];
  return {
    children,
    appendChild(node) { children.push(node); node.parentNode = this; },
    textContentSet() { children.length = 0; },
    set textContent(_) { children.length = 0; },
    querySelectorAll() { return []; },
    getAttribute: null
  };
}

function bandNode(id) {
  return { getAttribute: (name) => (name === "data-band" ? id : null) };
}

test("v16.0.0 release metadata aligns across npm and the shell", () => {
  assert.equal(pkg.version, "17.0.0");
  assert.match(html, /SAGE FORGE — Brawlhalla Player Development Platform · 17.0.0/);
  assert.match(app, /const APP_VERSION = "17\.0\.0";/);
});

test("the band registry covers every dashboard band exactly once", () => {
  assert.equal(DASHBOARD_SECTIONS.length, 10);
  const ids = DASHBOARD_SECTIONS.map((section) => section.id);
  assert.equal(new Set(ids).size, 10);
  for (const section of DASHBOARD_SECTIONS) {
    assert.match(section.label, /\S/);
    assert.match(section.description, /\S/);
  }
  assert.deepEqual(DEFAULT_PLACEMENT_ORDER, ids);
  // The shipped v11.0.0 layout moved the vitals band above the focus hero.
  assert.ok(DEFAULT_PLACEMENT_ORDER.indexOf("vitals") < DEFAULT_PLACEMENT_ORDER.indexOf("focus"), "vitals must precede focus by default");
});

test("index.html carries every band wrapper and the app applies placements", () => {
  for (const section of DASHBOARD_SECTIONS) {
    assert.match(html, new RegExp(`data-band="${section.id}"`), `missing band wrapper: ${section.id}`);
  }
  assert.match(html, /class="dash-band" data-band="briefing"/);
  assert.match(app, /applyDashboardPlacements/);
  assert.match(app, /from "\.\/dashboard-placements\.js"/);
  assert.match(app, /savePlacements\(browserStorage/);
  assert.match(app, /resetPlacements\(browserStorage\)/);
  assert.match(app, /Dashboard layout \(v11\.0\.0\)/);
});

test("normalizePlacementOrder drops unknown ids and re-appends missing bands", () => {
  const defaults = [...DEFAULT_PLACEMENT_ORDER];
  assert.deepEqual(normalizePlacementOrder(defaults), defaults);
  assert.equal(normalizePlacementOrder(null), null);
  assert.equal(normalizePlacementOrder("briefing"), null);
  assert.equal(normalizePlacementOrder({}), null);
  // Unknown ids are dropped, not rendered.
  assert.ok(!normalizePlacementOrder(["briefing", "ghost-band", "vitals"]).includes("ghost-band"));
  // Missing bands re-append in default order.
  const partial = normalizePlacementOrder(["activity", "briefing"]);
  assert.equal(partial.length, 10);
  assert.equal(partial[0], "activity");
  assert.equal(partial[1], "briefing");
  for (const id of DEFAULT_PLACEMENT_ORDER) assert.ok(partial.includes(id));
  // Duplicates collapse.
  assert.equal(normalizePlacementOrder(["briefing", "briefing"]).length, 10);
});

test("moveSection moves a band one slot and clamps at the edges", () => {
  const defaults = [...DEFAULT_PLACEMENT_ORDER];
  const moved = moveSection(defaults, "vitals", 1);
  assert.equal(moved.indexOf("vitals"), defaults.indexOf("vitals") + 1);
  assert.deepEqual(moveSection(defaults, "briefing", -1), defaults, "cannot move the first band up");
  assert.deepEqual(moveSection(defaults, "product-map", 1), defaults, "cannot move the last band down");
  assert.deepEqual(moveSection(defaults, "not-a-band", -1), defaults);
  // The input array is never mutated.
  assert.deepEqual(defaults, DEFAULT_PLACEMENT_ORDER);
});

test("placements round-trip through storage and fail closed on garbage", () => {
  const storage = fakeStorage();
  assert.deepEqual(loadPlacements(storage), [...DEFAULT_PLACEMENT_ORDER]);
  const order = moveSection([...DEFAULT_PLACEMENT_ORDER], "ai", -1);
  savePlacements(storage, order);
  assert.deepEqual(loadPlacements(storage), order);
  // Malformed payloads fall back to defaults instead of throwing.
  storage.setItem(PLACEMENTS_STORE_KEY, "{not json");
  assert.deepEqual(loadPlacements(storage), [...DEFAULT_PLACEMENT_ORDER]);
  storage.setItem(PLACEMENTS_STORE_KEY, JSON.stringify({ schema: PLACEMENTS_SCHEMA_VERSION + 7, order }));
  assert.deepEqual(loadPlacements(storage), [...DEFAULT_PLACEMENT_ORDER]);
  storage.setItem(PLACEMENTS_STORE_KEY, JSON.stringify({ schema: PLACEMENTS_SCHEMA_VERSION, order: ["briefing", 42] }));
  assert.equal(loadPlacements(storage).length, 10);
  // savePlacements with an invalid order returns defaults and stores nothing new.
  const before = storage.getItem(PLACEMENTS_STORE_KEY);
  assert.deepEqual(savePlacements(storage, null), [...DEFAULT_PLACEMENT_ORDER]);
  assert.equal(storage.getItem(PLACEMENTS_STORE_KEY), before);
  // Reset clears the store.
  resetPlacements(storage);
  assert.equal(storage.getItem(PLACEMENTS_STORE_KEY), null);
  assert.deepEqual(loadPlacements(storage), [...DEFAULT_PLACEMENT_ORDER]);
});

test("applyPlacements reorders the band wrappers and keeps trailing loose nodes", () => {
  const host = fakeHost();
  const briefing = bandNode("briefing");
  const vitals = bandNode("vitals");
  const trailing = { getAttribute: () => null }; // dynamically injected node
  const focus = bandNode("focus");
  host.appendChild(briefing);
  host.appendChild(trailing);
  host.appendChild(vitals);
  host.appendChild(focus);
  // Move vitals above briefing (its shipped position) — trailing node stays
  // attached to the band it originally followed. The returned order is always
  // the full normalized band list.
  const applied = applyPlacements(host, ["vitals", "briefing", "focus"]);
  assert.equal(applied[0], "vitals");
  assert.equal(applied[1], "briefing");
  assert.equal(applied[2], "focus");
  assert.equal(applied.length, 10);
  assert.equal(host.children[0], vitals);
  assert.equal(host.children[1], briefing);
  assert.equal(host.children[2], trailing, "loose node follows the band it originally trailed");
  assert.equal(host.children[3], focus);
  // Unknown ids in the order are ignored; every band survives.
  applyPlacements(host, ["focus", "ghost", "vitals"]);
  const ids = host.children.map((node) => node.getAttribute("data-band")).filter(Boolean);
  assert.deepEqual(ids.sort(), ["briefing", "focus", "vitals"]);
});

test("the placements stylesheet and settings surface exist", () => {
  assert.match(shell, /\.dash-band/);
  assert.match(shell, /\.dash-band-head/);
  assert.match(shell, /\.placement-controls/);
  assert.match(app, /settings-placement-rows/);
  assert.match(app, /settings-placements-reset/);
});
