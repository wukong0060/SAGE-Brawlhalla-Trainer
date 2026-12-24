// R4 engine tests: player model, input fingerprint, gamification,
// workout builder / drill packs, VOD study, live companion, competitive prep.
import test from "node:test";
import assert from "node:assert/strict";

import {
  createEmptyPlayerModel, foldObservation, recordPractice, computeRetentionFlags,
  setReadiness, flagTilt, computeIntensity, toSidecarPayload, loadPlayerModel,
  HABIT_SAMPLE_MINIMUM, RETENTION_FLAG_DAYS, READINESS_LEVELS,
} from "../src/player-model.js";
import {
  computeHabitFingerprint, fingerprintToObservations, decodeInputState, HABIT_FINGERPRINT_SCHEMA,
} from "../src/input-fingerprint.js";
import {
  createEmptyGamificationState, awardPractice, bumpCounter, evaluateTitles,
  buildDailyDojo, buildQuiz, scoreQuiz, startTiltReset, completeTiltReset,
  gamificationSummary, medalForScore, TITLES,
} from "../src/gamification.js";
import {
  validateWorkout, saveWorkouts, loadWorkouts, exportDrillPack, importDrillPack,
  starterWorkouts, totalWorkoutSeconds, DRILLPACK_SCHEMA, WORKOUT_SCHEMA,
} from "../src/workout-builder.js";
import {
  parseYouTubeUrl, parseTimestamp, formatTimestamp, createVodEntry, addBookmark,
  setLoop, validateLoop, synthesizeDrillChecklist, BOOKMARK_CATEGORIES,
} from "../src/vod-study.js";
import {
  validateZone, sampleZoneSignature, classifyDamageTier, detectStockChange,
  createCompanionSession, processSampleTick, buildMetronomeSchedule, DEFAULT_CUES,
  validateCue, TIER_COLORS,
} from "../src/live-companion.js";
import {
  RULESET_REGISTRY, simulateStrikingSequence, validateSetPrepDossier,
  compareReplays, STRIKING_ORDERS,
} from "../src/competitive-prep.js";

/* ------------------------------ player model ------------------------------ */

test("player model: observations need three samples before they become habits", () => {
  let model = createEmptyPlayerModel();
  model = foldObservation(model, { key: "dodge-burst", value: 4, sampleCount: 1, method: "test", sourceRef: "r1" });
  assert.equal(model.habitTrends[0].isHabit, false);
  model = foldObservation(model, { key: "dodge-burst", value: 5, sampleCount: 1, method: "test", sourceRef: "r2" });
  model = foldObservation(model, { key: "dodge-burst", value: 6, sampleCount: 1, method: "test", sourceRef: "r3" });
  assert.equal(model.habitTrends[0].isHabit, true);
  assert.ok(Math.abs(model.habitTrends[0].value - 5) < 0.01);
  assert.equal(model.sampleCount, 3);
});

test("player model: rejects unknown keys and non-numeric values", () => {
  assert.throws(() => foldObservation(createEmptyPlayerModel(), { key: "nope", value: 1 }));
  assert.throws(() => foldObservation(createEmptyPlayerModel(), { key: "dodge-burst", value: "high" }));
});

test("player model: retention flags surface skills not practised for over a week", () => {
  let model = createEmptyPlayerModel();
  const old = new Date(Date.now() - (RETENTION_FLAG_DAYS + 3) * 86_400_000);
  model = recordPractice(model, { kind: "weapon", ref: "scythe" }, old);
  model = recordPractice(model, { kind: "weapon", ref: "bow" }, new Date());
  const flags = computeRetentionFlags(model);
  assert.equal(flags.length, 1);
  assert.equal(flags[0].ref, "scythe");
  assert.ok(flags[0].daysSincePractice > RETENTION_FLAG_DAYS);
});

