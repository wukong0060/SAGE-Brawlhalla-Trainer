import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const moduleText = readFileSync(new URL("../src/study-organization.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v2.2.0 retains a real Pro Study workspace with collections, bookmarks and study logs", () => {
  assert.equal(pkg.version, "16.0.0");
  for (const id of [
    "study-collection-form", "study-item-form", "study-session-form", "study-collections-list",
    "study-items-list", "study-item-detail", "study-sessions-list", "study-search",
    "study-collection-filter", "study-kind-filter", "study-export-pack", "study-import-open",
    "study-import-file", "study-import-preview"
  ]) assert.match(html, new RegExp(`id="${id}"`), `Missing Pro Study control: ${id}`);
  for (const kind of ["reference", "video", "replay", "player-profile", "tournament-event", "match-set"]) assert.ok(html.includes(`value="${kind}"`), `Missing study kind ${kind}`);
  assert.match(html, /Direct observations/);
  assert.match(html, /Personal interpretation/);
  assert.match(html, /Open question/);
  assert.match(html, /Next study step/);
});

test("Pro Study UI is wired to validated local collections, bookmarks, sessions and backups", () => {
  for (const name of [
    "createStudyCollection", "createStudyItem", "createStudySession", "updateStudyCollection", "updateStudyItem",
    "deleteStudyCollection", "deleteStudyItem", "deleteStudySession", "loadStudyWorkspace", "saveStudyWorkspace",
    "searchStudyItems", "getStudyWorkspaceSummary", "createStudyWorkspacePack", "parseStudyWorkspacePack",
    "previewStudyWorkspaceImport", "mergeStudyWorkspaceImport", "parseStudyTimestamp"
  ]) assert.ok(app.includes(name), `Missing app integration: ${name}`);
  assert.match(app, /setupStudyOrganization\(\)/);
  assert.match(app, /renderStudyOrganization\(\)/);
  assert.match(app, /data-study-edit-id/);
});

test("Study workspace enforces HTTPS source metadata and local-only storage without automatic scraping", () => {
  assert.match(moduleText, /credential-free HTTPS URL/);
  assert.match(moduleText, /STUDY_WORKSPACE_STORAGE_KEY/);
  assert.doesNotMatch(moduleText, /fetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.match(html, /does not download, scrape or verify external media automatically/i);
  assert.match(html, /Backups contain study metadata and URLs, not copied video or replay files/i);
});

test("Study workspace layout adapts for small screens", () => {
  assert.match(css, /\.study-org-layout/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /\.study-library-layout \{ grid-template-columns: 1fr; \}/);
});
