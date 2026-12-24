import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");

test("v1 Match Notebook is reachable from navigation and has capture, library and annotation controls", () => {
  assert.match(html, /data-view="notebook"/);
  assert.match(html, /id="view-notebook"/);
  for (const id of ["notebook-save-current", "notebook-report-list", "notebook-report-detail", "notebook-export-all", "notebook-import-file", "notebook-import-preview"]) {
    assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  }
  assert.match(app, /createMatchReport/);
  assert.match(app, /addMatchAnnotation/);
  assert.match(app, /mergeMatchNotebookReports/);
  assert.match(app, /renderNotebook/);
});

test("notebook copy explicitly excludes original replay/video files and account IDs", () => {
  assert.match(html, /It does not store the original \.replay or video file, player account IDs/i);
  assert.match(html, /Exported backups may include participant display names/i);
  assert.match(app, /Original replay and video files were not stored/);
});
