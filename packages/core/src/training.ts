/**
 * Forge simulator training layer (ADR 0008): dummy guard behaviours, multi-slot dummy
 * recording, the trial runner over numpad notation, ghosts and scripted sparring
 * partners, plus JSON save states and position presets. Everything is deterministic
 * given the same config, seed and inputs.
 */

import {
  FgDummyScript,
  FgFrameInput,
  FgOpponentProfile,
  FgTrial,
  FgValidation,
  notationToFrames,
  validateDummyScript,
  validateOpponentProfile,
  validateTrial,
} from './fg';
import { FgMoveRecord, forgeModelMoveset } from './mechanics';
import {
  SimEvent,
  SimState,
  cloneInput,
  cloneSimState,
  createSimState,
  neutralInput,
  stepSim,
} from './sim';

/* ------------------------------------------------------------------ */
/* Seeded PRNG (mulberry32 step, serializable state)                   */
/* ------------------------------------------------------------------ */

export function stepRng(seed: number): { seed: number; value: number } {
  const s = (seed + 0x6d2b79f5) | 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { seed: s, value };
}

/* ------------------------------------------------------------------ */
/* Dummy script helpers                                                */
/* ------------------------------------------------------------------ */

export const MAX_DUMMY_SLOTS = 4;

export function defaultDummyScript(overrides: Partial<FgDummyScript> = {}): FgDummyScript {
  return {
    format: 'forge.fg-dummy-script.v1',
    version: 1,
    id: 'dummy-stand',
    label: 'Stand still',
    guard: 'stand',
    randomGuardChance: 0.5,
    recordedSlots: [],
    playback: false,
    ...overrides,
  };
}

export const DUMMY_GUARD_LABELS: Record<FgDummyScript['guard'], string> = {
  stand: 'Stand still',
  'block-all': 'Block everything',
  'block-after-first-hit': 'Block after first hit',
  'random-guard': 'Block at random',
};

function decideGuard(script: FgDummyScript, sim: SimState, rng: number): { guard: boolean; rng: number } {
  switch (script.guard) {
    case 'stand':
      return { guard: false, rng };
    case 'block-all':
      return { guard: true, rng };
    case 'block-after-first-hit':
      return { guard: sim.fighters[1].damage > 0, rng };
    case 'random-guard': {
      const roll = stepRng(rng);
      return { guard: roll.value < script.randomGuardChance, rng: roll.seed };
    }
  }
}

/** Dummy input + guard flag + next PRNG state for the current sim frame. */
export function dummyDecision(sim: SimState, config: LabConfig, rng: number): { input: FgFrameInput; guard: boolean; rng: number } {
  const script = config.dummy;
  if (script.playback) {
    const slot = script.recordedSlots[config.slot] ?? script.recordedSlots[0];
    if (slot && slot.length > 0) {
      return { input: cloneInput(slot[sim.frame % slot.length]!), guard: false, rng };
    }
  }
  const g = decideGuard(script, sim, rng);
  return { input: neutralInput(), guard: g.guard, rng: g.rng };
}

/** Return a copy of the script with one recording slot replaced (0-based, bounded). */
export function replaceDummySlot(script: FgDummyScript, slotIndex: number, frames: readonly FgFrameInput[]): FgDummyScript {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_DUMMY_SLOTS) {
    throw new Error(`slot index must be 0–${MAX_DUMMY_SLOTS - 1}`);
  }
  const slots = script.recordedSlots.map((s) => s.map(cloneInput));
  while (slots.length <= slotIndex) slots.push([]);
  slots[slotIndex] = frames.map(cloneInput);
  const next: FgDummyScript = { ...script, recordedSlots: slots };
  const check = validateDummyScript(next);
  if (!check.ok) throw new Error(`invalid dummy script: ${check.errors.join('; ')}`);
  return next;
}

/* ------------------------------------------------------------------ */
/* Lab config, session, save states                                    */
/* ------------------------------------------------------------------ */

export const POSITION_PRESETS = {
  neutral: { player: { x: -80, y: 0 }, dummy: { x: 80, y: 0 } },
  close: { player: { x: -36, y: 0 }, dummy: { x: 36, y: 0 } },
  platform: { player: { x: -170, y: 140 }, dummy: { x: 170, y: 140 } },
} as const;

export type PositionPresetName = keyof typeof POSITION_PRESETS;

export interface LabConfig {
  dummy: FgDummyScript;
  /** Which recording slot the dummy plays (0-based). */
  slot: number;
  stocks: number;
  seed: number;
  catalog: FgMoveRecord[];
  playerStart: { x: number; y: number };
  dummyStart: { x: number; y: number };
}

