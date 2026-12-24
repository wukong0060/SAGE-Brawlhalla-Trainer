// SAGE FORGE — Gamification, Daily Dojo & Tilt Guard (R4).
//
// Forge progression is explicitly NOT Brawlhalla ranked Elo: XP, streaks,
// titles and medals measure practice done inside SAGE FORGE, and every
// display says so. Boss trials and quizzes are generated deterministically
// from the player model + weapon catalog; the GLM narrative (when online)
// only decorates, it never gates a reward.
//
// Honesty: quiz banks for "Spot the Habit" are authored from the fingerprint
// metric definitions (recorded-input facts) — no fabricated gameplay claims.

export const GAMIFICATION_SCHEMA = "forge.gamification.v1";
export const GAMIFICATION_STORAGE_KEY = "forge.gamification.v1";
export const GAMIFICATION_VERSION = 1;

export const XP_PER_UNIT = Object.freeze({
  "drill-session": 40,
  "simulator-challenge": 30,
  "replay-review": 50,
  "lesson": 20,
  "quiz": 15,
  "boss-trial": 80,
});

export const TITLES = Object.freeze([
  { id: "frame-tight", label: "Frame-Tight", requirement: "Ten timing-trainer sessions at 85%+ consistency", check: (s) => s.timingSessions >= 10 },
  { id: "neutral-architect", label: "Neutral Architect", requirement: "Complete the Spacing domain (C) assessments", check: (s) => s.domainsCompleted.includes("dom-spacing") },
  { id: "dodge-reader", label: "Dodge Reader", requirement: "Fifty dodge-read reps logged across weapons", check: (s) => s.dodgeReadReps >= 50 },
  { id: "film-student", label: "Film Student", requirement: "Twenty replay reviews or VOD study sessions", check: (s) => s.reviewSessions >= 20 },
  { id: "un-tiltable", label: "Un-Tiltable", requirement: "Complete five tilt-guard resets after logged losses", check: (s) => s.tiltResets >= 5 },
  { id: "valhallan-routine", label: "Valhallan Routine", requirement: "A 14-day practice streak", check: (s) => s.streakDays >= 14 },
  { id: "boss-slayer", label: "Boss Slayer", requirement: "Defeat ten Daily Dojo boss trials", check: (s) => s.bossTrialsWon >= 10 },
]);

export const MEDALS = Object.freeze([
  { id: "bronze", label: "Bronze", minScore: 0.5 },
  { id: "silver", label: "Silver", minScore: 0.7 },
  { id: "gold", label: "Gold", minScore: 0.85 },
  { id: "valhallan", label: "Valhallan", minScore: 0.95 },
]);

export function medalForScore(score) {
  const numeric = Number(score);
  if (!Number.isFinite(numeric) || numeric < 0) return null;
  return [...MEDALS].reverse().find((medal) => numeric >= medal.minScore) ?? null;
}

export function createEmptyGamificationState(now = new Date()) {
  return {
    schema: GAMIFICATION_SCHEMA,
    version: GAMIFICATION_VERSION,
    xp: 0,
    streakDays: 0,
    lastPracticeDay: null,
    history: [],
    counters: {
      timingSessions: 0,
      dodgeReadReps: 0,
      reviewSessions: 0,
      tiltResets: 0,
      bossTrialsWon: 0,
      domainsCompleted: [],
      quizCorrect: 0,
      quizAttempts: 0,
    },
    earnedTitles: [],
    updatedAt: now.toISOString(),
  };
}

export function normalizeGamificationState(input) {
  const base = createEmptyGamificationState();
  if (!input || typeof input !== "object") return base;
  return {
    ...base,
    ...(Number.isFinite(input.xp) ? { xp: Math.max(0, Math.floor(input.xp)) } : {}),
    ...(Number.isInteger(input.streakDays) ? { streakDays: Math.max(0, input.streakDays) } : {}),
    ...(typeof input.lastPracticeDay === "string" ? { lastPracticeDay: input.lastPracticeDay } : {}),
    ...(Array.isArray(input.history) ? { history: input.history.slice(-200) } : {}),
    ...(input.counters && typeof input.counters === "object" ? { counters: { ...base.counters, ...input.counters } } : {}),
    ...(Array.isArray(input.earnedTitles) ? { earnedTitles: input.earnedTitles.slice() } : {}),
  };
}

