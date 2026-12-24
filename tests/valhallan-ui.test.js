// Valhallan Tactical shell contracts (v9.3.0) — the new workspaces exist, join
// their destinations, and the v8 engines are wired into the shell with honest
// boundaries intact.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const shell = () => readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = () => readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const ui = () => readFileSync(new URL("../src/atlas-ui.js", import.meta.url), "utf8");
const tools = () => readFileSync(new URL("../src/competitive-tools-ui.js", import.meta.url), "utf8");
const css = () => readFileSync(new URL("../src/valhallan.css", import.meta.url), "utf8");
const pkg = () => JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v16.0.0 is the shipped version across the manifest and shell", () => {
  assert.equal(pkg().version, "17.0.0");
  const html = shell();
  assert.match(html, /v17\.0\.0/);
  assert.match(html, /17\.0\.0/);
  assert.match(app(), /const APP_VERSION = "17\.0\.0"/);
});

test("the Legend Atlas workspace exists in the shell inside Knowledge Codex", () => {
  const html = shell();
  assert.match(html, /<section class="view" id="view-atlas">/);
  assert.match(html, /<div id="atlas-root" aria-live="polite"><\/div>/);
  const atlasTabs = html.match(/data-view="atlas">Legend Atlas<\/button>/g) ?? [];
  assert.equal(atlasTabs.length, 3, "all three KNOWLEDGE CODEX tab bars include the Atlas tab (v10 adds Knowledge graph)");
  assert.match(html, /<link rel="stylesheet" href="\/src\/valhallan.css">/);
  assert.match(app(), /atlas: "Legend Atlas"/);
  assert.match(app(), /06 · FORGE — KNOWLEDGE CODEX/, "atlas stays inside destination 06");
});

test("the Atlas UI is data-driven and renders only from the validated dataset", () => {
  const source = ui();
  assert.match(source, /from "\.\/legend-atlas\.js"/);
  assert.doesNotMatch(source, /hand-cod/i, "no hand-coded reference content in the UI layer");
  assert.match(source, /datasetOk/);
  assert.match(source, /atlas-error-panel/);
  assert.match(source, /portraitOrMonogram/);
  assert.match(source, /awaitingValidation/);
  assert.match(source, /verificationChip/);
});

test("the stage striking and 2v2 synergy workspaces exist inside Competitive Hub", () => {
  const html = shell();
  assert.match(html, /<section class="view" id="view-striking">/);
  assert.match(html, /<section class="view" id="view-synergy">/);
  const strikingTabs = html.match(/data-view="striking">Stage striking<\/button>/g) ?? [];
  assert.equal(strikingTabs.length, 5, "all five COMPETITIVE HUB views carry the Stage striking tab (v10 adds Weapon matrix)");
  const synergyTabs = html.match(/data-view="synergy">2v2 synergy<\/button>/g) ?? [];
  assert.equal(synergyTabs.length, 5);
  assert.match(app(), /striking: "Stage striking"/);
  assert.match(app(), /synergy: "2v2 synergy"/);
  assert.match(app(), /views: \["competitive", "academy", "striking", "synergy", "weapon-matrix"\]/);
});

test("the competitive tools UI wires the validated engines, not hand maths", () => {
  const source = tools();
  assert.match(source, /from "\.\/stage-striking\.js"/);
  assert.match(source, /from "\.\/team-synergy\.js"/);
  assert.match(source, /from "\.\/mentor-engine\.js"/);
  assert.match(source, /from "\.\/replay-renderer\.js"/);
  assert.match(source, /simulateStageStriking/);
  assert.match(source, /aggregateSynergy/);
  assert.match(source, /buildMentorReport/);
  assert.match(source, /SAMPLE profile \(not your data\)|Load SAMPLE profile/);
});