export interface LabConfigOverrides {
  dummy?: Partial<FgDummyScript>;
  slot?: number;
  stocks?: number;
  seed?: number;
  catalog?: FgMoveRecord[];
  preset?: PositionPresetName;
}

export function createLabConfig(overrides: LabConfigOverrides = {}): LabConfig {
  const preset = POSITION_PRESETS[overrides.preset ?? 'neutral'];
  const script = defaultDummyScript(overrides.dummy);
  const check = validateDummyScript(script);
  if (!check.ok) throw new Error(`invalid dummy script: ${check.errors.join('; ')}`);
  return {
    dummy: script,
    slot: overrides.slot ?? 0,
    stocks: overrides.stocks ?? 3,
    seed: (overrides.seed ?? 1) | 0,
    catalog: overrides.catalog ?? forgeModelMoveset(),
    playerStart: { ...preset.player },
    dummyStart: { ...preset.dummy },
  };
}

export interface LabState {
  sim: SimState;
  rng: number;
  history: FgFrameInput[];
}

const MAX_HISTORY = 3600;

export function createLabState(config: LabConfig): LabState {
  return {
    sim: createSimState({ stocks: config.stocks, positions: [config.playerStart, config.dummyStart] }),
    rng: config.seed,
    history: [],
  };
}

/** Advance the lab by one frame with the player's input; the dummy is driven by `config.dummy`. */
export function labStep(lab: LabState, config: LabConfig, playerInput: FgFrameInput): LabState {
  const decision = dummyDecision(lab.sim, config, lab.rng);
  const input = cloneInput(playerInput);
  const sim = stepSim(lab.sim, [input, decision.input], {
    catalog: config.catalog,
    guard: [false, decision.guard],
  });
  const history = [...lab.history, input].slice(-MAX_HISTORY);
  return { sim, rng: decision.rng, history };
}

/** Advance the lab with neutral player input for a number of frames. */
export function labIdle(lab: LabState, config: LabConfig, frames: number): LabState {
  let l = lab;
  for (let i = 0; i < frames; i++) l = labStep(l, config, neutralInput());
  return l;
}

export interface LabSnapshot {
  format: 'forge.fg-lab-snapshot.v1';
  version: 1;
  sim: SimState;
  rng: number;
  history: FgFrameInput[];
  config: LabConfig;
  label: string;
}

export function takeSnapshot(lab: LabState, config: LabConfig, label = ''): LabSnapshot {
  return {
    format: 'forge.fg-lab-snapshot.v1',
    version: 1,
    sim: cloneSimState(lab.sim),
    rng: lab.rng,
    history: lab.history.map(cloneInput),
    config: JSON.parse(JSON.stringify(config)) as LabConfig,
    label,
  };
}

export function validateSnapshot(v: unknown): FgValidation {
  const errors: string[] = [];
  if (typeof v !== 'object' || v === null) return { ok: false, errors: ['value is not an object'] };
  const s = v as Record<string, unknown>;
  if (s.format !== 'forge.fg-lab-snapshot.v1') errors.push('format must be "forge.fg-lab-snapshot.v1"');
  if (s.version !== 1) errors.push('version must be 1');
  if (typeof s.rng !== 'number' || !Number.isInteger(s.rng)) errors.push('rng must be an integer');
  if (!Array.isArray(s.history)) errors.push('history must be an array');
  if (typeof s.label !== 'string') errors.push('label must be a string');
  if (typeof s.sim !== 'object' || s.sim === null) errors.push('sim must be an object');
  else {
    const sim = s.sim as Record<string, unknown>;
    if (!Array.isArray(sim.fighters) || sim.fighters.length !== 2) errors.push('sim.fighters must hold two fighters');
    if (typeof sim.frame !== 'number') errors.push('sim.frame must be a number');
  }
  const cfg = s.config as Record<string, unknown> | undefined;
  if (typeof cfg !== 'object' || cfg === null) errors.push('config must be an object');
  else {
    const ds = validateDummyScript(cfg.dummy);
    for (const e of ds.errors) errors.push(`config.dummy: ${e}`);
    if (!Array.isArray(cfg.catalog)) errors.push('config.catalog must be an array');
  }
  return { ok: errors.length === 0, errors };
}