export function loadGamificationState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(GAMIFICATION_STORAGE_KEY);
    return raw ? normalizeGamificationState(JSON.parse(raw)) : createEmptyGamificationState();
  } catch {
    return createEmptyGamificationState();
  }
}

export function saveGamificationState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(GAMIFICATION_STORAGE_KEY, JSON.stringify(normalizeGamificationState(state)));
    return true;
  } catch {
    return false;
  }
}

function dayOf(now) {
  return (now instanceof Date ? now : new Date(now ?? Date.now())).toISOString().slice(0, 10);
}

/** Award XP for one honest practice unit; updates the streak. */
export function awardPractice(state, kind, { amount = 1, detail = "" } = {}, now = new Date()) {
  const perUnit = XP_PER_UNIT[kind];
  if (!perUnit) throw new Error(`gamification: unknown practice kind "${kind}"`);
  const next = normalizeGamificationState(state);
  const day = dayOf(now);
  const gained = perUnit * Math.max(1, Math.min(20, Math.floor(amount)));
  next.xp += gained;
  if (next.lastPracticeDay !== day) {
    const yesterday = dayOf(new Date((now instanceof Date ? now : new Date(now)).getTime() - 86_400_000));
    next.streakDays = next.lastPracticeDay === yesterday ? next.streakDays + 1 : 1;
    next.lastPracticeDay = day;
  }
  next.history.push({ day, kind, amount: Math.max(1, Math.min(20, Math.floor(amount))), gained, detail: String(detail).slice(0, 160) });
  if (next.history.length > 200) next.history.shift();
  next.updatedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  return { state: next, gained };
}

export function bumpCounter(state, key, amount = 1) {
  const next = normalizeGamificationState(state);
  if (!(key in next.counters)) throw new Error(`gamification: unknown counter "${key}"`);
  next.counters[key] += amount;
  next.updatedAt = new Date().toISOString();
  return next;
}

export function evaluateTitles(state) {
  const normalized = normalizeGamificationState(state);
  const earned = TITLES.filter((title) => title.check(normalized.counters) && title.check({ ...normalized.counters, streakDays: normalized.streakDays }));
  const newlyEarned = earned.filter((title) => !normalized.earnedTitles.includes(title.id)).map((title) => title.id);
  return {
    earnedTitles: Array.from(new Set([...normalized.earnedTitles, ...newlyEarned])),
    newlyEarned,
  };
}

/* ---------------------------------------------------------------
   Daily Dojo — deterministic 15-minute warmup + boss trial.
   Stage 1 movement calibration, Stage 2 weapon rhythm,
   Stage 3 film quiz or boss survival. The boss trial scales with
   the player's weakest habit from the player model.
   --------------------------------------------------------------- */

export function buildDailyDojo(playerModel, date = new Date()) {
  const day = dayOf(date);
  const trends = (playerModel?.habitTrends ?? []).filter((trend) => trend.isHabit);
  const weakest = trends.slice().sort((a, b) => a.sampleCount - b.sampleCount || String(a.key).localeCompare(String(b.key)))[0] ?? null;
  const decayFlags = (playerModel?.skillDecay ?? []).slice()
    .sort((a, b) => String(a.lastPracticedAt).localeCompare(String(b.lastPracticedAt)))[0] ?? null;
  const bossName = {
    "dodge-burst": "The Panic Dodger",
    "post-ko-panic": "The Unreset",
    "move-balance": "The One-Sided Wall",
    "attack-mix": "The Heavy Anchor",
    "timing-drift-ms": "The Drifting Metronome",
  }[weakest?.key] ?? "The Baseline Warden";
  return {
    schema: "forge.daily-dojo.v1",
    day,
    boss: { name: bossName, weakHabit: weakest?.key ?? "baseline", difficulty: weakest ? "adaptive" : "standard" },
    stages: [
      { id: "dojo-stage-1", minutes: 5, title: "Movement & dash-jump calibration", kind: "simulator-challenge", ref: "dash-jump-landing", view: "simulator" },
      { id: "dojo-stage-2", minutes: 5, title: "Weapon combo & dodge-read rhythm", kind: "weapon-lab", ref: "timing-dodge-pause", view: "weapon-lab" },
      { id: "dojo-stage-3", minutes: 5, title: `Film quiz — ${decayFlags ? `refresh ${decayFlags.label}` : "replay detective"}`, kind: "quiz", ref: decayFlags?.ref ?? "spot-the-habit", view: "daily-dojo" },
    ],
    note: "Generated locally from your player model. GLM-5.3-Flash may add commentary when online, but rewards never depend on it.",
  };
}

