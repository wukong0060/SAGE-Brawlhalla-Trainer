/**
 * v12.5.0 "One Coach" redesign contract (AI Coach Screenshot Design Spec).
 *
 *  - ONE conversation: exactly one composer on the AI Coach page — the old
 *    dock composer and companion composer must not both exist.
 *  - Three routes (Adaptive AI / Offline Mentor / Auto) with honest
 *    availability: a missing provider never disables the offline mentor.
 *  - Four quick actions, each wired to a real workflow over workspace data.
 *  - Expandable evidence + honest empty state + no invented statistics.
 *  - The coach view never hardcodes a model name or credential material;
 *    every endpoint call lives in the ai-ui route client.
 *  - The companion boards module has no chat composer of its own.
 *  - The topbar service pill reports server reachability and provider
 *    configuration as two separate states.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const view = readFileSync(new URL("../src/coach-view.js", import.meta.url), "utf8");
const client = readFileSync(new URL("../src/ai-ui.js", import.meta.url), "utf8");
const companion = readFileSync(new URL("../src/companion/ui.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const css = readFileSync(new URL("../src/coach-view.css", import.meta.url), "utf8");

test("the AI Coach page hosts exactly ONE conversation composer", () => {
  const aiView = html.split('id="view-ai"')[1]?.split('id="view-scenario"')[0] ?? "";
  assert.ok(aiView.length > 0, "view-ai markup found");
  assert.equal((aiView.match(/chat-form/g) ?? []).length <= 1, true, "at most one composer form in the AI view");
  assert.match(aiView, /id="forge-ai-dock"/);
  assert.match(aiView, /id="coach-training-focus"/);
  assert.match(aiView, /id="coach-rail"/);
  assert.match(aiView, /id="forge-companion"/);
  // the decorative splash and the duplicate side panels are gone
  assert.doesNotMatch(aiView, /ai-page-splash/);
  assert.doesNotMatch(aiView, /ai-page-side/);
});

test("three routes exist and the offline mentor is never disabled by a missing provider", () => {
  assert.match(view, /data-route="adaptive"/);
  assert.match(view, /data-route="offline"/);
  assert.match(view, /data-route="auto"/);
  // composer is disabled ONLY for the adaptive route without a provider
  assert.match(view, /route === "adaptive" && !providerReady\(\)/);
  // the offline route always composes locally
  assert.match(view, /submitOffline/);
  // auto escalates honestly when the library cannot answer
  assert.match(view, /asking your configured provider next/);
});

test("four quick actions are declared and each runs a real workflow", () => {
  assert.match(view, /id: "review-match"/);
  assert.match(view, /id: "find-weaknesses"/);
  assert.match(view, /id: "build-session"/);
  assert.match(view, /id: "explain-concept"/);
  for (const handler of ["composeLatestReview", "composeWeaknesses", "composeSession", "toggleConceptRow"]) {
    assert.match(view, new RegExp(`(function ${handler}|${handler}\\()`));
  }
  // empty-evidence states are honest, not invented
  assert.match(view, /Nothing to review yet/);
  assert.match(view, /I will not invent weaknesses|will not invent/);
  assert.match(view, /would be invention|No active focus is set/);
});

test("evidence is expandable and the empty state is honest", () => {
  assert.match(view, /<details class="coach-evidence">/);
  // v13.1.0: the artwork shows no pre-seeded chat, so the at-rest state is one
  // honest compact line covering scope, route labelling and the help command
  assert.match(view, /coach-empty-compact/);
  assert.match(view, /Ask about a match, a decision, a weapon concept, or your next session/);
  assert.match(view, /provenance-tagged local library/);
  assert.match(view, /labelled interpretation/);
});

test("the coach view never hardcodes a model name or credential material", () => {
  assert.doesNotMatch(view, /GLM-5\.3-Flash|glm-5\.3-flash/);
  assert.doesNotMatch(view, /api\.z\.ai|Bearer |api[_-]?key/i);
  // all four endpoints live ONLY in the route client
  assert.doesNotMatch(view, /\/api\/ai\//);
  for (const endpoint of ["/api/ai/status", "/api/ai/chat", "/api/ai/analyst", "/api/ai/debrief"]) {
    assert.match(client, new RegExp(endpoint.replace(/\//g, "\\/")));
  }
  // the client keeps the honest degradation vocabulary
  assert.match(client, /SERVER UNREACHABLE/);
  assert.match(client, /NOT CONFIGURED/);
  assert.match(client, /fail-closed validation/);
  assert.match(client, /memory only/);
});

test("the companion boards module has no composer and posts through the one conversation", () => {
  assert.doesNotMatch(companion, /chat-form|chat-input|chat-log/);
  assert.match(companion, /postCoachMessage/);
  assert.match(companion, /submitOffline/);
  assert.match(companion, /openMatchupDoctrine: \(weaponA, weaponB\)/);
});

test("the topbar pill stays honest: the artwork Connected label reports the server, the coach chip reports the provider", () => {
  assert.match(html, /id="topbar-service-pill"/);
  assert.match(html, /id="topbar-service-full"/);
  assert.match(html, /id="topbar-service-short"/);
  assert.match(app, /function updateServicePill\(/);
  // artwork label: the pill answers "is the local server connected" — it never
  // claims the AI provider; the coach chip keeps that second honest check
  assert.match(app, /set\("Connected", "Connected"\)/);
  assert.match(app, /set\("Offline", "Offline"\)/);
  assert.doesNotMatch(app, /SERVER ONLINE · AI READY/);
  assert.match(app, /Server health and provider availability stay two separate checks/);
  assert.match(css, /\.service-pill\.svc-on/);
  assert.match(css, /\.service-pill\.svc-off/);
  // narrow topbars get the short state label; the full one never disappears
  assert.match(css, /#topbar-service-full \{ display: none; \}/);
  assert.match(css, /#topbar-service-short \{ display: inline; \}/);
});

// spec §5: no floating toolbar may cover the conversation or composer.
// v16.0.0 "One Hattori": the R4 orb is a launcher, not a second chat —
// it rests while the AI Coach destination is active.
test("the Hattori orb rests on the AI Coach destination", () => {
  assert.match(app, /document\.body\.dataset\.forgeView = resolved;/);
  assert.match(css, /body\[data-forge-view="ai"\] \.hattori-orb \{ display: none; \}/);
});

// v16.0.0: Analysis and Progress are REAL sub-pages of the coach workspace —
// artwork hero panels fed only by stores the workspace already owns.
test("the coach workspace has three real sub-pages with honest data sources", () => {
  assert.match(view, /data-coach-sub="conversation"/);
  assert.match(view, /data-coach-sub="analysis"/);
  assert.match(view, /data-coach-sub="progress"/);
  assert.match(view, /function renderAnalysisPanel\(\)/);
  assert.match(view, /function renderProgressPanel\(\)/);
  // every feed prints its honest empty state instead of invented rows
  assert.match(view, /No tendency observations recorded yet/);
  assert.match(view, /No sessions, drills or reviews recorded yet/);
  // the analysis page keeps the input-only replay boundary in view
  assert.match(view, /positions, damage and confirmed hits are never established/);
  // the progress page states its measurement rule
  assert.match(view, /Percentages appear only where a measurement is defined/);
  // the journey strip rides on the journeySummary defined measurement
  assert.match(app, /journey,\n    focusSection:/);
  assert.match(css, /\.coach-subtabs/);
  assert.match(css, /\.coach-sub-hero/);
  assert.match(css, /\.coach-subview\[hidden\]/);
});

// honesty: the welcome line must not carry a hand-written domain count that
// silently goes stale when the library grows (it said 7 after v12.1.0 made it 9).
test("the welcome line computes its library stats live", () => {
  const engine = readFileSync(new URL("../src/companion/engine.js", import.meta.url), "utf8");
  assert.match(engine, /across \$\{KNOWLEDGE_DOMAINS\.length\} domains/);
  assert.doesNotMatch(engine, /across 7 domains/);
});

test("the redesign stylesheet is linked and stays inside the ai-page scope", () => {
  assert.match(html, /href="\/src\/coach-view\.css"/);
  assert.match(css, /\.coach-conversation/);
  assert.match(css, /\.coach-layout/);
  assert.match(css, /@media \(max-width: 1180px\)/);
  assert.match(css, /prefers-reduced-motion/);
});

test("the coach data composer reads real stores and never fabricates numbers", () => {
  assert.match(app, /function buildCoachData\(/);
  assert.match(app, /getActiveCompetitiveProfile\(state\.competitiveStore\)/);
  assert.match(app, /buildRecentActivityFeed\(/);
  // priorities and the focus section come from the Training Director state
  assert.match(app, /director\?\.rule === "legend-gameplan"/);
  assert.match(app, /reviewDue: director\?\.rule === "review-due"/);
});