/** Restore a save state. The snapshot's serialized form makes it safe to store as JSON. */
export function restoreSnapshot(snapshot: LabSnapshot): { lab: LabState; config: LabConfig } {
  const check = validateSnapshot(snapshot);
  if (!check.ok) throw new Error(`invalid snapshot: ${check.errors.join('; ')}`);
  const copy = JSON.parse(JSON.stringify(snapshot)) as LabSnapshot;
  return {
    lab: { sim: copy.sim, rng: copy.rng, history: copy.history },
    config: copy.config,
  };
}

/* ------------------------------------------------------------------ */
/* Trial runner                                                        */
/* ------------------------------------------------------------------ */

export interface TrialResult {
  passed: boolean;
  /** Start index in the input history where the notation run matched, or null. */
  startFrame: number | null;
  /** Frames of the history inside the trial window that were checked. */
  checkedFrames: number;
  hit: boolean;
  gotHit: boolean;
  reason: string;
}

export function framesMatchAt(history: readonly FgFrameInput[], start: number, expected: readonly FgFrameInput[]): boolean {
  if (start < 0 || start + expected.length > history.length) return false;
  for (let i = 0; i < expected.length; i++) {
    const a = history[start + i]!;
    const b = expected[i]!;
    if (a.left !== b.left || a.right !== b.right || a.up !== b.up || a.down !== b.down || a.light !== b.light || a.heavy !== b.heavy) {
      return false;
    }
  }
  return true;
}

/** Earliest index inside the window at which the expected frames appear contiguously. */
export function findSequence(history: readonly FgFrameInput[], expected: readonly FgFrameInput[], windowFrames: number): number | null {
  const limit = Math.min(history.length, windowFrames);
  for (let start = 0; start + expected.length <= limit; start++) {
    if (framesMatchAt(history, start, expected)) return start;
  }
  return null;
}

/**
 * Judge a trial from the recorded input history and the events of the run.
 * Conditions: `hit` — the player landed a hit inside the window; `no-whiff` — the
 * player was not hit inside the window; `any` — the notation only has to be entered.
 */
export function evaluateTrial(
  history: readonly FgFrameInput[],
  events: readonly SimEvent[],
  trial: Pick<FgTrial, 'notation' | 'windowFrames' | 'condition'>,
): TrialResult {
  const expected = notationToFrames(trial.notation);
  const windowFrames = trial.windowFrames;
  const checkedFrames = Math.min(history.length, windowFrames);
  const startFrame = findSequence(history, expected, windowFrames);
  const hit = events.some((e) => e.type === 'hit' && e.actor === 0 && e.frame < windowFrames);
  const gotHit = events.some((e) => e.type === 'hit' && e.actor === 1 && e.frame < windowFrames);
  if (startFrame === null) {
    return { passed: false, startFrame, checkedFrames, hit, gotHit, reason: `sequence was not entered inside the ${windowFrames}-frame window` };
  }
  if (trial.condition === 'hit' && !hit) {
    return { passed: false, startFrame, checkedFrames, hit, gotHit, reason: 'sequence entered, but no hit landed inside the window' };
  }
  if (trial.condition === 'no-whiff' && gotHit) {
    return { passed: false, startFrame, checkedFrames, hit, gotHit, reason: 'got hit inside the window' };
  }
  const label = trial.condition === 'hit' ? 'sequence entered and landed a hit' : trial.condition === 'no-whiff' ? 'sequence entered without getting hit' : 'sequence entered';
  return { passed: true, startFrame, checkedFrames, hit, gotHit, reason: label };
}

export interface RunTrialOptions {
  preset?: PositionPresetName;
  dummy?: Partial<FgDummyScript>;
  catalog?: FgMoveRecord[];
}

/** Run a trial automatically: feed the notation from frame 0 and judge the window. */
export function runTrial(trial: FgTrial, options: RunTrialOptions = {}): TrialResult {
  const check = validateTrial(trial);
  if (!check.ok) throw new Error(`invalid trial: ${check.errors.join('; ')}`);
  const config = createLabConfig({ preset: options.preset ?? 'neutral', dummy: options.dummy, catalog: options.catalog });
  const frames = notationToFrames(trial.notation);
  let lab = createLabState(config);
  for (let f = 0; f < trial.windowFrames; f++) {
    const input = frames[f] ?? neutralInput();
    lab = labStep(lab, config, input);
  }
  return evaluateTrial(lab.history, lab.sim.events, trial);
}

/* ------------------------------------------------------------------ */
/* Ghosts and scripted sparring partner                                */
/* ------------------------------------------------------------------ */

/** Input a ghost replays at a frame (loops over the recording). */
export function ghostInput(profile: Pick<FgOpponentProfile, 'recordedFrames'>, frame: number): FgFrameInput {
  const frames = profile.recordedFrames;
  if (frames.length === 0) return neutralInput();
  const i = ((frame % frames.length) + frames.length) % frames.length;
  return cloneInput(frames[i]!);
}

