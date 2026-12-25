import { describe, expect, it } from 'vitest';
import { HEADER_PROBE_IDS, probeHeader } from '../src/index';

const chars = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
const be16 = (n: number): number[] => [(n >>> 8) & 0xff, n & 0xff];
const be32 = (n: number): number[] => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const le16 = (n: number): number[] => [n & 0xff, (n >>> 8) & 0xff];
const le32 = (n: number): number[] => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
const zeros = (n: number): number[] => new Array<number>(n).fill(0);
type Part = number | string | Part[];
const flatten = (parts: Part[]): number[] =>
  parts.flatMap((p) => (typeof p === 'string' ? chars(p) : typeof p === 'number' ? [p] : flatten(p)));
const flat = (parts: Part[]): Uint8Array => new Uint8Array(flatten(parts));
const f64 = (n: number, little = false): number[] => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, n, little);
  return [...b];
};
const box = (type: string, ...body: (number[] | string)[]): number[] => {
  const inner = body.flatMap((p) => (typeof p === 'string' ? chars(p) : p));
  return [...be32(8 + inner.length), ...chars(type), ...inner];
};

function samplePng(): Uint8Array {
  return flat([[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], be32(13), 'IHDR', be32(800), be32(600), [8, 6, 0, 0, 0], zeros(4)]);
}

function sampleJpeg(progressive = false): Uint8Array {
  return flat([[0xff, 0xd8], [0xff, 0xe0], be16(4), [0, 0], [0xff, progressive ? 0xc2 : 0xc0], be16(17), [8], be16(600), be16(800), [3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]]);
}

describe('image header probes', () => {
  it('reads PNG dimensions and colour type from IHDR', () => {
    const r = probeHeader('png', samplePng());
    expect(r).not.toBeNull();
    if (!r?.ok) throw new Error('expected png probe');
    expect(r.probe).toMatchObject({ format: 'png', kind: 'image', width: 800, height: 600, bitsPerSample: 8 });
    expect(r.probe.fields.find((f) => f.label === 'Colour type')?.value).toBe('truecolour + alpha');
    expect(probeHeader('png', flat([[0x89, 0x50, 0x4e, 0x47], zeros(40)]))).toMatchObject({ ok: false });
  });

  it('walks JPEG segments to the frame header', () => {
    const baseline = probeHeader('jpeg', sampleJpeg(false));
    if (!baseline?.ok) throw new Error('expected jpeg probe');
    expect(baseline.probe).toMatchObject({ width: 800, height: 600, bitsPerSample: 8, codec: 'Baseline JPEG' });
    const progressive = probeHeader('jpeg', sampleJpeg(true));
    if (!progressive?.ok) throw new Error('expected progressive jpeg probe');
    expect(progressive.probe.codec).toBe('Progressive JPEG');
    expect(probeHeader('jpeg', flat([[0xff, 0xd8], [0xff, 0xda], zeros(8)]))).toMatchObject({ ok: false });
  });

  it('reads WebP dimensions for VP8, VP8L and VP8X', () => {
    const lossy = flat(['RIFF', le32(30), 'WEBP', 'VP8 ', le32(10), [0, 0, 0], [0x9d, 0x01, 0x2a], le16(640), le16(360)]);
    const r1 = probeHeader('webp', lossy);
    if (!r1?.ok) throw new Error('expected vp8 probe');
    expect(r1.probe).toMatchObject({ width: 640, height: 360, codec: 'WebP lossy (VP8)' });

    const bits = 100 | (50 << 14);
    const lossless = flat(['RIFF', le32(30), 'WEBP', 'VP8L', le32(10), [0x2f], le32(bits), zeros(6)]);
    const r2 = probeHeader('webp', lossless);
    if (!r2?.ok) throw new Error('expected vp8l probe');
    expect(r2.probe).toMatchObject({ width: 101, height: 51, codec: 'WebP lossless (VP8L)' });

    const w = 799;
    const h = 599;
    const extended = flat(['RIFF', le32(30), 'WEBP', 'VP8X', le32(10), [0, 0, 0, 0], [w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff], [h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], zeros(2)]);
    const r3 = probeHeader('webp', extended);
    if (!r3?.ok) throw new Error('expected vp8x probe');
    expect(r3.probe).toMatchObject({ width: 800, height: 600, codec: 'WebP extended (VP8X)' });
  });

  it('reads BMP dimensions and top-down row order', () => {
    const bmp = flat(['BM', zeros(12), le32(40), le32(640), le32(-480), le16(1), le16(32), le32(0), zeros(16)]);
    const r = probeHeader('bmp', bmp);
    if (!r?.ok) throw new Error('expected bmp probe');
    expect(r.probe).toMatchObject({ width: 640, height: 480, bitsPerSample: 32 });
    expect(r.probe.fields.find((f) => f.label === 'Row order')?.value).toBe('top-down');

    const core = flat(['BM', zeros(12), le32(12), le16(100), le16(50), le16(1), le16(24)]);
    const rc = probeHeader('bmp', core);
    if (!rc?.ok) throw new Error('expected core bmp probe');
    expect(rc.probe).toMatchObject({ width: 100, height: 50, bitsPerSample: 24 });
  });

  it('reads TIFF dimensions from the first IFD in both byte orders', () => {
    const le = flat(['II', le16(42), le32(8), le16(2), le16(256), le16(4), le32(1), le32(320), le16(257), le16(4), le32(1), le32(200), le32(0)]);
    const r1 = probeHeader('tiff', le);
    if (!r1?.ok) throw new Error('expected tiff probe');
    expect(r1.probe).toMatchObject({ width: 320, height: 200 });
    const be = flat(['MM', be16(42), be32(8), be16(2), be16(256), be16(3), be32(1), be16(640), be16(0), be16(257), be16(3), be32(1), be16(480), be16(0), be32(0)]);
    const r2 = probeHeader('tiff', be);
    if (!r2?.ok) throw new Error('expected big-endian tiff probe');
    expect(r2.probe).toMatchObject({ width: 640, height: 480 });
    expect(probeHeader('tiff', flat(['II', le16(42), le32(999)]))?.ok).toBe(false);
  });
});

