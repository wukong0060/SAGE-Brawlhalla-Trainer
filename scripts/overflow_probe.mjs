import { chromium } from "playwright";
import { spawn } from "node:child_process";
const server = spawn("node", ["server.mjs"], { cwd: "/home/z/my-project/forge-extract", stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
if (await page.locator(".fui-tour-card").isVisible().catch(() => false)) { await page.getByRole("button", { name: "Skip tour" }).click(); await page.waitForTimeout(300); }
await page.locator(".topbar-icon-btn[data-view=\"settings\"]").click();
await page.waitForTimeout(700);
const wide = await page.evaluate(() => {
  const cw = document.documentElement.clientWidth;
  const out = [];
  for (const el of document.querySelectorAll("#view-settings *")) {
    const r = el.getBoundingClientRect();
    if (r.right > cw + 1) out.push(`${el.tagName}.${String(el.className).slice(0,50)} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
  }
  return { cw, sw: document.documentElement.scrollWidth, out: out.slice(0, 8) };
});
console.log(JSON.stringify(wide, null, 2));
await browser.close(); server.kill();
