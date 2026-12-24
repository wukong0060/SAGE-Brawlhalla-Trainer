// v12.3.0 One Coach visual review — the spec's 1366x768 target plus a
// narrower window and a populated-conversation state.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROOT = process.cwd();
const PORT = 4183;
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync("/tmp/render", { recursive: true });

const server = spawn("node", ["server.mjs"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, PORT: String(PORT) } });
await new Promise((resolve) => setTimeout(resolve, 2500));

const browser = await chromium.launch();

async function capture(width, height, name, interact) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  if (await page.locator(".fui-tour-card").isVisible().catch(() => false)) {
    await page.getByRole("button", { name: "Skip tour" }).click();
    await page.waitForTimeout(250);
  }
  await page.locator('.nav-item[data-view="ai"]').click();
  await page.waitForTimeout(700);
  if (interact) await interact(page);
  await page.screenshot({ path: `/tmp/render/${name}.png`, fullPage: false });
  console.log("shot:", name);
  await page.close();
}

await capture(1366, 768, "v123-ai-coach-1366");
await capture(1366, 768, "v123-ai-coach-conversation", async (page) => {
  await page.fill("#coach-input", "what is gravity cancel?");
  await page.click("#coach-send");
  await page.waitForTimeout(300);
  await page.locator('[data-quick-action="build-session"]').click();
  await page.waitForTimeout(300);
});
await capture(1100, 760, "v123-ai-coach-narrow");
await capture(1366, 768, "v123-dashboard", async (page) => {
  await page.locator('.nav-item[data-view="overview"]').click();
  await page.waitForTimeout(500);
});

await browser.close();
server.kill();
console.log("done");
