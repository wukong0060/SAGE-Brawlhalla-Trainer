/**
 * v12.5.0 "Hattori Deck" — the approved AI Coach interface artwork, rebuilt
 * as real components. This suite pins the artboard contract: the hero band
 * (quote + real player card), the tab bar with docked route pills, the
 * welcome card, the four quick actions, the composer with its purple send,
 * the powered-by line, and the right rail (Your Stats / Recent Activity /
 * Forge Modules / Priorities). Every dynamic value must come from a real
 * store — the artwork's sample numbers (Seiten Taisei / Gold IV / 68%) are
 * sample data in the customer's picture and are NEVER hardcoded here.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const view = readFileSync(new URL("../src/coach-view.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/coach-view.css", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const remaster = readFileSync(new URL("../src/remaster.css", import.meta.url), "utf8");

test("the AI Coach page carries the hero band: quote, provenance art and a real player card", () => {
  const aiView = html.split('id="view-ai"')[1]?.split('id="view-scenario"')[0] ?? "";
  assert.match(aiView, /coach-hero-band/);
  assert.match(aiView, /Train Smart\. Play Better\./);
  assert.match(aiView, /id="coach-player-card"/);
  assert.match(aiView, /id="coach-player-name"/);
  assert.match(aiView, /id="coach-player-rank"/);
  // the player card navigates to the real profile workspace — it is a button, not a decoration
  assert.match(aiView, /data-view="profile"[^>]*title="Open your player profile"/);
  // official-asset attribution stays on-panel (v15: the customer's no-AI-art rule)
  assert.match(aiView, /official Brawlhalla legend portrait/);
  assert.doesNotMatch(aiView, /AI-generated/i);
});

test("the tab bar hosts the four coach sections and the docked route pills", () => {
  assert.match(html, /id="coach-tabbar"/);
  for (const label of ["AI Coach", "Training", "Analysis", "Progress"]) {
    assert.ok(html.includes(`>${label}</button>`), `missing coach tab: ${label}`);
  }
  assert.match(html, /id="coach-mode-dock"/);
  // the coach view physically moves its route bar into the tab bar host
  assert.match(view, /coach-mode-dock/);
  assert.match(view, /routeBarHost\.append\(routeBarNode\)/);
});

test("the welcome card greets the real local profile, never a hardcoded name", () => {
  assert.match(view, /id="coach-welcome"/);
  assert.match(view, /Welcome back, <em>/);
  assert.match(view, /snapshot\.playerName \|\| "Local profile"/);
  assert.doesNotMatch(view, /Seiten Taisei/);
});

test("the four quick actions carry the artboard labels and stay real workflows", () => {
  for (const label of ["Analyze My Last Match", "Find My Weaknesses", "Create a Training Plan", "Ask Hattori"]) {
    assert.ok(view.includes(label), `missing quick action label: ${label}`);
  }
  // Ask Hattori still routes through the real deterministic engine + concept row
  assert.match(view, /id === "explain-concept"[^}]*toggleConceptRow/s);
});

test("the composer matches the artboard: purple send, three real shortcut tools, powered-by line", () => {
  assert.match(view, /coach-send-btn/);
  assert.match(view, /Ask me anything about Brawlhalla/);
  for (const target of ["replays", "watch", "intelligence"]) {
    assert.match(view, new RegExp(`coach-tool-btn" data-view="${target}"`));
  }
  assert.match(view, /FORGE AI is powered by advanced analysis and real coaching logic\./);
  assert.match(css, /\.coach-send-btn/);
  assert.match(css, /\.coach-power-line/);
});

test("the rail hosts Your Stats, Recent Activity, Forge Modules and Priorities", () => {
  for (const marker of ["YOUR STATS", "RECENT ACTIVITY", "FORGE MODULES", "CURRENT TRAINING FOCUS"]) {
    assert.ok(view.includes(marker), `missing rail card: ${marker}`);
  }
  for (const tile of ['label: "Analysis"', 'label: "Training"', 'label: "Research"', 'label: "Replay"', 'label: "Device"', 'label: "More"']) {
    assert.ok(view.includes(tile), `missing module tile: ${tile}`);
  }
  // the More tile opens the real command palette, not a dead end
  assert.match(view, /data-module-more/);
  assert.match(view, /#command-open"\)\?\.click\(\)/);
  assert.match(css, /\.coach-modules-grid/);
  assert.match(css, /\.coach-stat-ring/);
});

test("Your Stats renders only real ranked-snapshot numbers with honest empty states", () => {
  // the data comes from buildCoachData reading the stored competitive snapshot
  assert.match(app, /statWinRate/);
  assert.match(app, /tier: latestSnap\?\.tier/);
  // empty states are printed, nothing invented
  assert.match(view, /No W\/L recorded yet\./);
  assert.match(view, /Forge shows only data your own sync returned\./);
  assert.doesNotMatch(view, /68%/);
  assert.doesNotMatch(view, /Gold IV/);
});

test("the training focus card shows the contract with a real completeness ring", () => {
  assert.match(view, /coach-focus-art/);
  assert.match(view, /Start Drill/);
  assert.match(view, /Contract<br>complete/);
  assert.match(view, /the share of the five real focus-contract rows/);
  assert.match(css, /\.coach-focus-grid/);
});

test("the sidebar carries the SAGE FORGE brand, FORGE Core card and ecosystem footer", () => {
  assert.match(html, /brand-glyph/);
  assert.match(html, /SAGE<\/strong><strong class="brand-forge">FORGE<\/strong>/);
  assert.match(html, /FORGE Core<\/strong>/);
  assert.match(html, /id="forge-core-open"/);
  // the FORGE Core card opens the real R4 workspace — not a fake upgrade button
  assert.match(app, /#forge-core-open"\)\?\.addEventListener/);
  assert.match(app, /forge:open-r4/);
  assert.match(html, /eco-status/);
  assert.match(html, /All systems local/);
  assert.match(remaster, /\.core-card/);
  assert.match(remaster, /\.brand-glyph/);
});

test("the topbar carries the artboard title line and keeps the honest service pill", () => {
  assert.match(html, /Brawlhalla <em[^>]*>•<\/em> Pro Coach/);
  assert.match(html, /id="topbar-service-pill"/);
  assert.match(css, /\.service-pill\.svc-on/);
});

test("the design tokens define the purple-led Hattori Deck palette", () => {
  assert.match(styles, /--orange:#8B5CF6/, "primary accent token is Hattori Violet");
  assert.match(styles, /--cyan:#4CC9F0/, "secondary accent is Arc Cyan");
  assert.match(styles, /--bg:#070910/);
  assert.match(css, /coach-hero-band/);
});
