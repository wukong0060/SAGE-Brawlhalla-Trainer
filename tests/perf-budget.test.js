import assert from "node:assert/strict";
import { test } from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";

const run = promisify(execFile);

test("performance budget manifest declares limits for every shipped surface", async () => {
  const config = JSON.parse(await readFile(new URL("../scripts/perf-budget.config.json", import.meta.url), "utf8"));
  assert.ok(Array.isArray(config.budgets) && config.budgets.length >= 4);
  for (const budget of config.budgets) {
    assert.ok(budget.id && budget.path && Number.isFinite(budget.maxBytes) && budget.maxBytes > 0);
  }
});

test("npm run build + check:budget passes on the current tree", { timeout: 60_000 }, async () => {
  await run("npm", ["run", "build"], { cwd: new URL("..", import.meta.url).pathname });
  const { stdout, stderr } = await run("node", ["scripts/perf_budget.mjs"], { cwd: new URL("..", import.meta.url).pathname });
  assert.match(stdout, /all budgets respected/);
  assert.equal(stderr, "");
});
