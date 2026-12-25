import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYABLE_EXTENSIONS,
  MAX_MEDIA_BYTES,
  MEDIA_CLIP_MAX_ROWS,
  MEDIA_HEAD_BYTES,
  MEDIA_TAIL_BYTES,
  findMediaClipForFile,
  mediaClipFromValidation,
  mediaClipMatchesFile,
  probeMp4Tail,
  refreshMediaClip,
  sanitizeBaseFileName,
  sanitizeMediaClip,
  sanitizeMediaClips,
  validateMedia,
  type FileSignatureSpec,
  type MediaClip,
  type MediaValidationInput,
} from '../src/index';
import rawSignatures from '../../content/data/file-signatures.json';

const SIGNATURES = rawSignatures.signatures as unknown as FileSignatureSpec[];

const chars = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
const be32 = (n: number): number[] => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const le32 = (n: number): number[] => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
const be16 = (n: number): number[] => [(n >>> 8) & 0xff, n & 0xff];
const zeros = (n: number): number[] => new Array<number>(n).fill(0);
const f64 = (n: number): number[] => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, n, false);
  return [...b];
};
type Part = number | string | Part[];
const flatten = (parts: Part[]): number[] =>
  parts.flatMap((p) => (typeof p === 'string' ? chars(p) : typeof p === 'number' ? [p] : flatten(p)));
const flat = (parts: Part[]): Uint8Array => new Uint8Array(flatten(parts));
const box = (type: string, ...body: (number[] | string)[]): number[] => {
  const inner = body.flatMap((p) => (typeof p === 'string' ? chars(p) : p));
  return [...be32(8 + inner.length), ...chars(type), ...inner];
};

function moovBox(timescale = 1000, ticks = 5000, width = 1280, height = 720): number[] {
  const mvhd = box('mvhd', zeros(4), zeros(8), be32(timescale), be32(ticks));
  const tkhdBody = [...zeros(76), ...be32(width << 16), ...be32(height << 16)];
  return box('moov', mvhd, box('trak', box('tkhd', tkhdBody)));
}

function mp4Head(): Uint8Array {
  return flat([box('ftyp', 'isom', zeros(4)), moovBox()]);
}

function webmClip(): Uint8Array {
  const docType = [0x42, 0x82, 0x88, ...chars('webm')];
  const ebml = [0x1a, 0x45, 0xdf, 0xa3, 0x80 | docType.length, ...docType];
  const timecode = [0x2a, 0xd7, 0xb1, 0x88, ...be32(0), ...be32(1_000_000)];
  const duration = [0x44, 0x89, 0x88, ...f64(5000)];
  const infoBody = [...timecode, ...duration];
  const info = [0x15, 0x49, 0xa9, 0x66, 0x80 | infoBody.length, ...infoBody];
  const trackType = [0x83, 0x81, 0x01];
  const codecId = [0x86, 0x85, ...chars('V_VP9')];
  const videoBody = [0xb0, 0x82, ...be16(1280), 0xba, 0x82, ...be16(720)];
  const video = [0xe0, 0x80 | videoBody.length, ...videoBody];
  const trackBody = [...trackType, ...codecId, ...video];
  const tracksBody = [0xae, 0x80 | trackBody.length, ...trackBody];
  const tracks = [0x16, 0x54, 0xae, 0x6b, 0x80 | tracksBody.length, ...tracksBody];
  const segmentBody = [...info, ...tracks];
  return new Uint8Array([...ebml, 0x18, 0x53, 0x80, 0x67, 0xff, ...segmentBody]);
}

function pngBytes(): Uint8Array {
  return flat([[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], be32(13), 'IHDR', be32(800), be32(600), [8, 6, 0, 0, 0], zeros(4)]);
}

function exeBytes(): Uint8Array {
  return flat(['MZ', [0x90, 0x00], zeros(60)]);
}

function input(over: Partial<MediaValidationInput> & Pick<MediaValidationInput, 'fileName' | 'headBytes'>): MediaValidationInput {
  return {
    sizeBytes: 5_000_000,
    signatures: SIGNATURES,
    playableExtensions: DEFAULT_PLAYABLE_EXTENSIONS,
    ...over,
  };
}

