// v16.0.0 "Visual Remaster" — the app-wide visual reference contract.
//
// The reference guide (VISUAL_REFERENCES) makes the app-wide design orders
// testable:
//   1. the shell identity is strictly violet (primary) + cyan (secondary);
//      gold is reserved for genuine rank/award/warning semantics and never
//      appears in decorative gradients;
//   2. the hero band renders ORIGINAL SAGE artwork in the dark-fantasy
//      violet-blue mood, with provenance recorded;
//   3. the target screenshot's illustrative numbers (Gold IV, 68% win rate,
//      68W–32L, +2.3%, 72% progress, "Seiten Taisei") must NEVER be copied
//      into the product — data comes from real stores or honest empty states;
//   4. the quick actions live in the violet-tinted container from the target;
//   5. there is exactly ONE global navigation system (the six-pillar sidebar);
//      page-local dest-tabs stay page-local;
//   6. readable body typography is preserved (14px body — never shrunk);
//   7. every sidebar destination resolves to a real view section.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const shell = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const coachView = readFileSync(new URL("../src/coach-view.js", import.meta.url), "utf8");
const coachCss = readFileSync(new URL("../src/coach-view.css", import.meta.url), "utf8");
const valhallan = readFileSync(new URL("../src/valhallan.css", import.meta.url), "utf8");
const coachdeck = readFileSync(new URL("../src/coachdeck.css", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../docs/ASSET_SOURCES.json", import.meta.url), "utf8"));

test("the identity gradient and aurora line are strictly violet→cyan (gold never decorative)", () => {
  const gradient = styles.match(/--ember-gradient:([^;]+);/)?.[1] ?? "";
  assert.match(gradient, /#8B5CF6/, "the gradient starts at Hattori Violet");
  assert.match(gradient, /#4CC9F0/, "the gradient ends at Arc Cyan");
  assert.doesNotMatch(gradient, /FFB800/, "no gold stop in the identity gradient");
  const aurora = styles.match(/--aurora-line:([^;]+);/)?.[1] ?? "";
  assert.doesNotMatch(aurora, /255,184,0/, "no gold stop in the aurora line");
  // The background's bottom wash is cyan, not the old amber glow.
  const bodyBlock = styles.slice(styles.indexOf("body{"), styles.indexOf("body{") + 900);
  assert.doesNotMatch(bodyBlock, /rgba\(255,184,0,.035\)/, "the amber bottom wash is gone");
  assert.match(bodyBlock, /rgba\(76,201,240,.045\)/, "a cyan bottom wash replaced it");
  // Semantic gold tokens survive for rank/award/warning semantics.
  assert.match(styles, /--gold:#FFB800/, "the semantic gold token remains");
});

test("decorative cyan+gold gradients were converted to cyan+violet", () => {
  assert.doesNotMatch(coachdeck, /linear-gradient\(180deg, #00E5FF, #FFB800\)/, "the deck today-bar is converted");
  assert.match(coachdeck, /linear-gradient\(180deg, #4CC9F0, #8B5CF6\)/);
  assert.doesNotMatch(valhallan, /rgba\(0,229,255,\.2\),rgba\(255,184,0,\.16\)/);
  assert.doesNotMatch(valhallan, /rgba\(0,229,255,\.08\),rgba\(255,184,0,\.05\)/);
  assert.doesNotMatch(valhallan, /rgba\(0,229,255,\.1\),rgba\(255,184,0,\.06\)/);
});

test("the hero band + Training Focus card render original SAGE artwork with recorded provenance", () => {
  for (const file of ["assets/img/hero/sage-hero-violet-moon.webp", "assets/img/hero/sage-focus-drill.webp"]) {
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} ships`);
  }
  const sage = manifest.sageOriginalArtwork ?? [];
  assert.equal(sage.length, 2);
  for (const row of sage) {
    assert.equal(row.status, "active-v16");
    assert.match(row.source, /original composition/i, "each entry records originality");
  }
  assert.match(coachView, /coach-focus-art-provenance/, "the focus card carries its provenance line");
  assert.match(coachCss, /\.coach-focus-art-provenance/, "the provenance line is styled");
});

test("the reference screenshot's illustrative content never ships in the product", () => {
  for (const [name, text] of [["index.html", shell], ["coach-view.js", coachView]]) {
    assert.doesNotMatch(text, /Gold IV/, `${name}: no illustrative rank`);
    assert.doesNotMatch(text, /Seiten Taisei/, `${name}: no illustrative player name`);
    assert.doesNotMatch(text, /68W/, `${name}: no illustrative W/L`);
    assert.doesNotMatch(text, /\+2\.3%/, `${name}: no illustrative delta`);
    assert.doesNotMatch(text, /68% win/, `${name}: no illustrative win-rate copy`);
  }
  // The stats card renders only real snapshot values or an honest dash.
  assert.match(coachView, /No W\/L recorded yet/, "the honest W/L empty state is present");
  assert.match(coachView, /Not connected/, "the honest connection state is present");
});

test("quick actions live in the violet-tinted container with the target's label row", () => {
  assert.match(coachView, /coach-quick-shell/, "the container exists in the template");
  assert.match(coachView, /Quick Actions/, "the container carries the target's label");
  assert.match(coachView, /Each one runs a real workspace workflow/, "the label hint stays honest");
  assert.match(coachCss, /\.coach-quick-shell/, "the container is styled");
  assert.match(coachCss, /rgba\(139, 92, 246, 0\.10\)/, "the violet tint matches the target treatment");
  // The four tiles are generated from the frozen action registry — pin both.
  assert.match(coachView, /\$\{QUICK_ACTIONS\.map\(\(action, index\)/, "tiles come from the registry map");
  const registry = coachView.match(/const QUICK_ACTIONS = Object\.freeze\(\[[\s\S]*?\]\);/)?.[0] ?? "";
  assert.equal((registry.match(/id: "/g) ?? []).length, 4, "four quick actions: analyze / weaknesses / plan / ask");
  for (const label of ["Analyze My Last Match", "Find My Weaknesses", "Create a Training Plan", "Ask Hattori"]) {
    assert.ok(registry.includes(label), `the ${label} tile keeps the target's wording`);
  }
});

test("exactly one global navigation system exists; page tabs stay page-local", () => {
  assert.equal((shell.match(/class="nav nav-pillars"/g) ?? []).length, 1, "one six-pillar sidebar");
  assert.doesNotMatch(shell, /class="global-tabs|class="app-tabs/, "no second global tab system");
  assert.match(shell, /dest-tabs/, "page-local section tabs remain");
});

test("body typography stays readable (never shrunk to fit cards)", () => {
  assert.match(styles, /font:14px\/1\.55 var\(--font\)/, "the 14px body is intact");
});

test("every sidebar destination resolves to a real surface", () => {
  const navViews = [...shell.matchAll(/nav-item nav-dest[^>]* data-view="([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.ok(navViews.length >= 29, `expected the six-pillar registry (>=29), found ${navViews.length}`);
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  // Resolution contract: a view section, an R4 deep-link, or the home alias.
  const r4 = app.match(/const NAV_R4_VIEWS = Object\.freeze\(\{[^}]*\}\);/)?.[0] ?? "";
  const homeAlias = app.match(/const NAV_HOME_ALIAS = Object\.freeze\(\{[^}]*\}\);/)?.[0] ?? "";
  const unresolved = [...new Set(navViews)].filter((view) =>
    !shell.includes(`id="view-${view}"`) && !r4.includes(`${view}:`) && !homeAlias.includes(`${view}:`));
  assert.deepEqual(unresolved, [], "every nav destination resolves to a real surface");
  // The four delegated destinations keep their R4 deep-links (v12.6 + v15).
  for (const [view, tab] of [["device", "system-hub"], ["ghost", "ghost-study"], ["frame", "frame-academy"], ["dodge", "dodge-intelligence"]]) {
    assert.match(r4, new RegExp(`${view}: "${tab}"`), `${view} deep-links into the R4 ${tab} page`);
  }
  // Home keeps the coach workspace as its landing surface (v12.6 order).
  assert.match(homeAlias, /home: "ai"/, "Home lands on the coach workspace");
  assert.match(shell, /<section class="view active" id="view-ai">/, "the AI Coach workspace is the landing view");
});

test("the Forge Modules launchpad maps every tile to a real destination", () => {
  const card = coachView.match(/function renderModulesCard\(\)[\s\S]*?^  \}/m)?.[0] ?? "";
  for (const view of ["intelligence", "pro", "codex", "replays", "device"]) {
    assert.match(card, new RegExp(`view: "${view}"`), `the ${view} tile is wired`);
  }
  assert.match(card, /data-module-more/, "the More tile opens the directory");
  assert.match(coachView, /closest\("\[data-module-more\]"\)/, "the More tile has a click handler in the coach workspace");
});
