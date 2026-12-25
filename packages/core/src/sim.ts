/**
 * Forge simulator core (ADR 0008): a deterministic 60 Hz 2D platform-fighter loop for
 * Forge's own original training character. It runs on the clearly-labelled `model`
 * moveset in `mechanics.ts` — no Brawlhalla data, art, physics or inputs.
 *
 * `stepSim` is a pure function: same state + same inputs + same catalog gives the same
 * next state, which is what makes save states, recording playback and trial runs repeatable.
 */

import { FgFrameInput } from './fg';
import { FgMoveRecord, MoveSlot, forgeModelMoveset, moveTotalFrames } from './mechanics';

export const SIM_FPS = 60;

export const GRAVITY = 0.55;
export const MAX_FALL = 12;
export const RUN_SPEED = 5.2;
export const AIR_SPEED = 4.2;
export const JUMP_SPEED = 10.2;
export const DASH_SPEED = 9;
export const DASH_FRAMES = 8;
export const DASH_TAP_WINDOW = 12;
export const DODGE_FRAMES = 12;
export const DODGE_SPEED_GROUND = 6.5;
export const DODGE_SPEED_AIR = 7;
export const DODGE_COOLDOWN = 18;
export const RESPAWN_INVULNERABLE = 90;
export const HURTBOX = { width: 36, height: 56 };

export interface SimPlatform {
  x1: number;
  x2: number;
  /** Top surface height (y up). */
  y: number;
}

export interface SimStage {
  platforms: SimPlatform[];
  blast: { left: number; right: number; bottom: number; top: number };
}

/** Forge's own original stage. Dimensions are model values, not Brawlhalla stage data. */
export const FORGE_STAGE: SimStage = {
  platforms: [
    { x1: -320, x2: 320, y: 0 },
    { x1: -250, x2: -90, y: 140 },
    { x1: 90, x2: 250, y: 140 },
  ],
  blast: { left: -640, right: 640, bottom: -460, top: 560 },
};

export type FighterAction = 'idle' | 'run' | 'dash' | 'jump' | 'air' | 'dodge' | 'attack' | 'hitstun';

export interface SimFighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  jumpsLeft: number;
  action: FighterAction;
  actionFrame: number;
  moveId: string | null;
  moveFrame: number;
  moveHit: boolean;
  hitstun: number;
  hitstop: number;
  invulnerable: number;
  dodgeCooldown: number;
  airDodgeUsed: boolean;
  /** Knockback percentage, 0–999. */
  damage: number;
  stocks: number;
  lastTapDir: -1 | 0 | 1;
  lastTapFrame: number;
  dashDir: -1 | 0 | 1;
  guarding: boolean;
  prev: FgFrameInput;
}

export type SimEventType = 'attack-start' | 'hit' | 'block' | 'ko' | 'respawn' | 'jump' | 'dash' | 'land' | 'dodge';

export interface SimEvent {
  frame: number;
  type: SimEventType;
  actor: 0 | 1;
  moveId?: string;
  damage?: number;
  x?: number;
  y?: number;
}

export interface SimState {
  frame: number;
  fighters: [SimFighter, SimFighter];
  over: boolean;
  winner: 0 | 1 | null;
  events: SimEvent[];
}

export interface SimStepOptions {
  catalog?: readonly FgMoveRecord[];
  /** Per-fighter guard flag for this frame (training dummy blocking). */
  guard?: readonly [boolean, boolean];
}

const MAX_EVENTS = 4000;

export function neutralInput(): FgFrameInput {
  return { left: false, right: false, up: false, down: false, light: false, heavy: false, dodge: false };
}

export function cloneInput(input: FgFrameInput): FgFrameInput {
  return { ...input };
}

export function cloneSimState(state: SimState): SimState {
  return JSON.parse(JSON.stringify(state)) as SimState;
}

function makeFighter(x: number, y: number, facing: 1 | -1, stocks: number): SimFighter {
  return {
    x, y, vx: 0, vy: 0, facing, onGround: true, jumpsLeft: 1,
    action: 'idle', actionFrame: 0, moveId: null, moveFrame: 0, moveHit: false,
    hitstun: 0, hitstop: 0, invulnerable: 0, dodgeCooldown: 0, airDodgeUsed: false,
    damage: 0, stocks, lastTapDir: 0, lastTapFrame: -999, dashDir: 0, guarding: false,
    prev: neutralInput(),
  };
}

