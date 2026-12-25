import { describe, expect, it } from 'vitest';
import {
  BIFROST_PROVENANCE,
  MAX_IMPORT_BYTES,
  parseBifrostFrameLog,
  parseBifrostNotesIndex,
  parseBifrostStats,
  probeAvi,
} from '../src/index';

function u32(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff];
}

function asciiBytes(text: string): number[] {
  return [...text].map((c) => c.charCodeAt(0));
}

/** Synthetic AVI header: RIFF/AVI LIST hdrl avih (56-byte chunk) with 30 fps, 300 frames, 1280x720. */
function syntheticAvi(over: { frames?: number; width?: number; height?: number; microSec?: number } = {}): Uint8Array {
  const avih = [
    ...u32(over.microSec ?? 33333), // dwMicroSecPerFrame
    ...u32(0), ...u32(0), ...u32(0x10),
    ...u32(over.frames ?? 300), // dwTotalFrames at offset 16
    ...u32(0), ...u32(1), ...u32(0),
    ...u32(over.width ?? 1280), // dwWidth at offset 32
    ...u32(over.height ?? 720), // dwHeight at offset 36
    ...u32(0), ...u32(0), ...u32(0), ...u32(0),
  ];
  expect(avih).toHaveLength(56);
  const bytes = [
    ...asciiBytes('RIFF'), ...u32(2000), ...asciiBytes('AVI '),
    ...asciiBytes('LIST'), ...u32(1900), ...asciiBytes('hdrl'),
    ...asciiBytes('avih'), ...u32(56), ...avih,
    ...asciiBytes('JUNK'), ...u32(8), 0, 0, 0, 0, 0, 0, 0, 0,
  ];
  while (bytes.length < 200) bytes.push(0);
  return new Uint8Array(bytes);
}

describe('Bifrost stats importer', () => {
  const stats = {
    matchId: 'm-1',
    players: [
      {
        name: 'Player A',
        damageCurve: [{ t: 0, damage: 0 }, { t: 12.5, damage: 42 }],
        strings: [{ t: 10, hits: 3, damage: 31 }],
        attackCount: 22,
        legend: 'ignored extra field',
      },
    ],
    summary: { winner: 'Player A' },
    extraTopLevel: true,
  };

  it('adapts a valid stats export and stamps the provenance label', () => {
    const out = parseBifrostStats(JSON.stringify(stats));
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.format).toBe('forge.fg-bifrost-stats.v1');
    expect(out.value.version).toBe(1);
    expect(out.value.matchId).toBe('m-1');
    expect(out.value.provenance).toBe(BIFROST_PROVENANCE.stats);
    expect(out.value.players).toEqual([
      {
        name: 'Player A',
        damageCurve: [{ t: 0, damage: 0 }, { t: 12.5, damage: 42 }],
        strings: [{ t: 10, hits: 3, damage: 31 }],
        attackCount: 22,
      },
    ]);
    expect(out.value.summary).toEqual({ winner: 'Player A' });
  });

  it('fails closed on bad JSON, bad shapes and oversized files', () => {
    expect(parseBifrostStats('').ok).toBe(false);
    expect(parseBifrostStats('{nope').ok).toBe(false);
    expect(parseBifrostStats('[]').ok).toBe(false);
    expect(parseBifrostStats('{"players":[]}').ok).toBe(false);
    const badPoint = parseBifrostStats(JSON.stringify({ players: [{ name: 'A', damageCurve: [{ t: -1, damage: 0 }, { t: 1, damage: 2000 }] }] }));
    expect(badPoint.ok).toBe(false);
    if (!badPoint.ok) expect(badPoint.errors).toHaveLength(2);
    const badPlayers = parseBifrostStats(JSON.stringify({ players: [{ name: '', damageCurve: 'x', strings: 4, attackCount: -2 }] }));
    expect(badPlayers.ok).toBe(false);
    if (!badPlayers.ok) expect(badPlayers.errors.length).toBeGreaterThanOrEqual(4);
    const huge = `{"players":[{"name":"A","damageCurve":[]}],"pad":"${'x'.repeat(MAX_IMPORT_BYTES)}"}`;
    const tooBig = parseBifrostStats(huge);
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.errors[0]).toContain('larger than');
  });

  it('accepts an unknown top-level fields silently and missing matchId as null', () => {
    const out = parseBifrostStats(JSON.stringify({ players: [{ name: 'B', damageCurve: [] }] }));
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.value.matchId).toBeNull();
      expect(out.value.summary).toBeNull();
      expect(out.value.players[0]).toEqual({ name: 'B', damageCurve: [], strings: [], attackCount: null });
    }
  });
});

