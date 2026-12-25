import { describe, expect, it } from 'vitest';
import {
  DASH_FRAMES,
  DASH_SPEED,
  RUN_SPEED,
  cloneSimState,
  countEvents,
  createSimState,
  hurtboxOf,
  neutralInput,
  stepSim,
  stepSimMany,
  worldHitbox,
  type FgFrameInput,
  type SimState,
} from '../src/index';

const inp = (over: Partial<FgFrameInput> = {}): FgFrameInput => ({ ...neutralInput(), ...over });
const NO = neutralInput();
const CLOSE: [{ x: number; y: number }, { x: number; y: number }] = [{ x: -36, y: 0 }, { x: 36, y: 0 }];

function closeState(stocks = 3, extra: Partial<SimState['fighters'][0]> = {}): SimState {
  const s = createSimState({ stocks, positions: CLOSE });
  Object.assign(s.fighters[0], extra);
  return s;
}

describe('forge simulator core', () => {
  it('leaves two idle fighters still over neutral frames', () => {
    const s = stepSimMany(createSimState(), 120, [NO, NO]);
    expect(s.frame).toBe(120);
    expect(s.fighters[0].x).toBe(-80);
    expect(s.fighters[1].x).toBe(80);
    expect(s.fighters.every((f) => f.onGround && f.action === 'idle' && f.damage === 0)).toBe(true);
    expect(s.events).toEqual([]);
    expect(s.over).toBe(false);
  });

  it('is pure and deterministic for the same inputs', () => {
    const script = (f: number): FgFrameInput => {
      if (f < 20) return inp({ right: f % 2 === 0 });
      if (f < 40) return inp({ light: f % 15 === 0 });
      if (f < 60) return inp({ up: f === 45 });
      return NO;
    };
    const start = createSimState({ positions: CLOSE });
    const a = createSimState({ positions: CLOSE });
    const b = createSimState({ positions: CLOSE });
    let sa = a;
    let sb = b;
    for (let f = 0; f < 120; f++) {
      sa = stepSim(sa, [script(f), NO]);
      sb = stepSim(sb, [script(f), NO]);
    }
    expect(sa).toEqual(sb);
    expect(sa.frame).toBe(120);
    expect(JSON.stringify(sa)).not.toBe(JSON.stringify(start));
    expect(start.frame).toBe(0);
    expect(start.fighters[0].x).toBe(-36);
  });

  it('walks at run speed and turns to face the direction moved', () => {
    let s = createSimState();
    for (let f = 0; f < 10; f++) s = stepSim(s, [inp({ right: true }), NO]);
    expect(s.fighters[0].x).toBeCloseTo(-80 + RUN_SPEED * 10, 5);
    expect(s.fighters[0].facing).toBe(1);
    expect(s.fighters[0].action).toBe('run');
    for (let f = 0; f < 5; f++) s = stepSim(s, [inp({ left: true }), NO]);
    expect(s.fighters[0].facing).toBe(-1);
    expect(s.fighters[0].action).toBe('run');
  });

  it('jumps, double-jumps once and lands back on the stage', () => {
    let s = createSimState();
    s = stepSim(s, [inp({ up: true }), NO]);
    expect(s.fighters[0].onGround).toBe(false);
    expect(s.fighters[0].vy).toBeGreaterThan(0);
    s = stepSim(s, [NO, NO]);
    s = stepSim(s, [inp({ up: true }), NO]);
    s = stepSim(s, [NO, NO]);
    s = stepSim(s, [inp({ up: true }), NO]);
    expect(countEvents(s, 'jump', 0)).toBe(2);
    expect(s.fighters[0].jumpsLeft).toBe(0);
    let landed = false;
    for (let f = 0; f < 120 && !landed; f++) {
      s = stepSim(s, [NO, NO]);
      landed = s.fighters[0].onGround;
    }
    expect(landed).toBe(true);
    expect(s.fighters[0].y).toBe(0);
    expect(s.fighters[0].action).toBe('idle');
    expect(s.fighters[0].jumpsLeft).toBe(1);
    expect(countEvents(s, 'land', 0)).toBe(1);
  });

  it('dashes on a double tap and ends the dash after its fixed length', () => {
    let s = createSimState();
    s = stepSim(s, [inp({ right: true }), NO]);
    s = stepSim(s, [NO, NO]);
    s = stepSim(s, [inp({ right: true }), NO]);
    expect(s.fighters[0].action).toBe('dash');
    expect(countEvents(s, 'dash', 0)).toBe(1);
    const xAtDashStart = s.fighters[0].x;
    for (let f = 0; f < DASH_FRAMES - 1; f++) s = stepSim(s, [NO, NO]);
    expect(s.fighters[0].x).toBeCloseTo(xAtDashStart + DASH_SPEED * (DASH_FRAMES - 1), 5);
    expect(s.fighters[0].action).toBe('idle');
    s = stepSim(s, [inp({ right: true }), NO]);
    s = stepSim(s, [NO, NO]);
    s = stepSim(s, [inp({ right: true }), NO]);
    expect(countEvents(s, 'dash', 0)).toBe(2);
  });

  it('runs a whiffed light through startup, active and recovery and returns to idle', () => {
    let s = createSimState();
    s = stepSim(s, [inp({ light: true }), NO]);
    expect(s.fighters[0].action).toBe('attack');
    expect(s.fighters[0].moveId).toBe('trainee-ground-light');
    expect(countEvents(s, 'attack-start', 0)).toBe(1);
    for (let f = 0; f < 30; f++) s = stepSim(s, [NO, NO]);
    expect(s.fighters[0].action).toBe('idle');
    expect(s.fighters[0].moveId).toBeNull();
    expect(countEvents(s, 'hit', 0)).toBe(0);
  });

  it('lands one hit on the active frame, applies damage and hitstun, and never double-hits', () => {
    let s = closeState();
    s = stepSim(s, [inp({ light: true }), NO]);
    for (let f = 0; f < 3; f++) s = stepSim(s, [NO, NO]);
    expect(countEvents(s, 'hit', 0)).toBe(0);
    s = stepSim(s, [NO, NO]);
    expect(s.events.filter((e) => e.type === 'hit')).toHaveLength(1);
    expect(s.events.find((e) => e.type === 'hit')).toMatchObject({ frame: 4, actor: 0, moveId: 'trainee-ground-light', damage: 6 });
    expect(s.fighters[1].damage).toBe(6);
    expect(s.fighters[1].action).toBe('hitstun');
    expect(s.fighters[1].vx).toBeGreaterThan(0);
    expect(s.fighters[0].hitstop).toBe(3);
    for (let f = 0; f < 40; f++) s = stepSim(s, [NO, NO]);
    expect(countEvents(s, 'hit', 0)).toBe(1);
    expect(s.fighters[1].damage).toBe(6);
    expect(s.fighters[0].action).toBe('idle');
  });

  it('scales knockback with the defender damage percent', () => {
    const run = (damage: number): number => {
      let s = closeState(3, {});
      s.fighters[1].damage = damage;
      s = stepSim(s, [inp({ heavy: true }), NO]);
      for (let f = 0; f < 20; f++) s = stepSim(s, [NO, NO]);
      const hit = s.events.find((e) => e.type === 'hit' && e.moveId === 'trainee-ground-heavy');
      expect(hit).toBeDefined();
      return s.fighters[1].damage;
    };
    const low = run(0);
    const high = run(100);
    expect(low).toBe(12);
    expect(high).toBe(112);
    let s1 = closeState();
    s1 = stepSim(s1, [inp({ heavy: true }), NO]);
    for (let f = 0; f < 10; f++) s1 = stepSim(s1, [NO, NO]);
    let s2 = closeState();
    s2.fighters[1].damage = 100;
    s2 = stepSim(s2, [inp({ heavy: true }), NO]);
    for (let f = 0; f < 10; f++) s2 = stepSim(s2, [NO, NO]);
    const h1 = s1.events.find((e) => e.type === 'hit' && e.moveId === 'trainee-ground-heavy')!;
    const h2 = s2.events.find((e) => e.type === 'hit' && e.moveId === 'trainee-ground-heavy')!;
    expect(h1.frame).toBe(h2.frame);
    expect(s2.fighters[1].hitstun).toBeGreaterThan(0);
  });

  it('lets a guarding dummy block the hit without damage or hitstun', () => {
    let s = closeState();
    const guard: [boolean, boolean] = [false, true];
    s = stepSim(s, [inp({ light: true }), NO], { guard });
    for (let f = 0; f < 10; f++) s = stepSim(s, [NO, NO], { guard });
    expect(countEvents(s, 'block', 0)).toBe(1);
    expect(countEvents(s, 'hit', 0)).toBe(0);
    expect(s.fighters[1].damage).toBe(0);
    expect(s.fighters[1].action).not.toBe('hitstun');
  });

  it('does not hit an invulnerable defender', () => {
    let s = closeState();
    s.fighters[1].invulnerable = 60;
    s = stepSim(s, [inp({ light: true }), NO]);
    for (let f = 0; f < 20; f++) s = stepSim(s, [NO, NO]);
    expect(countEvents(s, 'hit', 0)).toBe(0);
    expect(s.fighters[1].damage).toBe(0);
  });

  it('dodges with invulnerability frames and slides with a held direction', () => {
    let s = createSimState();
    s = stepSim(s, [inp({ dodge: true, right: true }), NO]);
    expect(s.fighters[0].action).toBe('dodge');
    expect(s.fighters[0].invulnerable).toBe(12);
    expect(countEvents(s, 'dodge', 0)).toBe(1);
    const x0 = s.fighters[0].x;
    for (let f = 0; f < 12; f++) s = stepSim(s, [NO, NO]);
    expect(s.fighters[0].action).toBe('idle');
    expect(s.fighters[0].x).toBeGreaterThan(x0 + 40);
    s = stepSim(s, [inp({ dodge: true }), NO]);
    expect(s.fighters[0].action).toBe('idle');
  });

  it('lands on a side platform only when falling onto it', () => {
    let s = createSimState();
    Object.assign(s.fighters[0], { x: 170, y: 200, onGround: false, action: 'air', vy: 0 });
    let landed = false;
    for (let f = 0; f < 60 && !landed; f++) {
      s = stepSim(s, [NO, NO]);
      landed = s.fighters[0].onGround;
    }
    expect(landed).toBe(true);
    expect(s.fighters[0].y).toBe(140);
    expect(countEvents(s, 'land', 0)).toBe(1);
  });

  it('takes a stock at the blast zone and respawns with invulnerability', () => {
    let s = createSimState({ stocks: 2 });
    s.fighters[1].x = 641;
    s = stepSim(s, [NO, NO]);
    expect(countEvents(s, 'ko', 1)).toBe(1);
    expect(s.fighters[1].stocks).toBe(1);
    expect(s.fighters[1].x).toBe(80);
    expect(s.fighters[1].y).toBe(260);
    expect(s.fighters[1].invulnerable).toBe(90);
    expect(s.over).toBe(false);
    expect(countEvents(s, 'respawn', 1)).toBe(1);
  });

  it('ends the match when the last stock is lost', () => {
    let s = createSimState({ stocks: 1 });
    s.fighters[1].y = -470;
    s = stepSim(s, [NO, NO]);
    expect(s.over).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.fighters[1].stocks).toBe(0);
    const after = stepSim(s, [inp({ light: true }), NO]);
    expect(after.frame).toBe(s.frame);
  });

  it('places hitboxes in front of the fighter and mirrors them with facing', () => {
    const f = createSimState().fighters[0];
    const box = { offsetX: 22, offsetY: 20, width: 46, height: 28 };
    f.x = 10;
    f.y = 5;
    f.facing = 1;
    expect(worldHitbox(f, box)).toEqual({ x: 32, y: 25, w: 46, h: 28 });
    f.facing = -1;
    expect(worldHitbox(f, box)).toEqual({ x: -58, y: 25, w: 46, h: 28 });
    expect(hurtboxOf(f)).toEqual({ x: -8, y: 5, w: 36, h: 56 });
  });

  it('clones state without aliasing', () => {
    const s = createSimState();
    const c = cloneSimState(s);
    c.fighters[0].x = 999;
    expect(s.fighters[0].x).toBe(-80);
  });
});
