#!/usr/bin/env node
// v16.0.0 visual evidence: the remastered coach workspace (original SAGE hero
// art, violet quick-action shell, Training Focus card with its provenance
// line), the Chosen Path course, the Dodge Intelligence workspace, the
// briefing deck and Settings, at 1366x768 (the historical target hardware).
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const OUT = "/home/z/my-project/download";
mkdirSync(OUT, { recursive: true });
const server = spawn("node", ["server.mjs"], { cwd: process.cwd(), stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 2500));

const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle", timeout: 30000 });
await page.waitForTimeout(1500);
if (await page.locator(".fui-tour-card").isVisible().catch(() => false)) {
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.waitForTimeout(300);
}

const shots = [];
async function snap(name, fn) {
  try { await fn(); shots.push(`${name} OK`); }
  catch (error) { shots.push(`${name} FAIL: ${String(error).split("\n")[0]}`); }
}

await snap("coach-remaster", async () => {
  await page.screenshot({ path: `${OUT}/sage-forge-v160-coach-remaster-1366.png` });
});

await snap("training-focus-card", async () => {
  await page.locator("#coach-training-focus").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/sage-forge-v160-training-focus-1366.png` });
});

await snap("deck-overview", async () => {
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(250);
  await page.locator('[data-command-view="overview"]').first().click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/sage-forge-v160-deck-1366.png` });
});

await snap("chosen-path", async () => {
  await page.locator('.nav-item[data-view="journey"]').click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/sage-forge-v160-chosen-path-1366.png` });
});

await snap("dodge-intelligence", async () => {
  await page.locator('.nav-item[data-view="dodge"]').click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/sage-forge-v160-dodge-intelligence-1366.png` });
});

await snap("settings", async () => {
  await page.keyboard.press("Escape");
  await page.locator('.nav-item[data-view="settings"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/sage-forge-v160-settings-1366.png` });
});

// Overflow probe on every captured surface (the v14 lesson: 13px leaks break 1366 layouts).
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth ? `${document.documentElement.scrollWidth - document.documentElement.clientWidth}px overflow` : "no horizontal overflow");
console.log("OVERFLOW:", overflow);

console.log(shots.join("\n"));
await browser.close();
server.kill();