/** Build a ghost profile from the player's own recorded lab inputs. */
export function ghostProfileFromRecording(id: string, label: string, frames: readonly FgFrameInput[], provenance: string): FgOpponentProfile {
  const profile: FgOpponentProfile = {
    format: 'forge.fg-opponent-profile.v1',
    version: 1,
    id,
    label,
    kind: 'ghost',
    tendencies: { approach: 0, retreat: 0, jump: 0, attack: 0, dodge: 0 },
    recordedFrames: frames.map(cloneInput),
    provenance,
  };
  const check = validateOpponentProfile(profile);
  if (!check.ok) throw new Error(`invalid ghost profile: ${check.errors.join('; ')}`);
  return profile;
}

export function scriptedProfile(id: string, label: string, tendencies: FgOpponentProfile['tendencies'], provenance: string): FgOpponentProfile {
  const profile: FgOpponentProfile = {
    format: 'forge.fg-opponent-profile.v1',
    version: 1,
    id,
    label,
    kind: 'scripted',
    tendencies: { ...tendencies },
    recordedFrames: [],
    provenance,
  };
  const check = validateOpponentProfile(profile);
  if (!check.ok) throw new Error(`invalid opponent profile: ${check.errors.join('; ')}`);
  return profile;
}

function pickWeighted(entries: readonly [keyof FgOpponentProfile['tendencies'], number][], value: number): keyof FgOpponentProfile['tendencies'] | null {
  const total = entries.reduce((sum, [, w]) => sum + Math.max(0, w), 0);
  if (total <= 0) return null;
  let roll = value * total;
  for (const [key, w] of entries) {
    roll -= Math.max(0, w);
    if (roll < 0) return key;
  }
  return entries[entries.length - 1]![0];
}

const SCRIPTED_RANGE = 90;

/**
 * One frame of a scripted sparring partner for the dummy slot (fighter 1). Tendencies
 * are 0–1 weights; attack is only chosen when the two fighters are within range.
 */
export function scriptedOpponentInput(
  profile: FgOpponentProfile,
  sim: SimState,
  rng: number,
): { input: FgFrameInput; rng: number } {
  const me = sim.fighters[1];
  const foe = sim.fighters[0];
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const toward: -1 | 1 = dx >= 0 ? 1 : -1;
  const t = profile.tendencies;
  const entries: [keyof FgOpponentProfile['tendencies'], number][] =
    dist <= SCRIPTED_RANGE
      ? [['attack', t.attack], ['approach', t.approach], ['retreat', t.retreat], ['jump', t.jump], ['dodge', t.dodge]]
      : [['approach', t.approach + t.attack], ['retreat', t.retreat], ['jump', t.jump], ['dodge', t.dodge]];
  const roll = stepRng(rng);
  const choice = pickWeighted(entries, roll.value);
  const input = neutralInput();
  if (choice === 'approach') {
    if (toward === 1) input.right = true;
    else input.left = true;
  } else if (choice === 'retreat') {
    if (toward === 1) input.left = true;
    else input.right = true;
  } else if (choice === 'jump') {
    input.up = true;
  } else if (choice === 'attack') {
    input.light = true;
  } else if (choice === 'dodge') {
    input.dodge = true;
  }
  return { input, rng: roll.seed };
}

/** Run a lab frame with the scripted sparring partner in the dummy slot. */
export function labStepVsProfile(lab: LabState, config: LabConfig, profile: FgOpponentProfile, playerInput: FgFrameInput): LabState {
  const opponent = scriptedOpponentInput(profile, lab.sim, lab.rng);
  const input = cloneInput(playerInput);
  const sim = stepSim(lab.sim, [input, opponent.input], { catalog: config.catalog, guard: [false, false] });
  return { sim, rng: opponent.rng, history: [...lab.history, input].slice(-MAX_HISTORY) };
}

/** Run a lab frame with a ghost profile in the dummy slot. */
export function labStepVsGhost(lab: LabState, config: LabConfig, profile: Pick<FgOpponentProfile, 'recordedFrames'>, playerInput: FgFrameInput): LabState {
  const input = cloneInput(playerInput);
  const sim = stepSim(lab.sim, [input, ghostInput(profile, lab.sim.frame)], { catalog: config.catalog, guard: [false, false] });
  return { sim, rng: lab.rng, history: [...lab.history, input].slice(-MAX_HISTORY) };
}
