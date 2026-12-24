import { chromium } from "playwright";
import { spawn } from "node:child_process";
const server = spawn("node", ["server.mjs"], { cwd: process.cwd(), stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
if (await page.locator(".fui-tour-card").isVisible().catch(() => false)) { await page.getByRole("button", { name: "Skip tour" }).click(); await page.waitForTimeout(300); }
const out = {};
for (const sub of ["analysis", "progress"]) {
  await page.locator(`[data-coach-sub="${sub}"]`).click();
  await page.waitForTimeout(500);
  const text = await page.locator(`#coach-sub-${sub}`).innerText();
  out[sub] = { visible: await page.locator(`#coach-sub-${sub}`).isVisible(), chars: text.length, head: text.slice(0, 120).replace(/\s+/g, " ") };
}
console.log(JSON.stringify(out, null, 2));
await browser.close(); server.kill();