export interface CreateSimOptions {
  stocks?: number;
  positions?: readonly [{ x: number; y: number }, { x: number; y: number }];
}

export function createSimState(options: CreateSimOptions = {}): SimState {
  const stocks = options.stocks ?? 3;
  const pos = options.positions ?? [{ x: -80, y: 0 }, { x: 80, y: 0 }];
  return {
    frame: 0,
    fighters: [makeFighter(pos[0].x, pos[0].y, 1, stocks), makeFighter(pos[1].x, pos[1].y, -1, stocks)],
    over: false,
    winner: null,
    events: [],
  };
}

function pressed(input: FgFrameInput, prev: FgFrameInput, key: keyof FgFrameInput): boolean {
  return input[key] && !prev[key];
}

function dirOf(input: FgFrameInput): -1 | 0 | 1 {
  if (input.left && !input.right) return -1;
  if (input.right && !input.left) return 1;
  return 0;
}

function modeOf(input: FgFrameInput): GuardTypeInput {
  if (input.light && !input.heavy) return 'light';
  if (input.heavy && !input.light) return 'heavy';
  return null;
}

type GuardTypeInput = 'light' | 'heavy' | null;

function platformUnder(stage: SimStage, x: number, y: number): SimPlatform | null {
  for (const p of stage.platforms) {
    if (x >= p.x1 && x <= p.x2 && Math.abs(y - p.y) < 0.001) return p;
  }
  return null;
}

/** Highest platform whose top the fighter crossed while moving from `prevY` to `y` (falling only). */
function crossedPlatform(stage: SimStage, x: number, prevY: number, y: number, vy: number): SimPlatform | null {
  if (vy > 0) return null;
  let best: SimPlatform | null = null;
  for (const p of stage.platforms) {
    if (x < p.x1 || x > p.x2) continue;
    if (prevY >= p.y - 0.001 && y <= p.y + 0.001) {
      if (best === null || p.y > best.y) best = p;
    }
  }
  return best;
}

function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export interface WorldBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function worldHitbox(f: SimFighter, box: { offsetX: number; offsetY: number; width: number; height: number }): WorldBox {
  const x = f.facing === 1 ? f.x + box.offsetX : f.x - box.offsetX - box.width;
  return { x, y: f.y + box.offsetY, w: box.width, h: box.height };
}

export function hurtboxOf(f: SimFighter): WorldBox {
  return { x: f.x - HURTBOX.width / 2, y: f.y, w: HURTBOX.width, h: HURTBOX.height };
}

function startAttack(sim: SimState, idx: 0 | 1, f: SimFighter, input: FgFrameInput, catalog: readonly FgMoveRecord[], events: SimEvent[]): boolean {
  const mode = modeOf(input);
  if (mode === null) return false;
  const slot: MoveSlot = `${f.onGround ? 'ground' : 'air'}-${mode}`;
  const move = catalog.find((m) => m.slot === slot);
  if (!move) return false;
  f.action = 'attack';
  f.actionFrame = 0;
  f.moveId = move.id;
  f.moveFrame = 0;
  f.moveHit = false;
  f.guarding = false;
  f.dashDir = 0;
  events.push({ frame: sim.frame, type: 'attack-start', actor: idx, moveId: move.id });
  return true;
}

function tryHit(sim: SimState, idx: 0 | 1, atk: SimFighter, def: SimFighter, move: FgMoveRecord, events: SimEvent[]): boolean {
  if (def.invulnerable > 0) return false;
  const hurt = hurtboxOf(def);
  const canBlock =
    def.guarding &&
    move.guardType !== 'unblockable' &&
    (def.action === 'idle' || def.action === 'run' || def.action === 'jump' || def.action === 'air');
  for (const box of move.boxes) {
    if (!overlap(worldHitbox(atk, box), hurt)) continue;
    if (canBlock) {
      const chip = move.chipDamage;
      def.damage = Math.min(999, def.damage + chip);
      def.x += box.knockbackX * 0.35 * atk.facing;
      def.hitstop = Math.max(def.hitstop, 2);
      atk.hitstop = Math.max(atk.hitstop, box.hitstop);
      events.push({ frame: sim.frame, type: 'block', actor: idx, moveId: move.id, damage: chip });
      return true;
    }
    const dmg = move.damage;
    def.damage = Math.min(999, def.damage + dmg);
    const growth = 1 + (def.damage / 100) * move.damageScaling;
    const kbX = Math.max(-40, Math.min(40, box.knockbackX * growth * atk.facing));
    const kbY = Math.max(-40, Math.min(40, box.knockbackY * growth));
    def.vx = kbX;
    def.vy = kbY;
    def.onGround = false;
    def.action = 'hitstun';
    def.actionFrame = 0;
    def.moveId = null;
    def.moveFrame = 0;
    def.moveHit = false;
    def.guarding = false;
    def.hitstun = Math.max(6, Math.round(8 + Math.abs(kbX) + Math.abs(kbY) * 0.6));
    def.hitstop = Math.max(def.hitstop, box.hitstop);
    atk.hitstop = Math.max(atk.hitstop, box.hitstop);
    events.push({ frame: sim.frame, type: 'hit', actor: idx, moveId: move.id, damage: dmg, x: def.x, y: def.y });
    return true;
  }
  return false;
}

