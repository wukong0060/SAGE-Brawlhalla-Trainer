import { describe, expect, it } from 'vitest';
import {
  FORGE_TRAINEE_ACTOR,
  activeWindow,
  applyMechanicsChange,
  findMoveBySlot,
  forgeModelMoveset,
  frameMeterFromRecords,
  isMoveRecord,
  moveTotalFrames,
  rejectMechanicsChange,
  validateMechanicsChange,
  validateMechanicsRecord,
  type FgMoveRecord,
  type MechanicsChange,
} from '../src/index';

const change = (over: Partial<MechanicsChange> = {}): MechanicsChange => ({
  format: 'forge.fg-mechanics-change.v1',
  version: 1,
  id: 'chg-1',
  targetId: 'trainee-ground-light',
  field: 'startup',
  proposed: 5,
  evidence: 'training-mode-observed',
  testProcedure: 'Frame-step the move in Training Mode and count startup frames three times.',
  status: 'open',
  note: '',
  ...over,
});

describe('forge model moveset', () => {
  it('ships four valid, clearly labelled model records for the original trainee actor', () => {
    const moves = forgeModelMoveset();
    expect(moves).toHaveLength(4);
    expect(new Set(moves.map((m) => m.id)).size).toBe(4);
    expect(new Set(moves.map((m) => m.slot))).toEqual(new Set(['ground-light', 'ground-heavy', 'air-light', 'air-heavy']));
    for (const m of moves) {
      expect(validateMechanicsRecord(m)).toEqual({ ok: true, errors: [] });
      expect(isMoveRecord(m)).toBe(true);
      expect(m.actor).toBe(FORGE_TRAINEE_ACTOR);
      expect(m.evidence).toBe('model');
      expect(m.testProcedure).toBeNull();
      expect(m.provenance.toLowerCase()).toContain('not brawlhalla data');
      expect(m.advantageOnHit).toBeNull();
      expect(m.boxes.length).toBeGreaterThan(0);
    }
  });

  it('looks up moves by slot and reports frame lengths', () => {
    const moves = forgeModelMoveset();
    const light = findMoveBySlot(moves, 'ground-light')!;
    expect(light.id).toBe('trainee-ground-light');
    expect(moveTotalFrames(light)).toBe(light.startup + light.active + light.recovery);
    expect(activeWindow(light)).toEqual({ from: light.startup, to: light.startup + light.active });
    expect(findMoveBySlot(moves, 'air-heavy')?.id).toBe('trainee-air-heavy');
  });

  it('builds a frame meter that stays unmeasured for model records', () => {
    const moves = forgeModelMoveset();
    const meter = frameMeterFromRecords(moves);
    expect(meter.format).toBe('forge.fg-frame-meter.v1');
    expect(meter.rows).toHaveLength(4);
    expect(meter.measured).toBe(false);
    expect(meter.rows[0]).toEqual({ label: 'Ground light', startup: 4, active: 3, recovery: 8, advantageOnHit: null, advantageOnBlock: null });
  });
});

describe('mechanics record validation', () => {
  it('requires a written test procedure for observed records', () => {
    const observed: FgMoveRecord = { ...forgeModelMoveset()[0]!, evidence: 'training-mode-observed', testProcedure: null };
    const bad = validateMechanicsRecord(observed);
    expect(bad.ok).toBe(false);
    expect(bad.errors).toContain('testProcedure is required when evidence is training-mode-observed');
    expect(validateMechanicsRecord({ ...observed, testProcedure: 'Counted startup twice.' }).ok).toBe(true);
  });

  it('rejects malformed records', () => {
    const base = forgeModelMoveset()[0]!;
    expect(validateMechanicsRecord({ ...base, format: 'wrong' }).errors).toContain('format must be "forge.fg-move-record.v1"');
    expect(validateMechanicsRecord({ ...base, version: 2 }).ok).toBe(false);
    expect(validateMechanicsRecord({ ...base, slot: 'up' }).ok).toBe(false);
    expect(validateMechanicsRecord({ ...base, damage: -1, chipDamage: -1, damageScaling: 3 }).ok).toBe(false);
    expect(validateMechanicsRecord({ ...base, boxes: [{ ...base.boxes[0]!, width: 0 }] }).ok).toBe(false);
    expect(validateMechanicsRecord({ ...base, cancelWindows: [{ from: 5, to: 2, into: 'jump' }] }).ok).toBe(false);
    expect(validateMechanicsRecord({ ...base, startup: 0, active: 0, recovery: 0 }).errors).toContain('startup + active + recovery must be at least 1');
    expect(validateMechanicsRecord('nope').ok).toBe(false);
  });
});

describe('mechanics change queue', () => {
  it('applies an observed change and marks the record observed', () => {
    const record = forgeModelMoveset()[0]!;
    const c = change();
    expect(validateMechanicsChange(c)).toEqual({ ok: true, errors: [] });
    const out = applyMechanicsChange(record, c);
    expect(out.change.status).toBe('applied');
    expect(out.record.startup).toBe(5);
    expect(out.record.evidence).toBe('training-mode-observed');
    expect(out.record.testProcedure).toContain('Frame-step');
    expect(out.record.provenance).toContain('Training Mode observation');
    expect(record.startup).toBe(4);
    expect(out.record.id).toBe(record.id);
  });

  it('refuses community-referenced candidates and unwritten procedures', () => {
    const record = forgeModelMoveset()[0]!;
    expect(() => applyMechanicsChange(record, change({ evidence: 'community-referenced' }))).toThrow(/training-mode-observed/);
    expect(() => applyMechanicsChange(record, change({ testProcedure: '  ' }))).toThrow(/test procedure/);
    expect(() => applyMechanicsChange(record, change({ targetId: 'other' }))).toThrow(/targets/);
    expect(() => applyMechanicsChange(record, change({ status: 'applied' }))).toThrow(/open/);
  });

  it('refuses a change that would make the record invalid', () => {
    const record = forgeModelMoveset()[0]!;
    expect(() => applyMechanicsChange(record, change({ proposed: -3 }))).toThrow(/invalid/);
    expect(() => applyMechanicsChange(record, change({ field: 'guardType', proposed: 'sideways' }))).toThrow(/invalid/);
  });

  it('rejects an open change without touching a record', () => {
    expect(rejectMechanicsChange(change()).status).toBe('rejected');
    expect(() => rejectMechanicsChange(change({ status: 'rejected' }))).toThrow(/open/);
  });

  it('validates change entries', () => {
    expect(validateMechanicsChange(change({ field: 'slot' as never })).ok).toBe(false);
    expect(validateMechanicsChange(change({ status: 'maybe' as never })).ok).toBe(false);
    expect(validateMechanicsChange(null).ok).toBe(false);
  });
});
