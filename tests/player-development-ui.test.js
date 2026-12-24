import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const architecture = readFileSync(new URL("../docs/PRODUCT_ARCHITECTURE.md", import.meta.url), "utf8");

test("Player Development Journal exposes session, goal, summary and local backup controls", () => {
  for (const id of [
    "player-development-journal", "development-session-form", "development-goal-form",
    "development-total-sessions", "development-total-minutes", "development-weekly-sessions",
    "development-focus-change", "development-break-count", "development-goal-list",
    "development-entry-list", "development-export", "development-import", "development-import-file"
  ]) assert.match(html, new RegExp(`id="${id}"`), `missing journal control: ${id}`);
  assert.match(html, /self-reflections—not automatic skill ratings or game telemetry/i);
  assert.match(html, /Backups merge new records, retain matching goals and block conflicting IDs/i);
  assert.match(css, /\.development-journal-actions/);
});

test("journal UI wires local persistence, conflict-aware import and Command Centre activity", () => {
  assert.match(app, /recordDevelopmentSession\(state\.playerDevelopmentStore/);
  assert.match(app, /createDevelopmentGoal\(state\.playerDevelopmentStore/);
  assert.match(app, /savePlayerDevelopmentState\(browserStorage, merged\)/);
  assert.match(app, /previewPlayerDevelopmentImport\(state\.playerDevelopmentStore, payload\)/);
  assert.match(app, /mergePlayerDevelopmentImport\(state\.playerDevelopmentStore, preview\)/);
  assert.match(app, /state\.playerDevelopmentStore\.entries\.map/);
  assert.match(app, /playerDevelopment: createPlayerDevelopmentBackup\(state\.playerDevelopmentStore\)/);
});

test("product documentation accurately labels the professional study archive as missing", () => {
  assert.match(architecture, /professional-player profiles/i);
  assert.match(architecture, /not implemented/i);
  assert.match(readme, /conflict-aware restore/i);
});
