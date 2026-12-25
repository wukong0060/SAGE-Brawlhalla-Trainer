/**
 * Mechanics database records (`forge.fg-move-record.v1`), Forge's clearly-labelled model
 * moveset for its own simulator, and the change queue used to replace model values with
 * Training-Mode-observed ones.
 *
 * Nothing here describes Brawlhalla. Every record is either `model` (placeholder values
 * chosen for Forge's own original training character) or `training-mode-observed` (entered
 * by the player with a written test procedure). Model values are never shown as game data.
 */

import { FgFrameMeter, FgValidation } from './fg';

export type MechanicsEvidence = 'model' | 'training-mode-observed';
export type MoveSlot = 'ground-light' | 'ground-heavy' | 'air-light' | 'air-heavy';
export type GuardType = 'high' | 'low' | 'mid' | 'unblockable';
export type JuggleState = 'none' | 'launch' | 'reel';

/** A hitbox rectangle in fighter-local space: x forward from the feet, y up from the feet. */
export interface FgHitbox {
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  knockbackX: number;
  knockbackY: number;
  hitstop: number;
}

export interface FgCancelWindow {
  /** Frame of the move (0 = first startup frame) at which the cancel opens. */
  from: number;
  to: number;
  /** What the cancel leads into: `jump`, `dash` or another move id. */
  into: string;
}

