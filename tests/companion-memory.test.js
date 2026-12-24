import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPANION_MEMORY_SCHEMA,
  COMPANION_MEMORY_STORAGE_KEY,
  MEMORY_LIMITS,
  createDefaultMemoryState,
  normalizeMemoryState,
  loadMemoryState,
  saveMemoryState,
  addMemoryNote,
  forgetMemoryNote,
  recordMemoryTurn,
  recallMemory,
  playerNotesDocument,
  setMemoryRetention,
  wipeMemoryState,
  inferNoteKind
} from "../src/companion/memory.js";
import {
  PERSONALITY_MODES,
  PERSONA_RULES,
  DEFAULT_PERSONALITY_MODE,
  resolveMode,
  isPersonalityMode,
  applyTrustDelta,
  clampTrust,
  trustBand,
  checkInDue,
  checkInOpener,
  greetingForHour,
  personaSystemPromptExtension,
  COMPANION_IDENTITY,
  normalizeCheckInMinutes
} from "../src/companion/personality.js";
import {
  MASCOT_STATES,
  nextMascotState,
  isMascotState,
  mascotArt,
  napDue,
  loadCompanionState,
  saveCompanionState,
  normalizeCompanionState,
  touchCompanionActivity,
  COMPANION_MASCOT_STORAGE_KEY,
  COMPANION_MASCOT_SCHEMA
} from "../src/companion/mascot.js";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

const NOW = new Date("2026-11-24T10:00:00");

/* ---------------------------------------------------------------- memory */

test("memory: default state, schema constants", () => {
  const state = createDefaultMemoryState(NOW);
  assert.equal(state.schema, COMPANION_MEMORY_SCHEMA);
  assert.equal(COMPANION_MEMORY_STORAGE_KEY, "forge.companion.memory.v1");
  assert.deepEqual(MEMORY_LIMITS.retentionChoices, [7, 30, 90]);
});

test("memory: add note infers kind, forget removes, recall scores", () => {
  let state = createDefaultMemoryState(NOW);
  const main = addMemoryNote(state, "my main is Hattori", { now: NOW });
  assert.equal(main.ok, true);
  assert.equal(main.note.kind, "preference");
  state = main.state;

  const focus = addMemoryNote(state, "remember that I freeze up at ledge", { now: NOW });
  assert.equal(focus.ok, true);
  assert.equal(focus.note.kind, "fact"); // "ledge" alone is not focus phrasing
  state = focus.state;

  const drill = addMemoryNote(state, "my focus is dodge punish drills this week", { now: NOW });
  assert.equal(drill.ok, true);
  assert.equal(drill.note.kind, "focus");
  state = drill.state;

  assert.equal(inferNoteKind("I want to reach diamond this season"), "goal");

  const recall = recallMemory(state, "hattori", { now: NOW });
  assert.equal(recall.notes[0].content, "my main is Hattori");

  const forgotten = forgetMemoryNote(state, focus.note.id, NOW);
  assert.equal(forgotten.ok, true);
  assert.equal(forgotten.state.notes.length, 2);
  const missing = forgetMemoryNote(state, "note-nope", NOW);
  assert.equal(missing.ok, false);
});

test("memory: caps and oversized content fail closed", () => {
  let state = createDefaultMemoryState(NOW);
  for (let index = 0; index < MEMORY_LIMITS.maxNotes; index += 1) {
    state = addMemoryNote(state, `note ${index}`, { now: NOW }).state;
  }
  const overflow = addMemoryNote(state, "one too many", { now: NOW });
  assert.equal(overflow.ok, false);
  const tooLong = addMemoryNote(createDefaultMemoryState(NOW), "x".repeat(MEMORY_LIMITS.maxNoteChars + 10), { now: NOW });
  assert.equal(tooLong.ok, false);
  const empty = addMemoryNote(createDefaultMemoryState(NOW), "   ", { now: NOW });
  assert.equal(empty.ok, false);
});

