/**
 * v13.1.0 "Artwork Exact" → v16.0.0 "Six Pillars" — the shell keeps the
 * customer's approved interface artwork (SAGE FORGE AI Coach Interface.png)
 * as the visual master (hero band, topbar line-up, composer, Training
 * Focus) while the sidebar is restructured into the product specification's
 * six pillars per the 2026-11-25 order:
 *
 *  - Six pillar groups (Command Centre / Training Dojo / Weapon & Legend
 *    Lab / Match & Replay Lab / Pro Study & Tournaments / Adaptive Coach &
 *    Performance) with collapsible heads and every workspace reachable.
 *  - Home is the artwork's landing view: the coach workspace (hero band, tab
 *    bar, conversation, quick actions, composer, Training Focus, right rail).
 *  - The topbar carries the artwork's line-up: title, an honest
 *    Connected/Offline pill (server reachability only), the version chip,
 *    the reminders bell and the settings gear. The breadcrumb chips stay in
 *    the DOM hidden so the system-name contract keeps its data; a visible
 *    pillar chip carries the six-pillar orientation.
 *  - Nothing from the artwork's sample data (Seiten Taisei / Gold IV / 68% /
 *    68W-32L) is ever hardcoded — every slot binds to real local stores and
 *    prints honest empty states.
 *  - Every feature the artwork's surface removed from sight remains real:
 *    the Forge Modules grid, the Ctrl K directory, Shift+R, the settings
 *    gear and the deck destination.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const view = readFileSync(new URL("../src/coach-view.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/coach-view.css", import.meta.url), "utf8");
const remaster = readFileSync(new URL("../src/remaster.css", import.meta.url), "utf8");

test("the sidebar is the six-pillar structure, chip-free, artwork-styled", () => {
  const nav = html.split('<nav class="nav')[1]?.split("</nav>")[0] ?? "";
  const pillars = [...nav.matchAll(/class="nav-pillar-name">([^<]+)<\/span>/g)].map(([, label]) => label);
  assert.deepEqual(pillars, [
    "Command Centre",
    "Training Dojo",
    "Weapon &amp; Legend Lab",
    "Match &amp; Replay Lab",
    "Pro Study &amp; Tournaments",
    "Adaptive Coach &amp; Performance"
  ]);
  assert.equal([...nav.matchAll(/class="nav-item nav-dest/g)].length, 30, "all 30 real workspaces are one click away (v15 adds Dodge Intelligence)");
  assert.doesNotMatch(nav, /nav-dest-num|nav-state|nav-count|GROWING/);
});

test("the artwork entries that live in the R4 workspace deep-link for real", () => {
  assert.match(app, /NAV_R4_VIEWS = Object\.freeze\(\{ device: "system-hub", ghost: "ghost-study", frame: "frame-academy", dodge: "dodge-intelligence" \}\)/);
  assert.match(app, /forge:open-r4.*detail: \{ tab: r4Tab \}/);
});

test("Home is the artwork landing: coach workspace active by default", () => {
  assert.match(html, /<body data-forge-view="ai">/);
  assert.match(html, /<section class="view active" id="view-ai">/);
  assert.match(html, /<section class="view" id="view-overview">/);
  assert.match(app, /navigate\("home"\);/);
  assert.match(app, /NAV_HOME_ALIAS = Object\.freeze\(\{ home: "ai" \}\)/);
  // the deck keeps existing and stays reachable from the directory
  assert.match(html, /data-command-view="overview"/);
  assert.match(html, /id="view-overview"/);
});

test("the topbar matches the artwork line-up and stays honest", () => {
  assert.match(html, /Brawlhalla <em[^>]*>•<\/em> Pro Coach/);
  assert.match(html, /<span class="patch-pill"><span class="tiny-dot"><\/span> v17\.0\.0<\/span>/);
  assert.match(html, /class="notice-bell"/);
  assert.match(html, /class="topbar-icon-btn" data-view="settings"[^>]*aria-label="Settings &amp; privacy"/);
  // breadcrumb data stays in the DOM but is not visible chrome; the visible
  // pillar chip carries the six-pillar orientation instead
  assert.match(html, /id="current-system" hidden>/);
  assert.match(html, /id="current-section" hidden>/);
  assert.match(html, /id="current-pillar" hidden>/);
  // removed chips keep their entry points
  assert.match(html, /id="command-open"[^>]*hidden/);
  assert.match(html, /id="forge-tour-launch"/);
  assert.match(app, /#forge-core-open"\)\?\.addEventListener/);
});

test("the hero band is the artwork's key-art quote band with the real player card", () => {
  const aiView = html.split('id="view-ai"')[1]?.split('id="view-scenario"')[0] ?? "";
  assert.doesNotMatch(aiView, /DESTINATION 02/);
  assert.match(aiView, /coach-hero-quote/);
  assert.match(css, /min-height: 132px/);
});

test("quick actions carry the artwork styling with the first card featured", () => {
  assert.match(view, /index === 0 \? " is-featured" : ""/);
  assert.match(css, /\.coach-quick-btn\.is-featured/);
});

test("the composer is the artwork card: input on top, three tools bottom-left, purple send bottom-right", () => {
  assert.match(view, /coach-composer-bar/);
  assert.match(css, /\.coach-composer \{[\s\S]*?display: grid/);
  assert.match(css, /\.coach-composer-bar \{ display: flex; align-items: center; justify-content: space-between/);
  assert.match(css, /background: linear-gradient\(120deg, #8B5CF6, #7C6CF0\)/);
});

test("Training Focus shows the artwork's Your Progress head with the honest ring", () => {
  assert.match(view, /YOUR PROGRESS/);
  assert.match(view, /coach-focus-progress-head/);
  assert.match(view, /coach-focus-progress-body/);
  assert.match(css, /\.coach-focus-progress-body/);
});

test("no artwork sample data is ever hardcoded", () => {
  assert.doesNotMatch(view, /Seiten Taisei/);
  assert.doesNotMatch(view, /Gold IV/);
  assert.doesNotMatch(view, /68W/);
  assert.doesNotMatch(app, /Seiten Taisei/);
});

test("the sidebar note and modules grid keep every removed destination reachable", () => {
  assert.match(html, /class="sidebar-note"/);
  assert.match(view, /label: "Research", view: "codex"/);
  assert.match(view, /label: "Device", view: "device"/);
  assert.match(view, /data-module-more/);
  assert.match(remaster, /\.sidebar-note/);
  assert.match(remaster, /\.topbar-icon-btn/);
});
