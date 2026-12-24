export const TRAINING_ENVIRONMENT_STORAGE_KEY = "forge.brawlhalla-training-environment.v1";
export const TRAINING_ENVIRONMENT_SCHEMA_VERSION = 2;

import { ATTACK_REACTIONS, DODGE_REACTIONS } from "./training-room.js";

// Pushover is retained as a Standard Training AI option rather than assumed
// to be present in every custom/offline bot lobby.
export const BOT_DIFFICULTIES = [
  { id: "pushover", label: "Pushover", scope: "Training AI", tier: "Lowest-pressure setting", detail: "A separate Training-mode AI option. It is not the same as a stationary bot; use Stand behaviour for a still reference." },
  { id: "easy", label: "Easy", scope: "Training / bot match", tier: "Lower difficulty", detail: "A lower-pressure opponent setting for learning the environment and observing general movement." },
  { id: "medium", label: "Medium", scope: "Training / bot match", tier: "Middle difficulty", detail: "A middle bot setting. Bot difficulty is not a player-rank or skill rating." },
  { id: "hard", label: "Hard", scope: "Training / bot match", tier: "Higher difficulty", detail: "Part of the higher bot-behaviour group described in the official bot update." },
  { id: "extreme", label: "Extreme", scope: "Training / supported custom bot lobby", tier: "Advanced bot setting", detail: "One of the advanced bot settings introduced with the updated bot logic." },
  { id: "chosen", label: "Chosen", scope: "Training / supported custom bot lobby", tier: "Highest named setting", detail: "The highest named option in this documented difficulty ladder; not a player-rank equivalent." }
];

export const TRAINING_MODES = [
  {
    id: "standard-training", title: "Standard Training", group: "Core training",
    path: "Offline Play → Training → Standard Training",
    summary: "The main configurable practice environment, with player and bot settings plus practice tools.",
    use: "Use it for controlled movement observation, bot behaviour selection, repeatable practice and frame-by-frame review."
  },
  {
    id: "training-queue", title: "Training Mode in Queue", group: "Matchmaking warm-up",
    path: "Player Menu → Preferences → Training Mode in Queue / Waiting Room",
    summary: "A 1v1 training session against a bot while waiting for a matchmaking game.",
    use: "Use a short warm-up objective while queued. The in-game preferences label can differ by platform or version."
  },
  {
    id: "bot-match", title: "Bot Match", group: "Offline / lobby match practice",
    path: "Offline Play → Couch Party → Party → Bot Override; or Lobby settings → Bot Match",
    summary: "A regular match environment where bot players can participate in the lobby.",
    use: "Use it to practise staying composed across a complete match. Bot difficulty, map and optional handicaps are set in-game."
  },
  {
    id: "custom-bot-lobby", title: "Custom Bot Lobby", group: "Custom-game practice",
    path: "Custom Game lobby → bot match settings",
    summary: "A custom lobby configured to include bots, with options depending on the current lobby rules.",
    use: "Keep the map and match rules consistent when comparing general bot movement across sessions."
  },
  {
    id: "tutorial", title: "Tutorial", group: "Structured learning",
    path: "Offline Play → Tutorial",
    summary: "The built-in introduction to the game's basic controls and match flow.",
    use: "Use it when checking basic control familiarity or returning after a break."
  },
  {
    id: "challenges", title: "Challenges", group: "Structured learning",
    path: "Offline Play → Challenges (or Tutorial → Challenges, depending on menu layout)",
    summary: "Short offline learning tasks with a range of difficulty levels.",
    use: "Choose general movement and control-awareness tasks. Forge does not reproduce move-specific challenge instructions."
  },
  {
    id: "offline-tournament", title: "Offline Tournament", group: "Practice format",
    path: "Offline Play → Tournament",
    summary: "A local tournament-style format rather than a configurable Training Mode room.",
    use: "Use it for set routines, consistency and short review notes between games."
  }
];

