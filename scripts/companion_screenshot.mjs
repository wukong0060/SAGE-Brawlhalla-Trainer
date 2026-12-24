import { chromium } from "playwright";
import { spawn } from "node:child_process";

const server = spawn("node", ["server.mjs"], { cwd: process.cwd(), env: { ...process.env, PORT: "4187" }, stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 2500));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1560, height: 950 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

await page.goto("http://127.0.0.1:4187/", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
// close onboarding if it opened
const tour = page.locator(".fui-tour-card");
if (await tour.isVisible().catch(() => false)) {
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.waitForTimeout(300);
}
await page.locator('.nav-item[data-view="ai"]').click();
await page.waitForTimeout(800);

// Ask a question so the talking state renders
await page.fill("#companion-chat-input", "what is gravity cancel?");
await page.click("#companion-chat-form button[type=submit]");
await page.waitForTimeout(400);

await page.locator("#forge-companion").screenshot({ path: "/tmp/render/companion-panel.png" });
await page.locator("#view-ai").screenshot({ path: "/tmp/render/ai-destination.png" });
console.log("page errors:", errors.length ? errors.join(" | ") : "none");
console.log("screenshots written");
await browser.close();
server.kill("SIGKILL");
await new Promise((resolve) => setTimeout(resolve, 500));
process.exit(0);
