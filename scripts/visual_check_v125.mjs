// v12.5.0 visual verification — screenshot the rebuilt AI Coach artboard
// (plus the shell surfaces it changed) at the 1366×768 target size.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROOT = process.cwd();
const PORT = 4185;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/home/z/my-project/download";
mkdirSync(OUT, { recursive: true });

const server = spawn("node", ["server.mjs"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, PORT: String(PORT) } });
await new Promise((resolve) => setTimeout(resolve, 2500));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });

try {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  // The R4 onboarding tour auto-launches on a first visit; skip it like a user would.
  const skip = page.getByRole("button", { name: "Skip tour" });
  if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(400); }
  await page.screenshot({ path: `${OUT}/sage-forge-v125-dashboard-1366.png` });

  await page.locator('.nav-item[data-view="ai"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/sage-forge-v125-ai-coach-1366.png` });

  // scrolled shot: training focus card + rail tail
  await page.evaluate(() => document.querySelector("#view-ai").scrollTo?.(0, 480) ?? window.scrollBy(0, 480));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/sage-forge-v125-ai-coach-focus-1366.png` });

  console.log("screenshots written:", OUT);
} finally {
  await browser.close();
  server.kill();
}
