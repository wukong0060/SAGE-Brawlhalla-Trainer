import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPANION_REMINDERS_SCHEMA,
  COMPANION_REMINDERS_STORAGE_KEY,
  REMINDER_BOUNDARY,
  REMINDER_LIMITS,
  parseReminderRequest,
  createReminderItem,
  dueReminderItems,
  markReminderFired,
  completeReminderItem,
  cancelReminderItem,
  collectMissedReminders,
  formatReminderTime,
  normalizeReminderStore,
  loadReminderStore,
  saveReminderStore,
  createDefaultReminderStore
} from "../src/companion/reminders.js";

const NOW = new Date("2026-11-24T10:00:00");

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

test("reminder parser: duration timers", () => {
  const parsed = parseReminderRequest("set a timer for 10 minutes", NOW);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.kind, "timer");
  assert.equal(parsed.dueAt.getTime(), NOW.getTime() + 10 * 60_000);
  assert.match(parsed.label, /10 minute timer/);

  const hours = parseReminderRequest("set a timer for 2 hours", NOW);
  assert.equal(hours.ok, true);
  assert.equal(hours.dueAt.getTime(), NOW.getTime() + 120 * 60_000);

  const labelled = parseReminderRequest("set a timer for 5 minutes to stretch", NOW);
  assert.equal(labelled.ok, true);
  assert.equal(labelled.label, "stretch");

  const bad = parseReminderRequest("set a timer for a while", NOW);
  assert.equal(bad.ok, false);
  assert.equal(bad.needsDetail, true);
});

test("reminder parser: clock-time reminders including pm/am and tomorrow rollover", () => {
  const evening = parseReminderRequest("remind me at 7pm to drill throw rhythm", NOW);
  assert.equal(evening.ok, true);
  assert.equal(evening.dueAt.getHours(), 19);
  assert.equal(evening.label, "drill throw rhythm");

  const lateSaid = parseReminderRequest("remind me at 9am to warm up", new Date("2026-11-24T18:00:00"));
  assert.equal(lateSaid.ok, true);
  assert.equal(lateSaid.dueAt.getDate(), 25, "a morning time said in the evening lands tomorrow");

  const explicit = parseReminderRequest("remind me on 2026-12-05 at 9am to call the venue", NOW);
  assert.equal(explicit.ok, true);
  assert.equal(explicit.dueAt.toISOString().slice(0, 10), "2026-12-05");
  assert.equal(explicit.dueAt.getHours(), 9);

  const inDuration = parseReminderRequest("remind me in 30 minutes to review my replay", NOW);
  assert.equal(inDuration.ok, true);
  assert.equal(inDuration.dueAt.getTime(), NOW.getTime() + 30 * 60_000);
  assert.equal(inDuration.label, "review my replay");

  const noTask = parseReminderRequest("remind me at 7pm", NOW);
  assert.equal(noTask.ok, false);
  assert.equal(noTask.needsDetail, true);
});

test("reminder parser: daily training alarms", () => {
  const daily = parseReminderRequest("every day at 8pm remind me to write my session note", NOW);
  assert.equal(daily.ok, true);
  assert.equal(daily.recurrence, "daily");
  assert.equal(daily.dueAt.getHours(), 20);
  assert.equal(daily.label, "write my session note");

  const dailyPast = parseReminderRequest("every day at 7am remind me to stretch", NOW);
  assert.equal(dailyPast.ok, true);
  assert.equal(dailyPast.dueAt.getDate(), 25, "a past daily time advances to tomorrow");
});

test("reminder store: create, cap, list, complete, cancel", () => {
  const first = parseReminderRequest("set a timer for 10 minutes", NOW);
  let store = createDefaultReminderStore(NOW);
  const created = createReminderItem(store, first, { now: NOW });
  assert.equal(created.ok, true);
  store = created.state;

  const due = dueReminderItems(store, new Date(NOW.getTime() + 11 * 60_000));
  assert.equal(due.length, 1);
  assert.equal(due[0].label, "10 minute timer");
  assert.equal(dueReminderItems(store, NOW).length, 0, "not due yet at creation time");

  const fired = markReminderFired(store, created.item.id, new Date(NOW.getTime() + 11 * 60_000));
  store = fired.state;
  assert.ok(store.items[0].firedAt, "firedAt stamped");

  const done = completeReminderItem(store, created.item.id, new Date(NOW.getTime() + 12 * 60_000));
  assert.equal(done.ok, true);
  store = done.state;
  assert.equal(store.items[0].done, true);
  assert.equal(dueReminderItems(store, new Date()).length, 0);

  const again = createReminderItem(store, first, { now: NOW });
  store = again.state;
  const cancelled = cancelReminderItem(store, again.item.id, NOW);
  assert.equal(cancelled.ok, true);
  const gone = cancelReminderItem(store, "rem-does-not-exist", NOW);
  assert.equal(gone.ok, false);
});

