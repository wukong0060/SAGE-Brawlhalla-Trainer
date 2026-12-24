// v16.0.0 — companion art + motion layer contracts.
// v15 swapped the coach surfaces to OFFICIAL Brawlhalla artwork (the customer
// directive: no AI-generated interpretation on screen, use Brawlhalla assets
// for any art). The retired v12.4 generated files stay in the repo with their
// provenance intact (docs/ASSET_SOURCES.json) but render on NO surface, and
// the "no AI-hint text on screen" rule is pinned here. The mascot motion
// layer keeps its seven states and both reduced-motion guards, unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";

const coachView = readFileSync(new URL("../src/coach-view.js", import.meta.url), "utf8");
const coachCss = readFileSync(new URL("../src/coach-view.css", import.meta.url), "utf8");
const shell = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const companionUi = readFileSync(new URL("../src/companion/ui.js", import.meta.url), "utf8");
const companionCss = readFileSync(new URL("../src/companion/companion.css", import.meta.url), "utf8");
const mascot = readFileSync(new URL("../src/companion/mascot.js", import.meta.url), "utf8");
const orb = readFileSync(new URL("../src/ui/components/HattoriOrb.jsx", import.meta.url), "utf8");
const onboarding = readFileSync(new URL("../src/ui/components/OnboardingTour.jsx", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../docs/ASSET_SOURCES.json", import.meta.url), "utf8"));

test("official Brawlhalla assets back the coach surfaces; generated art renders nowhere", () => {
  assert.ok(existsSync(new URL("../assets/img/atlas/hattori.webp", import.meta.url)), "the official Hattori portrait ships");
  const portraitBytes = statSync(new URL("../assets/img/atlas/hattori.webp", import.meta.url)).size;
  assert.ok(portraitBytes < 200_000, `the portrait stays small for the low-end target, got ${portraitBytes}`);
  assert.match(coachView, /assets\/img\/atlas\/hattori\.webp/, "the coach avatar is the official portrait");
  assert.match(shell, /assets\/img\/atlas\/hattori\.webp/, "the shell player card uses the official portrait");
  assert.match(orb, /assets\/img\/atlas\/hattori\.webp/, "the Hattori orb uses the official portrait");
  // v16.0.0 Visual Remaster: the hero band + Training Focus card render the
  // two ORIGINAL SAGE artworks (the reference guide mandates an original
  // dark-fantasy violet-blue hero visual); provenance is recorded in the
  // manifest and pinned below. roster-group stays on disk for its other
  // reference uses but no longer renders on the coach hero band.
  assert.match(shell, /assets\/img\/hero\/sage-hero-violet-moon\.webp/, "the hero band uses the original SAGE hero artwork");
  assert.match(coachView, /assets\/img\/hero\/sage-focus-drill\.webp/, "the Training Focus card uses the original SAGE focus artwork");
  assert.doesNotMatch(shell, /assets\/img\/hero\/roster-group\.webp/, "the roster asset no longer renders on the hero band");
  // The retired generated files render on NO surface.
  for (const surface of [coachView, shell, orb]) {
    assert.doesNotMatch(surface, /hattori-companion-art\.webp/, "the generated avatar must not render anywhere");
    assert.doesNotMatch(surface, /companion-banner\.webp/, "the generated banner must not render anywhere");
  }
  // The retired files still exist with their provenance (never deleted silently).
  for (const file of ["assets/img/companion/hattori-companion-art.webp", "assets/img/hero/companion-banner.webp"]) {
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} stays archived`);
    const entry = (manifest.originalForgeArt ?? []).find((row) => row.file === file);
    assert.ok(entry, `${file} keeps its provenance entry`);
    assert.match(entry.sourceType, /Original Forge artwork/);
  }
  assert.match(manifest.note ?? "", /Blue Mammoth/i, "the manifest states the official-art copyright");
  // v16 original artwork: both files exist on disk and carry full provenance.
  const sage = manifest.sageOriginalArtwork ?? [];
  assert.equal(sage.length, 2, "two original SAGE artwork entries are recorded");
  for (const row of sage) {
    assert.ok(existsSync(new URL(`../${row.file}`, import.meta.url)), `${row.file} ships`);
    assert.match(row.sourceType, /Original SAGE artwork/);
    assert.match(row.rights, /SAGE FORGE/);
    assert.match(row.rendersOn, /#coach-hero-band|Training Focus/);
  }
  assert.match(coachView, /Original SAGE artwork/, "the on-panel provenance line is present");
});

test("no AI-hint text renders on any coach surface (v15 customer rule)", () => {
  for (const [name, text] of [["coach-view.js", coachView], ["index.html", shell], ["HattoriOrb.jsx", orb], ["OnboardingTour.jsx", onboarding]]) {
    assert.doesNotMatch(text, /AI-generated/i, `${name} must not carry AI-generated wording`);
    assert.doesNotMatch(text, /AI generated/i, `${name} must not carry AI generated wording`);
    assert.doesNotMatch(text, /original Forge artwork/i, `${name} must not carry the old generated-art label`);
  }
  assert.match(coachView, /official Brawlhalla legend portrait/i, "the official-asset attribution is on screen instead");
});

test("the mascot motion layer is state-aware and honestly disabled", () => {
  assert.match(companionUi, /mascotBox\.dataset\.state = resolved\.id/, "ui.js exposes the state to CSS");
  for (const state of ["idle", "attentive", "talking", "coaching", "celebrating", "napping", "alarmed"]) {
    assert.match(companionCss, new RegExp(`\\.companion-mascot\\[data-state="${state}"\\] img`), `motion for ${state}`);
  }
  for (const keyframe of ["mascot-idle-float", "mascot-talk-bounce", "mascot-celebrate-hop", "mascot-alarmed-shake", "mascot-nap-sway"]) {
    assert.match(companionCss, new RegExp(`@keyframes ${keyframe}`));
  }
  // double-guarded: app preference + OS media query
  assert.match(companionCss, /html\[data-pref-motion="reduced"\] \.companion-mascot img \{ animation: none !important; \}/);
  assert.match(companionCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(coachCss, /html\[data-pref-motion="reduced"\] \.coach-welcome-avatar \{ animation: none; \}/);
  assert.match(coachCss, /@media \(prefers-reduced-motion: reduce\)/);
});

test("the state-driven mascot art files referenced by mascot.js all exist", () => {
  const arts = [...mascot.matchAll(/art: "(assets\/img\/companion\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(arts.length >= 7, `expected at least 7 state art files, found ${arts.length}`);
  for (const art of arts) {
    assert.ok(existsSync(new URL(`../${art}`, import.meta.url)), `${art} must exist on disk`);
  }
});
