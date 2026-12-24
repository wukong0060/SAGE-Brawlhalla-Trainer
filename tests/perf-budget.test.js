import assert from "node:assert/strict";
import { test } from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

test("performance budget manifest declares limits for every shipped surface", async () => {
  const config = JSON.parse(await readFile(new URL("../scripts/perf-budget.config.json", import.meta.url), "utf8"));
  assert.ok(Array.isArray(config.budgets) && config.budgets.length >= 4);
  for (const budget of config.budgets) {
    assert.ok(budget.id && budget.path && Number.isFinite(budget.maxBytes) && budget.maxBytes > 0);
  }
});

test("npm run build + check:budget passes on the current tree", { timeout: 60_000 }, async () => {
  await run(npm, ["run", "build"], { cwd: ROOT, shell: process.platform === "win32" });
  const { stdout, stderr } = await run(process.execPath, ["scripts/perf_budget.mjs"], { cwd: ROOT });
  assert.match(stdout, /all budgets respected/);
  assert.equal(stderr, "");
  const built = await readFile(new URL("../dist/src/app.js", import.meta.url), "utf8");
  assert.ok(!built.includes("\r\n"), "dist text is LF-normalised so budgets measure content, not checkout line endings");
});