describe('audio header probes', () => {
  it('reads WAV format chunks and header duration', () => {
    const wav = flat(['RIFF', le32(100), 'WAVE', 'fmt ', le32(16), le16(1), le16(2), le32(44100), le32(176400), le16(4), le16(16), 'data', le32(352800)]);
    const r = probeHeader('wav', wav);
    if (!r?.ok) throw new Error('expected wav probe');
    expect(r.probe).toMatchObject({ sampleRate: 44100, channels: 2, bitsPerSample: 16, durationSeconds: 2, codec: 'PCM' });
    expect(probeHeader('wav', flat(['RIFF', le32(4), 'WAVE', 'data', le32(0)]))).toMatchObject({ ok: false });
  });

  it('reads FLAC STREAMINFO', () => {
    const flac = flat(['fLaC', [0x00], [0, 0, 34], zeros(10), [0x0a, 0xc4, 0x42, 0xf0, 0x00, 0x01, 0x58, 0x88], zeros(16)]);
    expect(flac.length).toBe(42);
    const r = probeHeader('flac', flac);
    if (!r?.ok) throw new Error('expected flac probe');
    expect(r.probe).toMatchObject({ sampleRate: 44100, channels: 2, bitsPerSample: 16, durationSeconds: 2, codec: 'FLAC' });
  });

  it('reads Vorbis and Opus identification headers from the first Ogg page', () => {
    const vorbisPayload = [0x01, ...chars('vorbis'), ...le32(0), [2], ...le32(44100), ...le32(0), ...le32(128000), ...le32(0), [0xb8], [1]];
    const vorbis = flat(['OggS', [0], [2], zeros(8), zeros(4), zeros(4), zeros(4), [1], [30], vorbisPayload]);
    const rv = probeHeader('ogg', vorbis);
    if (!rv?.ok) throw new Error('expected vorbis probe');
    expect(rv.probe).toMatchObject({ sampleRate: 44100, channels: 2, codec: 'Vorbis' });

    const opusPayload = [...chars('OpusHead'), [1], [2], [0, 0], ...le32(48000)];
    const opus = flat(['OggS', [0], [2], zeros(8), zeros(4), zeros(4), zeros(4), [1], [19], opusPayload, zeros(11)]);
    const ro = probeHeader('ogg', opus);
    if (!ro?.ok) throw new Error('expected opus probe');
    expect(ro.probe).toMatchObject({ sampleRate: 48000, channels: 2, codec: 'Opus' });
    expect(ro.probe.fields.find((f) => f.label === 'Input rate (header)')?.value).toBe('48000 Hz');
  });

  it('reads MP3 header fields after an ID3v2 tag and never estimates duration', () => {
    const withId3 = flat(['ID3', [4, 0], [0], [0, 0, 0, 0], [0xff, 0xfb, 0x90, 0x00]]);
    const r = probeHeader('mp3', withId3);
    if (!r?.ok) throw new Error('expected mp3 probe');
    expect(r.probe).toMatchObject({ codec: 'MPEG-1 Layer III', sampleRate: 44100, channels: 2, durationSeconds: null });
    expect(r.probe.fields.find((f) => f.label === 'Bitrate (header)')?.value).toBe('128 kb/s');
    const bare = probeHeader('mp3', flat([[0xff, 0xfb, 0x90, 0x00], zeros(8)]));
    if (!bare?.ok) throw new Error('expected bare mp3 probe');
    expect(bare.probe.codec).toBe('MPEG-1 Layer III');
    expect(probeHeader('mp3', flat(['ID3', [4, 0], [0], [0x7f, 0, 0, 0], zeros(4)]))).toMatchObject({ ok: false });
    expect(probeHeader('mp3', flat([zeros(16)]))).toMatchObject({ ok: false });
  });
});

