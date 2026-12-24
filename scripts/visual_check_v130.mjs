// v13.0.0 visual verification — screenshot the Training Room in the Movement
// simulator (dummy spawned, overlays on, spacing readout) plus the artwork
// home, at the 1366×768 target size.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROOT = process.cwd();
const PORT = 4187;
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
  await page.screenshot({ path: `${OUT}/v130-home-artwork.png` });

  // Movement simulator → Training Room (palette → pro → simulator tab)
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(200);
  await page.locator('[data-command-view="pro"]').first().click();
  await page.waitForTimeout(300);
  await page.locator('.dest-tab[data-view="simulator"]').locator("visible=true").first().click();
  await page.waitForTimeout(800);

  // Configure the room: chosen dummy with random dodges + attack reaction, overlays on.
  await page.locator("#training-room-difficulty").selectOption("chosen");
  await page.locator("#training-room-dodge").selectOption("random");
  await page.locator("#training-room-attack").selectOption("attack");
  await page.locator("#training-room-overlay-hitbox").check();
  await page.locator("#training-room-overlay-hurtbox").check();
  await page.locator("#training-room-overlay-stun").check();
  await page.waitForTimeout(200);

  // Run a short live block so the dummy reacts and the spacing bars fill.
  await page.locator("#movement-play").click();
  await page.waitForTimeout(2500);
  await page.locator("#movement-frame-step").click(); // demonstrate frame-step readout
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/v130-training-room.png` });

  console.log("screenshots written:", OUT);
} finally {
  await browser.close();
  server.kill();
}
