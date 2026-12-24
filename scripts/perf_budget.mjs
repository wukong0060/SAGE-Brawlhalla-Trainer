#!/usr/bin/env node
// Performance budgets (QA-005).
// Checks the shipped static bundle against declared byte budgets so size
// regressions are caught before release. Run via `npm run check:budget`.
// Exit code 1 = a budget is breached or the manifest is malformed.

import { stat, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, "scripts", "perf-budget.config.json");

async function dirSize(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? await dirSize(full) : (await stat(full)).size;
  }
  return total;
}

async function main() {
  let config;
  try {
    config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  } catch (error) {
    console.error(`perf-budget: cannot read ${CONFIG_PATH} (${error.message})`);
    process.exit(1);
  }

  const results = [];
  for (const budget of config.budgets ?? []) {
    const target = path.join(ROOT, budget.path);
    let actual = null;
    try {
      const info = await stat(target);
      actual = info.isDirectory() ? await dirSize(target) : info.size;
    } catch {
      actual = null;
    }
    results.push({ id: budget.id, path: budget.path, maxBytes: budget.maxBytes, actual });
  }

  const missing = results.filter((result) => result.actual === null);
  const breached = results.filter((result) => result.actual !== null && result.actual > result.maxBytes);

  console.log("FORGE PERFORMANCE BUDGETS");
  for (const result of results) {
    const actual = result.actual === null ? "missing" : `${(result.actual / 1024).toFixed(1)} KiB`;
    const limit = `${(result.maxBytes / 1024).toFixed(1)} KiB`;
    const state = result.actual === null ? "MISSING" : result.actual > result.maxBytes ? "BREACH" : "ok";
    console.log(`  [${state}] ${result.id} — ${result.path}: ${actual} / ${limit}`);
  }

  if (missing.length) {
    console.error(`perf-budget: ${missing.length} target(s) missing — run \`npm run build\` first.`);
    process.exit(1);
  }
  if (breached.length) {
    console.error(`perf-budget: ${breached.length} budget(s) breached.`);
    process.exit(1);
  }
  console.log("perf-budget: all budgets respected.");
}

main();