describe('media validation ladder', () => {
  it('accepts an MP4 whose moov box is inside the leading bytes', () => {
    const r = validateMedia(input({ fileName: 'C:\\clips\\Ranked Match.MP4', headBytes: mp4Head() }));
    if (!r.ok) throw new Error(r.errors.join(' '));
    expect(r.media).toMatchObject({
      fileName: 'Ranked Match.MP4',
      extension: 'mp4',
      signatureId: 'mp4',
      formatLabel: 'MP4 / MOV video',
      container: 'ISO-BMFF',
      sizeBytes: 5_000_000,
      extMismatch: null,
      warnings: [],
    });
    expect(r.media.probe).toMatchObject({ format: 'mp4', kind: 'video', width: 1280, height: 720, durationSeconds: 5 });
  });

  it('accepts a WebM file and keeps header notes when the header is silent', () => {
    const r = validateMedia(input({ fileName: 'match.webm', headBytes: webmClip() }));
    if (!r.ok) throw new Error(r.errors.join(' '));
    expect(r.media).toMatchObject({ signatureId: 'webm', formatLabel: 'WebM / Matroska video', container: 'Matroska / EBML', extension: 'webm' });
    expect(r.media.probe).toMatchObject({ width: 1280, height: 720, durationSeconds: 5, codec: 'V_VP9' });
    expect(r.media.warnings).toEqual([]);
  });

  it('refuses files with no extension or an extension outside the playable list', () => {
    const none = validateMedia(input({ fileName: 'recording', headBytes: mp4Head() }));
    expect(none).toMatchObject({ ok: false, stage: 'extension' });
    const avi = validateMedia(input({ fileName: 'clip.avi', headBytes: flat(['RIFF', le32(1000), 'AVI ', zeros(64)]) }));
    expect(avi).toMatchObject({ ok: false, stage: 'extension' });
    if (!avi.ok) expect(avi.errors[0]).toContain('.mp4');
    const txt = validateMedia(input({ fileName: 'notes.txt', headBytes: flat(['hello world']) }));
    expect(txt).toMatchObject({ ok: false, stage: 'extension' });
  });

  it('refuses bytes that are not a video even when the extension says mp4', () => {
    const png = validateMedia(input({ fileName: 'fake.mp4', headBytes: pngBytes() }));
    expect(png).toMatchObject({ ok: false, stage: 'signature' });
    if (!png.ok) expect(png.errors[0]).toContain('PNG');
    const exe = validateMedia(input({ fileName: 'fake.webm', headBytes: exeBytes() }));
    expect(exe).toMatchObject({ ok: false, stage: 'signature' });
    const junk = validateMedia(input({ fileName: 'fake.mp4', headBytes: flat([zeros(64)]) }));
    expect(junk).toMatchObject({ ok: false, stage: 'signature' });
  });

  it('refuses a video family the player does not open, even under a playable extension', () => {
    const aviUnderMp4 = flat(['RIFF', le32(1000), 'AVI ', zeros(64)]);
    const r = validateMedia(input({ fileName: 'clip.mp4', headBytes: aviUnderMp4 }));
    expect(r).toMatchObject({ ok: false, stage: 'signature' });
    if (!r.ok) expect(r.errors[0]).toContain('AVI');
    const flv = flat(['FLV', [1, 0x05], be32(9), zeros(32)]);
    const rf = validateMedia(input({ fileName: 'clip.mp4', headBytes: flv }));
    expect(rf).toMatchObject({ ok: false, stage: 'signature' });
  });

  it('lets the bytes decide and reports an extension mismatch as a warning', () => {
    const r = validateMedia(input({ fileName: 'match.mov', headBytes: webmClip() }));
    if (!r.ok) throw new Error(r.errors.join(' '));
    expect(r.media.signatureId).toBe('webm');
    expect(r.media.extension).toBe('mov');
    expect(r.media.extMismatch).not.toBeNull();
    expect(r.media.warnings).toEqual([r.media.extMismatch]);
  });

  it('refuses when the header probe cannot find the movie header', () => {
    const ftypOnly = flat([box('ftyp', 'isom', zeros(4)), box('free', zeros(200))]);
    const r = validateMedia(input({ fileName: 'match.mp4', headBytes: ftypOnly }));
    expect(r).toMatchObject({ ok: false, stage: 'probe' });
    if (!r.ok) expect(r.errors[0]).toContain('moov');
    const garbageTail = validateMedia(input({ fileName: 'match.mp4', headBytes: ftypOnly, tailBytes: flat([box('mdat', zeros(200))]) }));
    expect(garbageTail).toMatchObject({ ok: false, stage: 'probe' });
  });

  it('falls back to the tail window when the MP4 moov box sits after the media data', () => {
    const ftyp = box('ftyp', 'isom', zeros(4));
    const mdat = box('mdat', zeros(512));
    const whole = flat([ftyp, mdat, moovBox(1000, 7500, 960, 540)]);
    const head = whole.subarray(0, ftyp.length + 40);
    const tail = whole.subarray(whole.length - 300);
    const r = validateMedia(input({ fileName: 'late-moov.mp4', headBytes: head, tailBytes: tail }));
    if (!r.ok) throw new Error(r.errors.join(' '));
    expect(r.media.probe).toMatchObject({ width: 960, height: 540, durationSeconds: 7.5 });
    expect(r.media.probe.notes.join(' ')).toContain('tail window');
  });

  it('enforces the size cap last and refuses unreadable sizes', () => {
    const capped = validateMedia(input({ fileName: 'match.mp4', headBytes: mp4Head(), sizeBytes: 60 * 1024 * 1024, maxBytes: 50 * 1024 * 1024 }));
    expect(capped).toMatchObject({ ok: false, stage: 'size' });
    if (!capped.ok) expect(capped.errors[0]).toContain('50 MB');
    const tiny = validateMedia(input({ fileName: 'match.mp4', headBytes: mp4Head(), sizeBytes: 200, maxBytes: 100 }));
    expect(tiny).toMatchObject({ ok: false, stage: 'size' });
    if (!tiny.ok) expect(tiny.errors[0]).toContain('100 bytes');
    const overDefault = validateMedia(input({ fileName: 'match.mp4', headBytes: mp4Head(), sizeBytes: MAX_MEDIA_BYTES + 1 }));
    expect(overDefault).toMatchObject({ ok: false, stage: 'size' });
    if (!overDefault.ok) expect(overDefault.errors[0]).toContain('4 GB');
    expect(validateMedia(input({ fileName: 'match.mp4', headBytes: mp4Head(), sizeBytes: Number.NaN }))).toMatchObject({ ok: false, stage: 'size' });
    expect(validateMedia(input({ fileName: 'match.mp4', headBytes: mp4Head(), sizeBytes: -1 }))).toMatchObject({ ok: false, stage: 'size' });
    const probeFirst = validateMedia(input({ fileName: 'match.mp4', headBytes: flat([box('ftyp', 'isom', zeros(4))]), sizeBytes: MAX_MEDIA_BYTES + 1 }));
    expect(probeFirst).toMatchObject({ ok: false, stage: 'probe' });
  });
});