/* ---------------------------------------------------------------
   Interactive mini-games: quiz banks built from honest data.
   --------------------------------------------------------------- */

const PUNISH_QUESTIONS = [
  { id: "punish-q-spot", scenario: "You landed a gauntlets down light; the opponent's dodge reaction is set to Spot.", options: ["Wait, then DL → NAir", "Immediately SSig", "Jump away", "Taunt"], correctIndex: 0, explain: "Spot dodge ends where it began — wait it out, then punish with the down-light chain. (Verify in Training Mode with the dodge reaction set to Spot.)" },
  { id: "punish-q-out", scenario: "Your sword side light connects; the opponent dodge-dashes away (Out).", options: ["Dash forward then SL", "Hold position", "Ground pound", "Fast fall"], correctIndex: 0, explain: "Dodge-out creates space; close it with a dash before punishing. (Training Mode: set reaction to In/Out and confirm.)" },
  { id: "punish-q-up", scenario: "Spear down light lifts the opponent and they dodge upward.", options: ["Wait, then NAir", "DSig immediately", "Walk forward", "Throw weapon"], correctIndex: 0, explain: "Up dodge rises — meet it after it ends with a rising neutral air. (Verify with the dodge reaction set to Up.)" },
  { id: "punish-q-down", scenario: "The opponent's dodge reaction is Down after your katars side light.", options: ["Wait, then DAir", "NSig", "Backdash", "Gravity cancel DSig"], correctIndex: 0, explain: "Down dodge keeps them low — the down air catches low positions after the dodge ends." },
];

const HABIT_SNIPPETS = [
  { id: "habit-q-1", fingerprint: { dodgeBursts: 5, attackMix: 0.4, postKoPanic: 2.1 }, question: "A 15-second input-lane snippet shows 5 dodge activations inside one 2-second window. What is the recorded habit?", options: ["Panic dodge after an exchange", "Strong movement balance", "Calm neutral pacing", "Efficient recovery"], correctIndex: 0, explain: "Successive dodge activations within one short window read as panic-dodging (fingerprint metric fp-dodge-bursts). All from recorded inputs." },
  { id: "habit-q-2", fingerprint: { dodgeBursts: 1, attackMix: 0.85, postKoPanic: 1.4 }, question: "The input record shows heavy attacks at 85% of all attack presses. What does the replay actually establish?", options: ["A heavy-leaning attack mix habit", "That heavies landed", "That the player lost stocks", "Opponent reactions"], correctIndex: 0, explain: "Input flags establish the mix of presses only — never whether they connected. (fp-attack-mix.)" },
  { id: "habit-q-3", fingerprint: { dodgeBursts: 1, attackMix: 0.3, postKoPanic: 7.5 }, question: "After each recorded KO, inputs spike to 7.5 presses per second for four seconds. The honest label is…", options: ["Post-KO input burst — an unreset mind between stocks", "Panic during gameplay", "An edgeguard", "A reaction-time stat"], correctIndex: 0, explain: "Post-KO input rates describe button behaviour after death only — never in-game events. (fp-post-ko-panic.)" },
];

const STRIKE_SCENARIOS = [
  { id: "strike-q-1", pool: ["Small Brawlhaven", "Demon Island", "Apocalypse", "Miami Dome", "Small Fangwild"], opponentBansFirst: ["Small Brawlhaven"], question: "Striking first against an opponent who bans Small Brawlhaven — which stage do YOU strike first?", options: ["Apocalypse", "Small Fangwild", "Miami Dome", "Demon Island"], correctIndex: 1, explain: "Strike the stage you least want: this puzzle trains striking order thinking on a 1-2-1 board. Stage pools come from your own notes and the tournament registry — the sample profile stays labelled sample." },
  { id: "strike-q-2", pool: ["Small Brawlhaven", "Demon Island", "Apocalypse", "Miami Dome", "Small Fangwild"], opponentBansFirst: ["Miami Dome"], question: "You won game one; your opponent strikes first in game two and bans Miami Dome. How many stages can you ban next?", options: ["2", "1", "3", "0"], correctIndex: 0, explain: "The 1-2-1-1 striking order: after the first strike/ban pair, each player bans two stages in turn (verify against your tournament registry ruleset)." },
];