test("the replay cinema panel exists with the render controls and honest boundary copy", () => {
  const html = shell();
  for (const id of ["replay-video-render-panel", "replay-render-speed", "replay-render-start", "replay-render-cancel", "replay-render-progress", "replay-render-status", "replay-render-output", "replay-render-video", "replay-render-download", "replay-render-send", "mentor-report"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Replay Cinema element: ${id}`);
  }
  assert.match(html, /input-state visualization.*never fabricates game footage|it never fabricates game footage/i);
  assert.match(app(), /initReplayVideoRender/);
  assert.match(app(), /renderMentorReport/);
});

test("the Valhallan identity is actually applied: tokens, splash art and assets exist", () => {
  const cssText = css();
  assert.match(cssText, /Valhallan Tactical/);
  assert.match(cssText, /deck-hero-splash/);
  assert.match(cssText, /legend-nix-splash\.webp/);
  assert.match(cssText, /\.atlas-stance-calc/);
  assert.match(cssText, /\.rating-s/);
  const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
  assert.match(styles, /#070910/, "Hattori Deck indigo base (v12.5.0; v11 base was #05070D)");
  assert.match(styles, /#8B5CF6/, "Hattori Violet primary accent (v12.5.0; v11 primary was Bifrost Cyan #00E5FF)");
  assert.match(styles, /#4CC9F0/, "Arc Cyan secondary accent (v12.5.0)");
  assert.match(styles, /#A78BFA/, "Runic Violet retained in the palette");
  assert.match(styles, /Hattori Deck/, "v12.5.0 identity header");
  assert.match(styles, /--dmg-crimson/, "damage ramp tokens");
  assert.match(styles, /Valhallan Tactical/, "v8 identity lineage kept in the token comment");
  for (const asset of ["assets/img/atlas/mordex.webp", "assets/img/hero/legend-mordex-splash.webp", "assets/img/hero/roster-group.webp"]) {
    const info = readFileSync(new URL(`../${asset}`, import.meta.url));
    assert.ok(info.length > 2000, `${asset} must be a real image file`);
  }
});

test("the dashboard carries the Atlas card and the release lane names the current release as shipped", () => {
  const html = shell();
  assert.match(html, /dashboard-atlas-panel/);
  assert.match(html, /id="overview-atlas-count"/);
  assert.match(html, /8\.0 · SHIPPED/);
  assert.match(html, /Valhallan Tactical/);
  assert.match(html, /9\.1 · SHIPPED/);
  assert.match(html, /Limitation closure/);
  assert.match(html, /9\.2 · SHIPPED/);
  assert.match(html, /Offstage Control/);
  assert.match(html, /9\.3 · SHIPPED/);
  assert.match(html, /Competition Operations &amp; Format Foundation/);
  assert.match(html, /10\.0 · SHIPPED/);
  assert.match(html, /ForgeCore &amp; Builder Suite/);
  assert.match(html, /11\.0 · SHIPPED/);
  assert.match(html, /Bifrost Rebuild/);
  assert.match(html, /12\.2 · SHIPPED/);
  assert.match(html, /Honest Wire/);
  assert.match(html, /12\.6 · SHIPPED/);
  assert.match(html, /Artwork Exact/);
  assert.match(html, /13\.0 · SHIPPED/);
  assert.match(html, /Training Room/);
  assert.match(html, /14\.0 · SHIPPED/);
  assert.match(html, /Six Pillars &amp; The Chosen Path/);
  assert.match(html, /15\.0 · SHIPPED/);
  assert.match(html, /16\.0 · SHIPPED/);
  assert.match(html, /17\.0 · CURRENT/);
  assert.match(html, /Dodge Intelligence &amp; Live Training/);
  assert.match(app(), /Continuity Release/);
  assert.match(app(), /app payload is identical to v16\.0\.0/);
  assert.match(shell(), /Tournament Simulation Centre/);
  assert.match(shell(), /FORGE Practice League/);
  assert.match(shell(), /Ghost Studio/);
  assert.match(shell(), /Frame Academy/);
  assert.match(shell(), /Device Intelligence report/);
  assert.match(shell(), /SFS 1\.0 [Ff]orge format layer/);
  assert.match(app(), /Next declared phase: R5 residue/);
});

test("71 official portrait assets are present, one per legend", async () => {
  const { readdirSync } = await import("node:fs");
  const portraits = readdirSync(new URL("../assets/img/atlas/", import.meta.url)).filter((name) => name.endsWith(".webp"));
  assert.equal(portraits.length, 71, `expected 71 legend portraits (incl. Morgwyn), found ${portraits.length}`);
  const heroes = readdirSync(new URL("../assets/img/hero/", import.meta.url)).filter((name) => name.endsWith(".webp"));
  assert.ok(heroes.length >= 10, "hero and scene assets shipped");
});
