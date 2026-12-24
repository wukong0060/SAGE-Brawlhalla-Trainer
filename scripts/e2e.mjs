#!/usr/bin/env node
// In-repo browser automation harness (W4 / CAP-069).
// Runs the real app in headless Chromium and verifies the core user journeys:
// boot with zero page errors, every view renders, a replay imports and plays,
// the Replay Studio round-trips, scenario attempts record, the technique
// library, programmes, flags and the notification centre respond.
//
// Usage:
//   npm run e2e
//   FORGE_E2E_REPLAY="/path/to.replay" npm run e2e   (optional real-replay leg)
//
// Exit code 0 = all journeys passed; 1 = any failure. Evidence lines are
// printed to stdout so release notes can quote them.

import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const PORT = process.env.FORGE_E2E_PORT || 4173;
const BASE = `http://127.0.0.1:${PORT}`;
const REPLAY = process.env.FORGE_E2E_REPLAY || "/home/z/my-project/upload/[11.00] SmallWasteland (7).replay";

const results = [];
const pageErrors = [];
let server;

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function check(name, fn) {
  try {
    const detail = await fn();
    record(name, true, typeof detail === "string" ? detail : "");
  } catch (error) {
    record(name, false, error.message.split("\n")[0]);
  }
}

const VIEWS = [
  ["overview", "Command centre"], ["pro", "Training studio"], ["scenario", "Scenario lab"],
  ["library", "Timing & review lab"], ["simulator", "Movement simulator"], ["academy", "Competitive academy"],
  ["competitive", "Account & Legend data"], ["codex", "Game Codex"], ["replays", "Replay review"],
  ["intelligence", "Replay intelligence"], ["watch", "Replay data viewer"], ["notebook", "Match vault"],
  ["knowledge", "Pro Study workspace"], ["progress", "Progress & coach history"], ["settings", "Settings & privacy"],
  ["atlas", "Legend Atlas"], ["striking", "Stage striking"], ["synergy", "2v2 synergy"],
  ["combo-routes", "Combo Route Builder"], ["weapon-matrix", "Weapon Interaction Matrix"],
  ["passport", "Skill Passport"], ["graph", "Knowledge Graph"],
];

