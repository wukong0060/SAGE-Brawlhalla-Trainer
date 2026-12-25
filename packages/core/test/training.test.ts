import { describe, expect, it } from 'vitest';
import {
  DUMMY_GUARD_LABELS,
  MAX_DUMMY_SLOTS,
  POSITION_PRESETS,
  createLabConfig,
  createLabState,
  dummyDecision,
  evaluateTrial,
  findSequence,
  framesMatchAt,
  ghostInput,
  ghostProfileFromRecording,
  labIdle,
  labStep,
  labStepVsGhost,
  labStepVsProfile,
  notationToFrames,
  replaceDummySlot,
  restoreSnapshot,
  runTrial,
  scriptedOpponentInput,
  scriptedProfile,
  stepRng,
  takeSnapshot,
  validateSnapshot,
  type FgFrameInput,
  type FgTrial,
  type SimEvent,
} from '../src/index';
import { neutralInput } from '../src/sim';

const NO = neutralInput();
const inp = (over: Partial<FgFrameInput> = {}): FgFrameInput => ({ ...NO, ...over });

const trial = (over: Partial<FgTrial> = {}): FgTrial => ({
  format: 'forge.fg-trial.v1',
  version: 1,
  id: 'trial-1',
  title: 'Light in close range',
  goal: 'Press light on the dummy from close range.',
  notation: '5LP',
  windowFrames: 20,
  condition: 'hit',
  ...over,
});

describe('dummy scripts and slots', () => {
  it('labels every guard behaviour', () => {
    expect(Object.keys(DUMMY_GUARD_LABELS)).toEqual(['stand', 'block-all', 'block-after-first-hit', 'random-guard']);
  });

  it('replaces a recording slot without mutating the script and bounds the slot index', () => {
    const script = createLabConfig().dummy;
    const frames = [inp({ right: true }), inp({ right: true }), inp({ left: true }), NO];
    const next = replaceDummySlot(script, 2, frames);
    expect(next.recordedSlots).toHaveLength(3);
    expect(next.recordedSlots[0]).toEqual([]);
    expect(next.recordedSlots[2]).toEqual(frames);
    expect(script.recordedSlots).toHaveLength(0);
    expect(() => replaceDummySlot(script, MAX_DUMMY_SLOTS, frames)).toThrow(/slot index/);
    expect(() => replaceDummySlot(script, -1, frames)).toThrow(/slot index/);
    expect(() => replaceDummySlot(script, 0.5, frames)).toThrow(/slot index/);
  });

  it('plays back the selected slot on a loop when playback is on', () => {
    const frames = [inp({ left: true }), inp({ right: true }), NO];
    const config = createLabConfig({ dummy: { guard: 'block-all', playback: true, recordedSlots: [frames, [inp({ light: true }), NO]] }, slot: 1 });
    let lab = createLabState(config);
    const first = dummyDecision(lab.sim, config, lab.rng);
    expect(first.input).toEqual(inp({ light: true }));
    expect(first.guard).toBe(false);
    lab = labStep(lab, config, NO);
    const second = dummyDecision(lab.sim, config, lab.rng);
    expect(second.input).toEqual(NO);
  });

  it('drives block-after-first-hit from whether the dummy has taken damage', () => {
    const config = createLabConfig({ dummy: { guard: 'block-after-first-hit' }, preset: 'close' });
    const lab = createLabState(config);
    expect(dummyDecision(lab.sim, config, lab.rng).guard).toBe(false);
    lab.sim.fighters[1].damage = 4;
    expect(dummyDecision(lab.sim, config, lab.rng).guard).toBe(true);
  });

  it('rolls random guard deterministically from the seeded rng', () => {
    const always = createLabConfig({ dummy: { guard: 'random-guard', randomGuardChance: 1 }, seed: 7 });
    const never = createLabConfig({ dummy: { guard: 'random-guard', randomGuardChance: 0 }, seed: 7 });
    const lab = createLabState(always);
    expect(dummyDecision(lab.sim, always, 7).guard).toBe(true);
    expect(dummyDecision(lab.sim, never, 7).guard).toBe(false);
    const a = dummyDecision(lab.sim, always, 12345);
    const b = dummyDecision(lab.sim, always, 12345);
    expect(a).toEqual(b);
    expect(a.rng).not.toBe(12345);
  });

  it('produces rng values in [0, 1) and repeats for the same seed', () => {
    let seed = 42;
    for (let i = 0; i < 50; i++) {
      const r = stepRng(seed);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(1);
      expect(Number.isInteger(r.seed)).toBe(true);
      seed = r.seed;
    }
    expect(stepRng(42)).toEqual(stepRng(42));
  });
});

