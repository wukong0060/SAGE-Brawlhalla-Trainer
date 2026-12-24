import test from "node:test";
import assert from "node:assert/strict";
import {
  handleCompanionMessage,
  routeIntent,
  composeCheckIn,
  composeWelcome,
  entryById,
  COMPANION_ENGINE_SCHEMA
} from "../src/companion/engine.js";

const NOW = new Date("2026-11-24T10:00:00");

function deps(overrides = {}) {
  return {
    memoryState: { schema: "forge.companion.memory.v1", notes: [], turns: [], trust: 5, retentionDays: 30, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() },
    companionState: { schema: "forge.companion.state.v1", mascotState: "idle", personalityMode: "balanced", lastActivityAt: NOW.toISOString(), lastCheckInAt: NOW.toISOString(), checkInMinutes: 45, updatedAt: NOW.toISOString() },
    reminderStore: { schema: "forge.companion.reminders.v1", items: [], updatedAt: NOW.toISOString() },
    mode: "balanced",
    now: NOW,
    ...overrides
  };
}

test("intent routing covers every documented surface", () => {
  assert.equal(routeIntent("hi"), "greet");
  assert.equal(routeIntent("hello there"), "greet");
  assert.equal(routeIntent("help"), "help");
  assert.equal(routeIntent("what can you do?"), "help");
  assert.equal(routeIntent("remind me at 7pm to drill throws"), "reminder");
  assert.equal(routeIntent("every day at 8pm remind me to review"), "reminder");
  assert.equal(routeIntent("set a timer for 10 minutes"), "timer");
  assert.equal(routeIntent("cancel reminder #abc"), "reminder-cancel");
  assert.equal(routeIntent("what are my reminders?"), "reminder-list");
  assert.equal(routeIntent("remember that my main is Hattori"), "memory-store");
  assert.equal(routeIntent("note that I tilt after doubles"), "memory-store");
  assert.equal(routeIntent("my main is Hattori"), "memory-store");
  assert.equal(routeIntent("what do you remember about me?"), "memory-recall");
  assert.equal(routeIntent("give me a tip"), "tip");
  assert.equal(routeIntent("any advice for ranked?"), "tip");
  assert.equal(routeIntent("what should I work on?"), "focus");
  assert.equal(routeIntent("what is gravity cancel?"), "knowledge");
  assert.equal(routeIntent("how do I read dodges"), "knowledge");
});

test("v14 workflow pointers route to the one brain (absorbed floating-chat intents)", () => {
  assert.equal(routeIntent("build a 15-min warmup"), "workflow-warmup");
  assert.equal(routeIntent("build me a training plan"), "workflow-warmup");
  assert.equal(routeIntent("how do I warm up and why does sleep matter"), "knowledge", "a knowledge question about warming up stays with the cited library");
  assert.equal(routeIntent("I'm tilted after that losing streak"), "workflow-tilt");
  assert.equal(routeIntent("what are bow true combos?"), "workflow-combos");
  assert.equal(routeIntent("how does stage striking and bans work?"), "workflow-competitive");
  assert.equal(routeIntent("how do I stop panic dodging?"), "workflow-dodge");
  assert.equal(routeIntent("what is the road to chosen?"), "workflow-journey");
  for (const question of ["build a 15-min warmup", "I'm tilted", "what are bow true combos?", "how does stage striking work?", "how do I stop panic dodging?", "what is the road to chosen?"]) {
    const result = handleCompanionMessage(question, deps());
    assert.match(result.reply, /→ |\. {0,2}[A-Z]/, `pointer reply for "${question}" should end with direction`);
    assert.equal(result.citations.length, 0, "pointers cite workspaces, not library entries");
  }
});

test("knowledge answers carry citations, provenance and exactly one next action", () => {
  const result = handleCompanionMessage("what is gravity cancel", deps());
  assert.equal(result.intent, "knowledge");
  assert.ok(result.reply.includes("[BH-006"));
  assert.ok(result.reply.includes("COMMUNITY-REFERENCED"));
  assert.match(result.reply, /→ /, "one next action marker present");
  assert.equal(result.citations.length, 1);
  assert.equal(result.citations[0].id, "BH-006");
  assert.equal(result.mascotState, "talking");
});

test("multi-hit questions return up to two entries, both cited", () => {
  const result = handleCompanionMessage("how do I warm up and why does sleep matter", deps());
  assert.equal(result.intent, "knowledge");
  assert.ok(result.citations.length >= 1);
  for (const citation of result.citations) {
    assert.ok(result.reply.includes(citation.id), `reply must cite ${citation.id}`);
  }
});

test("unknown questions fail closed without inventing", () => {
  const result = handleCompanionMessage("what is the mating habitat of the pink fairy armadillo", deps());
  assert.match(result.reply, /will not invent/);
  assert.match(result.reply, /→ /);
  assert.equal(result.citations.length, 0);
});

