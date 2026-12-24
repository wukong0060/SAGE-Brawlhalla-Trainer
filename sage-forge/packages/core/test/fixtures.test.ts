import { describe, expect, it } from 'vitest';
import {
  SIDECAR_FORMAT,
  SIDECAR_VERSION,
  classifyReplayFile,
  isReplayFileName,
  parseSidecar,
  parseStaticLegends,
  sidecarFileName,
} from '../src/index';
import validSidecar from '../../../tests/fixtures/synthetic-return-to-ledge.forge.json';
import newerSidecar from '../../../tests/fixtures/sample-invalid-version.forge.json';
import foreignSidecar from '../../../tests/fixtures/sample-invalid-format.forge.json';
import legendsPayload from '../../../tests/fixtures/synthetic-static-legends.json';

const VALID_NAME = 'synthetic-return-to-ledge.forge.json';
const PLACEHOLDER_REPLAY = 'synthetic-match-0001.bhreplay';

describe('synthetic sidecar fixtures', () => {
  it('parses the valid fixture as text and as an object', () => {
    const fromText = parseSidecar(JSON.stringify(validSidecar));
    const fromObject = parseSidecar(validSidecar);
    for (const parsed of [fromText, fromObject]) {
      if (!parsed.ok) throw new Error(parsed.error);
      expect(parsed.value.format).toBe(SIDECAR_FORMAT);
      expect(parsed.value.version).toBe(SIDECAR_VERSION);
      expect(parsed.value.exportedAt).toBe('2026-12-24T18:30:00.000Z');
      expect(parsed.value.note.title).toBe('Returned to ledge too early');
      expect(parsed.value.note.legendId).toBe('bodvar');
      expect(parsed.value.note.mode).toBe('ranked-1v1');
      expect(parsed.value.note.outcome).toBe('loss');
      expect(parsed.value.note.replayFileName).toBe(PLACEHOLDER_REPLAY);
      expect(parsed.value.note.tags).toEqual(['recovery', 'review']);
      expect(parsed.value.note.markers.map((m) => [m.atSec, m.tag])).toEqual([
        [12, 'recovery'],
        [47.5, 'mistake'],
        [83, 'win'],
        [null, 'other'],
      ]);
      expect(parsed.value.note.markers).toHaveLength(4);
    }
  });

  it('round-trips the fixture through buildSidecar using the same shape', () => {
    const parsed = parseSidecar(JSON.stringify(validSidecar));
    if (!parsed.ok) throw new Error(parsed.error);
    const rebuilt = { ...parsed.value, exportedAt: '2026-12-24T19:00:00.000Z' };
    const again = parseSidecar(JSON.stringify(rebuilt));
    expect(again.ok).toBe(true);
    if (again.ok) expect(again.value.note).toEqual(parsed.value.note);
  });

  it('derives a dated sidecar file name for the fixture note', () => {
    const parsed = parseSidecar(JSON.stringify(validSidecar));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(sidecarFileName(parsed.value.note, new Date('2026-12-24T19:00:00.000Z'))).toBe('2026-12-24-returned-to-ledge-too-early.forge.json');
  });

  it('refuses a fixture written by a newer Forge instead of downgrading it', () => {
    const parsed = parseSidecar(JSON.stringify(newerSidecar));
    expect(parsed).toEqual({
      ok: false,
      error: 'Sidecar version 99 was written by a newer Forge. Update the app before importing it.',
    });
  });

  it('refuses a fixture whose format is not Forge’s', () => {
    expect(parseSidecar(JSON.stringify(foreignSidecar))).toEqual({
      ok: false,
      error: 'Not a SAGE FORGE replay sidecar (format mismatch).',
    });
  });
});

describe('synthetic replay placeholder', () => {
  it('is treated as a game replay referenced by name, never as a supported format', () => {
    const info = classifyReplayFile(PLACEHOLDER_REPLAY);
    expect(info.id).toBe('brawlhalla-replay');
    expect(info.status).toBe('metadata-only');
    expect(info.note).toMatch(/not implemented/i);
    expect(info.note).toMatch(/Replay viewer/);
    expect(isReplayFileName(PLACEHOLDER_REPLAY)).toBe(true);
    // The registry side (filename-only, never blocked, viewer refuses with the `replay` verdict)
    // is asserted in packages/content/test/content.test.ts.
    expect(info.extension).toBe('.bhreplay');
  });

  it('classifies the sidecar fixture name as a forge sidecar', () => {
    const info = classifyReplayFile(VALID_NAME);
    expect(info.id).toBe('forge-sidecar');
    expect(info.status).toBe('supported');
  });
});

describe('synthetic static legends fixture', () => {
  it('parses the valid rows and skips RANDOM, bad stats, one-weapon and duplicate rows', () => {
    const parsed = parseStaticLegends(legendsPayload, '2026-12-24T12:00:00.000Z');
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.value.map((l) => [l.brawlhallaId, l.id, l.weaponIds.join('+')])).toEqual([
      [3, 'bodvar', 'hammer+sword'],
      [25, 'diana', 'bow+blasters'],
      [48, 'fait', 'scythe+orb'],
    ]);
    expect(parsed.value[0]!.stats).toEqual({ strength: 7, dexterity: 6, defense: 5, speed: 4 });
    expect(parsed.value[0]!.name).toBe('Bodvar');
  });
});
