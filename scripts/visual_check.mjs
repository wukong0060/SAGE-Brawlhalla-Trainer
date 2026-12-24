// Screenshot the v8 surfaces for visual review (playwright is an e2e dep).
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
const page = await browser.newPage({ viewport: { width: 1560, height: 1000 } });
const shots = [];

async function shot(view, name) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  if (view !== "overview") {
    await page.locator(`.nav-item[data-view="${view}"]`).click().catch(async () => {
      const map = { atlas: ["codex", "atlas"], striking: ["competitive", "striking"], synergy: ["competitive", "synergy"], watch: ["replays", "watch"], ai: ["ai"] };
      const [parent, tab] = map[view] ?? [];
      if (parent) {
        await page.locator(`.nav-item[data-view="${parent}"]`).click();
        await page.waitForTimeout(200);
        if (tab) await page.locator(`#view-${parent} .dest-tab[data-view="${tab}"]`).click();
      }
    });
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `/tmp/render/${name}.png`, fullPage: false });
  shots.push(name);
}

await shot("overview", "v8-dashboard");
await shot("codex", "v8-codex");
await shot("atlas", "v8-atlas");
// open Mordex in the atlas for the stance calculator
await page.locator('[data-atlas-record="legend-mordex"]').click();
await page.waitForTimeout(400);
await page.screenshot({ path: "/tmp/render/v8-atlas-stance.png" });
await shot("striking", "v8-striking");
await page.locator("#striking-load-sample").click().catch(() => {});
await page.locator("#striking-simulate").click().catch(() => {});
await page.waitForTimeout(400);
await page.screenshot({ path: "/tmp/render/v8-striking-sim.png" });
await shot("synergy", "v8-synergy");
await shot("watch", "v8-cinema");
await shot("ai", "v8-ai");
await shot("competitive", "v8-competitive");

await browser.close();
server.kill();
console.log("shots:", shots.join(", "));
