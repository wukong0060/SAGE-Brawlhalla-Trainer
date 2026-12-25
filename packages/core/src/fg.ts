/**
 * Universal fighting-game training schemas (Track B0) and the numpad notation parser.
 * Pure data shapes + validators: no DOM, no network, no I/O. Versioned JSON formats
 * carry a `format` id (`forge.fg-*.v1`) and `version: 1`.
 */

export type FgFormatId =
  | 'forge.fg-move-record.v1'
  | 'forge.fg-frame-meter.v1'
  | 'forge.fg-trial.v1'
  | 'forge.fg-input-sequence.v1'
  | 'forge.fg-dummy-script.v1'
  | 'forge.fg-drill-pack.v1'
  | 'forge.fg-opponent-profile.v1';

/* ------------------------------------------------------------------ */
/* Numpad notation                                                     */
/* ------------------------------------------------------------------ */

export type NumpadConnector = '~' | '>';

/** One step of a notation string: direction digits (1–9, 9 = up-right … 1 = down-left) and an optional button. */
export interface NumpadStep {
  /** One digit per frame of held direction; 5 = neutral. */
  dirs: number[];
  /** Button token (P, K, LP, HP, LK, HK, L, H) or null when the step is movement only. */
  button: string | null;
  /** Connector to the next step: `~` link (press shortly after) or `>` chain (on hit/block). */
  connectorAfter: NumpadConnector | null;
}

export interface NumpadSequence {
  format: 'forge.fg-input-sequence.v1';
  version: 1;
  notation: string;
  steps: NumpadStep[];
}

export class NumpadParseError extends Error {
  readonly position: number;
  constructor(message: string, position: number) {
    super(`${message} at position ${position}`);
    this.name = 'NumpadParseError';
    this.position = position;
  }
}

/** Buttons accepted by the parser and the action each presses. */
export const NUMPAD_BUTTONS: Record<string, 'light' | 'heavy'> = {
  P: 'light',
  K: 'heavy',
  LP: 'light',
  HP: 'heavy',
  LK: 'light',
  HK: 'heavy',
  L: 'light',
  H: 'heavy',
};

const MAX_BUTTON_LEN = 2;

/** Per-frame simulator input produced from a notation sequence. */
export interface FgFrameInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  heavy: boolean;
  /** Dodge / spot-dodge button; notation has no token for it, so decoded frames leave it false. */
  dodge: boolean;
}

export function digitToDirection(digit: number): { left: boolean; right: boolean; up: boolean; down: boolean } {
  if (digit < 1 || digit > 9) return { left: false, right: false, up: false, down: false };
  const col = (digit - 1) % 3; // 0 left, 1 neutral, 2 right
  const row = Math.floor((digit - 1) / 3); // 0 down, 1 neutral, 2 up
  return { left: col === 0, right: col === 2, up: row === 2, down: row === 0 };
}

/** Parse a numpad notation string such as `236P`, `623HP`, `5LP~2MK>236K` or `66`. */
export function parseNumpad(input: string): NumpadSequence {
  const text = input.replace(/\s+/g, '');
  if (text.length === 0) throw new NumpadParseError('Empty notation', 0);
  const steps: NumpadStep[] = [];
  let i = 0;
  let pendingConnector: NumpadConnector | null = null;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === '~' || ch === '>') {
      if (steps.length === 0 || pendingConnector !== null) {
        throw new NumpadParseError(`Unexpected "${ch}"`, i);
      }
      steps[steps.length - 1]!.connectorAfter = ch;
      pendingConnector = ch;
      i++;
      continue;
    }
    const step: NumpadStep = { dirs: [], button: null, connectorAfter: null };
    const start = i;
    while (i < text.length && text[i]! >= '1' && text[i]! <= '9') {
      step.dirs.push(Number(text[i]));
      i++;
    }
    if (text[i] === '0') throw new NumpadParseError('Digit 0 is not a numpad direction', i);
    if (i < text.length && /[A-Z]/.test(text[i]!)) {
      const bStart = i;
      while (i < text.length && /[A-Z]/.test(text[i]!)) i++;
      const token = text.slice(bStart, i);
      if (token.length > MAX_BUTTON_LEN || !(token in NUMPAD_BUTTONS)) {
        throw new NumpadParseError(`Unknown button "${token}"`, bStart);
      }
      step.button = token;
    }
    if (step.dirs.length === 0 && step.button === null) {
      throw new NumpadParseError(`Unexpected character "${text[i] ?? ''}"`, i);
    }
    if (step.button !== null && step.dirs.length === 0) {
      // A button with no direction digit is neutral + button.
      step.dirs.push(5);
    }
    if (i === start) throw new NumpadParseError('No progress', i);
    steps.push(step);
    pendingConnector = null;
  }
  if (steps.length === 0) throw new NumpadParseError('Empty notation', 0);
  if (pendingConnector !== null) throw new NumpadParseError(`Trailing "${pendingConnector}"`, text.length - 1);
  return { format: 'forge.fg-input-sequence.v1', version: 1, notation: text, steps };
}

