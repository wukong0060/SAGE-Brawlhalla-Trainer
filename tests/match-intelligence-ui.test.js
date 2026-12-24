import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v2.1 Advanced Match Intelligence exposes an evidence-linked opponent notebook", () => {
  for (const id of [
    "mi-observation-form", "mi-opponent-ledger", "mi-source-report", "mi-evidence-form",
    "mi-evidence-observation", "mi-evidence-report", "mi-review-timeline", "mi-export", "mi-import-open", "mi-import-file"
  ]) assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  assert.match(html, /v16\.0\.0/);
  assert.match(app, /createTendencyObservation/);
  assert.match(app, /addTendencyEvidence/);
  assert.match(app, /setTendencyStatus/);
  assert.match(app, /buildMatchReviewTimeline/);
  assert.match(app, /mergeMatchIntelligenceImport/);
  assert.match(app, /renderMatchIntelligence/);
});

test("opponent notebook makes manual-evidence and privacy boundaries explicit", () => {
  assert.match(html, /does not automatically detect intent or player tendencies/i);
  assert.match(html, /manually authored hypotheses/i);
  assert.match(app, /Observation saved as a hypothesis/);
  assert.match(app, /valid HTTPS URL/);
});

test("release metadata is aligned to v12.5.0", () => {
  assert.equal(packageJson.version, "16.0.0");
  assert.match(html, /SAGE FORGE — Brawlhalla Player Development Platform · 16.0.0/);
});
