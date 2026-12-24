import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const moduleSource = readFileSync(new URL("../src/brawlhalla-training-environment.js", import.meta.url), "utf8");

test("Training Environment exposes every supported builder field and route/tool catalogue", () => {
  for (const id of [
    "bte-mode", "bte-difficulty", "bte-behaviour", "bte-reaction", "bte-frame-step", "bte-show-force",
    "bte-minutes", "bte-objective", "bte-notes", "bte-presets", "bte-mode-catalog", "bte-tools-catalog",
    "bte-difficulty-catalog", "bte-preview-title", "bte-preview-route", "bte-status", "bte-save",
    "bte-copy", "bte-reset", "bte-log-session"
  ]) assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  assert.match(moduleSource, /export const BOT_DIFFICULTIES =/);
  assert.match(moduleSource, /export const TRAINING_TOOLS =/);
  assert.match(app, /renderBrawlhallaTrainingEnvironment\(\)/);
});

test("Training Environment actions save, copy and log the locally selected setup", () => {
  assert.match(app, /saveTrainingEnvironment\(next, browserStorage\)/);
  assert.match(app, /navigator\.clipboard\.writeText\(text\)/);
  assert.match(app, /logPracticeSession\(progressStore/);
  assert.match(app, /Frame Step planned/);
  assert.match(app, /Show Force planned/);
});

test("builder does not expose unsupported generic controls as Brawlhalla settings", () => {
  for (const id of ["bte-control", "bte-reset-mode", "bte-reset-position"]) assert.doesNotMatch(html, new RegExp(`id="${id}"`));
  assert.match(html, /Forge stores the configuration and checklist/);
  assert.match(html, /does not control the Brawlhalla client/i);
});
