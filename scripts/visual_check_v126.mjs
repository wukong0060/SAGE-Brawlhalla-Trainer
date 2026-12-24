// v12.6.0 visual verification — screenshot the artwork-exact shell
// (Home = coach workspace per the artwork, plus the deck destination) at the
// 1366×768 target size the artwork was drawn for.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROOT = process.cwd();
const PORT = 4186;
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
  // boot landing = the artwork coach home
  await page.screenshot({ path: `${OUT}/v126-home-artwork.png` });

  // deck destination via the directory (Ctrl K → Coach Deck)
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(200);
  await page.locator('[data-command-view="overview"]').first().click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/v126-deck.png` });

  console.log("screenshots written:", OUT);
} finally {
  await browser.close();
  server.kill();
}