export interface FgMoveRecord {
  format: 'forge.fg-move-record.v1';
  version: 1;
  id: string;
  label: string;
  /** Forge's own original character id. Never a Brawlhalla legend id. */
  actor: string;
  slot: MoveSlot;
  startup: number;
  active: number;
  recovery: number;
  /** Filled only from a measured record; null while the window is unmeasured. */
  advantageOnHit: number | null;
  advantageOnBlock: number | null;
  hitstop: number;
  damage: number;
  chipDamage: number;
  /** Knockback growth: knockback is multiplied by 1 + victimDamage/100 * damageScaling. */
  damageScaling: number;
  guardType: GuardType;
  cancelWindows: FgCancelWindow[];
  invulnerabilityFrames: number;
  armorFrames: number;
  juggleState: JuggleState;
  counterFlag: boolean;
  punishCounterFlag: boolean;
  boxes: FgHitbox[];
  evidence: MechanicsEvidence;
  /** Required once evidence is `training-mode-observed`: how the player measured it. */
  testProcedure: string | null;
  provenance: string;
  patchScope: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => isNum(v) && Number.isInteger(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNonNegInt = (v: unknown): v is number => isInt(v) && v >= 0;

export function validateMechanicsRecord(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!isObj(v)) return { ok: false, errors: ['value is not an object'] };
  if (v.format !== 'forge.fg-move-record.v1') errors.push('format must be "forge.fg-move-record.v1"');
  if (v.version !== 1) errors.push('version must be 1');
  if (!isStr(v.id) || v.id.length === 0) errors.push('id must be a non-empty string');
  if (!isStr(v.label) || v.label.length === 0) errors.push('label must be a non-empty string');
  if (!isStr(v.actor) || v.actor.length === 0) errors.push('actor must be a non-empty string');
  if (!['ground-light', 'ground-heavy', 'air-light', 'air-heavy'].includes(v.slot as string)) errors.push('slot is not a known move slot');
  for (const key of ['startup', 'active', 'recovery', 'hitstop', 'invulnerabilityFrames', 'armorFrames']) {
    if (!isNonNegInt(v[key])) errors.push(`${key} must be a non-negative integer`);
  }
  if (isNonNegInt(v.startup) && isNonNegInt(v.active) && isNonNegInt(v.recovery) && v.startup + v.active + v.recovery < 1) {
    errors.push('startup + active + recovery must be at least 1');
  }
  for (const key of ['advantageOnHit', 'advantageOnBlock']) {
    if (!(v[key] === null || isInt(v[key]))) errors.push(`${key} must be an integer or null`);
  }
  if (!isNum(v.damage) || v.damage < 0) errors.push('damage must be a non-negative number');
  if (!isNum(v.chipDamage) || v.chipDamage < 0) errors.push('chipDamage must be a non-negative number');
  if (!isNum(v.damageScaling) || v.damageScaling < 0 || v.damageScaling > 2) errors.push('damageScaling must be a number in [0, 2]');
  if (!['high', 'low', 'mid', 'unblockable'].includes(v.guardType as string)) errors.push('guardType must be high, low, mid or unblockable');
  if (!['none', 'launch', 'reel'].includes(v.juggleState as string)) errors.push('juggleState must be none, launch or reel');
  if (typeof v.counterFlag !== 'boolean') errors.push('counterFlag must be a boolean');
  if (typeof v.punishCounterFlag !== 'boolean') errors.push('punishCounterFlag must be a boolean');
  if (!Array.isArray(v.cancelWindows)) errors.push('cancelWindows must be an array');
  else v.cancelWindows.forEach((w, i) => {
    if (!isObj(w)) {
      errors.push(`cancelWindows[${i}] must be an object`);
      return;
    }
    if (!isNonNegInt(w.from) || !isNonNegInt(w.to) || w.to < w.from) errors.push(`cancelWindows[${i}] needs from <= to (non-negative integers)`);
    if (!isStr(w.into) || w.into.length === 0) errors.push(`cancelWindows[${i}].into must be a non-empty string`);
  });
  if (!Array.isArray(v.boxes)) errors.push('boxes must be an array');
  else v.boxes.forEach((b, i) => {
    if (!isObj(b)) {
      errors.push(`boxes[${i}] must be an object`);
      return;
    }
    for (const key of ['offsetX', 'offsetY', 'knockbackX', 'knockbackY']) if (!isNum(b[key])) errors.push(`boxes[${i}].${key} must be a number`);
    if (!isNum(b.width) || b.width <= 0) errors.push(`boxes[${i}].width must be a positive number`);
    if (!isNum(b.height) || b.height <= 0) errors.push(`boxes[${i}].height must be a positive number`);
    if (!isNonNegInt(b.hitstop)) errors.push(`boxes[${i}].hitstop must be a non-negative integer`);
  });
  if (!['model', 'training-mode-observed'].includes(v.evidence as string)) errors.push('evidence must be model or training-mode-observed');
  if (v.evidence === 'training-mode-observed' && (!isStr(v.testProcedure) || v.testProcedure.trim().length === 0)) {
    errors.push('testProcedure is required when evidence is training-mode-observed');
  } else if (!(v.testProcedure === null || isStr(v.testProcedure))) {
    errors.push('testProcedure must be a string or null');
  }
  if (!isStr(v.provenance) || v.provenance.length === 0) errors.push('provenance must be a non-empty string');
  if (!isStr(v.patchScope) || v.patchScope.length === 0) errors.push('patchScope must be a non-empty string');
  return { ok: errors.length === 0, errors };
}

/** Forge's own training character for the simulator. Not a Brawlhalla legend. */
export const FORGE_TRAINEE_ACTOR = 'forge-trainee';

const MODEL_PROVENANCE = "Forge model placeholder values for its own simulator; not Brawlhalla data and not measured.";
const MODEL_PATCH_SCOPE = 'forge-model-v1';

function modelRecord(
  id: string,
  label: string,
  slot: MoveSlot,
  startup: number,
  active: number,
  recovery: number,
  damage: number,
  box: Omit<FgHitbox, 'hitstop'>,
  extra: Partial<FgMoveRecord> = {},
): FgMoveRecord {
  return {
    format: 'forge.fg-move-record.v1',
    version: 1,
    id,
    label,
    actor: FORGE_TRAINEE_ACTOR,
    slot,
    startup,
    active,
    recovery,
    advantageOnHit: null,
    advantageOnBlock: null,
    hitstop: 3,
    damage,
    chipDamage: 0,
    damageScaling: 1,
    guardType: 'mid',
    cancelWindows: [],
    invulnerabilityFrames: 0,
    armorFrames: 0,
    juggleState: 'none',
    counterFlag: false,
    punishCounterFlag: false,
    boxes: [{ ...box, hitstop: 3 }],
    evidence: 'model',
    testProcedure: null,
    provenance: MODEL_PROVENANCE,
    patchScope: MODEL_PATCH_SCOPE,
    ...extra,
  };
}

/**
 * Forge's placeholder moveset: four moves, one per slot, for the original `forge-trainee`
 * character. Values are model placeholders chosen so the simulator has something to run;
 * they are not Brawlhalla frame data, hitboxes or damage numbers.
 */
export function forgeModelMoveset(): FgMoveRecord[] {
  return [
    modelRecord('trainee-ground-light', 'Ground light', 'ground-light', 4, 3, 8, 6, {
      offsetX: 22, offsetY: 20, width: 46, height: 28, knockbackX: 5.5, knockbackY: 2.5,
    }),
    modelRecord('trainee-ground-heavy', 'Ground heavy', 'ground-heavy', 9, 4, 16, 12, {
      offsetX: 20, offsetY: 18, width: 62, height: 38, knockbackX: 9.5, knockbackY: 5.5,
    }, { hitstop: 5, boxes: [{ offsetX: 20, offsetY: 18, width: 62, height: 38, knockbackX: 9.5, knockbackY: 5.5, hitstop: 5 }] }),
    modelRecord('trainee-air-light', 'Air light', 'air-light', 5, 4, 10, 7, {
      offsetX: 18, offsetY: 16, width: 46, height: 36, knockbackX: 5, knockbackY: 3.5,
    }),
    modelRecord('trainee-air-heavy', 'Air heavy', 'air-heavy', 10, 5, 18, 13, {
      offsetX: 16, offsetY: 4, width: 54, height: 48, knockbackX: 8, knockbackY: 7.5,
    }, { hitstop: 5, boxes: [{ offsetX: 16, offsetY: 4, width: 54, height: 48, knockbackX: 8, knockbackY: 7.5, hitstop: 5 }] }),
  ];
}

/** Look up a record by move slot in a catalog (first match wins). */
export function findMoveBySlot(catalog: readonly FgMoveRecord[], slot: MoveSlot): FgMoveRecord | null {
  return catalog.find((m) => m.slot === slot) ?? null;
}

/** Total frame length of a move: startup + active + recovery. */
export function moveTotalFrames(move: Pick<FgMoveRecord, 'startup' | 'active' | 'recovery'>): number {
  return move.startup + move.active + move.recovery;
}

/** Frame window [from, to) during which a move's hitboxes are live. */
export function activeWindow(move: Pick<FgMoveRecord, 'startup' | 'active'>): { from: number; to: number } {
  return { from: move.startup, to: move.startup + move.active };
}

/** Build a frame meter from move records. Rows keep their evidence: null advantage stays null. */
export function frameMeterFromRecords(records: readonly FgMoveRecord[]): FgFrameMeter {
  return {
    format: 'forge.fg-frame-meter.v1',
    version: 1,
    rows: records.map((r) => ({
      label: r.label,
      startup: r.startup,
      active: r.active,
      recovery: r.recovery,
      advantageOnHit: r.advantageOnHit,
      advantageOnBlock: r.advantageOnBlock,
    })),
    measured: records.some((r) => r.evidence === 'training-mode-observed'),
  };
}

/** Compact `fg-frame-meter` row input from a move record; used by tests and the Lab view. */
export function moveMeterRow(record: FgMoveRecord): FgFrameMeter['rows'][number] {
  return frameMeterFromRecords([record]).rows[0]!;
}

/** Type guard: a value is treatable as a move record (passes validation). */
export function isMoveRecord(v: unknown): v is FgMoveRecord {
  return validateMechanicsRecord(v).ok;
}

/* ------------------------------------------------------------------ */
/* Change queue                                                        */
/* ------------------------------------------------------------------ */

export type MechanicsChangeField = keyof Pick<
  FgMoveRecord,
  | 'startup'
  | 'active'
  | 'recovery'
  | 'advantageOnHit'
  | 'advantageOnBlock'
  | 'hitstop'
  | 'damage'
  | 'chipDamage'
  | 'damageScaling'
  | 'guardType'
  | 'invulnerabilityFrames'
  | 'armorFrames'
  | 'juggleState'
  | 'counterFlag'
  | 'punishCounterFlag'
  | 'boxes'
>;

export interface MechanicsChange {
  format: 'forge.fg-mechanics-change.v1';
  version: 1;
  id: string;
  targetId: string;
  field: MechanicsChangeField;
  proposed: unknown;
  /** Where the proposed value came from; only `training-mode-observed` can be applied. */
  evidence: MechanicsEvidence | 'community-referenced';
  testProcedure: string;
  status: 'open' | 'applied' | 'rejected';
  note: string;
}

const CHANGE_FIELDS: readonly MechanicsChangeField[] = [
  'startup', 'active', 'recovery', 'advantageOnHit', 'advantageOnBlock', 'hitstop', 'damage', 'chipDamage',
  'damageScaling', 'guardType', 'invulnerabilityFrames', 'armorFrames', 'juggleState', 'counterFlag',
  'punishCounterFlag', 'boxes',
];

export function validateMechanicsChange(v: unknown): FgValidation {
  const errors: string[] = [];
  if (!isObj(v)) return { ok: false, errors: ['value is not an object'] };
  if (v.format !== 'forge.fg-mechanics-change.v1') errors.push('format must be "forge.fg-mechanics-change.v1"');
  if (v.version !== 1) errors.push('version must be 1');
  if (!isStr(v.id) || v.id.length === 0) errors.push('id must be a non-empty string');
  if (!isStr(v.targetId) || v.targetId.length === 0) errors.push('targetId must be a non-empty string');
  if (!CHANGE_FIELDS.includes(v.field as MechanicsChangeField)) errors.push('field is not an editable mechanics field');
  if (!isStr(v.evidence)) errors.push('evidence must be a string');
  if (!isStr(v.testProcedure)) errors.push('testProcedure must be a string');
  if (!['open', 'applied', 'rejected'].includes(v.status as string)) errors.push('status must be open, applied or rejected');
  if (!isStr(v.note)) errors.push('note must be a string');
  return { ok: errors.length === 0, errors };
}

/**
 * Apply an open change to a record. Only `training-mode-observed` changes with a written
 * test procedure can be applied; community-referenced candidates are refused here (they
 * may be queued for the player to reproduce, never admitted as values).
 */
export function applyMechanicsChange(record: FgMoveRecord, change: MechanicsChange): { record: FgMoveRecord; change: MechanicsChange } {
  if (change.targetId !== record.id) throw new Error(`change targets ${change.targetId}, not ${record.id}`);
  if (change.status !== 'open') throw new Error('only open changes can be applied');
  if (change.evidence !== 'training-mode-observed') throw new Error('only training-mode-observed changes can be applied');
  if (change.testProcedure.trim().length === 0) throw new Error('a written test procedure is required');
  const next: FgMoveRecord = {
    ...record,
    [change.field]: change.proposed,
    evidence: 'training-mode-observed',
    testProcedure: change.testProcedure,
    provenance: `Training Mode observation recorded by the player (${change.id}); procedure: ${change.testProcedure}`,
    patchScope: record.patchScope,
  } as FgMoveRecord;
  const check = validateMechanicsRecord(next);
  if (!check.ok) throw new Error(`change would make the record invalid: ${check.errors.join('; ')}`);
  return { record: next, change: { ...change, status: 'applied' } };
}

/** Reject an open change; the record is untouched. */
export function rejectMechanicsChange(change: MechanicsChange): MechanicsChange {
  if (change.status !== 'open') throw new Error('only open changes can be rejected');
  return { ...change, status: 'rejected' };
}