describe('video header probes', () => {
  it('wraps the AVI header probe', () => {
    const avi = flat(['RIFF', le32(1000), 'AVI ', 'avih', le32(40), le32(33333), zeros(12), le32(300), zeros(12), le32(640), le32(360), zeros(24)]);
    const r = probeHeader('avi', avi);
    if (!r?.ok) throw new Error('expected avi probe');
    expect(r.probe).toMatchObject({ format: 'avi', kind: 'video', width: 640, height: 360, fps: 30, durationSeconds: 10 });
    expect(probeHeader('avi', flat(['RIFF', zeros(60)]))).toMatchObject({ ok: false });
  });

  it('walks MP4 boxes to mvhd and tkhd', () => {
    const ftyp = box('ftyp', 'isom', zeros(4));
    const mvhd = box('mvhd', zeros(4), zeros(8), be32(1000), be32(5000));
    const tkhdBody = [...zeros(76), ...be32(1280 << 16), ...be32(720 << 16)];
    expect(tkhdBody.length).toBe(84);
    const trak = box('trak', box('tkhd', tkhdBody));
    const moov = box('moov', mvhd, trak);
    const mp4 = flat([ftyp, moov]);
    const r = probeHeader('mp4', mp4);
    if (!r?.ok) throw new Error('expected mp4 probe');
    expect(r.probe).toMatchObject({ format: 'mp4', kind: 'video', width: 1280, height: 720, durationSeconds: 5 });
    expect(r.probe.fields.find((f) => f.label === 'Major brand')?.value).toBe('isom');
    expect(probeHeader('mp4', flat([ftyp]))).toMatchObject({ ok: false });
  });

  it('notes when the moov box extends beyond the bytes read', () => {
    const ftyp = box('ftyp', 'isom', zeros(4));
    const mvhd = box('mvhd', zeros(4), zeros(8), be32(1000), be32(2000));
    const moov = box('moov', mvhd, box('free', zeros(40)));
    const cut = flat([ftyp, moov]).subarray(0, 16 + 8 + 28);
    const r = probeHeader('mp4', cut);
    if (!r?.ok) throw new Error('expected partial mp4 probe');
    expect(r.probe.durationSeconds).toBe(2);
    expect(r.probe.notes.join(' ')).toContain('extends beyond the bytes read');
  });

  it('reads WebM/Matroska EBML Info and Tracks', () => {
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
    const webm = new Uint8Array([...ebml, 0x18, 0x53, 0x80, 0x67, 0xff, ...segmentBody]);
    const r = probeHeader('webm', webm);
    if (!r?.ok) throw new Error('expected webm probe');
    expect(r.probe).toMatchObject({ format: 'webm', kind: 'video', width: 1280, height: 720, durationSeconds: 5, codec: 'V_VP9' });
    expect(r.probe.fields.find((f) => f.label === 'EBML doc type')?.value).toBe('webm');
  });

  it('notes a missing WebM duration and a missing video track', () => {
    const ebml = [0x1a, 0x45, 0xdf, 0xa3, 0x84, 0x42, 0x82, 0x88, ...chars('webm')];
    const infoBody = [0x2a, 0xd7, 0xb1, 0x88, ...be32(0), ...be32(1_000_000)];
    const info = [0x15, 0x49, 0xa9, 0x66, 0x80 | infoBody.length, ...infoBody];
    const segment = [0x18, 0x53, 0x80, 0x67, 0xff, ...info];
    const r = probeHeader('webm', new Uint8Array([...ebml, ...segment]));
    if (!r?.ok) throw new Error('expected minimal webm probe');
    expect(r.probe.notes.join(' ')).toContain('Duration element was not inside');
    expect(r.probe.notes.join(' ')).toContain('No video track dimensions');
  });

  it('reads FLV header flags and onMetaData from the first script tag', () => {
    const amfString = (s: string): number[] => [0x02, ...be16(s.length), ...chars(s)];
    const amfNumber = (n: number): number[] => [0x00, ...f64(n)];
    const prop = (k: string, n: number): number[] => [...be16(k.length), ...chars(k), ...amfNumber(n)];
    const metaBody: Part[] = [
      amfString('onMetaData'),
      [0x08],
      be32(4),
      prop('width', 1280),
      prop('height', 720),
      prop('framerate', 30),
      prop('duration', 12.5),
      [0x00, 0x00, 0x09],
    ];
    const metaLen = flatten(metaBody).length;
    const header = [...chars('FLV'), 1, 0x05, ...be32(9)];
    const prev0 = be32(0);
    const tag = [18, (metaLen >> 16) & 0xff, (metaLen >> 8) & 0xff, metaLen & 0xff, 0, 0, 0, 0, 0, 0, 0];
    const r = probeHeader('flv', new Uint8Array([...header, ...prev0, ...tag, ...flatten(metaBody)]));
    if (!r?.ok) throw new Error('expected flv probe');
    expect(r.probe).toMatchObject({ format: 'flv', kind: 'video', width: 1280, height: 720, fps: 30, durationSeconds: 12.5 });
    expect(probeHeader('flv', new Uint8Array([...header, ...prev0, 0, 0, 0, 0, ...zeros(16)]))?.ok).toBe(true);
  });
});

describe('probe registry', () => {
  it('returns null for signatures without a probe and never throws on short or empty bytes', () => {
    expect(probeHeader('zip', new Uint8Array(16))).toBeNull();
    expect(probeHeader('sqlite', new Uint8Array(16))).toBeNull();
    expect(probeHeader('pe', new Uint8Array(16))).toBeNull();
    expect(HEADER_PROBE_IDS).toContain('avi');
    expect(HEADER_PROBE_IDS).toContain('mp4');
    expect(HEADER_PROBE_IDS).toContain('png');
    for (const id of HEADER_PROBE_IDS) {
      const empty = probeHeader(id, new Uint8Array(0));
      expect(empty).not.toBeNull();
      expect(empty?.ok).toBe(false);
      const junk = probeHeader(id, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));
      expect(junk?.ok).toBe(false);
    }
  });
});