test("memory: turns are capped and retention forgets honestly", () => {
  let state = createDefaultMemoryState(NOW);
  for (let index = 0; index < 50; index += 1) {
    state = recordMemoryTurn(state, `turn ${index}`, { now: new Date(NOW.getTime() + index * 1000) }).state;
  }
  assert.equal(state.turns.length, MEMORY_LIMITS.maxTurns);
  assert.equal(state.turns[0].summary, "turn 10", "oldest turns evicted");

  const old = recordMemoryTurn(createDefaultMemoryState(NOW), "ancient turn", { id: "old", now: new Date("2026-10-01T10:00:00") });
  const normalized = normalizeMemoryState(old.state, NOW);
  assert.equal(normalized.turns.length, 0, "turns past the retention window are dropped");

  const retained = setMemoryRetention(old.state, 90, NOW);
  assert.equal(retained.ok, true);
  assert.equal(retained.state.turns.length, 1, "90-day retention keeps the old turn");
});

test("memory: storage round-trip + wipe", () => {
  const storage = memoryStorage();
  let state = createDefaultMemoryState(NOW);
  state = addMemoryNote(state, "my main is Hattori", { now: NOW }).state;
  saveMemoryState(state, storage);
  const loaded = loadMemoryState(storage);
  assert.equal(loaded.notes.length, 1);
  assert.equal(loaded.notes[0].content, "my main is Hattori");

  const wiped = wipeMemoryState(storage);
  assert.equal(wiped.notes.length, 0);
  assert.equal(loadMemoryState(storage).notes.length, 0);
});