/** Render a parsed sequence back to notation. */
export function formatNumpad(seq: Pick<NumpadSequence, 'steps'>): string {
  return seq.steps
    .map((s, idx) => `${s.dirs.join('')}${s.button ?? ''}${idx < seq.steps.length - 1 ? (s.connectorAfter ?? '') : ''}`)
    .join('');
}

/**
 * Decode a notation sequence into per-frame inputs. Each direction digit holds for one
 * frame; a button is pressed on the frame of the last direction digit. Connectors do not
 * add frames — `~` and `>` are timing hints for the trial runner, which matches the
 * decoded frames as a run inside a window.
 */
export function sequenceToFrames(seq: Pick<NumpadSequence, 'steps'>): FgFrameInput[] {
  const frames: FgFrameInput[] = [];
  for (const step of seq.steps) {
    const action = step.button ? NUMPAD_BUTTONS[step.button] : undefined;
    for (let d = 0; d < step.dirs.length; d++) {
      const dir = digitToDirection(step.dirs[d]!);
      const last = d === step.dirs.length - 1;
      frames.push({
        left: dir.left,
        right: dir.right,
        up: dir.up,
        down: dir.down,
        light: last && action === 'light',
        heavy: last && action === 'heavy',
        dodge: false,
      });
    }
  }
  return frames;
}

/** Decode notation text straight to per-frame inputs. */
export function notationToFrames(notation: string): FgFrameInput[] {
  return sequenceToFrames(parseNumpad(notation));
}

/* ------------------------------------------------------------------ */
/* Shared validation helpers                                           */
/* ------------------------------------------------------------------ */

export interface FgValidation {
  ok: boolean;
  errors: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => isNum(v) && Number.isInteger(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

function checkHeader(v: unknown, format: FgFormatId, errors: string[]): v is Record<string, unknown> {
  if (!isObj(v)) {
    errors.push('value is not an object');
    return false;
  }
  if (v.format !== format) errors.push(`format must be "${format}"`);
  if (v.version !== 1) errors.push('version must be 1');
  return true;
}

/* ------------------------------------------------------------------ */
/* forge.fg-opponent-profile.v1                                        */
/* ------------------------------------------------------------------ */

export interface FgOpponentProfile {
  format: 'forge.fg-opponent-profile.v1';
  version: 1;
  id: string;
  label: string;
  /** What this profile is: a ghost of the player's own runs, a scripted sparring partner, or a real opponent's notes. */
  kind: 'scripted' | 'ghost' | 'notes';
  /** 0–1 weights for the scripted sparring partner. */
  tendencies: {
    approach: number;
    retreat: number;
    jump: number;
    attack: number;
    dodge: number;
  };
  /** Recorded per-frame inputs (a ghost), or an empty list. */
  recordedFrames: FgFrameInput[];
  provenance: string;
}

export function validateOpponentProfile(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!checkHeader(v, 'forge.fg-opponent-profile.v1', errors)) return { ok: false, errors };
  if (!isStr(v.id) || v.id.length === 0) errors.push('id must be a non-empty string');
  if (!isStr(v.label) || v.label.length === 0) errors.push('label must be a non-empty string');
  if (!['scripted', 'ghost', 'notes'].includes(v.kind as string)) errors.push('kind must be scripted, ghost or notes');
  const t = v.tendencies;
  if (!isObj(t)) errors.push('tendencies must be an object');
  else {
    for (const key of ['approach', 'retreat', 'jump', 'attack', 'dodge']) {
      const n = t[key];
      if (!isNum(n) || n < 0 || n > 1) errors.push(`tendencies.${key} must be a number in [0, 1]`);
    }
  }
  if (!Array.isArray(v.recordedFrames)) errors.push('recordedFrames must be an array');
  if (!isStr(v.provenance)) errors.push('provenance must be a string');
  return { ok: errors.length === 0, errors };
}

/* ------------------------------------------------------------------ */
/* forge.fg-dummy-script.v1                                            */
/* ------------------------------------------------------------------ */

export type FgGuardBehaviour = 'stand' | 'block-all' | 'block-after-first-hit' | 'random-guard';

export interface FgDummyScript {
  format: 'forge.fg-dummy-script.v1';
  version: 1;
  id: string;
  label: string;
  guard: FgGuardBehaviour;
  /** 0–1 guard probability used by `random-guard`. */
  randomGuardChance: number;
  /** Optional multi-slot recording: per-frame inputs the dummy replays, slot 0 is the default. */
  recordedSlots: FgFrameInput[][];
  /** When true the dummy uses the recorded slot instead of reacting. */
  playback: boolean;
}

export function validateDummyScript(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!checkHeader(v, 'forge.fg-dummy-script.v1', errors)) return { ok: false, errors };
  if (!isStr(v.id) || v.id.length === 0) errors.push('id must be a non-empty string');
  if (!isStr(v.label) || v.label.length === 0) errors.push('label must be a non-empty string');
  if (!['stand', 'block-all', 'block-after-first-hit', 'random-guard'].includes(v.guard as string)) {
    errors.push('guard must be stand, block-all, block-after-first-hit or random-guard');
  }
  if (!isNum(v.randomGuardChance) || v.randomGuardChance < 0 || v.randomGuardChance > 1) {
    errors.push('randomGuardChance must be a number in [0, 1]');
  }
  if (!Array.isArray(v.recordedSlots)) errors.push('recordedSlots must be an array of frame-input arrays');
  if (!isBool(v.playback)) errors.push('playback must be a boolean');
  return { ok: errors.length === 0, errors };
}