function stepFighter(sim: SimState, idx: 0 | 1, input: FgFrameInput, catalog: readonly FgMoveRecord[], guardHeld: boolean, events: SimEvent[]): void {
  const f = sim.fighters[idx];
  const o = sim.fighters[idx === 0 ? 1 : 0]!;
  if (f.hitstop > 0) {
    f.hitstop -= 1;
    f.prev = cloneInput(input);
    return;
  }
  if (f.invulnerable > 0) f.invulnerable -= 1;
  if (f.dodgeCooldown > 0) f.dodgeCooldown -= 1;
  if (f.action !== 'hitstun') f.guarding = guardHeld;

  const dir = dirOf(input);
  const prevDir = dirOf(f.prev);
  const pressedDir = dir !== 0 && dir !== prevDir;

  // Hitstun: physics only, no inputs.
  if (f.action === 'hitstun') {
    const prevY = f.y;
    f.vy = Math.max(-MAX_FALL * 1.25, f.vy - GRAVITY);
    f.x += f.vx;
    f.y += f.vy;
    const plat = crossedPlatform(FORGE_STAGE, f.x, prevY, f.y, f.vy);
    if (plat) {
      f.y = plat.y;
      f.vy = 0;
      f.vx = 0;
      f.onGround = true;
    }
    f.hitstun -= 1;
    if (f.hitstun <= 0) {
      f.action = f.onGround ? 'idle' : 'air';
      f.actionFrame = 0;
    }
    f.prev = cloneInput(input);
    return;
  }

  // Dodge: invulnerable, fixed motion, no gravity.
  if (f.action === 'dodge') {
    f.x += f.vx;
    f.y += f.vy;
    f.actionFrame += 1;
    if (f.actionFrame >= DODGE_FRAMES) {
      f.vx = 0;
      f.vy = 0;
      f.action = f.onGround ? 'idle' : 'air';
      f.actionFrame = 0;
    }
    f.prev = cloneInput(input);
    return;
  }

  // Attack: startup → active → recovery; the hitbox is live on moveFrame in [startup, startup + active).
  if (f.action === 'attack' && f.moveId !== null) {
    const move = catalog.find((m) => m.id === f.moveId);
    if (move) {
      f.moveFrame += 1;
      f.actionFrame = f.moveFrame;
      if (!f.onGround) {
        const prevY = f.y;
        f.vy = Math.max(-MAX_FALL, f.vy - GRAVITY);
        f.x += f.vx;
        f.y += f.vy;
        const plat = crossedPlatform(FORGE_STAGE, f.x, prevY, f.y, f.vy);
        if (plat) {
          f.y = plat.y;
          f.vy = 0;
          f.onGround = true;
          events.push({ frame: sim.frame, type: 'land', actor: idx, x: f.x, y: f.y });
        }
      }
      if (!f.moveHit && f.moveFrame >= move.startup && f.moveFrame < move.startup + move.active) {
        if (tryHit(sim, idx, f, o, move, events)) f.moveHit = true;
      }
      if (f.moveFrame >= moveTotalFrames(move)) {
        f.action = f.onGround ? 'idle' : 'air';
        f.moveId = null;
        f.moveFrame = 0;
        f.moveHit = false;
        f.actionFrame = 0;
      }
      f.prev = cloneInput(input);
      return;
    }
    f.action = 'idle';
    f.moveId = null;
    f.moveFrame = 0;
    f.moveHit = false;
    f.actionFrame = 0;
  }

  if (f.onGround) {
    // Dash starts on a double tap of the same direction within the tap window.
    if (pressedDir && dir === f.lastTapDir && sim.frame - f.lastTapFrame <= DASH_TAP_WINDOW && f.dodgeCooldown === 0) {
      f.action = 'dash';
      f.actionFrame = 0;
      f.dashDir = dir;
      f.facing = dir;
      f.lastTapDir = 0;
      events.push({ frame: sim.frame, type: 'dash', actor: idx, x: f.x, y: f.y });
    } else if (pressedDir) {
      f.lastTapDir = dir;
      f.lastTapFrame = sim.frame;
    }

    if (f.action === 'dash') {
      f.x += f.dashDir * DASH_SPEED;
      if (f.dashDir !== 0) f.facing = f.dashDir;
      f.actionFrame += 1;
      if (pressed(input, f.prev, 'light') || pressed(input, f.prev, 'heavy')) {
        if (startAttack(sim, idx, f, input, catalog, events)) {
          f.prev = cloneInput(input);
          return;
        }
      }
      if (pressed(input, f.prev, 'up')) {
        f.vy = JUMP_SPEED;
        f.onGround = false;
        f.action = 'jump';
        f.actionFrame = 0;
        f.vx = f.dashDir * AIR_SPEED;
        f.dashDir = 0;
        events.push({ frame: sim.frame, type: 'jump', actor: idx });
        f.prev = cloneInput(input);
        return;
      }
      if (f.actionFrame >= DASH_FRAMES) {
        f.action = 'idle';
        f.actionFrame = 0;
        f.dashDir = 0;
      }
      if (!platformUnder(FORGE_STAGE, f.x, f.y)) {
        f.onGround = false;
        f.action = 'air';
        f.vy = 0;
        f.dashDir = 0;
      }
      f.prev = cloneInput(input);
      return;
    }

    if ((pressed(input, f.prev, 'light') || pressed(input, f.prev, 'heavy')) && startAttack(sim, idx, f, input, catalog, events)) {
      f.prev = cloneInput(input);
      return;
    }
    if (pressed(input, f.prev, 'dodge') && f.dodgeCooldown === 0) {
      f.action = 'dodge';
      f.actionFrame = 0;
      f.invulnerable = DODGE_FRAMES;
      f.dodgeCooldown = DODGE_COOLDOWN + DODGE_FRAMES;
      f.vx = dir * DODGE_SPEED_GROUND;
      f.vy = 0;
      events.push({ frame: sim.frame, type: 'dodge', actor: idx, x: f.x, y: f.y });
      f.prev = cloneInput(input);
      return;
    }
    if (pressed(input, f.prev, 'up')) {
      f.vy = JUMP_SPEED;
      f.onGround = false;
      f.action = 'jump';
      f.actionFrame = 0;
      f.vx = dir * AIR_SPEED;
      events.push({ frame: sim.frame, type: 'jump', actor: idx });
      f.prev = cloneInput(input);
      return;
    }
    if (dir !== 0) {
      f.facing = dir;
      f.x += dir * RUN_SPEED;
      f.action = 'run';
      f.actionFrame += 1;
    } else {
      f.action = 'idle';
      f.actionFrame = 0;
    }
    if (!platformUnder(FORGE_STAGE, f.x, f.y)) {
      f.onGround = false;
      f.action = 'air';
      f.actionFrame = 0;
      f.vy = 0;
    }
    f.prev = cloneInput(input);
    return;
  }

  // Airborne: gravity, drift, double jump, air attack, air dodge.
  const prevY = f.y;
  f.vy = Math.max(-MAX_FALL, f.vy - GRAVITY);
  const drift = dir * AIR_SPEED;
  f.x += drift;
  f.y += f.vy;
  if (pressed(input, f.prev, 'up') && f.jumpsLeft > 0) {
    f.jumpsLeft -= 1;
    f.vy = JUMP_SPEED;
    f.action = 'jump';
    f.actionFrame = 0;
    events.push({ frame: sim.frame, type: 'jump', actor: idx });
  } else if ((pressed(input, f.prev, 'light') || pressed(input, f.prev, 'heavy')) && startAttack(sim, idx, f, input, catalog, events)) {
    f.prev = cloneInput(input);
    return;
  } else if (pressed(input, f.prev, 'dodge') && !f.airDodgeUsed && f.dodgeCooldown === 0) {
    f.action = 'dodge';
    f.actionFrame = 0;
    f.invulnerable = DODGE_FRAMES;
    f.airDodgeUsed = true;
    f.dodgeCooldown = DODGE_COOLDOWN + DODGE_FRAMES;
    f.vx = dir * DODGE_SPEED_AIR;
    f.vy = 0;
    events.push({ frame: sim.frame, type: 'dodge', actor: idx, x: f.x, y: f.y });
    f.prev = cloneInput(input);
    return;
  }
  const plat = crossedPlatform(FORGE_STAGE, f.x, prevY, f.y, f.vy);
  if (plat) {
    f.y = plat.y;
    f.vy = 0;
    f.onGround = true;
    f.jumpsLeft = 1;
    f.airDodgeUsed = false;
    f.action = 'idle';
    f.actionFrame = 0;
    f.moveId = null;
    f.moveFrame = 0;
    events.push({ frame: sim.frame, type: 'land', actor: idx, x: f.x, y: f.y });
  } else if (f.action !== 'jump' && f.action !== 'attack') {
    f.action = 'air';
    f.actionFrame += 1;
  } else if (f.action === 'jump') {
    f.actionFrame += 1;
  }
  f.prev = cloneInput(input);
}