// These are the general, movement-focused AI settings represented in Forge.
// Offensive bot settings are intentionally outside this feature's scope.
export const BOT_BEHAVIOURS = [
  { id: "stand", label: "Stand", detail: "Keep the bot still as a visual reference." },
  { id: "jump", label: "Jump", detail: "Use the simple repeated jump behaviour for movement observation." },
  { id: "evasive", label: "Evasive", detail: "Observe the bot's evasive movement behaviour and how it changes distance." },
  { id: "difficulty-ai", label: "Selected difficulty AI", detail: "Use the bot AI associated with the selected difficulty setting." }
];

// The documented Bot React Options include a Jump category. Forge only
// includes the general movement responses here, not offensive reactions.
export const BOT_REACTIONS = [
  { id: "none", label: "No jump response", detail: "Do not add a configured jump response." },
  { id: "jump-up", label: "Jump up", detail: "Choose the upward jump response." },
  { id: "jump-left", label: "Jump left", detail: "Choose the leftward jump response." },
  { id: "jump-right", label: "Jump right", detail: "Choose the rightward jump response." },
  { id: "jump-random", label: "Random jump", detail: "Choose a random jump direction." }
];

export const TRAINING_TOOLS = [
  { id: "frame-step", title: "Frame Step", category: "Review tool", detail: "Pause the training session and step through the simulation one frame at a time for careful observation." },
  { id: "show-force", title: "Show Force", category: "Visual aid", detail: "Display the force indicator in Training Mode. The setting was introduced as Show Impulse and later renamed Show Force." },
  { id: "show-hitboxes", title: "Show Hitboxes", category: "Visual aid", detail: "Documented Training Mode display option in the project training-mode brief; menu labels can differ by platform and patch." },
  { id: "show-hurtboxes", title: "Show Hurtboxes", category: "Visual aid", detail: "Documented Training Mode display option in the project training-mode brief; menu labels can differ by platform and patch." },
  { id: "show-stun", title: "Show Stun", category: "Visual aid", detail: "Documented Training Mode display option in the project training-mode brief; menu labels can differ by platform and patch." }
];

export const ENVIRONMENT_PRESETS = [
  {
    id: "stationary-reference", title: "Stationary reference", description: "A still reference for spacing and stage-position observation.",
    config: { mode: "standard-training", difficulty: "pushover", behaviour: "stand", jumpReaction: "none", frameStep: false, showForce: false }
  },
  {
    id: "movement-observation", title: "Movement observation", description: "A simple movement pattern at a lower bot setting.",
    config: { mode: "standard-training", difficulty: "easy", behaviour: "jump", jumpReaction: "none", frameStep: false, showForce: false }
  },
  {
    id: "defensive-awareness", title: "Defensive awareness", description: "Observe evasive movement and review spacing choices.",
    config: { mode: "standard-training", difficulty: "medium", behaviour: "evasive", jumpReaction: "jump-random", frameStep: false, showForce: true }
  },
  {
    id: "advanced-movement", title: "Advanced movement check", description: "Observe general movement behaviour at a higher bot setting and review selected moments frame by frame.",
    config: { mode: "standard-training", difficulty: "chosen", behaviour: "difficulty-ai", jumpReaction: "jump-random", frameStep: true, showForce: true }
  },
  {
    id: "queue-warmup", title: "Queue warm-up", description: "A short, low-pressure objective while waiting for a matchmaking game.",
    config: { mode: "training-queue", difficulty: "medium", behaviour: "difficulty-ai", jumpReaction: "none", frameStep: true, showForce: false }
  }
];

const DEFAULT_CONFIG = Object.freeze({
  schemaVersion: TRAINING_ENVIRONMENT_SCHEMA_VERSION,
  mode: "standard-training",
  difficulty: "medium",
  behaviour: "difficulty-ai",
  jumpReaction: "none",
  dodgeReaction: "none",
  attackReaction: "none",
  frameStep: false,
  showForce: false,
  sessionMinutes: 10,
  objective: "Movement awareness",
  notes: ""
});

function allowed(value, list, fallback) {
  return list.some((item) => item.id === value) ? value : fallback;
}

