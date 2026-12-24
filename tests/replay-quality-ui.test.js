import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("replay quality inspector is connected to both binary and JSON replay summaries", () => {
  assert.match(app, /import \{ assessReplayQuality \} from "\.\/replay-quality\.js"/);
  assert.ok((app.match(/renderReplayQualityPanel\(replay\)/g) ?? []).length >= 3);
  assert.match(css, /\.replay-quality-panel/);
  assert.match(css, /@media\(max-width:650px\)/);
  assert.match(html, /Version-aware binary intake/);
});