test("player model: tilt and readiness scale intensity honestly", () => {
  let model = setReadiness(createEmptyPlayerModel(), "tilted", "after a rough session");
  assert.equal(computeIntensity(model).intensity, "low");
  model = setReadiness(model, "fresh", "");
  assert.equal(computeIntensity(model).intensity, "high");
  model = flagTilt(model, "losing-streak");
  assert.equal(computeIntensity(model).intensity, "low");
  assert.throws(() => setReadiness(createEmptyPlayerModel(), "invincible"));
});

test("player model: sidecar payload carries the schema and honest flags", () => {
  let model = createEmptyPlayerModel();
  model = foldObservation(model, { key: "attack-mix", value: 0.4, sampleCount: 4, method: "m", sourceRef: "r1" });
  const payload = toSidecarPayload(model);
  assert.equal(payload.schema, "forge.player_model.v1");
  assert.equal(payload.habitTrends.length, 1);
  assert.equal(payload.tiltFlags.length, 0);
});

test("player model: load falls back to an empty model on corrupt storage", () => {
  const fakeStorage = { getItem: () => "{corrupt", setItem: () => {} };
  assert.deepEqual(loadPlayerModel(fakeStorage).habitTrends, []);
});

/* ------------------------------ fingerprint ------------------------------ */

function makeReplay(records, deaths = [], lengthMs = 120_000) {
  return {
    schemaVersion: "forge.replay.v3",
    metadata: { lengthMs },
    deaths,
    inputs: { "0": records.map(([timestampMs, inputState]) => ({ timestampMs, inputState })) },
  };
}

test("fingerprint: computes honest metrics with methods printed", () => {
  const records = [
    [1000, 0x0100], [2500, 0x0100], [4000, 0x0100], [4500, 0x0100], [4600, 0x0100],
    [8000, 0x0040], [9000, 0], [10_000, 0x0010], [11_000, 0],
  ];
  const fingerprint = computeHabitFingerprint(makeReplay(records), 0);
  assert.equal(fingerprint.schema, HABIT_FINGERPRINT_SCHEMA);
  assert.equal(fingerprint.sampleCount, 9);
  const byId = Object.fromEntries(fingerprint.observations.map((o) => [o.id, o]));
  assert.equal(byId["fp-dodge-bursts"].value, 5);
  assert.ok(byId["fp-attack-mix"].value > 0);
  for (const observation of fingerprint.observations) assert.ok(observation.method.length > 10);
});

test("fingerprint: zero-sample participant yields no observations and a boundary", () => {
  const fingerprint = computeHabitFingerprint(makeReplay([]), 3);
  assert.equal(fingerprint.sampleCount, 0);
  assert.equal(fingerprint.observations.length, 0);
  assert.match(fingerprint.boundary, /nothing is inferred/i);
});

test("fingerprint: post-KO panic detected from recorded KO timestamps", () => {
  const records = [];
  for (let i = 0; i < 8; i++) records.push([50_000 + i * 200, 0x0100]);
  const fingerprint = computeHabitFingerprint(makeReplay(records, [{ entityId: 0, timestampMs: 50_000 }]), 0);
  const panic = fingerprint.observations.find((o) => o.id === "fp-post-ko-panic");
  assert.ok(panic, "expected a post-KO panic observation");
  assert.ok(panic.value >= 4);
});

test("fingerprint: observations fold into the player model", () => {
  const records = [[1000, 0x0100], [9000, 0x0080]];
  const fingerprint = computeHabitFingerprint(makeReplay(records), 0);
  const observations = fingerprintToObservations(fingerprint, "sample.replay");
  assert.ok(observations.length >= 2);
  let model = createEmptyPlayerModel();
  for (const observation of observations) model = foldObservation(model, observation);
  assert.equal(model.sampleCount, observations.length);
});

test("fingerprint: decodeInputState matches the decoder bit layout", () => {
  const decoded = decodeInputState(0x0110);
  assert.equal(decoded.dodgeDash, true);
  assert.equal(decoded.jump, true);
  assert.equal(decoded.lightAttack, false);
});

/* ------------------------------ gamification ------------------------------ */

