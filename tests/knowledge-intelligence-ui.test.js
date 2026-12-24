import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v0.9 provides import/export, review queue and practice-linked knowledge UI", () => {
  for (const id of ["kb-export-pack", "kb-import-open", "kb-import-file", "kb-import-preview", "kb-review-queue", "kb-review-count", "kb-stat-custom", "kb-stat-review"]) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing Knowledge Intelligence control: ${id}`);
  }
  assert.match(app, /createKnowledgePack/);
  assert.match(app, /parseKnowledgePack/);
  assert.match(app, /saveCustomKnowledgeEntries/);
  assert.match(app, /getKnowledgeReviewQueue/);
  assert.match(app, /getKnowledgeStudyPlanIds/);
  assert.doesNotMatch(app, /checkedStat/);
  assert.equal(pkg.version, "16.0.0");
});

test("knowledge UI has conflict-aware merge semantics and no automatic network sync", () => {
  assert.match(app, /conflicting ID/);
  assert.match(app, /Nothing will be overwritten/);
  assert.match(html, /not a live mirror of the wiki/i);
  assert.doesNotMatch(app, /fetch\s*\(/);
});