export function normalizeTrainingEnvironment(value = {}) {
  const input = value && typeof value === "object" ? value : {};
  const minutes = Number(input.sessionMinutes);
  const mode = allowed(input.mode, TRAINING_MODES, DEFAULT_CONFIG.mode);
  const selectedDifficulty = allowed(input.difficulty, BOT_DIFFICULTIES, DEFAULT_CONFIG.difficulty);
  const isTrainingRoom = mode === "standard-training" || mode === "training-queue";
  return {
    schemaVersion: TRAINING_ENVIRONMENT_SCHEMA_VERSION,
    mode,
    difficulty: !isTrainingRoom && selectedDifficulty === "pushover" ? "medium" : selectedDifficulty,
    behaviour: isTrainingRoom ? allowed(input.behaviour, BOT_BEHAVIOURS, DEFAULT_CONFIG.behaviour) : "difficulty-ai",
    jumpReaction: isTrainingRoom ? allowed(input.jumpReaction, BOT_REACTIONS, DEFAULT_CONFIG.jumpReaction) : "none",
    dodgeReaction: isTrainingRoom ? allowed(input.dodgeReaction, DODGE_REACTIONS, DEFAULT_CONFIG.dodgeReaction) : "none",
    attackReaction: isTrainingRoom ? allowed(input.attackReaction, ATTACK_REACTIONS, DEFAULT_CONFIG.attackReaction) : "none",
    frameStep: isTrainingRoom && input.frameStep === true,
    showForce: isTrainingRoom && input.showForce === true,
    sessionMinutes: Number.isInteger(minutes) ? Math.max(1, Math.min(180, minutes)) : DEFAULT_CONFIG.sessionMinutes,
    objective: typeof input.objective === "string" && input.objective.length <= 100 ? input.objective : DEFAULT_CONFIG.objective,
    notes: typeof input.notes === "string" ? input.notes.slice(0, 500) : ""
  };
}

export function loadTrainingEnvironment(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(TRAINING_ENVIRONMENT_STORAGE_KEY);
    return raw ? normalizeTrainingEnvironment(JSON.parse(raw)) : normalizeTrainingEnvironment(DEFAULT_CONFIG);
  } catch {
    return normalizeTrainingEnvironment(DEFAULT_CONFIG);
  }
}

export function saveTrainingEnvironment(config, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TRAINING_ENVIRONMENT_STORAGE_KEY, JSON.stringify(normalizeTrainingEnvironment(config)));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function applyEnvironmentPreset(config, presetId) {
  const preset = ENVIRONMENT_PRESETS.find((item) => item.id === presetId);
  if (!preset) throw new Error("Choose a valid training environment preset.");
  return normalizeTrainingEnvironment({ ...config, ...preset.config });
}

export function describeTrainingEnvironment(config) {
  const value = normalizeTrainingEnvironment(config);
  const mode = TRAINING_MODES.find((item) => item.id === value.mode);
  const difficulty = BOT_DIFFICULTIES.find((item) => item.id === value.difficulty);
  const behaviour = BOT_BEHAVIOURS.find((item) => item.id === value.behaviour);
  const reaction = BOT_REACTIONS.find((item) => item.id === value.jumpReaction);
  const dodge = DODGE_REACTIONS.find((item) => item.id === value.dodgeReaction);
  const attack = ATTACK_REACTIONS.find((item) => item.id === value.attackReaction);
  return {
    ...value,
    modeLabel: mode?.title ?? "Standard Training",
    modePath: mode?.path ?? "Offline Play → Training",
    difficultyLabel: difficulty?.label ?? "Medium",
    difficultyNote: difficulty?.detail ?? "",
    behaviourLabel: behaviour?.label ?? "Selected difficulty AI",
    behaviourNote: behaviour?.detail ?? "",
    jumpReactionLabel: reaction?.label ?? "No jump response",
    jumpReactionNote: reaction?.detail ?? "",
    dodgeReactionLabel: dodge?.label ?? "None",
    dodgeReactionNote: dodge?.detail ?? "",
    attackReactionLabel: attack?.label ?? "None",
    attackReactionNote: attack?.detail ?? ""
  };
}