function respawn(sim: SimState, idx: 0 | 1, events: SimEvent[]): void {
  const f = sim.fighters[idx];
  const home = idx === 0 ? { x: -80, y: 260 } : { x: 80, y: 260 };
  f.x = home.x;
  f.y = home.y;
  f.vx = 0;
  f.vy = 0;
  f.onGround = false;
  f.damage = 0;
  f.action = 'air';
  f.actionFrame = 0;
  f.moveId = null;
  f.moveFrame = 0;
  f.moveHit = false;
  f.hitstun = 0;
  f.hitstop = 0;
  f.invulnerable = RESPAWN_INVULNERABLE;
  f.airDodgeUsed = false;
  f.jumpsLeft = 1;
  f.guarding = false;
  f.dashDir = 0;
  f.facing = idx === 0 ? 1 : -1;
  events.push({ frame: sim.frame, type: 'respawn', actor: idx, x: f.x, y: f.y });
}

function checkBlast(sim: SimState, events: SimEvent[]): void {
  const zone = FORGE_STAGE.blast;
  for (const idx of [0, 1] as const) {
    const f = sim.fighters[idx];
    const out = f.x < zone.left || f.x > zone.right || f.y < zone.bottom || f.y > zone.top;
    if (!out) continue;
    f.stocks -= 1;
    events.push({ frame: sim.frame, type: 'ko', actor: idx, x: f.x, y: f.y });
    if (f.stocks <= 0) {
      sim.over = true;
      sim.winner = (1 - idx) as 0 | 1;
      return;
    }
    respawn(sim, idx, events);
  }
}

