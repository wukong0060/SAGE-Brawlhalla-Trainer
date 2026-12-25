import { describe, expect, it } from 'vitest';
import {
  NumpadParseError,
  NUMPAD_BUTTONS,
  advantageOnHit,
  digitToDirection,
  formatNumpad,
  notationToFrames,
  parseNumpad,
  sequenceToFrames,
  validateDrillPack,
  validateDummyScript,
  validateFrameMeter,
  validateOpponentProfile,
  validateTrial,
} from '../src/index';

const P = (over: Record<string, unknown> = {}) => ({
  format: 'forge.fg-trial.v1',
  version: 1,
  id: 't1',
  title: 'Quarter-circle light',
  goal: 'Enter the motion inside the window.',
  notation: '236P',
  windowFrames: 30,
  condition: 'any',
  ...over,
});

describe('numpad notation parser', () => {
  it('parses a quarter circle into one step with three direction frames and a button', () => {
    const seq = parseNumpad('236P');
    expect(seq.format).toBe('forge.fg-input-sequence.v1');
    expect(seq.version).toBe(1);
    expect(seq.steps).toHaveLength(1);
    expect(seq.steps[0]).toEqual({ dirs: [2, 3, 6], button: 'P', connectorAfter: null });
  });

  it('parses links and chains between steps', () => {
    const seq = parseNumpad('5LP~2K>236K');
    expect(seq.steps).toHaveLength(3);
    expect(seq.steps[0]).toEqual({ dirs: [5], button: 'LP', connectorAfter: '~' });
    expect(seq.steps[1]).toEqual({ dirs: [2], button: 'K', connectorAfter: '>' });
    expect(seq.steps[2]).toEqual({ dirs: [2, 3, 6], button: 'K', connectorAfter: null });
    expect(formatNumpad(seq)).toBe('5LP~2K>236K');
  });

  it('treats a bare button as neutral plus button and a digit run without a button as movement', () => {
    expect(parseNumpad('P').steps[0]).toEqual({ dirs: [5], button: 'P', connectorAfter: null });
    expect(parseNumpad('66').steps[0]).toEqual({ dirs: [6, 6], button: null, connectorAfter: null });
  });

  it('ignores whitespace and accepts every listed button', () => {
    expect(parseNumpad(' 623 HP ').steps[0]?.button).toBe('HP');
    for (const b of Object.keys(NUMPAD_BUTTONS)) expect(parseNumpad(`5${b}`).steps[0]?.button).toBe(b);
  });

  it('rejects malformed notations with a position', () => {
    const bad = ['', '0P', '236Q', '~5P', '5P~~5K', '5P>', 'hello', '5p'];
    for (const text of bad) {
      expect(() => parseNumpad(text)).toThrow(NumpadParseError);
    }
    try {
      parseNumpad('2360P');
      expect.unreachable();
    } catch (e) {
      expect((e as NumpadParseError).position).toBe(3);
    }
  });

  it('decodes digits to directions', () => {
    expect(digitToDirection(5)).toEqual({ left: false, right: false, up: false, down: false });
    expect(digitToDirection(6)).toEqual({ left: false, right: true, up: false, down: false });
    expect(digitToDirection(1)).toEqual({ left: true, right: false, up: false, down: true });
    expect(digitToDirection(9)).toEqual({ left: false, right: true, up: true, down: false });
    expect(digitToDirection(0)).toEqual({ left: false, right: false, up: false, down: false });
  });

  it('decodes notation to one input per direction frame, pressing the button on the last frame', () => {
    const frames = notationToFrames('236HP');
    expect(frames).toHaveLength(3);
    expect(frames[0]).toMatchObject({ right: false, down: true, heavy: false });
    expect(frames[1]).toMatchObject({ right: true, down: true, heavy: false });
    expect(frames[2]).toMatchObject({ right: true, heavy: true, light: false });
    const dash = notationToFrames('66');
    expect(dash).toHaveLength(2);
    expect(dash.every((f) => f.right && !f.light && !f.heavy)).toBe(true);
    const tap = sequenceToFrames(parseNumpad('5LP~2K'));
    expect(tap.map((f) => (f.light ? 'L' : f.heavy ? 'H' : '-'))).toEqual(['L', 'H']);
  });
});

describe('fg schema validators', () => {
  it('validates a trial and reports notation errors', () => {
    expect(validateTrial(P())).toEqual({ ok: true, errors: [] });
    const bad = validateTrial(P({ notation: '236Q', windowFrames: 0, condition: 'nope' }));
    expect(bad.ok).toBe(false);
    expect(bad.errors.some((e) => e.startsWith('notation:'))).toBe(true);
    expect(bad.errors).toContain('windowFrames must be a positive integer');
    expect(bad.errors).toContain('condition must be hit, no-whiff or any');
    expect(validateTrial(null).ok).toBe(false);
  });

  it('validates drill packs and their trials', () => {
    const pack = {
      format: 'forge.fg-drill-pack.v1',
      version: 1,
      id: 'pack-1',
      title: 'Punish starter',
      kind: 'punish',
      trials: [P()],
    };
    expect(validateDrillPack(pack)).toEqual({ ok: true, errors: [] });
    const bad = validateDrillPack({ ...pack, kind: 'freeform', trials: [P({ id: '' })] });
    expect(bad.ok).toBe(false);
    expect(bad.errors).toContain('kind is not a known drill-pack kind');
    expect(bad.errors).toContain('trials[0]: id must be a non-empty string');
    expect(validateDrillPack({ ...pack, trials: [] }).ok).toBe(false);
  });

  it('validates dummy scripts', () => {
    const script = {
      format: 'forge.fg-dummy-script.v1',
      version: 1,
      id: 'd1',
      label: 'Block all',
      guard: 'block-all',
      randomGuardChance: 0.5,
      recordedSlots: [],
      playback: false,
    };
    expect(validateDummyScript(script)).toEqual({ ok: true, errors: [] });
    const bad = validateDummyScript({ ...script, guard: 'sometimes', randomGuardChance: 2, playback: 'yes' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBe(3);
  });

  it('validates opponent profiles', () => {
    const profile = {
      format: 'forge.fg-opponent-profile.v1',
      version: 1,
      id: 'o1',
      label: 'Approacher',
      kind: 'scripted',
      tendencies: { approach: 0.8, retreat: 0.1, jump: 0.2, attack: 0.6, dodge: 0.1 },
      recordedFrames: [],
      provenance: 'authored for Forge',
    };
    expect(validateOpponentProfile(profile)).toEqual({ ok: true, errors: [] });
    expect(validateOpponentProfile({ ...profile, kind: 'bot' }).ok).toBe(false);
    expect(validateOpponentProfile({ ...profile, tendencies: { ...profile.tendencies, jump: 1.5 } }).errors).toEqual([
      'tendencies.jump must be a number in [0, 1]',
    ]);
  });

  it('validates frame meters and computes advantage from frame counts', () => {
    const meter = {
      format: 'forge.fg-frame-meter.v1',
      version: 1,
      measured: false,
      rows: [{ label: 'Ground light', startup: 4, active: 3, recovery: 8, advantageOnHit: null, advantageOnBlock: null }],
    };
    expect(validateFrameMeter(meter)).toEqual({ ok: true, errors: [] });
    expect(validateFrameMeter({ ...meter, rows: [{ label: 1, startup: -1, active: 1.5, recovery: 0, advantageOnHit: 'x', advantageOnBlock: null }] }).ok).toBe(false);
    expect(advantageOnHit(4, 3, 8)).toBe(-9);
  });
});