test("timers and reminders create items through the engine", () => {
  const timer = handleCompanionMessage("set a timer for 10 minutes", deps());
  assert.equal(timer.intent, "timer");
  assert.equal(timer.actions[0].type, "reminder-created");
  assert.equal(timer.nextStateUpdates.reminders.items.length, 1);
  assert.match(timer.reply, /Timer set/);
  assert.match(timer.reply, /no background service/i);

  const reminder = handleCompanionMessage("remind me at 7pm to drill throw rhythm", deps());
  assert.equal(reminder.intent, "reminder");
  assert.equal(reminder.nextStateUpdates.reminders.items[0].label, "drill throw rhythm");

  const badReminder = handleCompanionMessage("remind me sometime to practice", deps());
  assert.match(badReminder.reply, /I could not set that/);
  assert.ok(badReminder.reply.includes("· \"set a timer for 10 minutes\""), "examples offered on failure");
});

test("memory store and recall round-trip through the engine", () => {
  const store = handleCompanionMessage("remember that my main is Hattori", deps());
  assert.equal(store.intent, "memory-store");
  assert.match(store.reply, /Held in memory/);
  assert.equal(store.nextStateUpdates.memory.notes.length, 1);
  assert.ok(store.nextStateUpdates.memory.trust > 5, "exchange grows trust");

  const recall = handleCompanionMessage("what do you remember about me?", { ...deps(), memoryState: store.nextStateUpdates.memory });
  assert.equal(recall.intent, "memory-recall");
  assert.match(recall.reply, /my main is Hattori/);
});

test("tip intent returns a cited library pick with a next action", () => {
  const result = handleCompanionMessage("give me a tip", deps());
  assert.equal(result.intent, "tip");
  assert.ok(result.citations.length === 1);
  assert.match(result.reply, /→ /);
  const again = handleCompanionMessage("give me a tip", deps());
  assert.equal(again.reply, result.reply, "same day seed gives the same tip (deterministic)");
});

test("focus intent reads the Training Director focus through deps", () => {
  const withFocus = handleCompanionMessage("what should I work on?", { ...deps(), getFocus: () => ({ statement: "Land the spot-dodge punish", category: "defense" }) });
  assert.match(withFocus.reply, /Land the spot-dodge punish/);
  assert.match(withFocus.reply, /Training Director/);

  const withoutFocus = handleCompanionMessage("what should I work on?", deps());
  assert.match(withoutFocus.reply, /No active focus/);
  assert.match(withoutFocus.reply, /Training Lab/);
});

test("help text enumerates the offline capabilities and carries the boundary", () => {
  const result = handleCompanionMessage("help", deps());
  assert.match(result.reply, /knowledge library|provenance-tagged library/);
  assert.match(result.reply, /remind me at 7pm/);
  assert.match(result.reply, /set a timer/);
  assert.match(result.reply, /no background service/i);
  assert.equal(result.mascotState, "idle");
});

test("greet composes with the mode voice", () => {
  const morning = handleCompanionMessage("hi", { ...deps(), now: new Date("2026-11-24T08:00:00") });
  assert.equal(morning.intent, "greet");
  assert.match(morning.reply, /Morning\./);
});

test("check-ins cite the library and end with one next action", () => {
  const check = composeCheckIn({ seed: 5 });
  assert.match(check.reply, /Check-in:/);
  assert.match(check.reply, /→ /);
  assert.ok(check.citations.length >= 1);
  const same = composeCheckIn({ seed: 5 });
  assert.equal(same.reply, check.reply);
});

test("welcome message states the offline scope honestly", () => {
  const welcome = composeWelcome("balanced");
  assert.match(welcome, /offline coach/);
  assert.match(welcome, /provenance-tagged/);
  assert.match(welcome, /nothing leaves this device/);
  assert.match(welcome, /→ /);
});

test("every composed reply obeys the persona contract: one next action, no invented damage", () => {
  const questions = [
    "what is gravity cancel",
    "how do I read dodges",
    "what is the stop rule",
    "tell me about warm-ups",
    "how does striking work",
    "what should I eat before a tournament"
  ];
  for (const question of questions) {
    const result = handleCompanionMessage(question, deps());
    assert.match(result.reply, /→ /, `"${question}" reply needs a next action`);
    assert.doesNotMatch(result.reply, /\b\d+(\.\d+)?\s*damage\b/i);
  }
});

test("engine schema and entry lookup helpers", () => {
  assert.equal(COMPANION_ENGINE_SCHEMA, "forge.companion.engine.v1");
  assert.equal(entryById("BH-006").topic.includes("Gravity cancel"), true);
  assert.equal(entryById("nope"), null);
});