describe('lab session, snapshots and position presets', () => {
  it('offers neutral, close and platform presets', () => {
    expect(POSITION_PRESETS.close.player.x).toBe(-36);
    const config = createLabConfig({ preset: 'platform' });
    expect(config.playerStart).toEqual({ x: -170, y: 140 });
    expect(config.dummyStart).toEqual({ x: 170, y: 140 });
    expect(createLabConfig().dummy.guard).toBe('stand');
  });

  it('steps one frame at a time and records the player input history', () => {
    const config = createLabConfig();
    let lab = createLabState(config);
    lab = labStep(lab, config, inp({ right: true }));
    lab = labStep(lab, config, NO);
    expect(lab.sim.frame).toBe(2);
    expect(lab.history).toEqual([inp({ right: true }), NO]);
    const idle = labIdle(lab, config, 10);
    expect(idle.sim.frame).toBe(12);
    expect(idle.history).toHaveLength(12);
  });

  it('round-trips a save state through JSON and restores exactly', () => {
    const config = createLabConfig({ preset: 'close' });
    let lab = createLabState(config);
    lab = labStep(lab, config, inp({ right: true }));
    lab = labStep(lab, config, inp({ light: true }));
    lab = labIdle(lab, config, 12);
    const snap = takeSnapshot(lab, config, 'after first hit');
    expect(validateSnapshot(snap)).toEqual({ ok: true, errors: [] });
    const json = JSON.stringify(snap);
    let continued = lab;
    for (let f = 0; f < 30; f++) continued = labStep(continued, config, inp({ left: f % 3 === 0 }));
    expect(continued.sim).not.toEqual(snap.sim);
    const restored = restoreSnapshot(JSON.parse(json) as typeof snap);
    expect(restored.lab.sim).toEqual(snap.sim);
    expect(restored.lab.history).toEqual(snap.history);
    expect(restored.lab.rng).toBe(snap.rng);
    expect(restored.config.dummy).toEqual(config.dummy);
    const afterA = labStep(continuingFrom(restored.lab, restored.config), restored.config, inp({ left: true }));
    const afterB = labStep(continuingFrom(restored.lab, restored.config), restored.config, inp({ left: true }));
    expect(afterA.sim).toEqual(afterB.sim);
  });

  it('rejects malformed snapshots', () => {
    expect(validateSnapshot(null).ok).toBe(false);
    expect(validateSnapshot({ format: 'other', version: 1 }).ok).toBe(false);
    const snap = takeSnapshot(createLabState(createLabConfig()), createLabConfig(), 'x') as unknown as Record<string, unknown>;
    expect(validateSnapshot({ ...snap, rng: 1.5 }).errors).toContain('rng must be an integer');
    expect(validateSnapshot({ ...snap, sim: { frame: 0, fighters: [] } }).ok).toBe(false);
    expect(() => restoreSnapshot({ ...snap, format: 'nope' } as never)).toThrow(/invalid snapshot/);
  });
});

function continuingFrom(lab: ReturnType<typeof createLabState>, config: ReturnType<typeof createLabConfig>) {
  return labStep(lab, config, NO);
}

describe('trial runner', () => {
  it('matches notation frames inside the history window', () => {
    const expected = notationToFrames('236P');
    const history = [NO, NO, ...expected, NO];
    expect(framesMatchAt(history, 2, expected)).toBe(true);
    expect(framesMatchAt(history, 0, expected)).toBe(false);
    expect(findSequence(history, expected, 10)).toBe(2);
    expect(findSequence(history, expected, 3)).toBeNull();
    expect(findSequence([NO, ...expected], expected, 10)).toBe(1);
  });

  it('passes an any-condition trial when the notation is entered in the window', () => {
    const history = [NO, NO, ...notationToFrames('236P')];
    const result = evaluateTrial(history, [], trial({ notation: '236P', condition: 'any' }));
    expect(result.passed).toBe(true);
    expect(result.startFrame).toBe(2);
    expect(result.checkedFrames).toBe(5);
  });

  it('fails when the window is too short or the sequence is wrong', () => {
    const history = [NO, NO, ...notationToFrames('5LP')];
    expect(evaluateTrial(history, [], trial({ windowFrames: 2, condition: 'any' })).passed).toBe(false);
    const wrong = [NO, inp({ right: true })];
    const result = evaluateTrial(wrong, [], trial({ condition: 'any' }));
    expect(result.passed).toBe(false);
    expect(result.startFrame).toBeNull();
    expect(result.reason).toContain('not entered');
  });

  it('checks hit and no-whiff conditions against the event list', () => {
    const history = notationToFrames('5LP');
    const hit: SimEvent = { frame: 4, type: 'hit', actor: 0, moveId: 'trainee-ground-light', damage: 6 };
    const gotHit: SimEvent = { frame: 6, type: 'hit', actor: 1, moveId: 'trainee-ground-light', damage: 6 };
    expect(evaluateTrial(history, [hit], trial({ condition: 'hit' })).passed).toBe(true);
    expect(evaluateTrial(history, [], trial({ condition: 'hit' })).passed).toBe(false);
    expect(evaluateTrial(history, [hit], trial({ condition: 'no-whiff' })).passed).toBe(true);
    expect(evaluateTrial(history, [hit, gotHit], trial({ condition: 'no-whiff' })).passed).toBe(false);
    const late = { ...hit, frame: 25 };
    expect(evaluateTrial(history, [late], trial({ condition: 'hit' })).passed).toBe(false);
  });

  it('runs a trial automatically: close range hits, neutral range whiffs', () => {
    const hitRun = runTrial(trial(), { preset: 'close' });
    expect(hitRun.passed).toBe(true);
    expect(hitRun.hit).toBe(true);
    const farRun = runTrial(trial(), { preset: 'neutral' });
    expect(farRun.passed).toBe(false);
    expect(farRun.reason).toContain('no hit');
    expect(runTrial(trial({ condition: 'any' }), { preset: 'neutral' }).passed).toBe(true);
    expect(runTrial(trial({ condition: 'no-whiff' }), { preset: 'neutral' }).passed).toBe(true);
  });

  it('fails a hit-condition trial against a blocking dummy', () => {
    const blocked = runTrial(trial(), { preset: 'close', dummy: { guard: 'block-all' } });
    expect(blocked.passed).toBe(false);
    expect(blocked.hit).toBe(false);
    const random = runTrial(trial(), { preset: 'close', dummy: { guard: 'random-guard', randomGuardChance: 1 } });
    expect(random.passed).toBe(false);
    const randomZero = runTrial(trial(), { preset: 'close', dummy: { guard: 'random-guard', randomGuardChance: 0 } });
    expect(randomZero.passed).toBe(true);
  });

  it('throws on an invalid trial', () => {
    expect(() => runTrial(trial({ notation: '99Q' }))).toThrow(/invalid trial/);
    expect(() => runTrial(trial({ windowFrames: 0 }))).toThrow(/invalid trial/);
  });
});

