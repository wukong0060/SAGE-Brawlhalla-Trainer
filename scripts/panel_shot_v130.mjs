import { chromium } from "playwright";
import { spawn } from "node:child_process";
const server = spawn("node", ["server.mjs"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: "4188" } });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
try {
  await page.goto("http://127.0.0.1:4188", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const skip = page.getByRole("button", { name: "Skip tour" });
  if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(300); }
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(200);
  await page.locator('[data-command-view="pro"]').first().click();
  await page.waitForTimeout(300);
  await page.locator('.dest-tab[data-view="simulator"]').locator("visible=true").first().click();
  await page.waitForTimeout(600);
  await page.locator("#training-room-difficulty").selectOption("chosen");
  await page.locator("#training-room-dodge").selectOption("out");
  await page.locator("#training-room-attack").selectOption("attack");
  await page.locator("#training-room-overlay-hurtbox").check();
  await page.locator("#training-room-overlay-stun").check();
  await page.locator("#movement-play").click();
  await page.waitForTimeout(3500);
  await page.locator(".movement-sim-training-room-panel").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/render/v130-training-room-panel.png" });
  console.log("panel shot written");
} finally { await browser.close(); server.kill(); }