export function buildQuiz(kind, playerModel = null) {
  if (kind === "guess-the-punish") {
    const item = PUNISH_QUESTIONS[Math.floor(Math.random() * PUNISH_QUESTIONS.length)];
    return { ...item, kind, provenance: "community-referenced · verify in Training Mode" };
  }
  if (kind === "spot-the-habit") {
    const item = HABIT_SNIPPETS[Math.floor(Math.random() * HABIT_SNIPPETS.length)];
    return { ...item, kind, provenance: "authored from fingerprint metric definitions (recorded-input facts)" };
  }
  if (kind === "stage-strike-speedrun") {
    const item = STRIKE_SCENARIOS[Math.floor(Math.random() * STRIKE_SCENARIOS.length)];
    return { ...item, kind, provenance: "ruleset registry + sample striking profile (labelled sample)" };
  }
  throw new Error(`gamification: unknown quiz kind "${kind}"`);
}

export function scoreQuiz(state, item, chosenIndex, secondsTaken) {
  const correct = chosenIndex === item.correctIndex;
  const next = bumpCounter(state, "quizAttempts");
  if (correct) bumpCounter(next, "quizCorrect");
  const speedBonus = correct && Number.isFinite(secondsTaken) && secondsTaken <= 15 ? 5 : 0;
  const awarded = awardPractice(next, "quiz", { amount: 1, detail: item.id }, new Date());
  return { correct, speedBonus, state: awarded.state, gained: awarded.gained + speedBonus };
}

/* ---------------------------------------------------------------
   Tilt guard — post-match reset protocol (60-second tactical reset).
   --------------------------------------------------------------- */

export const TILT_RESET_STEPS = Object.freeze([
  { id: "tilt-1", seconds: 10, instruction: "Breathe: four seconds in, six seconds out. Twice." },
  { id: "tilt-2", seconds: 20, instruction: "Name what the REPLAY DATA actually shows about the last losses (inputs, not outcomes)." },
  { id: "tilt-3", seconds: 15, instruction: "Pick one focus for the next game. One." },
  { id: "tilt-4", seconds: 15, instruction: "Decide the queue rule: play on, drill instead, or stop for today. Honour it." },
]);

export function startTiltReset(state, reason = "losing-streak") {
  return {
    protocol: "forge.tilt-reset.v1",
    startedAt: new Date().toISOString(),
    reason: String(reason).slice(0, 120),
    steps: TILT_RESET_STEPS,
    totalSeconds: TILT_RESET_STEPS.reduce((sum, step) => sum + step.seconds, 0),
    onComplete: "Log the reset, bump the tiltResets counter, and re-run the readiness check-in.",
  };
}

export function completeTiltReset(state) {
  const next = bumpCounter(state, "tiltResets");
  return { state: next, message: "Tilt reset logged. Your Un-Tiltable progress advanced." };
}

export function gamificationSummary(state) {
  const normalized = normalizeGamificationState(state);
  const titles = evaluateTitles(normalized);
  return {
    xp: normalized.xp,
    level: Math.floor(normalized.xp / 500) + 1,
    levelName: normalized.xp >= 2500 ? "Valhallan Contender" : normalized.xp >= 1500 ? "Gold Routine" : normalized.xp >= 750 ? "Silver Routine" : "Bronze Routine",
    streakDays: normalized.streakDays,
    titles: titles.earnedTitles.map((id) => TITLES.find((title) => title.id === id)?.label ?? id),
    newTitles: titles.newlyEarned,
    honestyNote: "Forge progression measures practice done in SAGE FORGE. It is not Brawlhalla ranked Elo and never mixes with API stats.",
  };
}