test("gamification: XP, streaks and counters work", () => {
  let state = createEmptyGamificationState();
  const result = awardPractice(state, "drill-session", { detail: "timing" });
  state = result.state;
  assert.equal(state.xp, 40);
  assert.equal(state.streakDays, 1);
  state = bumpCounter(state, "dodgeReadReps", 5);
  assert.equal(state.counters.dodgeReadReps, 5);
  assert.throws(() => bumpCounter(state, "nope"));
});

test("gamification: titles unlock from honest counters", () => {
  let state = createEmptyGamificationState();
  state.counters.dodgeReadReps = 50;
  state.counters.reviewSessions = 20;
  const evaluation = evaluateTitles(state);
  assert.ok(evaluation.newlyEarned.includes("dodge-reader"));
  assert.ok(evaluation.newlyEarned.includes("film-student"));
  assert.ok(!evaluation.newlyEarned.includes("valhallan-routine"));
});

test("gamification: medals require honest score bands", () => {
  assert.equal(medalForScore(0.96).id, "valhallan");
  assert.equal(medalForScore(0.86).id, "gold");
  assert.equal(medalForScore(0.71).id, "silver");
  assert.equal(medalForScore(0.5).id, "bronze");
  assert.equal(medalForScore(0.1), null);
});

test("gamification: daily dojo builds from the player model deterministically", () => {
  let model = createEmptyPlayerModel();
  for (let i = 0; i < 4; i++) model = foldObservation(model, { key: "post-ko-panic", value: 8, sampleCount: 1, method: "m", sourceRef: `r${i}` });
  const dojo = buildDailyDojo(model, new Date("2026-11-13T09:00:00Z"));
  assert.equal(dojo.schema, "forge.daily-dojo.v1");
  assert.equal(dojo.boss.name, "The Unreset");
  assert.equal(dojo.stages.length, 3);
  assert.equal(dojo.stages.reduce((sum, stage) => sum + stage.minutes, 0), 15);
  const again = buildDailyDojo(model, new Date("2026-11-13T09:00:00Z"));
  assert.deepEqual(dojo, again);
});

test("gamification: quizzes are honest about provenance", () => {
  for (const kind of ["guess-the-punish", "spot-the-habit", "stage-strike-speedrun"]) {
    const quiz = buildQuiz(kind);
    assert.ok(quiz.provenance.length > 10);
    assert.ok(quiz.options.length >= 4);
    assert.ok(quiz.correctIndex >= 0);
  }
  assert.throws(() => buildQuiz("nope"));
  let state = createEmptyGamificationState();
  const scored = scoreQuiz(state, buildQuiz("guess-the-punish"), 0, 5);
  assert.equal(typeof scored.correct, "boolean");
});

test("gamification: tilt reset is a fixed 60-second protocol", () => {
  let state = createEmptyGamificationState();
  const protocol = startTiltReset(state, "losing-streak");
  assert.equal(protocol.totalSeconds, 60);
  const completed = completeTiltReset(state);
  assert.equal(completed.state.counters.tiltResets, 1);
  const summary = gamificationSummary(completed.state);
  assert.match(summary.honestyNote, /not Brawlhalla ranked Elo/i);
});

/* --------------------------- workout builder --------------------------- */

test("workout builder: starter workouts validate fail-closed", () => {
  for (const workout of starterWorkouts()) {
    const result = validateWorkout(workout);
    assert.equal(result.ok, true, result.errors.join("; "));
  }
  assert.equal(totalWorkoutSeconds(starterWorkouts()[0]) > 300, true);
});

test("workout builder: rejects bad refs and bad thresholds", () => {
  const base = starterWorkouts()[0];
  const bad1 = { ...base, id: "bad-1", steps: [{ ...base.steps[0], refId: "not-a-drill" }] };
  assert.equal(validateWorkout(bad1).ok, false);
  const bad2 = { ...base, id: "bad-2", steps: [{ ...base.steps[0], timingThresholdPct: 5 }] };
  assert.equal(validateWorkout(bad2).ok, false);
  const bad3 = { ...base, id: "bad-3", focusStatement: "" };
  assert.equal(validateWorkout(bad3).ok, false);
});