describe('MP4 tail probe', () => {
  it('reads a complete moov box found after junk bytes and adds a note', () => {
    const tail = flat([box('mdat', zeros(300)), moovBox(1000, 3000, 800, 600)]);
    const r = probeMp4Tail(tail);
    if (!r.ok) throw new Error(r.errors.join(' '));
    expect(r.probe).toMatchObject({ width: 800, height: 600, durationSeconds: 3 });
    expect(r.probe.notes.join(' ')).toContain('tail window');
  });

  it('accepts a moov box whose size field is zero (runs to the end of the window)', () => {
    const mvhd = box('mvhd', zeros(4), zeros(8), be32(1000), be32(4000));
    const tail = flat([[0, 0, 0, 0], 'moov', mvhd]);
    const r = probeMp4Tail(tail);
    if (!r.ok) throw new Error(r.errors.join(' '));
    expect(r.probe.durationSeconds).toBe(4);
  });

  it('refuses short windows, truncated boxes and bytes without a usable moov box', () => {
    expect(probeMp4Tail(new Uint8Array(8))).toMatchObject({ ok: false });
    const truncated = flat([box('mdat', zeros(20)), [0, 0, 0x10, 0], 'moov', zeros(16)]);
    expect(probeMp4Tail(truncated)).toMatchObject({ ok: false });
    const noMoov = flat([box('mdat', zeros(64))]);
    expect(probeMp4Tail(noMoov)).toMatchObject({ ok: false });
    const undersizedMoov = flat([[0, 0, 0, 4], 'moov', zeros(16)]);
    expect(probeMp4Tail(undersizedMoov)).toMatchObject({ ok: false });
  });
});