/** Advance the simulation by one frame. Pure: the input state is not modified. */
export function stepSim(state: SimState, inputs: readonly [FgFrameInput, FgFrameInput], options: SimStepOptions = {}): SimState {
  const next = cloneSimState(state);
  if (next.over) return next;
  const catalog = options.catalog ?? forgeModelMoveset();
  const guard: readonly [boolean, boolean] = options.guard ?? [false, false];
  const events: SimEvent[] = [];
  for (const idx of [0, 1] as const) stepFighter(next, idx, inputs[idx], catalog, guard[idx], events);
  checkBlast(next, events);
  next.events = [...next.events, ...events].slice(-MAX_EVENTS);
  next.frame += 1;
  return next;
}

/** Advance several frames with constant inputs. */
export function stepSimMany(state: SimState, frames: number, inputs: readonly [FgFrameInput, FgFrameInput], options: SimStepOptions = {}): SimState {
  let s = state;
  for (let i = 0; i < frames; i++) s = stepSim(s, inputs, options);
  return s;
}

/** Count events of a type for one actor (optionally after a frame). */
export function countEvents(state: SimState, type: SimEventType, actor?: 0 | 1, fromFrame = 0): number {
  return state.events.filter((e) => e.type === type && (actor === undefined || e.actor === actor) && e.frame >= fromFrame).length;
}