test("drill packs: export/import round-trips and rejects smuggled content", () => {
  const workout = starterWorkouts()[0];
  const pack = exportDrillPack(workout);
  assert.equal(pack.schema, DRILLPACK_SCHEMA);
  const imported = importDrillPack(pack);
  assert.equal(imported.ok, true);
  assert.equal(imported.value.id, `imported-${workout.id}`);
  const smuggled = { ...pack, evil: "console.log(1)" };
  assert.equal(importDrillPack(smuggled).ok, false);
  const wrongSchema = { ...pack, schema: "forge.drillpack.v2" };
  assert.equal(importDrillPack(wrongSchema).ok, false);
  assert.throws(() => exportDrillPack({ ...workout, name: "" }));
});

test("workout builder: storage round-trip skips invalid workouts", () => {
  const store = new Map();
  const fakeStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const workouts = [...starterWorkouts(), { schema: WORKOUT_SCHEMA, id: "broken" }];
  const saved = saveWorkouts(workouts, fakeStorage);
  assert.equal(saved.saved, 2);
  const loaded = loadWorkouts(fakeStorage);
  assert.equal(loaded.length, 2);
});

/* ------------------------------ vod study ------------------------------ */

test("vod study: strict URL validation, nocookie embeds only", () => {
  const ok = parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s");
  assert.equal(ok.ok, true);
  assert.equal(ok.videoId, "dQw4w9WgXcQ");
  assert.match(ok.embedUrl, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  assert.equal(parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ?t=30").ok, true);
  assert.equal(parseYouTubeUrl("https://evil.com/watch?v=dQw4w9WgXcQ").ok, false);
  assert.equal(parseYouTubeUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ").ok, false);
  assert.equal(parseYouTubeUrl("https://www.youtube.com/watch?v=short").ok, false);
});

test("vod study: timestamps, bookmarks and A-B loops validate", () => {
  assert.equal(parseTimestamp("1:30"), 90);
  assert.equal(parseTimestamp("1:02:03"), 3723);
  assert.equal(parseTimestamp("bad"), null);
  assert.equal(formatTimestamp(3723), "1:02:03");
  const entry = createVodEntry({ title: "Grand finals", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
  const withBookmark = addBookmark(entry, { seconds: 95, category: "Dodge Read", note: "wait punish" });
  assert.equal(withBookmark.bookmarks[0].seconds, 95);
  assert.throws(() => addBookmark(entry, { seconds: 95, category: "Hacking" }));
  const looped = setLoop(withBookmark, { startSeconds: 60, endSeconds: 100 });
  assert.equal(looped.loop.endSeconds, 100);
  assert.equal(validateLoop({ startSeconds: 100, endSeconds: 60 }).ok, false);
  assert.equal(validateLoop({ startSeconds: 0, endSeconds: 500 }).ok, false);
});

test("vod study: deterministic drill synthesis from bookmarks", () => {
  let entry = createVodEntry({ title: "Study", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
  entry = addBookmark(entry, { seconds: 30, category: "Combo Execution", note: "" });
  entry = addBookmark(entry, { seconds: 90, category: "Dodge Read", note: "" });
  const checklist = synthesizeDrillChecklist(entry);
  assert.equal(checklist.label, "User-Sourced Video Notes · Model Summary");
  assert.equal(checklist.generatedOffline, true);
  assert.equal(checklist.steps.length, 2);
});

/* ---------------------------- live companion ---------------------------- */

test("live companion: zones validate and signatures sample deterministically", () => {
  const zone = { id: "z1", kind: "stocks", x: 0.1, y: 0.1, width: 0.05, height: 0.05 };
  assert.equal(validateZone(zone).ok, true);
  assert.equal(validateZone({ ...zone, x: 2 }).ok, false);
  const pixels = new Uint8ClampedArray(100 * 100 * 4).fill(200);
  const signature = sampleZoneSignature(pixels, 100, 100, zone);
  assert.equal(signature.length, 16);
  const again = sampleZoneSignature(pixels, 100, 100, zone);
  assert.deepEqual(signature, again);
});

test("live companion: damage tiers classify against the HUD ramp palette", () => {
  const yellow = TIER_COLORS.yellow;
  const pixels = new Uint8ClampedArray(50 * 50 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = yellow.r; pixels[i + 1] = yellow.g; pixels[i + 2] = yellow.b; pixels[i + 3] = 255;
  }
  const classification = classifyDamageTier(sampleZoneSignature(pixels, 50, 50, { id: "d", kind: "damage", x: 0, y: 0, width: 1, height: 1 }));
  assert.equal(classification.tier, "yellow");
  assert.match(classification.note, /approximate/);
});

test("live companion: stock-loss heuristic fires on a luminance drop", () => {
  const bright = new Uint8ClampedArray(40 * 40 * 4).fill(240);
  const dark = new Uint8ClampedArray(40 * 40 * 4).fill(20);
  const zone = { id: "s", kind: "stocks", x: 0, y: 0, width: 0.2, height: 0.2 };
  const before = sampleZoneSignature(bright, 40, 40, zone);
  const after = sampleZoneSignature(dark, 40, 40, zone);
  const change = detectStockChange(before, after);
  assert.equal(change.stockLost, true);
  assert.equal(detectStockChange(before, before).stockLost, false);
});

test("live companion: session ticks emit honest, labelled events", () => {
  const session = createCompanionSession({ zones: [{ id: "s", kind: "stocks", x: 0, y: 0, width: 0.2, height: 0.2 }] });
  const brightSig = Array.from({ length: 16 }, () => [240, 240, 240]);
  const darkSig = Array.from({ length: 16 }, () => [20, 20, 20]);
  const first = processSampleTick(session, { s: brightSig }, 1000);
  assert.equal(first.events.length, 0);
  const second = processSampleTick(first.session, { s: darkSig }, 1500);
  assert.equal(second.events.length, 1);
  assert.equal(second.events[0].type, "stock-lost");
  assert.equal(second.session.stocksDetected, 1);
  assert.match(session.eacSafetyNote, /No game hooks/);
});

test("live companion: metronome schedules cadence at 60 Hz", () => {
  const schedule = buildMetronomeSchedule(9, 4);
  assert.equal(schedule.schedule.length, 4);
  assert.equal(schedule.schedule[3].frame, 27);
  assert.ok(Math.abs(schedule.schedule[3].offsetMs - 27 * (1000 / 60)) < 0.1);
  assert.match(schedule.note, /nine-frame dash-jump window/);
});

test("live companion: default cues validate", () => {
  for (const cue of DEFAULT_CUES) {
    assert.equal(validateCue(cue).ok, true);
  }
});

/* --------------------------- competitive prep --------------------------- */

test("ruleset registry: patch-tagged pool with removed-stage warnings", () => {
  assert.equal(RULESET_REGISTRY.schema, "forge.rulesets.v1");
  assert.ok(RULESET_REGISTRY.ranked1v1.stages.length >= 10);
  const removed = RULESET_REGISTRY.ranked1v1.removedStages.map((stage) => stage.name).join();
  assert.match(removed, /Inverted Dracula's Castle/);
  assert.match(removed, /Halo/);
  assert.ok(STRIKING_ORDERS.some((order) => order.id === "1-2-2-1"));
});

test("ruleset registry: official 11.01 in-game tournament facts (checked 2026-11-25)", () => {
  const official = RULESET_REGISTRY.inGameTournaments;
  assert.ok(official, "inGameTournaments entry exists");
  assert.equal(official.patchScope, "11.01");
  assert.equal(official.checkedDate, "2026-11-25");
  assert.match(official.source, /brawlhalla\.com\/news\/patch-1101-morgwyn/);
  assert.equal(official.poolChanges.length, 4);
  assert.match(official.poolChanges.join(" "), /Small World's End/);
  assert.match(official.poolChanges.join(" "), /Shrek's Swamp/);
  assert.match(official.poolChanges.join(" "), /Spirit Realm Showdown/);
  assert.match(official.note, /NOT listed as changed/);
  assert.ok(RULESET_REGISTRY.ranked1v1.stages.every((s) => !/Shrek's Swamp|Eternity's End/.test(s)),
    "the ranked community set does not silently absorb the tournament-pool additions");
});

test("ruleset registry: 11.02 Open Beta facts are patch-tagged beside the 11.01 record (checked 2026-12-24)", () => {
  const official = RULESET_REGISTRY.inGameTournaments;
  assert.ok(official.openBeta, "openBeta entry exists");
  assert.equal(official.openBeta.patchScope, "11.02");
  assert.equal(official.openBeta.checkedDate, "2026-12-24");
  assert.match(official.openBeta.source, /brawlhalla\.com\/news\/patch-1102-my-hero-academia/);
  assert.match(official.openBeta.summary, /Open Beta/);
  assert.match(official.openBeta.summary, /peak Elo/);
  assert.match(official.openBeta.summary, /loser of a match strikes maps first/);
  assert.match(official.openBeta.summary, /No pool rotation is listed/);
  assert.match(official.label, /Open Beta/);
  assert.equal(RULESET_REGISTRY.checkedDate, "2026-12-24");
  assert.equal(RULESET_REGISTRY.version, "1.2.0");
  assert.match(RULESET_REGISTRY.provenance, /Patch 11\.02/);
});

test("striking simulator: 1-2-2-1 order ends with exactly one stage", () => {
  const pool = [...RULESET_REGISTRY.tournament1v1.stages];
  const result = simulateStrikingSequence(pool, STRIKING_ORDERS[1], [pool[0], pool[1], pool[2], pool[3]], [pool[4], pool[2], pool[1], pool[0]]);
  assert.equal(result.schema, "forge.striking-sim.v1");
  assert.ok(pool.includes(result.finalStage));
  assert.equal(result.taken.filter((entry) => entry.action === "remaining").length, 1);
  assert.match(result.note, /verify|override/i);
});

test("set prep: dossiers validate fail-closed", () => {
  const dossier = { id: "d1", opponent: "Rival A", mainLegend: "Mordex", banPriorities: ["Small Brawlhaven"], midSetAdaptation: ["IF spot-dodge spam THEN wait punish"], gameplan: "hold centre" };
  assert.equal(validateSetPrepDossier(dossier).ok, true);
  assert.equal(validateSetPrepDossier({ ...dossier, opponent: "" }).ok, false);
  assert.equal(validateSetPrepDossier({ ...dossier, banPriorities: "apocalypse" }).ok, false);
});

test("replay comparison (RPLY-017): deltas from recorded inputs only", () => {
  const replayA = {
    schemaVersion: "forge.replay.v3", source: { filename: "a.replay" },
    metadata: { lengthMs: 120_000 }, deaths: [],
    inputs: { "1": [{ timestampMs: 1000, inputState: 0x0100 }, { timestampMs: 2000, inputState: 0 }] },
  };
  const replayB = {
    schemaVersion: "forge.replay.v3", source: { filename: "b.replay" },
    metadata: { lengthMs: 120_000 }, deaths: [{ entityId: 1, timestampMs: 60_000 }],
    inputs: { "1": [{ timestampMs: 1000, inputState: 0x0100 }, { timestampMs: 1500, inputState: 0x0100 }, { timestampMs: 2000, inputState: 0 }, { timestampMs: 3000, inputState: 0 }] },
  };
  const comparison = compareReplays(replayA, replayB, 1, 1);
  assert.equal(comparison.comparable, true);
  assert.ok(comparison.deltas.dodgesPerMinute !== 0);
  assert.match(comparison.boundary, /no positions/i);
  const empty = compareReplays(replayA, replayB, 9, 1);
  assert.equal(empty.comparable, false);
});