describe('clip metadata', () => {
  const now = new Date('2026-12-25T10:00:00.000Z');
  const later = new Date('2026-12-26T11:30:00.000Z');

  function sampleClip(): MediaClip {
    const r = validateMedia(input({ fileName: 'match.mp4', headBytes: mp4Head() }));
    if (!r.ok) throw new Error(r.errors.join(' '));
    return mediaClipFromValidation('clip1', r.media, now);
  }

  it('builds a clip from a validated file with only base name and header facts', () => {
    const clip = sampleClip();
    expect(clip.probeNotes.length).toBeGreaterThan(0);
    expect(clip.probeNotes.every((n) => typeof n === 'string')).toBe(true);
    expect(clip).toEqual({
      id: 'clip1',
      fileName: 'match.mp4',
      formatLabel: 'MP4 / MOV video',
      signatureId: 'mp4',
      container: 'ISO-BMFF',
      extension: 'mp4',
      sizeBytes: 5_000_000,
      width: 1280,
      height: 720,
      durationSeconds: 5,
      codec: null,
      fps: null,
      probeNotes: clip.probeNotes,
      extMismatch: null,
      importedAt: '2026-12-25T10:00:00.000Z',
      lastOpenedAt: '2026-12-25T10:00:00.000Z',
    });
    expect(Object.keys(clip).some((k) => k.toLowerCase().includes('path'))).toBe(false);
  });

  it('sanitises base names: strips folders and control characters, falls back to video', () => {
    expect(sanitizeBaseFileName('C:\\Users\\me\\Videos\\clip.mp4')).toBe('clip.mp4');
    expect(sanitizeBaseFileName('/home/me/clip.webm')).toBe('clip.webm');
    expect(sanitizeBaseFileName('bad\u0000name\n.mp4')).toBe('badname.mp4');
    expect(sanitizeBaseFileName('')).toBe('video');
    expect(sanitizeBaseFileName('a'.repeat(300)).length).toBe(200);
  });

  it('refreshes a clip in place: keeps id and import date, fills silent header values from the old row', () => {
    const existing: MediaClip = {
      ...sampleClip(),
      width: 640,
      height: 360,
      durationSeconds: 12.5,
      codec: 'avc1',
      extension: 'mov',
      fileName: 'match.mov',
    };
    const r = validateMedia(input({ fileName: 'match.mov', headBytes: webmClip() }));
    if (!r.ok) throw new Error(r.errors.join(' '));
    const refreshed = refreshMediaClip(existing, r.media, later);
    expect(refreshed.id).toBe('clip1');
    expect(refreshed.importedAt).toBe('2026-12-25T10:00:00.000Z');
    expect(refreshed.lastOpenedAt).toBe('2026-12-26T11:30:00.000Z');
    expect(refreshed).toMatchObject({ signatureId: 'webm', container: 'Matroska / EBML', formatLabel: 'WebM / Matroska video', width: 1280, height: 720, durationSeconds: 5, codec: 'V_VP9' });

    const silent = validateMedia(input({ fileName: 'match.mov', headBytes: flat([box('ftyp', 'isom', zeros(4)), box('moov', box('free', zeros(16)))]) }));
    if (!silent.ok) throw new Error('expected header-only mp4 probe to pass');
    const kept = refreshMediaClip(existing, silent.media, later);
    expect(kept).toMatchObject({ width: 640, height: 360, durationSeconds: 12.5, codec: 'avc1' });
  });

  it('matches a stored clip to a picked file by base name and byte size', () => {
    const clip = sampleClip();
    expect(mediaClipMatchesFile(clip, 'match.mp4', 5_000_000)).toBe(true);
    expect(mediaClipMatchesFile(clip, 'C:\\elsewhere\\match.mp4', 5_000_000)).toBe(true);
    expect(mediaClipMatchesFile(clip, 'match.mp4', 5_000_001)).toBe(false);
    expect(mediaClipMatchesFile(clip, 'other.mp4', 5_000_000)).toBe(false);
    expect(findMediaClipForFile([clip], 'match.mp4', 5_000_000)?.id).toBe('clip1');
    expect(findMediaClipForFile([clip], 'match.mp4', 1)).toBeNull();
  });

  it('sanitizes stored rows and drops damaged ones', () => {
    const good = {
      ...sampleClip(),
      fileName: 'C:\\Users\\me\\match.mp4',
      probeNotes: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 7],
      width: 99999,
      fps: 'fast',
      lastOpenedAt: 'not-a-date',
    };
    const clean = sanitizeMediaClip(good);
    if (!clean) throw new Error('expected clean row');
    expect(clean.fileName).toBe('match.mp4');
    expect(clean.probeNotes.length).toBe(8);
    expect(clean.width).toBeNull();
    expect(clean.fps).toBeNull();
    expect(clean.lastOpenedAt).toBeNull();

    expect(sanitizeMediaClip(null)).toBeNull();
    expect(sanitizeMediaClip([])).toBeNull();
    expect(sanitizeMediaClip({ ...good, id: '' })).toBeNull();
    expect(sanitizeMediaClip({ ...good, fileName: '   ' })).toBeNull();
    expect(sanitizeMediaClip({ ...good, signatureId: 'avi' })).toBeNull();
    expect(sanitizeMediaClip({ ...good, importedAt: 'yesterday' })).toBeNull();
    expect(sanitizeMediaClip({ ...good, sizeBytes: 12.5 })).toBeNull();
    expect(sanitizeMediaClip({ ...good, sizeBytes: -5 })).toBeNull();

    const minimal = sanitizeMediaClip({ id: 'x1', fileName: 'clip.webm', signatureId: 'webm', importedAt: '2026-12-25T10:00:00.000Z', sizeBytes: 0 });
    expect(minimal).toMatchObject({
      id: 'x1',
      extension: 'webm',
      formatLabel: 'WebM / Matroska video',
      container: 'Matroska / EBML',
      probeNotes: [],
      width: null,
      height: null,
      durationSeconds: null,
      codec: null,
      fps: null,
      extMismatch: null,
      lastOpenedAt: null,
    });
  });

  it('sanitizes a clip list: drops damaged rows, dedupes ids, sorts newest first, caps the rows', () => {
    const base = sampleClip();
    const rows = [
      { ...base, id: 'old', importedAt: '2026-12-01T00:00:00.000Z', lastOpenedAt: null },
      { ...base, id: 'bad', sizeBytes: 'huge' },
      { ...base, id: 'new', importedAt: '2026-12-20T00:00:00.000Z', lastOpenedAt: '2026-12-24T00:00:00.000Z' },
      { ...base, id: 'old', importedAt: '2026-12-02T00:00:00.000Z', lastOpenedAt: null },
      { ...base, id: 'mid', importedAt: '2026-12-10T00:00:00.000Z', lastOpenedAt: null },
    ];
    const list = sanitizeMediaClips(rows);
    expect(list.map((c) => c.id)).toEqual(['new', 'mid', 'old']);

    const many = Array.from({ length: MEDIA_CLIP_MAX_ROWS + 5 }, (_, i) => ({
      ...base,
      id: `c${i}`,
      importedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
      lastOpenedAt: null,
    }));
    const capped = sanitizeMediaClips(many);
    expect(capped.length).toBe(MEDIA_CLIP_MAX_ROWS);
    expect(capped[0]!.id).toBe(`c${MEDIA_CLIP_MAX_ROWS + 4}`);
  });

  it('publishes the documented limits', () => {
    expect(MEDIA_HEAD_BYTES).toBe(1_000_000);
    expect(MEDIA_TAIL_BYTES).toBe(2_000_000);
    expect(MAX_MEDIA_BYTES).toBe(4 * 1024 * 1024 * 1024);
    expect(MEDIA_CLIP_MAX_ROWS).toBe(200);
    expect([...DEFAULT_PLAYABLE_EXTENSIONS].sort()).toEqual(['mkv', 'mov', 'mp4', 'webm']);
  });
});
