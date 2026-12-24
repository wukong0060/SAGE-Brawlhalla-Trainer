// Curriculum UI (R3) — shell wiring contracts: the two new workspaces exist
// in the shell, join their destinations, render data-driven from the pack,
// and carry no hand-coded content.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { CURRICULUM_PACK, CURRICULUM_FULL_PACK } from "../src/curriculum.js";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const shell = () => readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = () => readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const ui = () => readFileSync(new URL("../src/curriculum-ui.js", import.meta.url), "utf8");
const css = () => readFileSync(new URL("../src/curriculum.css", import.meta.url), "utf8");

test("the Curriculum workspace exists in the shell with its destination tab bar", () => {
  const html = shell();
  assert.match(html, /<section class="view" id="view-curriculum">/);
  assert.match(html, /<div id="curriculum-root" aria-live="polite"><\/div>/);
  const bars = html.match(/aria-label="TRAINING LAB sections"/g) ?? [];
  assert.ok(bars.length >= 7, "every TRAINING LAB view carries the destination tab bar (v14 adds Road to Chosen)");
  const curriculumTabs = html.match(/data-view="curriculum">Curriculum<\/button>/g) ?? [];
  assert.equal(curriculumTabs.length, 7, "all seven TRAINING LAB tab bars include the Curriculum tab (v10 Combo routes, v14 Road to Chosen)");
});

test("the Player profile workspace exists in the shell with its destination tab bar", () => {
  const html = shell();
  assert.match(html, /<section class="view" id="view-profile">/);
  assert.match(html, /<div id="profile-root" aria-live="polite"><\/div>/);
  const bars = html.match(/aria-label="PROGRESS CENTRE sections"/g) ?? [];
  assert.equal(bars.length, 3, "all three PROGRESS CENTRE views carry the destination tab bar (v10 adds Skill passport)");
  const profileTabs = html.match(/data-view="profile">Player profile<\/button>/g) ?? [];
  assert.equal(profileTabs.length, 3, "all three PROGRESS CENTRE tab bars include the Player profile tab");
});

test("the shell links the curriculum stylesheet", () => {
  const html = shell();
  assert.match(html, /<link rel="stylesheet" href="\/src\/curriculum.css">/);
  const cssText = css();
  assert.match(cssText, /\.curriculum-grid/);
  assert.match(cssText, /prefers-reduced-motion|data-pref-motion="reduced"/);
  assert.match(cssText, /data-pref-contrast="high"/, "the high-contrast accessibility preset is honoured");
});

test("the command palette reaches both new workspaces", () => {
  const html = shell();
  assert.match(html, /data-command-view="curriculum"><span>◈<\/span><strong>Curriculum/);
  assert.match(html, /data-command-view="profile"><span>◉<\/span><strong>Player profile/);
});

test("app.js joins the new views to their destinations and wires the renderers", () => {
  const js = app();
  assert.match(js, /"pro", "scenario", "library", "curriculum", "simulator"/);
  assert.match(js, /"progress", "profile"/);
  assert.match(js, /curriculum: "Curriculum & mastery"/);
  assert.match(js, /curriculum: "03 · FORGE — TRAINING LAB"/);
  assert.match(js, /profile: "09 · FORGE — PROGRESS CENTRE"/);
  assert.match(js, /if \(resolved === "curriculum"\) renderCurriculumPage\(\);/);
  assert.match(js, /if \(resolved === "profile"\) renderPlayerProfilePage\(\);/);
  assert.match(js, /initCurriculumUi\(\{\s*storage: browserStorage/);
});

test("the UI module renders exclusively from the validated pack (no hand-coded content)", () => {
  const js = ui();
  assert.match(js, /validateCurriculumPack\(CURRICULUM_FULL_PACK\)/, "the full A-L pack is validated before any render");
  assert.match(js, /pack failed validation/, "an invalid pack renders an explicit error panel");
  // Content ids must not be duplicated in the UI layer — the pack is the only content source.
  assert.doesNotMatch(js, /sub-input-vocabulary|sub-timeline-literacy|assess-input-vocabulary/);
  assert.match(js, /from "\.\/curriculum\.js"/);
  assert.match(js, /from "\.\/curriculum-labels\.js"/);
});

test("the pack keeps its honesty boundaries visible in every workspace copy", () => {
  for (const boundary of [...CURRICULUM_PACK.boundaries, ...CURRICULUM_FULL_PACK.boundaries].slice(0, 3)) {
    assert.ok(boundary.length > 40);
  }
  assert.match(CURRICULUM_PACK.boundaries[0], /input-state/);
  assert.match(CURRICULUM_PACK.boundaries[1], /approximation/);
});

test("v9.1.0 — the §11.2 assessment types have rendered forms and fail-closed handlers", () => {
  const js = ui();
  // Video review: capture guide shown, vodRef + observations collected, human-graded ack enforced.
  assert.match(js, /data-form="video-review"/);
  assert.match(js, /data-role="vod-ref"/);
  assert.match(js, /data-role="vod-observations"/);
  assert.match(js, /data-role="vod-complete"/);
  assert.match(js, /type: "video-review",\s*\n\s*completed: true, vodRef/);
  // Match-transfer review: intention, match count, applied radio, evidence note, self-report label.
  assert.match(js, /data-form="match-transfer-review"/);
  assert.match(js, /data-role="transfer-intention"/);
  assert.match(js, /data-role="transfer-match-count"/);
  assert.match(js, /input\[name="transfer-applied"\]:checked/);
  assert.match(js, /type: "match-transfer-review"/);
  assert.match(js, /Stored as a self-report and printed as one/);
  // The new types render nothing hand-coded: content ids live only in the pack.
  assert.doesNotMatch(js, /sub-reflective-practice|sub-transfer-assessment|assess-reflective-practice|assess-transfer\b/);
});

test("v9.1.0 — the merged pack renders the two new forms from authored content only", () => {
  const reflective = CURRICULUM_FULL_PACK.domains
    .flatMap((domain) => domain.subskills)
    .find((subskill) => subskill.id === "sub-reflective-practice");
  const transfer = CURRICULUM_FULL_PACK.domains
    .flatMap((domain) => domain.subskills)
    .find((subskill) => subskill.id === "sub-transfer-assessment");
  assert.equal(reflective.assessment.type, "video-review");
  assert.ok(reflective.practice.some((item) => item.kind === "video-review"), "practice mirrors the assessment type");
  assert.equal(transfer.assessment.type, "match-transfer-review");
  assert.ok(transfer.practice.some((item) => item.kind === "match-transfer-review"));
  // The practice deep-links to real views only.
  for (const item of [...reflective.practice, ...transfer.practice]) {
    if (item.view) assert.ok(["pro", "watch", "profile", "library"].includes(item.view), `${item.id} deep-links to a real view`);
  }
});