describe('Bifrost notes and index importer', () => {
  it('merges notes and index into one annotated record', () => {
    const notes = JSON.stringify({
      matchId: 'm-2',
      notes: [{ t: 4, text: 'missed punish', tags: ['punish', 7] }, { t: 9.5, text: 'ko' }],
    });
    const index = JSON.stringify({ matchId: 'm-2', kos: [{ t: 9.5, player: 'Player A' }, { t: 20 }], tags: ['ranked', 3] });
    const out = parseBifrostNotesIndex(notes, index);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.format).toBe('forge.fg-bifrost-annotations.v1');
    expect(out.value.provenance).toBe(BIFROST_PROVENANCE.notes);
    expect(out.value.notes).toEqual([
      { t: 4, text: 'missed punish', tags: ['punish'] },
      { t: 9.5, text: 'ko', tags: [] },
    ]);
    expect(out.value.kos).toEqual([{ t: 9.5, player: 'Player A' }, { t: 20, player: null }]);
    expect(out.value.tags).toEqual(['ranked']);
    expect(out.value.matchId).toBe('m-2');
  });

  it('works without an index and fails closed on bad input', () => {
    const out = parseBifrostNotesIndex(JSON.stringify({ notes: [{ t: 1, text: 'hi' }] }));
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.value.kos).toEqual([]);
      expect(out.value.matchId).toBeNull();
    }
    expect(parseBifrostNotesIndex('{"notes":[{"t":-1,"text":"x"},{"t":2}]}').ok).toBe(false);
    expect(parseBifrostNotesIndex(JSON.stringify({ notes: [] }), '{"kos":"nope"}').ok).toBe(false);
    expect(parseBifrostNotesIndex('[]').ok).toBe(false);
    expect(parseBifrostNotesIndex(JSON.stringify({ notes: [] }), 'not json').ok).toBe(false);
  });
});

describe('Bifrost frame-data log parser', () => {
  it('returns low-confidence candidates only and never admits a value', () => {
    const text = [
      '# exported frame log',
      '12.5 move-start ground light',
      '12.9 recovery-end ground light  # trailing comment',
      '20 combo light heavy',
    ].join('\r\n');
    const out = parseBifrostFrameLog(text);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.format).toBe('forge.fg-bifrost-framelog.v1');
    expect(out.value.provenance).toBe(BIFROST_PROVENANCE.frameLog);
    expect(out.value.entries).toHaveLength(3);
    for (const e of out.value.entries) {
      expect(e.admitted).toBe(false);
      expect(e.evidence).toBe('community-referenced');
      expect(e.confidence).toBe('low');
    }
    expect(out.value.entries[0]).toMatchObject({ line: 2, time: 12.5, kind: 'move-start', name: 'ground light' });
    expect(out.value.entries[1]).toMatchObject({ line: 3, kind: 'recovery-end', name: 'ground light' });
    expect(out.value.note).toContain('Candidates only');
  });

  it('fails closed with line numbers for malformed lines', () => {
    const out = parseBifrostFrameLog('12 move-start jab\nnot a line with kind\nx move-start jab\n14 bounce jab\n');
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.errors.some((e) => e.startsWith('line 2'))).toBe(true);
    expect(out.errors.some((e) => e.startsWith('line 3'))).toBe(true);
    expect(out.errors.some((e) => e.startsWith('line 4'))).toBe(true);
    expect(parseBifrostFrameLog('  # only a comment\n').ok).toBe(false);
    expect(parseBifrostFrameLog('').ok).toBe(false);
  });
});

describe('AVI header probe', () => {
  it('reads timing and dimensions from a RIFF/AVI header without decoding frames', () => {
    const out = probeAvi(syntheticAvi());
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.format).toBe('forge.fg-avi-probe.v1');
    expect(out.value.kind).toBe('avi');
    expect(out.value.width).toBe(1280);
    expect(out.value.height).toBe(720);
    expect(out.value.totalFrames).toBe(300);
    expect(out.value.microSecPerFrame).toBe(33333);
    expect(out.value.fps).toBeCloseTo(30.0003, 3);
    expect(out.value.durationSeconds).toBeCloseTo(10.0, 1);
    expect(out.value.provenance).toBe(BIFROST_PROVENANCE.video);
    expect(out.value.fileBytes).toBe(200);
    expect('frames' in out.value).toBe(false);
  });

  it('handles a header with no frame rate', () => {
    const out = probeAvi(syntheticAvi({ microSec: 0, frames: 0, width: 640, height: 360 }));
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.value.fps).toBeNull();
      expect(out.value.durationSeconds).toBeNull();
      expect(out.value.width).toBe(640);
    }
  });

  it('fails closed on non-AVI input', () => {
    expect(probeAvi(new Uint8Array(4)).ok).toBe(false);
    const notRiff = syntheticAvi();
    notRiff[0] = 0x58;
    expect(probeAvi(notRiff).ok).toBe(false);
    const notAvi = new Uint8Array([...asciiBytes('RIFF'), ...u32(100), ...asciiBytes('WAVE'), ...new Array(200).fill(0)]);
    expect(probeAvi(notAvi).ok).toBe(false);
    const noAvih = new Uint8Array(300).fill(0x20);
    noAvih.set(asciiBytes('RIFF'), 0);
    noAvih.set(asciiBytes('AVI '), 8);
    expect(probeAvi(noAvih).ok).toBe(false);
    const zeroDims = probeAvi(syntheticAvi({ width: 0, height: 0 }));
    expect(zeroDims.ok).toBe(false);
    const noAvihButRiff = new Uint8Array([...asciiBytes('RIFF'), ...u32(500), ...asciiBytes('AVI '), ...new Array(200).fill(0)]);
    expect(probeAvi(noAvihButRiff).ok).toBe(false);
  });
});
