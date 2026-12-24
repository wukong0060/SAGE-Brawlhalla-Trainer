// Screenshot the v11 "Bifrost Rebuild" surfaces for visual review.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROOT = process.cwd();
const PORT = 4185;
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync("/tmp/render", { recursive: true });

const server = spawn("node", ["server.mjs"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, PORT: String(PORT) } });
await new Promise((resolve) => setTimeout(resolve, 2500));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1560, height: 1000 } });

await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForTimeout(700);
// dismiss the R4 onboarding tour overlay if it intercepts pointer events
await page.evaluate(() => { document.querySelector(".fui-tour-overlay")?.remove(); });
await page.waitForTimeout(200);
await page.screenshot({ path: "/tmp/render/v11-dashboard-top.png" });
await page.evaluate(() => window.scrollTo(0, 1100));
await page.waitForTimeout(300);
await page.screenshot({ path: "/tmp/render/v11-dashboard-mid.png" });
await page.evaluate(() => document.querySelector('[data-band="product-map"]')?.scrollIntoView());
await page.waitForTimeout(300);
await page.screenshot({ path: "/tmp/render/v11-dashboard-map.png" });
// Settings hub placements panel
await page.evaluate(() => { document.querySelector(".fui-tour-overlay")?.remove(); });
await page.locator('.nav-item[data-view="settings"]').click();
await page.waitForTimeout(600);
await page.evaluate(() => document.querySelector("#settings-placement-rows")?.scrollIntoView({ block: "center" }));
await page.waitForTimeout(300);
await page.screenshot({ path: "/tmp/render/v11-settings-placements.png" });
// One non-dashboard view for the shell remaster
await page.locator('.nav-item[data-view="ai"]').click();
await page.waitForTimeout(600);
await page.screenshot({ path: "/tmp/render/v11-ai.png" });

await browser.close();
server.kill();
console.log("v11 shots done");