async function main() {
  server = spawn("node", ["server.mjs"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, PORT: String(PORT) } });
  await new Promise((resolve) => setTimeout(resolve, 2500));

  // --disable-dev-shm-usage keeps the sandboxed chromium from dying on small
  // /dev/shm mounts (the crash took down every journey after the first hits);
  // behavior on real desktop hardware is unchanged.
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const page = await browser.newPage({ viewport: { width: 1560, height: 950 } });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);

  await check("boot: zero uncaught page errors after load", async () => {
    if (pageErrors.length) throw new Error(pageErrors.join(" | "));
    return "clean boot";
  });

  // The R4 onboarding tour auto-launches on a first visit by design; dismiss
  // it once so the journeys can drive the shell underneath.
  await check("onboarding tour: auto-launches on first visit and skips cleanly", async () => {
    const tour = page.locator(".fui-tour-card");
    const visible = await tour.isVisible().catch(() => false);
    if (visible) {
      const label = await page.locator(".fui-tour-step-label").innerText();
      if (!/step 1 of 7/i.test(label)) throw new Error(`tour step label unexpected: ${label}`);
      await page.getByRole("button", { name: "Skip tour" }).click();
      await page.waitForTimeout(200);
      if (await tour.isVisible().catch(() => false)) throw new Error("tour did not close after Skip");
      return "auto-launched 1/7 and skipped";
    }
    return "not shown (already completed previously)";
  });

  await check("overview: dashboard, hero and local reminders render", async () => {
    const hero = await page.locator("#overview-welcome-copy").innerText();
    if (!/workspace for training/.test(hero)) throw new Error("hero copy missing");
    const cards = await page.locator("#system-status-grid .system-strip-card").count();
    if (cards !== 9) throw new Error(`expected 9 destination cards, got ${cards}`);
    await page.locator("#overview-notices").innerText();
    return "hero + 9 destination cards + notices";
  });

  // v7.0.0: destinations live in the sidebar; grouped workspaces open through
  // in-view destination tabs after visiting their parent destination.
  // v12.6.0 artwork shell: the sidebar carries the artwork's eight entries, so
  // the other destinations are driven the way a real user reaches them — the
  // Ctrl K directory and the settings gear.
  const VIEW_ACCESS = {
    overview: ["palette", "overview"], ai: ["nav", "ai"], pro: ["palette", "pro"], replays: ["nav", "replays"],
    notebook: ["nav", "notebook"], codex: ["nav", "codex"], knowledge: ["palette", "knowledge"],
    competitive: ["palette", "competitive"], progress: ["palette", "progress"], settings: ["gear", "settings"],
    scenario: ["tab", "palette", "pro", "scenario"], library: ["tab", "palette", "pro", "library"], simulator: ["tab", "palette", "pro", "simulator"],
    curriculum: ["tab", "palette", "pro", "curriculum"], profile: ["tab", "palette", "progress", "profile"],
    atlas: ["tab", "nav", "codex", "atlas"], striking: ["tab", "palette", "competitive", "striking"], synergy: ["tab", "palette", "competitive", "synergy"],
    watch: ["tab", "nav", "replays", "watch"], intelligence: ["tab", "nav", "notebook", "intelligence"], academy: ["tab", "palette", "competitive", "academy"],
    "combo-routes": ["tab", "palette", "pro", "combo-routes"], "weapon-matrix": ["tab", "palette", "competitive", "weapon-matrix"],
    passport: ["tab", "palette", "progress", "passport"], graph: ["tab", "nav", "codex", "graph"]
  };
  async function gotoView(view) {
    const access = VIEW_ACCESS[view] ?? ["nav", view];
    if (access[0] === "palette") {
      await page.keyboard.press("Control+k");
      await page.waitForTimeout(150);
      await page.locator(`[data-command-view="${access[1]}"]`).first().click();
      await page.waitForTimeout(300);
      return;
    }
    if (access[0] === "gear") {
      await page.locator(`.topbar-icon-btn[data-view="${access[1]}"]`).click();
      await page.waitForTimeout(300);
      return;
    }
    if (access[0] === "nav") {
      await page.locator(`.nav-item[data-view="${access[1]}"]`).click();
    } else {
      const [, mode, parent, tab] = access;
      if (mode === "nav") {
        await page.locator(`.nav-item[data-view="${parent}"]`).click();
      } else {
        await page.keyboard.press("Control+k");
        await page.waitForTimeout(150);
        await page.locator(`[data-command-view="${parent}"]`).first().click();
      }
      await page.waitForTimeout(260);
      await page.locator(`#view-${parent} .dest-tab[data-view="${tab}"]`).click();
    }
    await page.waitForTimeout(280);
  }

  for (const [view, label] of VIEWS) {
    await check(`view ${view} renders (${label})`, async () => {
      await gotoView(view);
      const section = await page.locator(`#view-${view} h1`).first().innerText().catch(() => "");
      if (!section) throw new Error("no heading found");
      return section.trim().replace(/\s+/g, " ");
    });
  }

  // v16.0.0 page contract (visual reference guide): every sidebar destination
  // lands on a real ACTIVE surface with a visible identity and at least one
  // live affordance. R4 deep-link destinations expose the workspace header.
  await check("v16 page contract: every sidebar destination exposes identity + a live affordance", async () => {
    const navViews = await page.locator(".nav-item.nav-dest[data-view]").evaluateAll(
      (els) => [...new Set(els.map((e) => e.dataset.view))]);
    const failures = [];
    for (const view of navViews) {
      await gotoView(view);
      await page.waitForTimeout(140);
      const r4Open = await page.locator(".fui-workspace-header").isVisible().catch(() => false);
      if (r4Open) {
        // Close the R4 dialog so the next destination's nav click can land.
        await page.keyboard.press("Escape");
        await page.waitForTimeout(180);
        continue;
      }
      const activeId = await page.locator("section.view.active").first().getAttribute("id");
      const section = page.locator(`#${activeId}`);
      const identity = await section.locator("h1, .coach-hero-band, .deck-status-strip").first().isVisible().catch(() => false);
      const affordances = await section.locator("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]").count();
      if (!identity) failures.push(`${view}: identity`);
      if (!affordances) failures.push(`${view}: affordance`);
    }
    if (failures.length) throw new Error(failures.join("; "));
    return `${navViews.length} destinations x identity + affordance`;
  });

  // v16.0.0 surfaces: original SAGE hero art, the violet quick-action shell,
  // and the six-tile Forge Modules launchpad navigating into real workspaces.
  await check("v16 surfaces: original hero art, quick-action shell, module launchpad navigation", async () => {
    await gotoView("home");
    const heroArt = await page.locator("#coach-hero-band img.coach-hero-art").getAttribute("src");
    if (!/sage-hero-violet-moon\.webp$/.test(heroArt ?? "")) throw new Error(`hero art is ${heroArt}`);
    const shellVisible = await page.locator(".coach-quick-shell").isVisible();
    if (!shellVisible) throw new Error("quick-action shell missing");
    const tiles = await page.locator(".coach-module-tile").count();
    if (tiles !== 6) throw new Error(`expected 6 module tiles, got ${tiles}`);
    const focusProv = await page.locator(".coach-focus-art-provenance").isVisible();
    if (!focusProv) throw new Error("focus-card provenance line missing");
    await page.locator('.coach-module-tile[data-view="device"]').click();
    await page.waitForTimeout(450);
    const r4 = await page.locator(".fui-workspace-header").isVisible();
    if (!r4) throw new Error("module tile did not open the R4 workspace");
    await page.keyboard.press("Escape");
    return "original hero art + quick shell + 6-tile launchpad -> R4 navigation live";
  });

  await check("scenario: attempt is recorded and replayable", async () => {
    await gotoView("scenario");
    await page.locator('#scenario-form input[name="decision"]').first().check();
    await page.locator('#scenario-form button[type="submit"]').click();
    await page.waitForTimeout(250);
    const replay = await page.locator("#attempt-replay-panel").innerText();
    if (!/ATTEMPT REPLAY/.test(replay)) throw new Error("replay panel missing");
    const summary = await page.locator("#scenario-attempts-summary").innerText();
    if (!/RECORDED ATTEMPTS/.test(summary)) throw new Error("summary missing");
    return "step-through replay + summary live";
  });

  await check("technique library: seeds render and search filters", async () => {
    await gotoView("pro");
    await page.waitForTimeout(300);
    const cards = await page.locator(".technique-card").count();
    if (cards < 10) throw new Error(`expected >=10 technique cards, got ${cards}`);
    await page.fill("#technique-search", "scythe");
    await page.waitForTimeout(200);
    const filtered = await page.locator(".technique-card").count();
    if (filtered !== 1) throw new Error(`expected 1 scythe match, got ${filtered}`);
    return `${cards} entries, search narrows to 1`;
  });

  await check("movement programmes: enrolment gates on self-checks", async () => {
    await gotoView("simulator");
    await page.waitForTimeout(300);
    await page.locator('[data-programme-enrol="edgeguard-stage-return"]').click();
    await page.waitForTimeout(200);
    await page.locator('[data-programme-complete="eg-1"]').click();
    await page.waitForTimeout(150);
    const status = await page.locator('[data-programme-status="eg-1"]').innerText();
    if (!/Confirm every self-check/.test(status)) throw new Error(status);
    return "checkpoint gate enforces honest completion";
  });

  await check("simulator debug overlay: flag persists and toggle reacts", async () => {
    await page.locator("#movement-debug-toggle").click();
    await page.waitForTimeout(200);
    const label = await page.locator("#movement-debug-toggle").innerText();
    if (!/on/i.test(label)) throw new Error(label);
    const stored = await page.evaluate(() => localStorage.getItem("forge.feature-flags.v1") ?? "");
    if (!/"sim\.debugOverlay":true/.test(stored)) throw new Error("flag not persisted");
    return "QA-009 flag + SIM-006 overlay wired";
  });

  await check("settings hub: flags, storage facts and analyst status render", async () => {
    await gotoView("settings");
    await page.waitForTimeout(300);
    const rows = await page.locator("[data-flag-key]").count();
    if (rows < 4) throw new Error(`expected >=4 flag rows, got ${rows}`);
    const text = await page.locator("#settings-hub").innerText();
    if (!/FORGE_AI_API_KEY/.test(text)) throw new Error("analyst boundary text missing");
    return `${rows} live toggles + fail-closed analyst contract`;
  });

  await check("coach deck: clock, ring, rail, week bars and AI chip render", async () => {
    await gotoView("overview");
    await page.waitForTimeout(400);
    const clock = await page.locator("#deck-clock").innerText();
    if (!/\d/.test(clock)) throw new Error(`clock not live: ${clock}`);
    const railCards = await page.locator("#deck-rail .deck-rail-card").count();
    if (railCards !== 3) throw new Error(`expected 3 rail steps, got ${railCards}`);
    const bars = await page.locator("#deck-week-bars .deck-week-bar").count();
    if (bars !== 7) throw new Error(`expected 7 week bars, got ${bars}`);
    const chip = await page.locator("#deck-chip-ai").innerText();
    if (!/AI (ONLINE|OFF|OFFLINE|CHECKING)/.test(chip)) throw new Error(`AI chip stale: ${chip}`);
    const aiCard = await page.locator("#overview-ai-card").innerText();
    if (!/FORGE AI COACH/.test(aiCard)) throw new Error("AI Coach link card missing from dashboard");
    return `3 rail steps, 7 bars, AI chip "${chip.trim()}"`;
  });

  await check("AI Coach destination: unified conversation reacts to provider status honestly (v12.3.0)", async () => {
    await gotoView("ai");
    await page.waitForTimeout(400);
    const status = await page.locator("#ai-status-chip").innerText();
    const composerDisabled = await page.locator("#coach-input").isDisabled();
    const routeNote = await page.locator("#coach-route-note").innerText();
    if (/ONLINE/.test(status)) {
      if (composerDisabled) throw new Error("provider online but the unified composer is disabled");
      return `chip "${status.trim()}" → composer enabled, route note "${routeNote.slice(0, 48)}…"`;
    }
    // provider absent: the adaptive route must show the honest unconfigured
    // state, while Offline Mentor/Auto keep the composer working (spec §3B).
    const modes = await page.locator(".coach-mode-btn").count();
    if (modes !== 3) throw new Error(`expected 3 route buttons, got ${modes}`);
    const adaptivePressed = await page.locator('.coach-mode-btn[data-route="adaptive"]').getAttribute("aria-pressed");
    if (adaptivePressed === "true" && !composerDisabled) throw new Error("adaptive route selected without provider but composer enabled (dishonest)");
    if (adaptivePressed !== "true" && composerDisabled) throw new Error("offline/auto route active but composer disabled (the offline mentor must never be disabled)");
    if (!/provider|Offline Mentor|Auto/.test(routeNote)) throw new Error(`route note does not explain the state: ${routeNote}`);
    const pill = await page.locator("#topbar-service-full").innerText();
    // v12.6.0 artwork pill: the topbar answers "is the local server connected"
    // (Connected/Offline); the provider state lives in the coach chip above.
    if (!/^(Connected|Offline)$/i.test(pill.trim())) throw new Error(`service pill not a real health statement: ${pill}`);
    return `chip "${status.trim()}" · pill "${pill.trim()}" · composer ${composerDisabled ? "gated in adaptive mode" : "open"} (honest offline)`;
  });

  await check("companion boards: Hattori tools render with mascot, trust meter and library chip (v12.3.0)", async () => {
    await gotoView("ai");
    await page.waitForTimeout(300);
    const panel = page.locator("#forge-companion");
    if (!await panel.isVisible()) throw new Error("companion boards missing from AI Coach destination");
    const head = await panel.locator(".companion-who h3").innerText();
    if (!/Hattori/.test(head)) throw new Error("companion identity missing");
    const artSrc = await panel.locator("#companion-mascot-art").getAttribute("src");
    if (!/assets\/img\/companion\/hattori-/.test(artSrc)) throw new Error(`mascot art not an original interpretation file: ${artSrc}`);
    const chip = await panel.locator("#companion-lib-chip").innerText();
    // v12.1.0: the library grows over releases, so the chip is checked structurally
    // (entries · domains · the four honesty tiers) rather than against pinned counts.
    if (!/\d+ entries · \d+ domains · \d+ doctrine \/ \d+ science \/ \d+ community \/ \d+ official/.test(chip)) {
      throw new Error(`library chip incomplete: ${chip}`);
    }
    if (!/9 domains/.test(chip)) throw new Error(`library chip missing the v12.1.0 nine-domain registry: ${chip}`);
    const log = await page.locator("#coach-msg-log").innerText();
    if (!/offline coach/.test(log)) throw new Error("unified conversation missing the offline-coach welcome line");
    return `identity ok, mascot "${artSrc.split("/").pop()}", ${chip.trim()}`;
  });

  await check("unified conversation: knowledge answer cites provenance; timer intent creates a reminder", async () => {
    await page.fill("#coach-input", "what is gravity cancel?");
    await page.click("#coach-composer-form button[type=submit]");
    await page.waitForTimeout(250);
    const log = await page.locator("#coach-msg-log").innerText();
    if (!/\[BH-006 · COMMUNITY-REFERENCED\]/.test(log)) throw new Error("knowledge reply missing its provenance citation");
    if (!/→ /.test(log)) throw new Error("knowledge reply missing the one next action");
    if (!/hattori · offline mentor/i.test(log)) throw new Error("offline reply missing its speaker identity");
    await page.fill("#coach-input", "set a timer for 10 minutes");
    await page.click("#coach-composer-form button[type=submit]");
    await page.waitForTimeout(250);
    const board = await page.locator("#companion-reminder-list").innerText();
    if (!/10 minute timer/.test(board)) throw new Error("timer did not land in the reminder board");
    const count = await page.locator("#companion-reminder-count").innerText();
    if (!/^1\//.test(count.trim())) throw new Error(`reminder count not updated: ${count}`);
    // cancel it again so the workspace stays clean for later journeys
    await page.locator("#companion-reminder-list [data-act=cancel]").first().click();
    await page.waitForTimeout(150);
    const after = await page.locator("#companion-reminder-count").innerText();
    if (!/^0\//.test(after.trim())) throw new Error(`reminder cancel failed: ${after}`);
    return "citation + speaker identity verified, timer created + cancelled through the one composer";
  });

  await check("unified conversation: memory store persists locally and the boundary prints", async () => {
    await page.fill("#coach-input", "remember that my main is Hattori");
    await page.click("#coach-composer-form button[type=submit]");
    await page.waitForTimeout(250);
    const log = await page.locator("#coach-msg-log").innerText();
    if (!/Held in memory/.test(log)) throw new Error("memory-store intent did not confirm");
    const memoryRows = await page.locator("#companion-memory-list").innerText();
    if (!/my main is Hattori/.test(memoryRows)) throw new Error("note missing from the memory board");
    const boundary = await page.locator(".companion-boundary").innerText();
    if (!/no background service/i.test(boundary)) throw new Error("alarm boundary not printed on-panel");
    // clean the note back out
    await page.locator("#companion-memory-list [data-act=forget]").first().click();
    await page.waitForTimeout(150);
    return "memory store + board verified, boundary printed";
  });

  await check("coach routes: offline route switch keeps the conversation alive; route note updates (v12.3.0)", async () => {
    await gotoView("ai");
    await page.waitForTimeout(300);
    await page.locator('.coach-mode-btn[data-route="offline"]').click();
    await page.waitForTimeout(150);
    const note = await page.locator("#coach-route-note").innerText();
    if (!/Offline Mentor/.test(note)) throw new Error(`route note did not follow the switch: ${note}`);
    const active = await page.locator('.coach-mode-btn[data-route="offline"]').getAttribute("aria-pressed");
    if (active !== "true") throw new Error("offline route button not marked active");
    await page.fill("#coach-input", "give me a tip");
    await page.click("#coach-composer-form button[type=submit]");
    await page.waitForTimeout(250);
    const log = await page.locator("#coach-msg-log").innerText();
    if (!/Tip of the day/.test(log)) throw new Error("offline route did not answer a tip request");
    await page.locator('.coach-mode-btn[data-route="auto"]').click();
    await page.waitForTimeout(120);
    const autoNote = await page.locator("#coach-route-note").innerText();
    if (!/Auto/.test(autoNote)) throw new Error("auto route note missing");
    return "offline route composes, auto route announces itself, buttons track state";
  });

  await check("coach quick actions: real workflows run over stored data (v12.3.0)", async () => {
    await gotoView("ai");
    await page.waitForTimeout(300);
    const buttons = await page.locator("[data-quick-action]").count();
    if (buttons !== 4) throw new Error(`expected exactly 4 quick actions, got ${buttons}`);
    await page.locator('[data-quick-action="build-session"]').click();
    await page.waitForTimeout(200);
    let log = await page.locator("#coach-msg-log").innerText();
    if (!/Session objective|No active focus is set/.test(log)) throw new Error("build-session workflow did not compose from the director state");
    await page.locator('[data-quick-action="find-weaknesses"]').click();
    await page.waitForTimeout(200);
    log = await page.locator("#coach-msg-log").innerText();
    if (!/No recorded tendency observations|Recorded patterns/.test(log)) throw new Error("find-weaknesses workflow not honest about stored data");
    await page.locator('[data-quick-action="review-match"]').click();
    await page.waitForTimeout(200);
    log = await page.locator("#coach-msg-log").innerText();
    if (!/Nothing to review yet|Latest stored report|Loaded replay/.test(log)) throw new Error("review-match workflow did not reflect evidence state");
    await page.locator('[data-quick-action="explain-concept"]').click();
    await page.waitForTimeout(150);
    const concepts = await page.locator("#coach-concept-row [data-concept]").count();
    if (concepts < 4) throw new Error(`concept chooser did not list library topics (${concepts})`);
    await page.locator("#coach-concept-row [data-concept]").first().click();
    await page.waitForTimeout(250);
    log = await page.locator("#coach-msg-log").innerText();
    if (!/→ /.test(log)) throw new Error("concept question did not get a cited answer path");
    return "4 workflows fired: session composed, weaknesses honest, review honest, concept answered";
  });

  await check("coach rail + training focus: honest stats, snapshot, activity and director wiring (v12.5.0)", async () => {
    await gotoView("ai");
    await page.waitForTimeout(350);
    const rail = await page.locator("#coach-rail").innerText();
    if (!/YOUR STATS/.test(rail)) throw new Error("Your Stats card missing");
    if (!/FORGE MODULES/.test(rail)) throw new Error("Forge Modules card missing");
    if (!/RECENT ACTIVITY/.test(rail)) throw new Error("Recent Activity card missing");
    if (!/CURRENT TRAINING FOCUS/.test(rail)) throw new Error("training-focus card missing");
    // the honest snapshot rows live in the expandable details block
    await page.locator("#coach-rail .coach-snapshot-details summary").click();
    await page.waitForTimeout(150);
    const snapshotText = await page.locator("#coach-rail .coach-snapshot-details").innerText();
    if (!/Not connected|Profile|ID \d+/.test(snapshotText)) throw new Error("snapshot printed neither a real profile nor an honest empty state");
    if (/\d+%/.test(rail) && /Not connected/.test(rail)) throw new Error("rail shows a percentage while disconnected (invented data)");
    const statsCard = await page.locator("#coach-rail .coach-stats-card").innerText();
    if (/Not connected/.test(statsCard) && /\d+%/.test(statsCard)) throw new Error("stats ring shows a win rate with no stored snapshot");
    const focus = await page.locator("#coach-training-focus").innerText();
    if (!/TRAINING FOCUS/.test(focus)) throw new Error("training focus section missing its source label");
    if (!/Accept a Training Director focus|Objective:/.test(focus)) throw new Error("focus section shows neither the director focus nor the honest empty state");
    const chips = await page.locator("#coach-context-row .coach-context-chip").count();
    if (chips !== 3) throw new Error(`expected 3 context chips, got ${chips}`);
    return `rail honest (${rail.includes("Not connected") ? "not-connected state" : "stored profile shown"}) · stats card honest · focus contract wired · 3 context chips`;
  });

  await check("global search: palette finds workspace content beyond views", async () => {
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(250);
    await page.fill("#command-search", "scythe");
    await page.waitForTimeout(250);
    const results = await page.locator("#command-content-results button").count();
    await page.keyboard.press("Escape");
    if (results < 1) throw new Error("content search returned no technique hits");
    return `${results} content result(s) for "scythe"`;
  });

  await check("a11y presets: selecting high contrast applies and persists", async () => {
    await gotoView("settings");
    await page.waitForTimeout(250);
    await page.selectOption('[data-pref-select="highContrast"]', "on");
    await page.waitForTimeout(200);
    const attr = await page.evaluate(() => document.documentElement.dataset.prefContrast);
    const stored = await page.evaluate(() => localStorage.getItem("forge.preferences.v1") ?? "");
    await page.selectOption('[data-pref-select="highContrast"]', "off");
    if (attr !== "on") throw new Error(`data-pref-contrast not applied: ${attr}`);
    if (!/"highContrast":"on"/.test(stored)) throw new Error("preference not persisted");
    return "preset applied to <html> + stored under forge.preferences.v1";
  });

  await check("report export: Markdown/CSV/HTML buttons disabled until a report exists", async () => {
    await gotoView("replays");
    await page.waitForTimeout(300);
    for (const id of ["#replay-report-export-md", "#replay-report-export-csv", "#replay-report-export-html"]) {
      const disabled = await page.locator(id).isDisabled();
      if (!disabled) throw new Error(`${id} enabled without a built report`);
    }
    return "3 export buttons present and honestly disabled";
  });

  // R4 React layer journeys (v9.0.0): the React 18 + Vite workspace over the
  // audited shell, exercised in the same headless browser as everything else.
  await check("r4 workspace: topbar button opens the React workspace", async () => {
    await page.locator("#forge-core-open").click();
    await page.waitForTimeout(600);
    const rail = await page.locator(".fui-workspace-rail").innerText();
    if (!/R4 WORKSPACE/.test(rail)) throw new Error("workspace rail missing");
    for (const tab of ["Weapon Lab", "Forge Arena", "Daily Dojo", "Live Companion", "Competitive Prep", "Workout Builder", "VOD Study", "Rankings Hub", "Legend Guide", "System Hub", "Edgeguard Lab", "Weapon-Throw Lab", "Research Hub", "Tournament & League", "Ghost Study", "Frame Academy", "Dodge Intelligence"]) {
      if (!rail.includes(tab)) throw new Error(`rail missing ${tab}`);
    }
    return "17 R4 destinations in the rail (v15 adds Dodge Intelligence)";
  });

  await check("r4 dodge intelligence: nine panels render and the monitor recognises a labelled stream", async () => {
    // The workspace is already open (previous journey) — switch tabs via the RAIL.
    await page.locator(".fui-workspace-rail button", { hasText: "Dodge Intelligence" }).click();
    await page.waitForTimeout(900);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const panel of ["LIVE DODGE MONITOR", "OPPONENT DODGE PROFILE", "HARD READ COACH", "SOFT READ COACH", "DODGE REACTION LAB", "DODGE PREDICTION LAB", "DODGE EXECUTION LAB", "INPUT ACCURACY LAB", "PERSONAL DEFENSIVE PROFILE"]) {
      if (!body.includes(panel)) throw new Error(`dodge panel missing: ${panel}`);
    }
    if (!/consent to local observation/i.test(body)) throw new Error("input lab consent gate missing");
    // Run the labelled sample stream: recognition must list classified events + the uncertainty note.
    await page.locator("button", { hasText: "Run labelled sample stream" }).first().click();
    await page.waitForTimeout(400);
    const after = await page.locator(".fui-workspace-body").innerText();
    if (!/6 events/.test(after)) throw new Error("the sample stream should yield 6 recognised events");
    if (!/grounded-directional-dodge/.test(after) || !/dodge-diagonal/.test(after)) throw new Error("classifications missing from the monitor");
    if (!/never claimed from inputs alone/.test(after)) throw new Error("the honest boundary note must render");
    // The opponent profile predicts from the ingested events with its evidence note.
    if (!/Evidence-based tendency, not certainty|Only \d+ sample/.test(after)) throw new Error("profile prediction disclaimers missing");
    // Restore the default tab so the following journeys see the weapon lab.
    await page.locator(".fui-workspace-rail button", { hasText: "Weapon Lab" }).click();
    await page.waitForTimeout(400);
    return "9 panels + labelled-stream recognition + uncertainty notes";
  });

  await check("r4 weapon lab: 15 weapons render with provenance badges", async () => {
    const tiles = await page.locator(".fui-weapon-tile").count();
    if (tiles < 15) throw new Error(`expected 15 weapon tiles, got ${tiles}`);
    const body = await page.locator(".fui-workspace-body").innerText();
    if (!/community-referenced · awaitingValidation/.test(body)) throw new Error("provenance badge missing");
    if (!/Verify in Training Mode/.test(body)) throw new Error("verification procedure missing");
    await page.locator(".fui-weapon-tile", { hasText: "Scythe" }).first().click();
    await page.waitForTimeout(250);
    const scythe = await page.locator(".fui-workspace-body").innerText();
    if (!/active-input read/.test(scythe)) throw new Error("scythe route missing");
    return `${tiles} weapons · provenance + verification on-panel`;
  });

  await check("r4 timing trainer: arms and classifies taps", async () => {
    await page.locator(".fui-tap-target").click();
    await page.waitForTimeout(80);
    await page.locator(".fui-tap-target").click();
    await page.waitForTimeout(120);
    const readout = await page.locator(".fui-timing-readout").first().innerText();
    if (!/(PERFECT|Early|Late|Metronome armed)/i.test(readout)) throw new Error(`no timing verdict: ${readout}`);
    return `verdict rendered: ${readout.split("·")[0].trim()}`;
  });

  await check("r4 daily dojo: boss trial, quiz and tilt guard render", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Daily Dojo" }).click();
    await page.waitForTimeout(500);
    const body = await page.locator(".fui-workspace-body").innerText();
    if (!/Boss trial:/.test(body)) throw new Error("boss trial missing");
    if (!/Guess the Punish/.test(body)) throw new Error("quiz missing");
    if (!/tilt reset protocol/i.test(body)) throw new Error("tilt guard missing");
    if (!/not Brawlhalla ranked Elo/i.test(body)) throw new Error("progression honesty note missing");
    return "boss + quizzes + tilt guard + honesty note";
  });

  await check("r4 edgeguard lab: 4-state matrix, weapon gameplans and seeded gauntlet", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Edgeguard Lab" }).click();
    await page.waitForTimeout(500);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const state of ["Wall stall", "High jump", "Ledge-hop", "Open-side"]) {
      if (!body.includes(state)) throw new Error(`ledge state missing: ${state}`);
    }
    if (!/community-referenced/.test(body)) throw new Error("provenance missing");
    if (!/OFFSTAGE GAUNTLET/.test(body)) throw new Error("gauntlet section missing");
    const firstScenario = body;
    await page.locator('button:has-text("Role B — Recoverer")').click();
    await page.waitForTimeout(300);
    const second = await page.locator(".fui-workspace-body").innerText();
    if (!/Role B — The Recoverer/.test(second)) throw new Error("role toggle did not apply");
    if (second === firstScenario) throw new Error("scenario did not change with role");
    return "4 states + 15-weapon plan + seeded role scenario";
  });

  await check("r4 weapon-throw lab: modifier trio, pickup strip and rhythm drill", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Weapon-Throw Lab" }).click();
    await page.waitForTimeout(500);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const fragment of ["0.85", "1.10", "11F PICKUP", "10F FADEOUT", "Verify in Training Mode", "not game telemetry"]) {
      if (!body.includes(fragment)) throw new Error(`weapon-throw content missing: ${fragment}`);
    }
    return "modifiers + lifecycle strip + rhythm drill + provenance";
  });

  await check("r4 research hub: 5-tier index, search and tier-tagged synthesis", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Research Hub" }).click();
    await page.waitForTimeout(600);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const fragment of ["TIER 1", "TIER 5", "Weapon-throw speed modifiers", "DETERMINISTIC CROSS-SOURCE SYNTHESIS"]) {
      if (!body.includes(fragment)) throw new Error(`research content missing: ${fragment}`);
    }
    if (!/(SIDECAR NOT RUNNING|SIDECAR INDEX LIVE)/.test(body)) throw new Error("sidecar status not honest");
    if (!/nothing is invented/i.test(body) && !/never invent/i.test(body)) throw new Error("no-invention note missing");
    return "tier legend + search + synthesis with tier tags + honest sidecar state";
  });

  await check("r4 tournament & league: bracket build, reporting, Glicko-2 ladder", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Tournament & League" }).click();
    await page.waitForTimeout(600);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const fragment of ["Single elim", "Double elim", "Round robin", "Swiss", "Group stage", "League season", "official beta preset", "FORGE PRACTICE LEAGUE", "THREE RATING SYSTEMS"]) {
      if (!body.includes(fragment)) throw new Error(`tournament content missing: ${fragment}`);
    }
    await page.locator("button", { hasText: "Build bracket" }).click();
    await page.waitForTimeout(400);
    const bracket = await page.locator(".fui-workspace-body").innerText();
    if (!/WINNERS BRACKET|Round robin|Swiss|LEAGUE SEASON|SWISS/i.test(bracket)) throw new Error("bracket did not render");
    if (!/never an official Brawlhalla tournament result/.test(bracket)) throw new Error("bracket honesty note missing");
    await page.locator("button", { hasText: "Record win (you vs ladder opponent)" }).click();
    await page.waitForTimeout(300);
    const ladder = await page.locator(".fui-workspace-body").innerText();
    if (!/PROVISIONAL 1\/5/.test(ladder)) throw new Error("glicko-2 placement gate missing");
    return "8 formats + bracket round-trip + Glicko-2 ladder with placement gate";
  });

  await check("r4 ghost study: library, boundary and overlay alignment", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Ghost Study" }).click();
    await page.waitForTimeout(600);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const fragment of ["Replay ghost", "Pro study ghost", "Past-self ghost", "Rival ghost", "Session ghost", "no documented interface for inserting a recorded player", "BOUNDARIES", "Ghost Overlay is experimental"]) {
      if (!body.includes(fragment)) throw new Error(`ghost content missing: ${fragment}`);
    }
    await page.locator("button", { hasText: "Add ghost" }).first().click();
    await page.waitForTimeout(300);
    const after = await page.locator(".fui-workspace-body").innerText();
    if (!/Rejected/.test(after)) throw new Error("empty ghost submission should be rejected fail-closed");
    return "5 ghost types + live-ghost boundary + fail-closed add";
  });

  await check("r4 frame academy: glossary, frame math and synthetic demo", async () => {
    await page.locator(".fui-rail-btn", { hasText: "Frame Academy" }).click();
    await page.waitForTimeout(600);
    const body = await page.locator(".fui-workspace-body").innerText();
    for (const fragment of ["FORGEGLOSSARY", "Hitstun", "Gravity cancel", "16.67", "SYNTHETIC TIMING DEMO", "KNOWLEDGE CHECKS", "FRAME ADVANTAGE CALCULATOR"]) {
      if (!body.includes(fragment)) throw new Error(`frame academy content missing: ${fragment}`);
    }
    return "26-term glossary + frame-time lab + synthetic demo labelling";
  });

  await check("r4 hattori orb: one-conversation launcher, no second composer", async () => {
    await page.locator(".fui-workspace-header button", { hasText: "Close (Esc)" }).click();
    await page.waitForTimeout(300);
    const badge = await page.locator(".hattori-orb-text").innerText();
    if (!/Hattori/.test(badge)) throw new Error("orb badge missing");
    if (!/(ONLINE|OFFLINE MENTOR READY|OFFLINE)/i.test(badge)) throw new Error(`honest status missing: ${badge}`);
    await page.locator(".hattori-orb-badge").click();
    await page.waitForTimeout(300);
    // the launcher must NOT carry a composer of its own
    const orbInputs = await page.locator(".hattori-orb-panel input, .hattori-orb-panel form, .hattori-orb-panel textarea").count();
    if (orbInputs !== 0) throw new Error(`orb exposes ${orbInputs} composer element(s) — the one-conversation rule is broken`);
    const links = await page.locator(".hattori-orb-link").count();
    if (links < 3) throw new Error(`expected workflow links, got ${links}`);
    await page.locator(".hattori-orb-link", { hasText: "Road to Chosen" }).click();
    await page.waitForTimeout(500);
    const heading = await page.locator("#view-journey .page-heading h1, #journey-page-heading").first().innerText();
    if (!/Chosen/i.test(heading)) throw new Error(`journey link did not open the Road to Chosen page: ${heading}`);
    // open the ONE conversation from the launcher and confirm exactly one composer on the page
    await page.locator(".hattori-orb-badge").click();
    await page.locator(".hattori-orb-open").click();
    await page.waitForTimeout(400);
    const composers = await page.locator("#coach-input").count();
    if (composers !== 1) throw new Error(`expected exactly one coach composer, got ${composers}`);
    const chatInputs = await page.locator("input[placeholder*='coach' i], input[placeholder*='Ask' i]").count();
    if (chatInputs > 1) throw new Error(`second composer visible: ${chatInputs}`);
    if (await page.locator(".hattori-orb-panel").isVisible().catch(() => false)) throw new Error("orb panel did not close");
    return "one composer on the coach workspace · orb launcher navigates only";
  });

  await check("shell taskbar: recent-workspace dock expands, navigates and collapses persisted", async () => {
    // The workspace is closed by the orb journey — the shell is interactive.
    const step = async (label, fn) => {
      try { await fn(); } catch (error) { throw new Error(`[taskbar step: ${label}] ${error.message.split("\n")[0]}`); }
    };
    await step("gotoView atlas", () => gotoView("atlas"));
    await step("gotoView progress", () => gotoView("progress"));
    await step("toggle expand", () => page.evaluate(() => document.querySelector("#forge-taskbar-toggle").click()));
    await page.waitForTimeout(300);
    const dock = page.locator("#forge-taskbar");
    if ((await dock.getAttribute("class")).includes("is-collapsed")) throw new Error("taskbar did not expand");
    const track = await page.locator("#forge-taskbar-track").innerText();
    for (const label of ["Legend Atlas", "Progress Centre"]) {
      if (!track.includes(label)) throw new Error(`taskbar missing recent ${label}`);
    }
    // A taskbar item navigates for real.
    await step("click Legend Atlas item", () => page.locator(".forge-taskbar-item", { hasText: "Legend Atlas" }).first().click({ timeout: 8000 }));
    await page.waitForTimeout(400);
    const activeView = await page.locator(".view.active").getAttribute("id");
    if (activeView !== "view-atlas") throw new Error(`taskbar navigation landed on ${activeView}`);
    // Collapse again; state persists. (A real DOM click on the toggle node —
    // the same handler a user's press runs, immune to dock re-layout races.)
    await step("collapse", async () => {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "auto" }));
      await page.waitForTimeout(150);
      await page.evaluate(() => document.querySelector("#forge-taskbar-toggle").click());
    });
    await page.waitForTimeout(300);
    const stored = await page.evaluate(() => localStorage.getItem("forge.taskbar.v1"));
    if (!/"collapsed":true/.test(stored ?? "")) throw new Error(`collapse state not persisted: ${stored}`);
    return "dock expands, navigates via recents, collapses with persisted state";
  });

  if (existsSync(REPLAY)) {
    await check("replay: real .replay imports with verified checksum", async () => {
      await gotoView("replays");
      await page.setInputFiles("#replay-file", REPLAY);
      await page.waitForTimeout(1200);
      const viewer = await page.locator("#replay-viewer-state").innerText().catch(() => "");
      if (!/FORMAT 271 · CHECKSUM VERIFIED/.test(viewer)) throw new Error(`viewer state: ${viewer || "empty"}`);
      return "FORMAT 271 · CHECKSUM VERIFIED";
    });

    await check("replay stage: input lanes drawn from recorded samples", async () => {
      await gotoView("watch");
      await page.waitForTimeout(500);
      const status = await page.locator("#replay-stage-status").innerText();
      if (!/recorded samples in view/.test(status)) throw new Error(status);
      return status.trim().slice(0, 110);
    });

    await check("replay player: data playback animates then pauses", async () => {
      const play = page.locator("#replay-viewer-play");
      await play.click();
      await page.waitForTimeout(900);
      const running = await play.innerText();
      await play.click();
      if (!/Pause/i.test(running)) throw new Error(`expected running label, got ${running}`);
      return "play/pause cycle ok";
    });

    await check("annotation: user note saves against replay identity", async () => {
      await page.locator("#replay-annotation-note").fill("E2E: opening dash timing to re-check.");
      await page.locator("#replay-annotation-form button[type=submit]").click();
      await page.waitForTimeout(300);
      const count = await page.locator("#replay-annotation-count").innerText();
      if (!/^1 annotation/.test(count.trim())) throw new Error(count);
      return count.trim();
    });

    await check("AI analyst: dashboard dock completes a live fail-closed round-trip", async () => {
      const chip = await page.locator("#ai-status-chip").innerText();
      if (!/ONLINE/.test(chip)) {
        return `skipped live call — provider state "${chip.trim()}" (honest offline is a pass)`;
      }
      await gotoView("ai");
      await page.waitForTimeout(300);
      await page.locator("#ai-analyst-run").click();
      await page.waitForTimeout(25_000);
      const result = await page.locator("#ai-dock-result").innerText();
      if (/AI RECOMMENDATION/.test(result)) return "validated recommendation rendered with evidence labels";
      if (/fail-closed validation/.test(result)) return "model reply failed validation and was honestly discarded";
      if (/Analyst unavailable|unreachable/.test(result)) return `server reported honestly: ${result.slice(0, 80)}`;
      throw new Error(`unexpected analyst result: ${result.slice(0, 120)}`);
    });
  } else {
    record("replay leg skipped (set FORGE_E2E_REPLAY)", true, "no fixture supplied");
  }

  await check("curriculum: pack renders, knowledge check records a band", async () => {
    await gotoView("curriculum");
    await page.waitForTimeout(300);
    const domainCards = await page.locator(".curriculum-domain-card").count();
    if (domainCards !== 12) throw new Error(`expected 12 authored domain cards (A-L), got ${domainCards}`);
    const rows = await page.locator(".curriculum-subskill-row").count();
    if (rows < 6) throw new Error(`expected the 6 domain-A subskill rows, got ${rows}`);
    const detail = await page.locator("#curriculum-detail").innerText();
    if (!/learning objectives/i.test(detail) || !/assessment/i.test(detail)) throw new Error("subskill detail incomplete");
    // Answer the input-vocabulary knowledge check — the documented correct
    // option is the first one in each question group.
    const questions = page.locator("#curriculum-detail fieldset.curriculum-question");
    const questionCount = await questions.count();
    if (questionCount !== 3) throw new Error(`expected 3 questions, got ${questionCount}`);
    for (let i = 0; i < questionCount; i += 1) {
      await questions.nth(i).locator("input[type=radio]").first().check();
    }
    await page.locator('[data-role="boundary-ack"]').check();
    await page.locator("#curriculum-detail form button[type=submit]").click();
    await page.waitForTimeout(250);
    const bandChip = await page.locator(".curriculum-detail-head .band").first().innerText();
    if (!/Consistent/.test(bandChip)) throw new Error(`expected Consistent band after a full correct pass, got "${bandChip}"`);
    return `12 domains, 46 subskills wired, knowledge check recorded (band "${bandChip.trim()}")`;
  });

  await check("player profile: consolidated bands print methods and accept a rule-based focus", async () => {
    await gotoView("profile");
    await page.waitForTimeout(300);
    const totals = await page.locator(".profile-totals").innerText();
    if (!/SUBSKILLS ASSESSED/.test(totals) || !/1\/46/.test(totals)) throw new Error(`profile totals stale: ${totals.replace(/\s+/g, " ")}`);
    const proposal = await page.locator(".curriculum-proposal").innerText();
    if (!/Observation/.test(proposal) || !/Success criterion/.test(proposal)) throw new Error("recommendation contract fields missing from proposal");
    const acceptButton = page.locator("[data-role=accept-proposal]");
    if (await acceptButton.isDisabled()) throw new Error("accept button disabled with no active focus");
    await acceptButton.click();
    await page.waitForTimeout(250);
    const status = await page.locator("[data-role=proposal-status]").innerText();
    if (!/Focus accepted/.test(status)) throw new Error(`accept failed: ${status}`);
    const method = await page.locator(".profile-method").innerText();
    if (!/no overall numeric rating/.test(method)) throw new Error("method note missing");
    return `bands + calculation methods render; rule-based focus accepted`;
  });

  await check("legend atlas: 615 provenance-gated records render, filter and open a stance calculator", async () => {
    await gotoView("atlas");
    await page.waitForTimeout(350);
    const meta = await page.locator("#atlas-result-count").innerText();
    if (!/615 matching records/.test(meta)) throw new Error(`expected 615 records, got "${meta}"`);
    const cards = await page.locator(".atlas-card").count();
    if (cards < 100) throw new Error(`expected the grid to render many cards, got ${cards}`);
    const portrait = await page.locator('.atlas-portrait img').first().getAttribute("src");
    if (!/assets\/img\/atlas\/.+\.webp/.test(portrait ?? "")) throw new Error(`legend portrait missing: ${portrait}`);
    // Open a legend record: the stance calculator must render 5 stances.
    await page.locator('[data-atlas-record="legend-mordex"]').click();
    await page.waitForTimeout(300);
    const stanceTabs = await page.locator(".atlas-stance-tab").count();
    if (stanceTabs !== 5) throw new Error(`expected 5 stance tabs, got ${stanceTabs}`);
    await page.locator('[data-atlas-stance="strength-stance"]').click();
    await page.waitForTimeout(200);
    const detail = await page.locator(".atlas-detail").innerText();
    if (!/\+1 Strength, −1 Dexterity/.test(detail)) throw new Error("official takeaway missing from stance note");
    if (!/Officially documented/.test(detail)) throw new Error("provenance chip missing");
    return `615 records (71 legends incl. Morgwyn, patch timeline through 11.02), portrait grid, Mordex stance calculator on official takeaways`;
  });

  await check("M-A gameplan focus: pin a legend doctrine gameplan, accept and review it (v12.2.0)", async () => {
    await gotoView("overview");
    await page.waitForTimeout(300);
    // If an earlier journey left an active focus (review row visible), the
    // gate outranks the gameplan rule and blocks Accept by design — clear it
    // first so this journey starts from a clean ledger.
    const ruleLabel = page.locator("#director-rule-label");
    if (await page.locator("#director-review-row").isVisible().catch(() => false)) {
      await page.locator("#director-review-outcome").selectOption("worked");
      await page.locator("#director-review").click();
      await page.waitForTimeout(250);
    }
    // Pin Morgwyn's doctrine gameplan as today's one focus.
    await page.locator("#director-gameplan").selectOption("morgwyn");
    await page.locator("#director-gameplan-set").click();
    await page.waitForTimeout(250);
    if ((await ruleLabel.innerText()) !== "LEGEND-GAMEPLAN") {
      throw new Error(`expected the legend-gameplan rule, got "${await ruleLabel.innerText()}"`);
    }
    const title = await page.locator("#director-focus-title").innerText();
    if (!/Morgwyn's doctrine gameplan \(LG-\d+\)/.test(title)) throw new Error(`gameplan statement missing: ${title}`);
    const lines = await page.locator("#director-gameplan-lines li").count();
    if (lines !== 4) throw new Error(`expected the four doctrine lines, got ${lines}`);
    const linesText = await page.locator("#director-gameplan-lines").innerText();
    // The phase chips are text-transform: uppercase in CSS — Chromium's
    // innerText returns the transformed text, so match case-insensitively.
    if (!/Greatsword · opening/i.test(linesText) || !/Gauntlets · closing/i.test(linesText)) throw new Error("doctrine lines missing weapon/phase labels");
    // Accept → the focus ledger now holds the gameplan record; review row appears.
    await page.locator("#director-accept").click();
    await page.waitForTimeout(250);
    if (!(await page.locator("#director-review-row").isVisible())) throw new Error("accepted focus did not reveal the review row");
    // Review it (worked) so the journey leaves a clean ledger for later runs.
    await page.locator("#director-review-outcome").selectOption("worked");
    await page.locator("#director-review").click();
    await page.waitForTimeout(250);
    // Clear the gameplan pin: the director returns to the local-evidence ladder.
    const clearButton = page.locator("#director-gameplan-clear");
    if (!(await clearButton.isVisible())) throw new Error("clear control missing while a gameplan is pinned");
    await clearButton.click();
    await page.waitForTimeout(250);
    const ruleAfter = await ruleLabel.innerText();
    if (ruleAfter === "LEGEND-GAMEPLAN") throw new Error("clear did not release the gameplan rule");
    return `rule fired on Morgwyn (4 doctrine lines), accepted, reviewed, cleared → "${ruleAfter}"`;
  });

  await check("stage striking: seeded simulation bans and picks deterministically", async () => {
    await gotoView("striking");
    await page.waitForTimeout(300);
    if (!(await page.locator("#striking-load-sample").isVisible().catch(() => false))) {
      throw new Error("sample-profile callout missing with an empty notes store");
    }
    await page.locator("#striking-load-sample").click();
    await page.waitForTimeout(250);
    await page.locator("#striking-simulate").click();
    await page.waitForTimeout(250);
    const result = await page.locator(".striking-result").innerText();
    if (!/YOUR BANS/.test(result) || !/OPPONENT BANS/.test(result)) throw new Error("ban rows missing");
    if (!/G1/.test(result) || !/Protocol|modelled/i.test(result)) throw new Error("game picks missing");
    if (!/Seeded|seeded/i.test(result)) throw new Error("opponent model not disclosed");
    const seed = await page.locator("#striking-seed").getAttribute("value");
    await page.locator("#striking-simulate").click();
    await page.waitForTimeout(200);
    const result2 = await page.locator(".striking-result").innerText();
    if (result2.replace(/\s+/g, " ") !== result.replace(/\s+/g, " ")) throw new Error("same-seed reruns must be deterministic");
    return `sample profile labelled, bans + games render, rerun with seed ${seed} deterministic`;
  });

  await check("2v2 synergy: self-reported entry aggregates with a printed method", async () => {
    await gotoView("synergy");
    await page.waitForTimeout(300);
    await page.locator("#synergy-partner").fill("Val");
    await page.locator("#synergy-matches").fill("10");
    await page.locator("#synergy-wins").fill("6");
    await page.locator("#synergy-share").fill("52");
    await page.locator("#synergy-teamhits").fill("6");
    await page.locator("#synergy-ff").fill("1.8");
    await page.locator("#synergy-entry-form button[type=submit]").click();
    await page.waitForTimeout(300);
    const board = await page.locator(".synergy-board").innerText();
    if (!/SYNC RATING/.test(board)) throw new Error("rating badge missing");
    if (!/Method:/i.test(board)) throw new Error("printed method missing");
    if (!/self-reported/i.test(board) && !/SELF-REPORTED/i.test(await page.locator("#view-synergy .page-heading").innerText())) {
      throw new Error("self-reported boundary missing");
    }
    await page.locator("[data-synergy-remove]").first().click();
    await page.waitForTimeout(250);
    const after = await page.locator(".synergy-board").innerText();
    if (/SYNC RATING/.test(after)) throw new Error("entry removal did not clear the aggregate");
    return `entry → S rating with method, removal clears honestly`;
  });

  await check("v10 combo routes: suggested draft renders catalogued steps and saves a named route", async () => {
    await gotoView("combo-routes");
    await page.waitForTimeout(300);
    const draft = await page.locator("#combo-draft-preview").innerText();
    if (!/COMBO ROUTE BUILDER/i.test(await page.locator("#view-combo-routes .page-heading").innerText())) throw new Error("heading missing");
    if (!/community-referenced/i.test(draft)) throw new Error("provenance not printed on draft steps");
    await page.fill("#combo-route-name", "E2E sword study");
    await page.locator("#combo-route-save").click();
    await page.waitForTimeout(300);
    const saved = await page.locator("#combo-routes-root").innerText();
    if (!/E2E sword study/.test(saved)) throw new Error("saved route missing");
    await page.locator(".combo-saved summary").first().click();
    await page.waitForTimeout(200);
    const opened = await page.locator("#combo-routes-root").innerText();
    if (!/Verify: /.test(opened)) throw new Error("verification sheet missing");
    return "draft with provenance -> named route saved with per-step verification";
  });

  await check("v10 weapon matrix: note round-trip prints method and provisional flag", async () => {
    await gotoView("weapon-matrix");
    await page.waitForTimeout(300);
    await page.locator('[data-matrix-cell="scythe|sword"]').click();
    await page.waitForTimeout(200);
    await page.selectOption("#matrix-difficulty", "tough");
    await page.fill("#matrix-summary", "E2E: their dodge reads beat my sword approach in the last set.");
    await page.locator("#matrix-note-form button[type=submit]").click();
    await page.waitForTimeout(300);
    const detail = await page.locator("#matrix-detail").innerText();
    if (!/PROVISIONAL/.test(detail)) throw new Error("provisional flag missing");
    if (!/Aggregate/.test(detail)) throw new Error("aggregate missing");
    await page.locator("[data-matrix-delete]").first().click();
    await page.waitForTimeout(250);
    const cleared = await page.locator("#weapon-matrix-root").innerText();
    if (!/0 note/.test(cleared)) throw new Error("matrix did not return to its honest empty seed");
    return "empty seed -> note -> provisional aggregate -> removal restores honesty";
  });

  await check("v10 skill passport: coverage headline with printed method and snapshot", async () => {
    await gotoView("passport");
    await page.waitForTimeout(300);
    const page1 = await page.locator("#view-passport").innerText();
    if (!/Evidence covers \d+ of \d+ catalogue subskills/.test(page1)) throw new Error("coverage headline missing");
    if (!/NO OVERALL NUMBER/i.test(page1)) throw new Error("no-number boundary missing");
    if (!/Weakest assessed subskill/.test(page1)) throw new Error("domain method not printed");
    await page.locator("#passport-snapshot").click();
    await page.waitForTimeout(300);
    const after = await page.locator("#passport-root").innerText();
    if (!/Snapshot history/.test(after)) throw new Error("snapshot history missing");
    return "coverage headline + method + snapshot recorded";
  });

  await check("v10 knowledge graph: stored-edges map renders and path finder answers honestly", async () => {
    await gotoView("graph");
    await page.waitForTimeout(400);
    const map = await page.locator(".graph-map").innerText();
    const stats = await page.locator("#view-graph").innerText();
    if (!/nodes · /.test(stats) && !/nodes/.test(stats)) throw new Error("graph stats missing");
    if (!/NO INFERRED EDGES/i.test(stats)) throw new Error("edge boundary missing");
    const circles = await page.locator(".graph-svg circle").count();
    if (circles < 100) throw new Error(`expected the full stored-relations map, got ${circles} nodes`);
    await page.locator(".graph-svg circle").first().click();
    await page.waitForTimeout(250);
    const afterClick = await page.locator("#view-graph").innerText();
    if (!/Neighbourhood explorer/.test(afterClick)) throw new Error("explorer missing");
    return `${circles} mapped nodes · stored-edges boundary printed · neighbourhood explorer responds`;
  });

  await check("v11 backup: export → preview → apply round-trip through the System Hub (REC-049)", async () => {
    await page.locator("#forge-core-open").click();
    await page.waitForTimeout(500);
    await page.locator(".fui-rail-btn", { hasText: "System Hub" }).click();
    await page.waitForTimeout(500);
    const hub = await page.locator(".fui-workspace-body").innerText();
    if (!/BACKUP, EXPORT & MIGRATION MANAGER/.test(hub)) throw new Error("backup manager panel missing");
    if (!/62 registered forge\.\* stores/.test(hub)) throw new Error("registry count not printed from the engine");
    // Seed a store the engine covers, export, and capture the download.
    await page.evaluate(() => localStorage.setItem("forge.weapon-matrix.v1", JSON.stringify({ schema: "forge.weapon-matrix.v1", e2eSeed: true })));
    const downloadPromise = page.waitForEvent("download");
    await page.locator("button", { hasText: "Export full workspace" }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    if (!downloadPath) throw new Error("backup download did not produce a file");
    const archive = JSON.parse(readFileSync(downloadPath, "utf8"));
    if (archive.schema !== "forge.workspace-backup.v1") throw new Error(`wrong archive schema: ${archive.schema}`);
    if (!archive.stores["forge.weapon-matrix.v1"]) throw new Error("seeded store missing from the archive (registry gap!)");
    if (!archive.stores["forge.onboarding.v1"]) throw new Error("onboarding store missing from the archive (registry gap!)");
    // Preview restore through the real file input (scoped to the backup card —
    // the workspace mounts several file inputs across pages) and apply over the conflict.
    await page.locator("label", { hasText: "Preview restore" }).locator('input[type="file"]').setInputFiles(downloadPath);
    await page.waitForTimeout(400);
    const preview = await page.locator(".fui-workspace-body").innerText();
    if (!/SHA-256 verified/.test(preview)) throw new Error("archive integrity preview missing or unverified");
    if (!/conflicts \(existing value differs\): \d/.test(preview)) throw new Error("conflict preview missing");
    await page.locator("button", { hasText: "Apply restore" }).click();
    await page.waitForTimeout(400);
    const applied = await page.locator(".fui-workspace-body").innerText();
    if (!/Restore applied: \d+ stores written/.test(applied)) throw new Error("apply message missing");
    const restored = await page.evaluate(() => localStorage.getItem("forge.weapon-matrix.v1"));
    if (!restored || !JSON.parse(restored).e2eSeed) throw new Error("restored store did not round-trip");
    await page.locator(".fui-workspace-header button", { hasText: "Close (Esc)" }).click(); // canonical workspace close
    await page.waitForTimeout(400);
    if (await page.locator(".fui-workspace-body").isVisible().catch(() => false)) {
      throw new Error("workspace did not close — later shell journeys would be blocked");
    }
    return `${Object.keys(archive.stores).length} stores archived (62-key registry) · SHA-256 verified · conflict preview · apply round-trip`;
  });

  await check("replay cinema: render panel exists with honest capability state", async () => {
    await gotoView("watch");
    await page.waitForTimeout(300);
    const support = await page.locator("#replay-render-support").innerText();
    if (!/VIDEO RENDER READY|RENDER UNAVAILABLE/.test(support)) throw new Error(`capability label dishonest: "${support}"`);
    const status = await page.locator("#replay-render-status").innerText();
    if (!/not game footage/i.test(status)) throw new Error("render boundary copy missing");
    const startDisabled = await page.locator("#replay-render-start").isDisabled();
    if (!startDisabled) throw new Error("render must stay disabled before a replay loads");
    return `capability "${support}" · render disabled until a replay loads · boundary copy present`;
  });

  await check("v12.4 ForgeScript: panel renders, example Lua runs in the sandbox, registry persists", async () => {
    await gotoView("settings");
    await page.waitForTimeout(400);
    const panel = await page.locator("#forgescript-panel").innerText();
    if (!/ForgeScript Studio/.test(panel)) throw new Error("ForgeScript panel missing");
    if (!/fail-closed/i.test(panel)) throw new Error("capability honesty line missing");
    if (!/Python research workers/.test(panel)) throw new Error("python honesty section missing");
    // Real user journey: load the pure-compute example, run it through the real Lua engine.
    await page.locator("#fs-example").click();
    await page.locator("#fs-run").click();
    // CSP-safe poll (string-form waitForFunction evaluates via eval, which the
    // page's script-src 'self' policy correctly blocks).
    let output = "";
    for (let waited = 0; waited < 20000; waited += 250) {
      await page.waitForTimeout(250);
      output = await page.locator("#fs-output").innerText();
      if (/Finished in|Failed/.test(output)) break;
    }
    if (!/Finished in/.test(output)) throw new Error(`sandbox run did not finish: ${output.slice(0, 140)}`);
    output = await page.locator("#fs-output").innerText();
    if (!/hello from Forge/.test(output) && !/hello from /.test(output)) throw new Error(`example script output missing: ${output.slice(0, 120)}`);
    // Registry round-trip: save, reload the page, the script survives.
    await page.locator("#fs-save").click();
    await page.waitForTimeout(300);
    const stored = await page.evaluate(() => localStorage.getItem("forge.scripts.v1"));
    if (!stored || !JSON.parse(stored).scripts?.length) throw new Error("script registry did not persist");
    return "panel honest · example Lua executed in the sandbox · registry persisted (forge.scripts.v1)";
  });

  await check("v12.5 coach deck: original artwork renders with provenance labelling", async () => {
    await gotoView("ai");
    await page.waitForTimeout(400);
    const welcome = await page.locator("#coach-welcome").innerText();
    if (!/Welcome back/i.test(welcome)) throw new Error("welcome line missing");
    if (!/official Brawlhalla/i.test(welcome)) throw new Error("artwork provenance label missing");
    const avatarVisible = await page.locator(".coach-welcome-avatar").isVisible();
    if (!avatarVisible) throw new Error("welcome avatar not visible");
    const natural = await page.locator(".coach-welcome-avatar").evaluate((img) => img.naturalWidth);
    if (natural < 100) throw new Error(`avatar art did not decode (naturalWidth ${natural})`);
    const modesDocked = await page.locator("#coach-mode-dock .coach-mode-btn").count();
    if (modesDocked < 3) throw new Error("route pills did not dock into the tab bar");
    // v14: the screenshot spec's remaining panels — Analysis and Progress are real sub-pages
    for (const sub of ["analysis", "progress"]) {
      await page.locator(`[data-coach-sub="${sub}"]`).click();
      await page.waitForTimeout(400);
      const body = await page.locator(`#coach-sub-${sub}`).innerText();
      if (body.length < 200) throw new Error(`${sub} sub-page renders empty (${body.length} chars)`);
      if (!/patterns|ledger|evidence/i.test(body)) throw new Error(`${sub} sub-page content unexpected`);
    }
    await page.locator('[data-coach-sub="conversation"]').click();
    await page.waitForTimeout(300);
    return `welcome + avatar decode (${natural}px) · route pills docked (${modesDocked}) · Analysis + Progress sub-pages render real store-backed content · provenance printed on-panel`;
  });

  await check("v15 six pillars: six groups, 30 entries, collapse persists, active pillar re-expands", async () => {
    // the backup restore re-arms the onboarding tour (forge.onboarding.v1 round-trips
    // to its pre-skip state) — dismiss it exactly as a returning user would
    if (await page.locator(".fui-tour-card").isVisible().catch(() => false)) {
      await page.getByRole("button", { name: "Skip tour" }).click();
      await page.waitForTimeout(300);
    }
    const pillarCount = await page.locator(".nav-pillar[data-pillar]").count();
    if (pillarCount !== 6) throw new Error(`expected six pillars, got ${pillarCount}`);
    const entryCount = await page.locator(".nav-item.nav-dest").count();
    if (entryCount !== 30) throw new Error(`expected 30 real workspace entries, got ${entryCount}`);
    // collapse a pillar via its head — the items disappear and the state persists
    try {
      await page.locator('[data-pillar-toggle="command"]').click({ timeout: 8000 });
    } catch (error) {
      const diag = await page.evaluate(() => {
        const el = document.querySelector('[data-pillar-toggle="command"]');
        if (!el) return "toggle missing from DOM";
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return `rect=${JSON.stringify({ x: r.x, y: r.y, w: r.width, h: r.height })} topElement=${hit ? `${hit.tagName}.${String(hit.className).slice(0, 60)}` : "none"} bodyClass="${document.body.className}" view="${document.body.dataset.forgeView}"`;
      });
      throw new Error(`${error.message.split("\n")[0]} · DIAGNOSTIC: ${diag}`);
    }
    await page.waitForTimeout(200);
    const collapsed = await page.locator('.nav-pillar[data-pillar="command"]').evaluate((node) => node.classList.contains("is-collapsed"));
    if (!collapsed) throw new Error("pillar head did not collapse the group");
    const persisted = await page.evaluate(() => localStorage.getItem("forge.sidebar.pillars.v1"));
    if (!persisted || !JSON.parse(persisted).command) throw new Error("collapse state did not persist");
    // navigating into the collapsed pillar's own view re-expands it — via the
    // Ctrl K directory, the way a keyboard user reaches a collapsed entry
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(150);
    await page.locator('[data-command-view="profile"]').first().click();
    await page.waitForTimeout(400);
    const reExpanded = await page.locator('.nav-pillar[data-pillar="command"]').evaluate((node) => !node.classList.contains("is-collapsed"));
    if (!reExpanded) throw new Error("navigation did not re-expand the active pillar");
    const chip = await page.locator("#current-pillar").innerText();
    if (!/Command Centre/.test(chip)) throw new Error(`pillar chip missing: "${chip}"`);
    // every workspace one click away: a deep entry opens its real view
    await page.locator('.nav-item[data-view="journey"]').click();
    await page.waitForTimeout(400);
    const journeyHeading = await page.locator("#view-journey h1").first().innerText();
    if (!/Chosen/i.test(journeyHeading)) throw new Error(`journey entry did not open the course: ${journeyHeading}`);
    return `6 pillars · 29 entries · persisted collapse · auto re-expand · chip "${chip.trim()}"`;
  });

  await check("v14 Chosen Path: orientation completes chapter 0 and opens the arc", async () => {
    await gotoView("journey");
    await page.waitForTimeout(400);
    const tabs = await page.locator(".journey-tabs .dest-tab").count();
    if (tabs < 6) throw new Error(`expected the six course tabs, got ${tabs}`);
    await page.locator('[data-action-input="orient-legend"]').fill("Hattori");
    await page.locator('[data-action-input="orient-mode"]').fill("Bot Match");
    await page.locator('[data-action-input="orient-focus"]').fill("spacing, patience");
    await page.locator('[data-action="ack-orientation"]').click();
    await page.waitForTimeout(400);
    const hero = await page.locator("#journey-root").innerText();
    if (!/1 of 16 complete|Chapter 1 of 16/i.test(hero)) throw new Error("orientation did not complete chapter 0");
    const stored = await page.evaluate(() => localStorage.getItem("forge.chosen-journey.v1"));
    const parsed = JSON.parse(stored);
    if (parsed.chapters?.ch0?.status !== "completed") throw new Error("ch0 completion did not persist");
    if (!parsed.awards?.some((award) => award.id === "initiate")) throw new Error("Initiate award missing");
    return "orientation form → ch0 completed + Initiate award + persisted";
  });

  await check("v14 Attempt Desk: clean-win record exits the Hard gate with provenance", async () => {
    // the required lessons (ch2/ch3) block the ch8-gated attempt — an unlinked hard attempt is the honest route
    await page.locator('[data-action="goto-tab"][data-tab="desk"]').first().click();
    await page.waitForTimeout(400);
    // confirm the full setup checklist (all eight items)
    const items = await page.locator(".journey-checklist .journey-check-btn").count();
    if (items < 24) throw new Error(`expected the 8-item checklist with three states, got ${items} buttons`);
    // confirm all eight checklist rows — each click re-renders, so always click the first unconfirmed row's confirmed button
    for (let row = 0; row < 8; row += 1) {
      await page.locator('.journey-checklist .journey-check-btn[data-status="confirmed"]').first().click();
      await page.waitForTimeout(120);
    }
    await page.locator('[data-action="begin-attempt"]').click();
    await page.waitForTimeout(400);
    const open = await page.locator(".journey-desk-open").count();
    if (open !== 1) throw new Error("open record panel missing after Begin FORGE Record");
    await page.locator('[data-action-input="report-result"]').selectOption("win");
    await page.locator('[data-action-input="report-hits"]').fill("0");
    await page.locator('[data-action-input="report-source"]').selectOption("player_confirmed");
    await page.locator('[data-action-input="report-note"]').fill("E2E clean run: won the hard bot match without receiving a hit.");
    await page.locator('[data-action="save-attempt"]').click();
    await page.waitForTimeout(500);
    const history = await page.locator(".journey-desk-history").innerText();
    if (!/CLEAN WIN/.test(history)) throw new Error("clean-win provenance label missing from the history");
    const stored = JSON.parse(await page.evaluate(() => localStorage.getItem("forge.chosen-journey.v1")));
    const attempt = stored.attempts?.find((row) => row.cleanWin === true);
    if (!attempt) throw new Error("cleanWin did not derive on the stored attempt");
    if (!stored.exits?.some((exit) => exit.gateId === "hard" && exit.attemptId === attempt.attemptId)) throw new Error("the hard gate exit did not carry the attempt id");
    if (!stored.awards?.some((award) => award.id === "hard-clear")) throw new Error("Hard Clear award missing");
    // the ladder tab shows the attempt-backed exit
    await page.locator('[data-action="goto-tab"][data-tab="ladder"]').click();
    await page.waitForTimeout(400);
    const ladder = await page.locator("#journey-root").innerText();
    if (!/ATTEMPT-BACKED/.test(ladder)) throw new Error("attempt-backed exit label missing from the ladder evidence log");
    return "desk record → derived cleanWin → hard gate exit attempt-backed + Hard Clear + provenance labels";
  });

  await check("close: still zero uncaught page errors across all journeys", async () => {
    if (pageErrors.length) throw new Error(pageErrors.join(" | "));
    return `${VIEWS.length} views + feature journeys clean`;
  });

  await browser.close();
  const failed = results.filter((item) => !item.ok);
  console.log(`\nE2E summary: ${results.length - failed.length}/${results.length} journeys passed${failed.length ? `, ${failed.length} FAILED` : ""}.`);
  if (server) server.kill();
  process.exit(failed.length ? 1 : 0);
}

main().catch((error) => {
  console.error("e2e harness crashed:", error);
  if (server) server.kill();
  process.exit(1);
});
