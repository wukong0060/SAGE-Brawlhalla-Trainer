#!/usr/bin/env node
// v15.0.0 visual evidence: the Dodge Intelligence workspace, the collapsed
// and expanded taskbar, the overhauled Live Companion, the official-art
// coach hero and the Chosen Path placement layer, at 1366x768 (the
// historical target hardware).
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

await snap("coach-hero-official-art", async () => {
  await page.screenshot({ path: `${OUT}/sage-forge-v150-coach-official-art-1366.png` });
});

await snap("dodge-intelligence", async () => {
  await page.locator("#forge-core-open").click();
  await page.waitForTimeout(700);
  await page.locator(".fui-workspace-rail button", { hasText: "Dodge Intelligence" }).click();
  await page.waitForTimeout(1200);
  await page.locator("button", { hasText: "Run labelled sample stream" }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/sage-forge-v150-dodge-intelligence-1366.png` });
});

await snap("dodge-input-lab", async () => {
  await page.locator("#dodge-input-lab").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/sage-forge-v150-input-accuracy-lab-1366.png` });
});

await snap("live-companion", async () => {
  await page.locator(".fui-workspace-rail button", { hasText: "Live Companion" }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/sage-forge-v150-live-companion-1366.png` });
});

await snap("taskbar-expanded", async () => {
  await page.locator(".fui-workspace-header button", { hasText: "Close (Esc)" }).click();
  await page.waitForTimeout(400);
  await page.locator('.nav-item[data-view="codex"]').click();
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector("#forge-taskbar-toggle").click());
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/sage-forge-v150-taskbar-expanded-1366.png` });
  await page.evaluate(() => document.querySelector("#forge-taskbar-toggle").click());
  await page.waitForTimeout(200);
});

await snap("chosen-placement", async () => {
  await page.locator('.nav-item[data-view="journey"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/sage-forge-v150-chosen-path-1366.png` });
});

console.log(shots.join("\n"));
await browser.close();
server.kill();
