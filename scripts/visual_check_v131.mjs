// v13.1.0 visual verification — screenshot the Settings hub (with the new
// Media & document inspector panel beside the File Hub) and the artwork home,
// at the 1366×768 target size. Also exercises the inspector with a synthetic
// PNG-head file so the panel's result state is captured on screen.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROOT = process.cwd();
const PORT = 4189;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/tmp/render";
mkdirSync(OUT, { recursive: true });

const server = spawn("node", ["server.mjs"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, PORT: String(PORT) } });
await new Promise((resolve) => setTimeout(resolve, 2500));

const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });

try {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const skip = page.getByRole("button", { name: "Skip tour" });
  if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(400); }
  await page.screenshot({ path: `${OUT}/v131-home-artwork.png` });

  // Settings hub via the gear.
  await page.locator('[data-view="settings"]').first().click();
  await page.waitForTimeout(500);

  // Feed the media inspector a synthetic file with a real PNG signature head.
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
    Buffer.alloc(64),
  ]);
  const input = page.locator("#media-inspect-input");
  await input.setInputFiles({ name: "synthetic-sample.png", mimeType: "image/png", buffer });
  await page.waitForTimeout(400);
  const result = await page.locator("#media-inspect-result").innerText();
  if (!/image\/png/.test(result)) throw new Error(`inspector did not detect the PNG signature: ${result.slice(0, 120)}`);
  await page.locator("#media-inspector-panel").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/v131-media-inspector.png` });

  console.log("media inspector detected:", result.split("\n").slice(0, 4).join(" | "));
  console.log("screenshots written:", OUT);
} finally {
  await browser.close();
  server.kill();
}