test("memory: playerNotesDocument renders the me.md equivalent", () => {
  let state = createDefaultMemoryState(NOW);
  state = addMemoryNote(state, "my main is Hattori", { now: NOW }).state;
  const doc = playerNotesDocument(state, NOW);
  assert.match(doc, /# Player notes/);
  assert.match(doc, /## Preferences/);
  assert.match(doc, /my main is Hattori/);
  assert.match(doc, /never uploaded/);
});

/* ---------------------------------------------------------------- personality */

test("personality: modes resolve with fail-closed default", () => {
  assert.equal(DEFAULT_PERSONALITY_MODE, "balanced");
  assert.ok(isPersonalityMode("disciplined"));
  assert.ok(!isPersonalityMode("chaotic"));
  assert.equal(resolveMode("disciplined").id, "disciplined");
  assert.equal(resolveMode("nope").id, "balanced");
  for (const mode of Object.values(PERSONALITY_MODES)) {
    for (const key of ["greeting", "ack", "praise", "farewell", "tiltLine"]) {
      assert.ok(mode[key].length >= 8, `mode ${mode.id} missing ${key}`);
    }
  }
});

test("personality: honesty rules are pinned and the identity is labelled original", () => {
  assert.equal(PERSONA_RULES.length, 7);
  assert.match(PERSONA_RULES.join(" "), /Never invent frame data/);
  assert.match(PERSONA_RULES.join(" "), /recorded input flags/);
  assert.match(PERSONA_RULES.join(" "), /Exactly one next action/);
  assert.match(COMPANION_IDENTITY.artNote, /not official artwork/);
  assert.match(COMPANION_IDENTITY.personaNote, /no game dialogue is copied/);
  assert.match(COMPANION_IDENTITY.inspiration, /capri-desktop/);
});

test("personality: trust meter clamps, applies deltas, bands", () => {
  assert.equal(applyTrustDelta(50, "reminderKept"), 53);
  assert.equal(applyTrustDelta(0, "exchange"), 1);
  assert.equal(applyTrustDelta(100, "reminderKept"), 100, "clamped at max");
  assert.equal(applyTrustDelta(-5, "exchange"), 0, "clamped at min");
  assert.equal(clampTrust(1000), 100);
  assert.equal(clampTrust("bad"), 5);
  assert.equal(trustBand(75).id, "bonded");
  assert.equal(trustBand(45).id, "trusted");
  assert.equal(trustBand(20).id, "warming");
  assert.equal(trustBand(2).id, "new");
});

test("personality: check-ins are cadence-based and deterministic", () => {
  assert.equal(normalizeCheckInMinutes(999), 240);
  assert.equal(normalizeCheckInMinutes(-3), 15);
  assert.equal(checkInDue(undefined, new Date("2026-11-24T10:00:00")), true, "first-ever check-in is due");
  const last = new Date("2026-11-24T09:00:00");
  assert.equal(checkInDue(last, new Date("2026-11-24T09:44:00"), 45), false);
  assert.equal(checkInDue(last, new Date("2026-11-24T09:45:00"), 45), true);
  assert.equal(checkInOpener(0), checkInOpener(0), "same seed, same opener");
  assert.match(checkInOpener(3), /Check-in:/);
});

test("personality: greetings follow the hour and the mode", () => {
  assert.match(greetingForHour(9), /Morning\./);
  assert.match(greetingForHour(22), /Evening\./);
  assert.match(greetingForHour(2), /Late session\./);
  assert.equal(greetingForHour(14).startsWith(PERSONALITY_MODES.balanced.greeting), true);
  assert.match(personaSystemPromptExtension("disciplined"), /Hattori/);
  assert.match(personaSystemPromptExtension(), /Persona rules/);
});

/* ---------------------------------------------------------------- mascot */

test("mascot: seven states with art paths, all original-interpretation labelled", () => {
  assert.equal(Object.keys(MASCOT_STATES).length, 7);
  for (const state of Object.values(MASCOT_STATES)) {
    assert.match(state.art, /assets\/img\/companion\/hattori-[a-z]+\.svg/);
  }
  assert.equal(MASCOT_STATES.idle.art, "assets/img/companion/hattori-idle.svg");
  assert.equal(COMPANION_MASCOT_STORAGE_KEY, "forge.companion.state.v1");
  assert.equal(COMPANION_MASCOT_SCHEMA, "forge.companion.state.v1");
});

test("mascot: transitions are deterministic and fail closed", () => {
  assert.equal(nextMascotState("idle", "message-sent"), "attentive");
  assert.equal(nextMascotState("attentive", "answered"), "talking");
  assert.equal(nextMascotState("talking", "idle-timeout"), "idle");
  assert.equal(nextMascotState("idle", "reminder-fired"), "alarmed");
  assert.equal(nextMascotState("napping", "message-sent"), "attentive");
  assert.equal(nextMascotState("idle", "answered"), "talking");
  assert.equal(nextMascotState("idle", "unknown-event"), "idle", "unknown events keep the state");
  assert.equal(nextMascotState("bogus", "message-sent"), "attentive", "unknown state normalises to idle first");
  assert.equal(isMascotState("talking"), true);
  assert.equal(isMascotState("flying"), false);
  assert.match(mascotArt("alarmed"), /alarmed\.svg/);
  assert.match(mascotArt("bogus"), /idle\.svg/);
});

test("mascot: companion state persists fail-closed", () => {
  const storage = memoryStorage();
  let state = loadCompanionState(storage);
  assert.equal(state.mascotState, "idle");
  state = touchCompanionActivity(state, "coaching", NOW);
  saveCompanionState(state, storage);
  const loaded = loadCompanionState(storage);
  assert.equal(loaded.mascotState, "coaching");
  const forged = normalizeCompanionState({ schema: "nope", mascotState: "flying" }, NOW);
  assert.equal(forged.mascotState, "idle");
  assert.equal(loaded.personalityMode, "balanced");
});

test("mascot: nap transition after the idle threshold", () => {
  const last = new Date("2026-11-24T09:00:00");
  assert.equal(napDue(last, new Date("2026-11-24T09:19:00")), false);
  assert.equal(napDue(last, new Date("2026-11-24T09:20:00")), true);
  assert.equal(napDue(null, new Date()), false);
});