/* ------------------------------------------------------------------ */
/* forge.fg-trial.v1 and forge.fg-drill-pack.v1                        */
/* ------------------------------------------------------------------ */

export type FgTrialCondition = 'hit' | 'no-whiff' | 'any';

export interface FgTrial {
  format: 'forge.fg-trial.v1';
  version: 1;
  id: string;
  title: string;
  /** One line saying what the trial practises — a training task, not a combo claim about the real game. */
  goal: string;
  notation: string;
  /** Frame window in which the whole sequence must be entered after the trial starts. */
  windowFrames: number;
  condition: FgTrialCondition;
}

export function validateTrial(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!checkHeader(v, 'forge.fg-trial.v1', errors)) return { ok: false, errors };
  if (!isStr(v.id) || v.id.length === 0) errors.push('id must be a non-empty string');
  if (!isStr(v.title) || v.title.length === 0) errors.push('title must be a non-empty string');
  if (!isStr(v.goal) || v.goal.length === 0) errors.push('goal must be a non-empty string');
  if (!isStr(v.notation) || v.notation.length === 0) errors.push('notation must be a non-empty string');
  else {
    try {
      parseNumpad(v.notation);
    } catch (e) {
      errors.push(`notation: ${(e as Error).message}`);
    }
  }
  if (!isInt(v.windowFrames) || v.windowFrames < 1) errors.push('windowFrames must be a positive integer');
  if (!['hit', 'no-whiff', 'any'].includes(v.condition as string)) errors.push('condition must be hit, no-whiff or any');
  return { ok: errors.length === 0, errors };
}

export interface FgDrillPack {
  format: 'forge.fg-drill-pack.v1';
  version: 1;
  id: string;
  title: string;
  kind: 'punish' | 'whiff-punish' | 'anti-air' | 'block-string' | 'hit-confirm' | 'reversal-timing';
  trials: FgTrial[];
}

export function validateDrillPack(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!checkHeader(v, 'forge.fg-drill-pack.v1', errors)) return { ok: false, errors };
  if (!isStr(v.id) || v.id.length === 0) errors.push('id must be a non-empty string');
  if (!isStr(v.title) || v.title.length === 0) errors.push('title must be a non-empty string');
  if (!['punish', 'whiff-punish', 'anti-air', 'block-string', 'hit-confirm', 'reversal-timing'].includes(v.kind as string)) {
    errors.push('kind is not a known drill-pack kind');
  }
  if (!Array.isArray(v.trials) || v.trials.length === 0) errors.push('trials must be a non-empty array');
  else v.trials.forEach((t, i) => {
    const r = validateTrial(t);
    for (const e of r.errors) errors.push(`trials[${i}]: ${e}`);
  });
  return { ok: errors.length === 0, errors };
}

/* ------------------------------------------------------------------ */
/* forge.fg-frame-meter.v1                                             */
/* ------------------------------------------------------------------ */

export interface FgFrameMeterRow {
  label: string;
  startup: number;
  active: number;
  recovery: number;
  advantageOnHit: number | null;
  advantageOnBlock: number | null;
}

export interface FgFrameMeter {
  format: 'forge.fg-frame-meter.v1';
  version: 1;
  rows: FgFrameMeterRow[];
  /** true when any value came from a measured record; false for model rows. */
  measured: boolean;
}

export function validateFrameMeter(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!checkHeader(v, 'forge.fg-frame-meter.v1', errors)) return { ok: false, errors };
  if (!isBool(v.measured)) errors.push('measured must be a boolean');
  if (!Array.isArray(v.rows)) errors.push('rows must be an array');
  else v.rows.forEach((row, i) => {
    if (!isObj(row)) {
      errors.push(`rows[${i}] must be an object`);
      return;
    }
    if (!isStr(row.label)) errors.push(`rows[${i}].label must be a string`);
    for (const key of ['startup', 'active', 'recovery']) if (!isInt(row[key]) || (row[key] as number) < 0) errors.push(`rows[${i}].${key} must be a non-negative integer`);
    for (const key of ['advantageOnHit', 'advantageOnBlock']) if (!(row[key] === null || isInt(row[key]))) errors.push(`rows[${i}].${key} must be an integer or null`);
  });
  return { ok: errors.length === 0, errors };
}

/** Advantage on hit / on block from a move record; null when the window is unmeasured. */
export function advantageOnHit(startup: number, active: number, recovery: number): number {
  return active - startup - recovery;
}
