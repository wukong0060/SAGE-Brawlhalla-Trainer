import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v1.1 exposes a replay-to-practice-cycle workflow from Coach Desk and Progress", () => {
  assert.match(html, /id="coach-start-cycle"/);
  assert.match(html, /id="practice-cycle-panel"/);
  assert.match(app, /createPracticeReplaySnapshot/);
  assert.match(app, /startPracticeCycle/);
  assert.match(app, /logPracticeCycleSession/);
  assert.match(app, /finishPracticeCycle/);
  assert.match(app, /renderPracticeCyclePanel\(\)/);
});

test("cycle workflow requires three sessions and a different follow-up replay", () => {
  assert.match(app, /PRACTICE_CYCLE_TARGET_SESSIONS/);
  assert.match(app, /different replay/);
  assert.match(html, /One focus · three sessions · a fresh replay check/);
});

test("cycle UI distinguishes self-reported clarity from replay evidence", () => {
  assert.match(app, /How clear was the focus/);
  assert.match(app, /not a skill score/);
  assert.match(html, /Replay statistics are descriptive context/);
});

test("v1.1 source checks include the practice-cycle module", () => {
  assert.equal(pkg.version, "17.0.0");
  assert.match(pkg.scripts.check, /practice-cycles\.js/);
});


test("follow-up guidance warns that participant selection must be kept consistent", () => {
  assert.match(app, /Select the same participant in Coach Desk for both reviews/);
  assert.match(app, /cannot verify identity across separate replay files/);
});

test("practice cycles are included in the portable training backup", () => {
  assert.match(app, /practiceCycles: state\.practiceCycleStore/);
  assert.match(app, /format: "forge-training-backup"/);
});