describe('ghosts and scripted sparring partners', () => {
  it('loops a ghost recording and builds a valid ghost profile', () => {
    const frames = [inp({ right: true }), inp({ left: true }), NO];
    const ghost = ghostProfileFromRecording('ghost-1', 'My run', frames, 'own recording');
    expect(ghost.kind).toBe('ghost');
    expect(ghost.recordedFrames).toEqual(frames);
    expect(ghostInput(ghost, 0)).toEqual(frames[0]);
    expect(ghostInput(ghost, 4)).toEqual(frames[1]);
    expect(ghostInput(ghost, -1)).toEqual(frames[2]);
    expect(ghostInput({ recordedFrames: [] }, 3)).toEqual(NO);
    expect(() => ghostProfileFromRecording('', '', [], '')).toThrow(/invalid ghost profile/);
  });

  it('replays the ghost input in the lab deterministically', () => {
    const config = createLabConfig();
    const ghost = ghostProfileFromRecording('g', 'g', [inp({ right: true }), inp({ right: true }), NO], 'own recording');
    let a = createLabState(config);
    let b = createLabState(config);
    for (let f = 0; f < 9; f++) {
      a = labStepVsGhost(a, config, ghost, NO);
      b = labStepVsGhost(b, config, ghost, NO);
    }
    expect(a.sim).toEqual(b.sim);
    expect(a.sim.fighters[1].x).toBeGreaterThan(80);
  });

  it('picks scripted actions from the tendency weights', () => {
    const profile = scriptedProfile('p1', 'Presses forward', { approach: 1, retreat: 0, jump: 0, attack: 0, dodge: 0 }, 'authored for Forge');
    expect(profile.kind).toBe('scripted');
    const sim = createLabState(createLabConfig()).sim;
    const step = scriptedOpponentInput(profile, sim, 99);
    expect(step.input).toEqual(inp({ left: true }));
    expect(scriptedOpponentInput(profile, sim, 99)).toEqual(step);

    const zero = scriptedProfile('p0', 'Still', { approach: 0, retreat: 0, jump: 0, attack: 0, dodge: 0 }, 'authored for Forge');
    expect(scriptedOpponentInput(zero, sim, 99).input).toEqual(NO);

    const closeSim = createLabState(createLabConfig({ preset: 'close' })).sim;
    const attacker = scriptedProfile('pa', 'Attacks in range', { approach: 0, retreat: 0, jump: 0, attack: 1, dodge: 0 }, 'authored for Forge');
    expect(scriptedOpponentInput(attacker, closeSim, 5).input).toEqual(inp({ light: true }));
    expect(scriptedOpponentInput(attacker, sim, 5).input).toEqual(inp({ left: true }));
    expect(() => scriptedProfile('', '', { approach: 0, retreat: 0, jump: 0, attack: 0, dodge: 0 }, '')).toThrow(/invalid opponent profile/);
  });

  it('drives the lab with a scripted partner deterministically', () => {
    const config = createLabConfig();
    const profile = scriptedProfile('p2', 'Mixed', { approach: 0.4, retreat: 0.1, jump: 0.2, attack: 0.2, dodge: 0.1 }, 'authored for Forge');
    let a = createLabState(config);
    let b = createLabState(config);
    for (let f = 0; f < 60; f++) {
      a = labStepVsProfile(a, config, profile, NO);
      b = labStepVsProfile(b, config, profile, NO);
    }
    expect(a.sim).toEqual(b.sim);
    expect(a.rng).not.toBe(config.seed);
  });
});