test("reminder store: daily items advance instead of finishing when fired", () => {
  const parsed = parseReminderRequest("every day at 8pm remind me to write my session note", NOW);
  let store = createDefaultReminderStore(NOW);
  const created = createReminderItem(store, parsed, { now: NOW });
  store = created.state;
  const fired = markReminderFired(store, created.item.id, new Date("2026-11-24T20:01:00"));
  store = fired.state;
  const item = store.items.find((row) => row.id === created.item.id);
  assert.equal(item.done, false);
  assert.equal(new Date(item.dueAt).getDate(), 25, "daily reminder advanced one day");
});

test("reminder store: missed-while-closed sweep reports without inventing", () => {
  const parsed = parseReminderRequest("set a timer for 10 minutes", NOW);
  let store = createDefaultReminderStore(NOW);
  store = createReminderItem(store, parsed, { now: NOW }).state;
  const sweep = collectMissedReminders(store, new Date("2026-11-24T15:00:00"));
  assert.equal(sweep.missed.length, 1);
  assert.ok(sweep.missed[0].firedAt, "missed item stamped so it reports once");
  const second = collectMissedReminders(sweep.state, new Date("2026-11-24T15:01:00"));
  assert.equal(second.missed.length, 0, "no repeat reporting");
});

test("reminder store: normalize fails closed on forged records", () => {
  const store = normalizeReminderStore({
    schema: COMPANION_REMINDERS_SCHEMA,
    items: [
      { kind: "reminder", label: "", dueAt: "2026-11-25T10:00:00" },           // no label → rejected
      { kind: "reminder", label: "ok", dueAt: "not-a-date" },                  // bad date → rejected
      { kind: "cron-job", label: "nope", dueAt: "2026-11-25T10:00:00" },       // unknown kind → rejected
      { kind: "timer", label: "10 minute timer", dueAt: "2026-11-24T10:10:00" } // valid
    ]
  }, NOW);
  assert.equal(store.items.length, 1);
  assert.equal(store.items[0].kind, "timer");

  const wrongSchema = normalizeReminderStore({ schema: "something.else", items: [] }, NOW);
  assert.equal(wrongSchema.items.length, 0);
});

test("reminder storage round-trip is lossless", () => {
  const storage = memoryStorage();
  const parsed = parseReminderRequest("remind me at 7pm to drill throw rhythm", NOW);
  let store = createDefaultReminderStore(NOW);
  store = createReminderItem(store, parsed, { now: NOW }).state;
  saveReminderStore(store, storage);
  const loaded = loadReminderStore(storage);
  assert.equal(loaded.items.length, 1);
  assert.equal(loaded.items[0].label, "drill throw rhythm");
});

test("reminder limits and boundary wording are exported for the UI", () => {
  assert.equal(COMPANION_REMINDERS_STORAGE_KEY, "forge.companion.reminders.v1");
  assert.ok(REMINDER_LIMITS.maxActive >= 12);
  assert.match(REMINDER_BOUNDARY, /no background service/i);
  assert.match(REMINDER_BOUNDARY, /no push/i);
});

test("formatReminderTime renders human-readable windows", () => {
  assert.equal(formatReminderTime(new Date("2026-11-24T19:07:00").toISOString(), NOW), "today 19:07");
  assert.equal(formatReminderTime(new Date("2026-11-25T09:00:00").toISOString(), NOW), "tomorrow 09:00");
  assert.equal(formatReminderTime(new Date("2027-01-05T09:00:00").toISOString(), NOW), "2027-01-05 09:00");
});
