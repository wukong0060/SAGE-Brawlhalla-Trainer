/**
 * Bounded header probes for the Lab inspector (Track A, phase 3; ADR 0010).
 * Each probe reads only fields stored in a file's header — dimensions, duration,
 * sample rate, codec id — from the bytes already in memory. Nothing decodes pixel,
 * audio or video payloads, and nothing here is stored or sent anywhere.
 */

import { probeAvi } from './bifrost';

export interface HeaderField {
  label: string;
  value: string;
}

export interface HeaderProbe {
  /** Signature id this probe belongs to. */
  format: string;
  kind: 'image' | 'audio' | 'video';
  width: number | null;
  height: number | null;
  fps: number | null;
  durationSeconds: number | null;
  sampleRate: number | null;
  channels: number | null;
  bitsPerSample: number | null;
  codec: string | null;
  fields: HeaderField[];
  /** What the values are and where they came from, including what could not be read. */
  notes: string[];
}

export type HeaderProbeResult = { ok: true; probe: HeaderProbe } | { ok: false; errors: string[] };

/** Signature ids that have a header probe. */
export const HEADER_PROBE_IDS: readonly string[] = ['avi', 'mp4', 'webm', 'flv', 'png', 'jpeg', 'webp', 'bmp', 'tiff', 'wav', 'flac', 'ogg', 'mp3'];

const EMPTY = {
  width: null as number | null,
  height: null as number | null,
  fps: null as number | null,
  durationSeconds: null as number | null,
  sampleRate: null as number | null,
  channels: null as number | null,
  bitsPerSample: null as number | null,
  codec: null as string | null,
};

function base(format: string, kind: HeaderProbe['kind']): HeaderProbe {
  return { format, kind, ...EMPTY, fields: [], notes: [] };
}

/* ------------------------------------------------------------------ */
/* Byte helpers (bounds-safe; return null when outside the bytes)      */
/* ------------------------------------------------------------------ */

const dv = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function u16be(b: Uint8Array, o: number): number | null {
  return o < 0 || o + 2 > b.length ? null : (b[o]! << 8) | b[o + 1]!;
}
function u16le(b: Uint8Array, o: number): number | null {
  return o < 0 || o + 2 > b.length ? null : b[o]! | (b[o + 1]! << 8);
}
function u32be(b: Uint8Array, o: number): number | null {
  return o < 0 || o + 4 > b.length ? null : ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;
}
function u32le(b: Uint8Array, o: number): number | null {
  return o < 0 || o + 4 > b.length ? null : (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
}
function i32le(b: Uint8Array, o: number): number | null {
  if (o < 0 || o + 4 > b.length) return null;
  return b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24);
}
function fourcc(b: Uint8Array, o: number): string {
  if (o < 0 || o + 4 > b.length) return '';
  return String.fromCharCode(b[o]!, b[o + 1]!, b[o + 2]!, b[o + 3]!);
}
function asciiAt(b: Uint8Array, o: number, text: string): boolean {
  if (o < 0 || o + text.length > b.length) return false;
  for (let i = 0; i < text.length; i++) if (b[o + i] !== text.charCodeAt(i)) return false;
  return true;
}
function round(n: number, digits = 3): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/* ------------------------------------------------------------------ */
/* Image probes                                                        */
/* ------------------------------------------------------------------ */

function probePng(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 33 || !asciiAt(bytes, 12, 'IHDR')) return { ok: false, errors: ['no IHDR chunk in the first 33 bytes'] };
  const width = u32be(bytes, 16)!;
  const height = u32be(bytes, 20)!;
  const bitDepth = bytes[24]!;
  const colourType = bytes[25]!;
  if (width === 0 || height === 0) return { ok: false, errors: ['IHDR has zero width or height'] };
  const colourNames: Record<number, string> = { 0: 'grayscale', 2: 'truecolour', 3: 'indexed', 4: 'grayscale + alpha', 6: 'truecolour + alpha' };
  const p = base('png', 'image');
  p.width = width;
  p.height = height;
  p.bitsPerSample = bitDepth;
  p.fields.push({ label: 'Bit depth', value: `${bitDepth}-bit` }, { label: 'Colour type', value: colourNames[colourType] ?? `code ${colourType}` });
  p.notes.push('Dimensions read from the IHDR chunk; pixel data is not decoded.');
  return { ok: true, probe: p };
}

const JPEG_SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function probeJpeg(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { ok: false, errors: ['missing JPEG SOI marker'] };
  let i = 2;
  for (let guard = 0; guard < 512 && i + 3 < bytes.length; guard++) {
    if (bytes[i] !== 0xff) return { ok: false, errors: [`invalid marker at byte ${i}`] };
    while (i < bytes.length && bytes[i] === 0xff) i++;
    if (i >= bytes.length) break;
    const marker = bytes[i]!;
    i++;
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const len = u16be(bytes, i);
    if (len === null || len < 2) return { ok: false, errors: ['truncated segment length'] };
    if (JPEG_SOF.has(marker)) {
      if (i + 8 > bytes.length) return { ok: false, errors: ['frame header lies beyond the bytes read'] };
      const precision = bytes[i + 2]!;
      const height = u16be(bytes, i + 3)!;
      const width = u16be(bytes, i + 5)!;
      const components = bytes[i + 7]!;
      if (width === 0 || height === 0) return { ok: false, errors: ['frame header has zero width or height'] };
      const p = base('jpeg', 'image');
      p.width = width;
      p.height = height;
      p.bitsPerSample = precision;
      p.codec = marker === 0xc2 ? 'Progressive JPEG' : marker === 0xc0 || marker === 0xc1 ? 'Baseline JPEG' : `JPEG (SOF 0x${marker.toString(16)})`;
      p.fields.push({ label: 'Components', value: String(components) });
      p.notes.push('Dimensions read from the frame header (SOF); pixel data is not decoded.');
      return { ok: true, probe: p };
    }
    i += len;
  }
  return { ok: false, errors: ['no frame header (SOF) before the image data inside the bytes read'] };
}

function probeWebp(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 16 || fourcc(bytes, 0) !== 'RIFF' || fourcc(bytes, 8) !== 'WEBP') return { ok: false, errors: ['missing RIFF/WEBP header'] };
  const chunk = fourcc(bytes, 12);
  const p = base('webp', 'image');
  if (chunk === 'VP8 ' && bytes.length >= 30) {
    if (!(bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a)) return { ok: false, errors: ['VP8 start code missing (not a keyframe)'] };
    p.width = u16le(bytes, 26)! & 0x3fff;
    p.height = u16le(bytes, 28)! & 0x3fff;
    p.codec = 'WebP lossy (VP8)';
  } else if (chunk === 'VP8L' && bytes.length >= 25) {
    if (bytes[20] !== 0x2f) return { ok: false, errors: ['VP8L signature byte missing'] };
    const bits = u32le(bytes, 21)!;
    p.width = (bits & 0x3fff) + 1;
    p.height = ((bits >>> 14) & 0x3fff) + 1;
    p.codec = 'WebP lossless (VP8L)';
  } else if (chunk === 'VP8X' && bytes.length >= 30) {
    p.width = (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16)) + 1;
    p.height = (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16)) + 1;
    p.codec = 'WebP extended (VP8X)';
  } else {
    return { ok: false, errors: [`unsupported or truncated WebP chunk "${chunk || '?'}"`] };
  }
  if (!p.width || !p.height) return { ok: false, errors: ['WebP header has zero width or height'] };
  p.notes.push('Dimensions read from the first WebP chunk; pixel data is not decoded.');
  return { ok: true, probe: p };
}

function probeBmp(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 26 || !asciiAt(bytes, 0, 'BM')) return { ok: false, errors: ['missing BM header'] };
  const dibSize = u32le(bytes, 14)!;
  const p = base('bmp', 'image');
  if (dibSize === 12) {
    p.width = u16le(bytes, 18)!;
    p.height = u16le(bytes, 20)!;
    p.bitsPerSample = u16le(bytes, 24)!;
    p.codec = 'BITMAPCOREHEADER';
  } else if (dibSize >= 40) {
    p.width = i32le(bytes, 18)!;
    const rawHeight = i32le(bytes, 22)!;
    p.height = Math.abs(rawHeight);
    p.bitsPerSample = u16le(bytes, 28)!;
    const compression = u32le(bytes, 30)!;
    const names: Record<number, string> = { 0: 'BI_RGB', 1: 'BI_RLE8', 2: 'BI_RLE4', 3: 'BI_BITFIELDS', 4: 'BI_JPEG', 5: 'BI_PNG' };
    p.fields.push({ label: 'Compression', value: names[compression] ?? `code ${compression}` }, { label: 'DIB header', value: `${dibSize} bytes` });
    if (rawHeight < 0) p.fields.push({ label: 'Row order', value: 'top-down' });
  } else {
    return { ok: false, errors: [`unrecognised DIB header size ${dibSize}`] };
  }
  if (!p.width || !p.height) return { ok: false, errors: ['BMP header has zero width or height'] };
  p.notes.push('Dimensions read from the DIB header; pixel data is not decoded.');
  return { ok: true, probe: p };
}

function probeTiff(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 8) return { ok: false, errors: ['file is smaller than a TIFF header'] };
  const little = bytes[0] === 0x49 && bytes[1] === 0x49;
  const big = bytes[0] === 0x4d && bytes[1] === 0x4d;
  if (!little && !big) return { ok: false, errors: ['missing TIFF byte-order mark'] };
  const r16 = (o: number) => (little ? u16le(bytes, o) : u16be(bytes, o));
  const r32 = (o: number) => (little ? u32le(bytes, o) : u32be(bytes, o));
  if (r16(2) !== 42) return { ok: false, errors: ['TIFF magic number is not 42'] };
  const ifd = r32(4)!;
  if (ifd + 2 > bytes.length) return { ok: false, errors: ['first IFD lies beyond the bytes read'] };
  const count = r16(ifd)!;
  if (count === 0 || count > 1024) return { ok: false, errors: ['first IFD has no usable entries'] };
  let width: number | null = null;
  let height: number | null = null;
  let bits: number | null = null;
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > bytes.length) break;
    const tag = r16(entry)!;
    const type = r16(entry + 2)!;
    const value = r32(entry + 8)!;
    if (tag !== 256 && tag !== 257 && tag !== 258) continue;
    let n: number | null = null;
    if (type === 3) n = r16(entry + 8);
    else if (type === 4) n = value;
    if (n === null) continue;
    if (tag === 256) width = n;
    else if (tag === 257) height = n;
    else bits = n;
  }
  if (!width || !height) return { ok: false, errors: ['no width/height tags in the first IFD'] };
  const p = base('tiff', 'image');
  p.width = width;
  p.height = height;
  p.bitsPerSample = bits;
  p.fields.push({ label: 'Byte order', value: little ? 'little-endian (II)' : 'big-endian (MM)' });
  p.notes.push('Dimensions read from the first IFD only; pixel data is not decoded.');
  return { ok: true, probe: p };
}

/* ------------------------------------------------------------------ */
/* Audio probes                                                        */
/* ------------------------------------------------------------------ */

function probeWav(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 12 || fourcc(bytes, 0) !== 'RIFF' || fourcc(bytes, 8) !== 'WAVE') return { ok: false, errors: ['missing RIFF/WAVE header'] };
  const p = base('wav', 'audio');
  let fmt = false;
  let dataSize: number | null = null;
  let byteRate: number | null = null;
  let i = 12;
  for (let guard = 0; guard < 64 && i + 8 <= bytes.length; guard++) {
    const id = fourcc(bytes, i);
    const size = u32le(bytes, i + 4)!;
    const body = i + 8;
    if (id === 'fmt ' && size >= 16 && body + 16 <= bytes.length) {
      const tag = u16le(bytes, body)!;
      p.channels = u16le(bytes, body + 2)!;
      p.sampleRate = u32le(bytes, body + 4)!;
      byteRate = u32le(bytes, body + 8)!;
      p.bitsPerSample = u16le(bytes, body + 14)!;
      const names: Record<number, string> = { 1: 'PCM', 3: 'IEEE float', 6: 'A-law', 7: 'mu-law', 0xfffe: 'WAVE_FORMAT_EXTENSIBLE' };
      p.codec = names[tag] ?? `format code ${tag}`;
      fmt = true;
    } else if (id === 'data') {
      dataSize = size;
    }
    const next = body + size + (size & 1);
    if (next <= i || next > bytes.length) break;
    i = next;
  }
  if (!fmt) return { ok: false, errors: ['no fmt chunk inside the bytes read'] };
  if (byteRate && dataSize !== null) {
    p.durationSeconds = round(dataSize / byteRate);
    p.fields.push({ label: 'Data bytes (header)', value: String(dataSize) }, { label: 'Byte rate', value: `${byteRate} B/s` });
  }
  p.notes.push('Chunk sizes are taken from the header; audio samples are not decoded.');
  return { ok: true, probe: p };
}

function probeFlac(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 42 || !asciiAt(bytes, 0, 'fLaC')) return { ok: false, errors: ['missing fLaC marker or STREAMINFO block'] };
  if ((bytes[4]! & 0x7f) !== 0) return { ok: false, errors: ['first metadata block is not STREAMINFO'] };
  const blockLen = (bytes[5]! << 16) | (bytes[6]! << 8) | bytes[7]!;
  if (blockLen < 34) return { ok: false, errors: ['STREAMINFO block is too short'] };
  const o = 8 + 10;
  const sampleRate = (bytes[o]! << 12) | (bytes[o + 1]! << 4) | (bytes[o + 2]! >> 4);
  const channels = ((bytes[o + 2]! >> 1) & 0x07) + 1;
  const bits = (((bytes[o + 2]! & 0x01) << 4) | (bytes[o + 3]! >> 4)) + 1;
  const totalHi = bytes[o + 3]! & 0x0f;
  const totalLo = u32be(bytes, o + 4)!;
  const totalSamples = totalHi * 0x100000000 + totalLo;
  const p = base('flac', 'audio');
  p.sampleRate = sampleRate || null;
  p.channels = channels;
  p.bitsPerSample = bits;
  p.codec = 'FLAC';
  p.fields.push({ label: 'Total samples (header)', value: String(totalSamples) });
  if (sampleRate > 0 && totalSamples > 0) p.durationSeconds = round(totalSamples / sampleRate);
  p.notes.push('Fields read from the STREAMINFO block; audio frames are not decoded.');
  return { ok: true, probe: p };
}

function probeOgg(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 28 || !asciiAt(bytes, 0, 'OggS')) return { ok: false, errors: ['missing OggS page header'] };
  const segments = bytes[26]!;
  const tableStart = 27;
  if (tableStart + segments >= bytes.length) return { ok: false, errors: ['first Ogg page table lies beyond the bytes read'] };
  let payloadLen = 0;
  for (let i = 0; i < segments; i++) payloadLen += bytes[tableStart + i]!;
  const payload = tableStart + segments;
  if (payload + Math.min(payloadLen, 30) > bytes.length) return { ok: false, errors: ['first Ogg packet lies beyond the bytes read'] };
  const p = base('ogg', 'audio');
  if (bytes[payload] === 0x01 && asciiAt(bytes, payload + 1, 'vorbis')) {
    if (payload + 30 > bytes.length) return { ok: false, errors: ['Vorbis identification header is truncated'] };
    p.codec = 'Vorbis';
    p.channels = bytes[payload + 11]!;
    p.sampleRate = u32le(bytes, payload + 12)!;
    const nominal = i32le(bytes, payload + 20);
    if (nominal !== null && nominal > 0) p.fields.push({ label: 'Nominal bitrate', value: `${Math.round(nominal / 1000)} kb/s` });
  } else if (asciiAt(bytes, payload, 'OpusHead')) {
    if (payload + 19 > bytes.length) return { ok: false, errors: ['OpusHead identification header is truncated'] };
    p.codec = 'Opus';
    p.channels = bytes[payload + 9]!;
    p.sampleRate = 48000;
    p.fields.push({ label: 'Input rate (header)', value: `${u32le(bytes, payload + 12)} Hz` });
  } else {
    return { ok: false, errors: ['first Ogg packet is neither Vorbis nor Opus'] };
  }
  p.notes.push('Fields read from the first Ogg page only; duration needs the last page and is not read, packets are not decoded.');
  return { ok: true, probe: p };
}

const MP3_BITRATES: Record<string, readonly number[]> = {
  '1-1': [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  '1-2': [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  '1-3': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  '2-1': [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  '2-2': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  '2-3': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};

function probeMp3(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 4) return { ok: false, errors: ['file is smaller than an MP3 frame header'] };
  let start = 0;
  if (asciiAt(bytes, 0, 'ID3') && bytes.length >= 10) {
    const size = ((bytes[6]! & 0x7f) << 21) | ((bytes[7]! & 0x7f) << 14) | ((bytes[8]! & 0x7f) << 7) | (bytes[9]! & 0x7f);
    start = 10 + size;
    if (start + 4 > bytes.length) return { ok: false, errors: ['the ID3v2 tag extends beyond the bytes read'] };
  }
  const limit = Math.min(bytes.length - 4, start + 65_536);
  for (let i = start; i <= limit; i++) {
    if (bytes[i] !== 0xff || (bytes[i + 1]! & 0xe0) !== 0xe0) continue;
    const h = u32be(bytes, i)!;
    const versionBits = (h >>> 19) & 3;
    const layerBits = (h >>> 17) & 3;
    const bitrateIdx = (h >>> 12) & 15;
    const sampleIdx = (h >>> 10) & 3;
    const channelMode = (h >>> 6) & 3;
    if (versionBits === 1 || layerBits === 0 || bitrateIdx === 0 || bitrateIdx === 15 || sampleIdx === 3) continue;
    const mpeg1 = versionBits === 3;
    const versionName = mpeg1 ? '1' : versionBits === 2 ? '2' : '2.5';
    const baseRate = [44100, 48000, 32000][sampleIdx]!;
    const sampleRate = mpeg1 ? baseRate : versionBits === 2 ? baseRate / 2 : baseRate / 4;
    const table = MP3_BITRATES[`${mpeg1 ? 1 : 2}-${layerBits === 1 ? 3 : layerBits === 2 ? 2 : 1}`]!;
    const bitrate = table[bitrateIdx]!;
    const p = base('mp3', 'audio');
    const layerName = layerBits === 1 ? 'III' : layerBits === 2 ? 'II' : 'I';
    p.codec = `MPEG-${versionName} Layer ${layerName}`;
    p.sampleRate = sampleRate;
    p.channels = channelMode === 3 ? 1 : 2;
    p.fields.push({ label: 'Bitrate (header)', value: `${bitrate} kb/s` }, { label: 'Frame header at byte', value: String(i) });
    if (start > 0) p.fields.push({ label: 'ID3v2 tag', value: `${start - 10} bytes (skipped)` });
    p.notes.push('Fields read from the first valid frame header; audio frames are not decoded and duration is not estimated.');
    return { ok: true, probe: p };
  }
  return { ok: false, errors: ['no valid MPEG audio frame header inside the bytes read'] };
}

/* ------------------------------------------------------------------ */
/* Video probes                                                        */
/* ------------------------------------------------------------------ */

function probeMp4(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 16) return { ok: false, errors: ['file is smaller than an MP4 box header'] };
  const view = dv(bytes);
  interface Box {
    type: string;
    start: number;
    body: number;
    end: number;
    truncated: boolean;
  }
  const boxes = (from: number, to: number, limit = 256): Box[] => {
    const out: Box[] = [];
    let pos = from;
    for (let guard = 0; guard < limit && pos + 8 <= to; guard++) {
      const size32 = view.getUint32(pos, false);
      const type = fourcc(bytes, pos + 4);
      let size = size32;
      let header = 8;
      if (size32 === 1) {
        if (pos + 16 > to) break;
        const hi = view.getUint32(pos + 8, false);
        const lo = view.getUint32(pos + 12, false);
        size = hi * 0x100000000 + lo;
        header = 16;
      } else if (size32 === 0) {
        size = to - pos;
      }
      if (size < header) break;
      const body = pos + header;
      const end = body + (size - header);
      const truncated = end > to;
      out.push({ type, start: pos, body, end: truncated ? to : end, truncated });
      if (size === 0 || end <= pos) break;
      pos = end;
    }
    return out;
  };

  const top = boxes(0, bytes.length);
  const brand = top.find((b) => b.type === 'ftyp');
  const moov = top.find((b) => b.type === 'moov');
  if (!moov) {
    return { ok: false, errors: ['no moov box inside the bytes read (the movie header may be at the end of the file)'] };
  }
  const p = base('mp4', 'video');
  if (brand && brand.body + 8 <= bytes.length) p.fields.push({ label: 'Major brand', value: fourcc(bytes, brand.body) });
  let timescale = 0;
  let durationTicks = 0;
  for (const b of boxes(moov.body, moov.end)) {
    if (b.type === 'mvhd' && b.body + 20 <= bytes.length) {
      const version = bytes[b.body]!;
      if (version === 1 && b.body + 40 <= bytes.length) {
        timescale = view.getUint32(b.body + 20, false);
        const hi = view.getUint32(b.body + 24, false);
        durationTicks = hi === 0 ? view.getUint32(b.body + 28, false) : hi * 0x100000000 + view.getUint32(b.body + 28, false);
      } else if (version === 0 && b.body + 20 <= bytes.length) {
        timescale = view.getUint32(b.body + 12, false);
        durationTicks = view.getUint32(b.body + 16, false);
      }
    } else if (b.type === 'trak' && p.width === null) {
      for (const t of boxes(b.body, b.end)) {
        if (t.type !== 'tkhd') continue;
        const version = bytes[t.body]!;
        const off = t.body + (version === 1 ? 88 : 76);
        if (off + 8 > bytes.length) continue;
        const w = view.getUint32(off, false) / 65536;
        const h = view.getUint32(off + 4, false) / 65536;
        if (w > 0 && h > 0) {
          p.width = Math.round(w);
          p.height = Math.round(h);
          break;
        }
      }
    }
  }
  if (timescale > 0 && durationTicks > 0) {
    p.durationSeconds = round(durationTicks / timescale);
    p.fields.push({ label: 'Movie timescale', value: `${timescale} ticks/s` }, { label: 'Movie duration (movie header ticks)', value: String(durationTicks) });
  }
  if (p.width === null && p.height === null) p.notes.push('No track dimensions found in a tkhd header inside the bytes read.');
  if (moov.truncated) p.notes.push('The moov box extends beyond the bytes read; fields after that point are not shown.');
  p.notes.push('Top-level boxes are read from the header bytes only; media data is never decoded.');
  return { ok: true, probe: p };
}

/**
 * Read an MP4 movie header found in a tail window, for files whose moov box
 * sits after the media data. Scans the window for a complete top-level moov
 * box and runs the same box parser as the leading-bytes probe.
 */
export function probeMp4Tail(tail: Uint8Array): HeaderProbeResult {
  if (tail.length < 16) return { ok: false, errors: ['the tail window is too small to hold a moov box'] };
  for (let pos = 0; pos + 8 <= tail.length; pos++) {
    if (fourcc(tail, pos + 4) !== 'moov') continue;
    const size32 = u32be(tail, pos)!;
    let header = 8;
    let size = size32;
    if (size32 === 1) {
      if (pos + 16 > tail.length) continue;
      const hi = u32be(tail, pos + 8)!;
      const lo = u32be(tail, pos + 12)!;
      size = hi * 0x100000000 + lo;
      header = 16;
    } else if (size32 === 0) {
      size = tail.length - pos;
    }
    if (size < header || size > tail.length - pos) continue;
    const r = probeMp4(tail.subarray(pos, pos + size));
    if (r.ok) {
      r.probe.notes.push('The moov box was found in the tail window, after the media data.');
      return r;
    }
  }
  return { ok: false, errors: ['no complete moov box found in the tail window'] };
}

/* ------------------------------------------------------------------ */
/* Matroska / WebM (EBML)                                              */
/* ------------------------------------------------------------------ */

interface EbmlInfo {
  docType: string | null;
  timecodeScale: number;
  durationRaw: number | null;
  tracks: { type: number; codec: string | null; width: number | null; height: number | null; channels: number | null; sampleRate: number | null }[];
}

function readEbmlId(bytes: Uint8Array, pos: number, end: number): { id: number; next: number } | null {
  if (pos >= end) return null;
  const first = bytes[pos]!;
  let len = 1;
  let mask = 0x80;
  while (len <= 4 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  if (len > 4 || pos + len > end) return null;
  let id = 0;
  for (let i = 0; i < len; i++) id = id * 256 + bytes[pos + i]!;
  return { id: id >>> 0, next: pos + len };
}

function readEbmlSize(bytes: Uint8Array, pos: number, end: number): { size: number; unknown: boolean; next: number } | null {
  if (pos >= end) return null;
  const first = bytes[pos]!;
  let len = 1;
  let mask = 0x80;
  while (len <= 8 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  if (len > 8 || pos + len > end) return null;
  let value = first & (mask - 1);
  let allOnes = (first & (mask - 1)) === mask - 1;
  for (let i = 1; i < len; i++) {
    const b = bytes[pos + i]!;
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }
  return { size: value, unknown: allOnes, next: pos + len };
}

function ebmlUint(bytes: Uint8Array, start: number, end: number): number {
  let v = 0;
  for (let i = start; i < end && i < start + 8; i++) v = v * 256 + bytes[i]!;
  return v;
}

function ebmlFloat(bytes: Uint8Array, start: number, end: number): number | null {
  const len = end - start;
  const view = dv(bytes);
  if (len === 4) return view.getFloat32(start, false);
  if (len === 8) return view.getFloat64(start, false);
  return null;
}

const EBML_SEGMENT = 0x18538067;
const EBML_INFO = 0x1549a966;
const EBML_TRACKS = 0x1654ae6b;
const EBML_TRACK_ENTRY = 0xae;
const EBML_VIDEO = 0xe0;
const EBML_AUDIO = 0xe1;

function parseEbml(bytes: Uint8Array, start: number, end: number, depth: number, info: EbmlInfo, currentTrack: EbmlInfo['tracks'][number] | null, budget: { n: number }): void {
  let pos = start;
  while (pos < end && budget.n > 0) {
    budget.n -= 1;
    const idRes = readEbmlId(bytes, pos, end);
    if (!idRes) return;
    const sizeRes = readEbmlSize(bytes, idRes.next, end);
    if (!sizeRes) return;
    const dataStart = sizeRes.next;
    const dataEnd = sizeRes.unknown ? end : Math.min(end, dataStart + sizeRes.size);
    const id = idRes.id;
    const isContainer = id === EBML_SEGMENT || id === EBML_INFO || id === EBML_TRACKS || id === EBML_TRACK_ENTRY || id === EBML_VIDEO || id === EBML_AUDIO || id === 0x1a45dfa3;
    if (isContainer) {
      if (depth < 8) {
        let track = currentTrack;
        if (id === EBML_TRACK_ENTRY) {
          track = { type: 0, codec: null, width: null, height: null, channels: null, sampleRate: null };
          info.tracks.push(track);
        }
        parseEbml(bytes, dataStart, dataEnd, depth + 1, info, track, budget);
      }
    } else if (id === 0x4282) {
      info.docType = decodeAscii(bytes, dataStart, dataEnd);
    } else if (id === 0x2ad7b1) {
      info.timecodeScale = ebmlUint(bytes, dataStart, dataEnd) || 1_000_000;
    } else if (id === 0x4489) {
      info.durationRaw = ebmlFloat(bytes, dataStart, dataEnd);
    } else if (id === 0x83 && currentTrack) {
      currentTrack.type = ebmlUint(bytes, dataStart, dataEnd);
    } else if (id === 0x86 && currentTrack) {
      currentTrack.codec = decodeAscii(bytes, dataStart, dataEnd);
    } else if (id === 0xb0 && currentTrack) {
      currentTrack.width = ebmlUint(bytes, dataStart, dataEnd);
    } else if (id === 0xba && currentTrack) {
      currentTrack.height = ebmlUint(bytes, dataStart, dataEnd);
    } else if (id === 0xb5 && currentTrack) {
      currentTrack.sampleRate = ebmlFloat(bytes, dataStart, dataEnd);
    } else if (id === 0x9f && currentTrack) {
      currentTrack.channels = ebmlUint(bytes, dataStart, dataEnd);
    }
    if (!sizeRes.unknown && dataEnd <= pos) return;
    pos = dataEnd;
  }
}

function decodeAscii(bytes: Uint8Array, start: number, end: number): string {
  let s = '';
  for (let i = start; i < Math.min(end, start + 64); i++) {
    const b = bytes[i]!;
    if (b === 0) break;
    s += String.fromCharCode(b);
  }
  return s;
}

function probeWebm(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 8 || !(bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)) {
    return { ok: false, errors: ['missing EBML header'] };
  }
  const info: EbmlInfo = { docType: null, timecodeScale: 1_000_000, durationRaw: null, tracks: [] };
  parseEbml(bytes, 0, bytes.length, 0, info, null, { n: 2048 });
  const video = info.tracks.find((t) => t.type === 1 && (t.width !== null || t.height !== null));
  const first = video ?? info.tracks[0];
  const p = base('webm', 'video');
  p.codec = video?.codec ?? first?.codec ?? null;
  if (video) {
    p.width = video.width;
    p.height = video.height;
  }
  const audio = info.tracks.find((t) => t.type === 2);
  if (audio) {
    p.channels = audio.channels;
    p.sampleRate = audio.sampleRate !== null ? Math.round(audio.sampleRate) : null;
  }
  if (info.durationRaw !== null && info.durationRaw > 0) {
    p.durationSeconds = round((info.durationRaw * info.timecodeScale) / 1e9);
    p.fields.push({ label: 'Timecode scale', value: `${info.timecodeScale} ns` });
  }
  if (info.docType) p.fields.push({ label: 'EBML doc type', value: info.docType });
  p.fields.push({ label: 'Tracks found in the header', value: String(info.tracks.length) });
  if (p.width === null && p.height === null) p.notes.push('No video track dimensions found inside the bytes read.');
  if (info.durationRaw === null) p.notes.push('The Duration element was not inside the bytes read, so duration is not shown.');
  p.notes.push('EBML elements are read from the header bytes only; clusters and frames are never decoded.');
  return { ok: true, probe: p };
}

/* ------------------------------------------------------------------ */
/* FLV (header + first onMetaData tag)                                 */
/* ------------------------------------------------------------------ */

function readAmfValue(bytes: Uint8Array, pos: number, end: number, depth = 0): { value: unknown; next: number } | null {
  if (pos >= end || depth > 4) return null;
  const type = bytes[pos]!;
  const p = pos + 1;
  const view = dv(bytes);
  if (type === 0) {
    if (p + 8 > end) return null;
    return { value: view.getFloat64(p, false), next: p + 8 };
  }
  if (type === 1) {
    if (p + 1 > end) return null;
    return { value: bytes[p] !== 0, next: p + 1 };
  }
  if (type === 2) {
    if (p + 2 > end) return null;
    const len = view.getUint16(p, false);
    if (p + 2 + len > end) return null;
    return { value: decodeAscii(bytes, p + 2, p + 2 + len), next: p + 2 + len };
  }
  if (type === 3 || type === 8) {
    let q = p + (type === 8 ? 4 : 0);
    const obj: Record<string, unknown> = {};
    for (let guard = 0; guard < 64 && q + 3 <= end; guard++) {
      const keyLen = view.getUint16(q, false);
      q += 2;
      if (keyLen === 0 && bytes[q] === 9) return { value: obj, next: q + 1 };
      if (q + keyLen > end) return null;
      const key = decodeAscii(bytes, q, q + keyLen);
      q += keyLen;
      const val = readAmfValue(bytes, q, end, depth + 1);
      if (!val) return null;
      obj[key] = val.value;
      q = val.next;
    }
    return { value: obj, next: q };
  }
  if (type === 5 || type === 6) return { value: null, next: p };
  if (type === 10) {
    if (p + 4 > end) return null;
    const count = view.getUint32(p, false);
    const arr: unknown[] = [];
    let q = p + 4;
    for (let i = 0; i < Math.min(count, 64); i++) {
      const val = readAmfValue(bytes, q, end, depth + 1);
      if (!val) break;
      arr.push(val.value);
      q = val.next;
    }
    return { value: arr, next: q };
  }
  return null;
}

function probeFlv(bytes: Uint8Array): HeaderProbeResult {
  if (bytes.length < 13 || !asciiAt(bytes, 0, 'FLV') || bytes[3] !== 1) return { ok: false, errors: ['missing FLV header'] };
  const flags = bytes[4]!;
  const dataOffset = u32be(bytes, 5)!;
  const p = base('flv', 'video');
  p.codec = `FLV ${dataOffset >= 13 ? '(with extended data offset)' : '(header only)'}`;
  p.fields.push({ label: 'Header flags', value: `${flags & 0x01 ? 'video' : 'no video'}${flags & 0x04 ? ' + audio' : ''}` }, { label: 'Data offset', value: `${dataOffset} bytes` });
  const tag = dataOffset + 4;
  if (tag + 11 <= bytes.length && bytes[tag] === 18) {
    const dataSize = (bytes[tag + 1]! << 16) | (bytes[tag + 2]! << 8) | bytes[tag + 3]!;
    const body = tag + 11;
    const end = Math.min(bytes.length, body + dataSize);
    const name = readAmfValue(bytes, body, end);
    if (name && name.value === 'onMetaData') {
      const meta = readAmfValue(bytes, name.next, end);
      if (meta && typeof meta.value === 'object' && meta.value !== null) {
        const m = meta.value as Record<string, unknown>;
        const num = (k: string): number | null => (typeof m[k] === 'number' && Number.isFinite(m[k] as number) ? (m[k] as number) : null);
        p.width = num('width');
        p.height = num('height');
        p.fps = num('framerate');
        p.durationSeconds = num('duration');
        p.fields.push({ label: 'Metadata from first tag', value: 'onMetaData' });
      }
    }
  } else {
    p.notes.push('The first tag is not an onMetaData script tag, so dimensions, frame rate and duration are not shown.');
  }
  p.codec = 'FLV';
  p.notes.push('Only the file header and the first metadata tag (if any) are read; video and audio payloads are never decoded.');
  return { ok: true, probe: p };
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

/**
 * Read header fields for a detected signature. Returns null when the signature has
 * no probe (the inspector then shows the signature and reason only).
 */
export function probeHeader(signatureId: string, bytes: Uint8Array): HeaderProbeResult | null {
  try {
    switch (signatureId) {
      case 'avi': {
        const r = probeAvi(bytes);
        if (!r.ok) return { ok: false, errors: r.errors };
        const v = r.value;
        const p = base('avi', 'video');
        p.width = v.width;
        p.height = v.height;
        p.fps = v.fps !== null ? round(v.fps, 2) : null;
        p.durationSeconds = v.durationSeconds !== null ? round(v.durationSeconds, 2) : null;
        p.fields.push(
          { label: 'Frames (header)', value: String(v.totalFrames) },
          { label: 'Microseconds per frame', value: String(v.microSecPerFrame) },
          { label: 'RIFF size (header)', value: `${v.riffBytes} bytes` },
        );
        p.notes.push('Fields read from the avih main header; frames are not decoded.');
        return { ok: true, probe: p };
      }
      case 'mp4':
        return probeMp4(bytes);
      case 'webm':
        return probeWebm(bytes);
      case 'flv':
        return probeFlv(bytes);
      case 'png':
        return probePng(bytes);
      case 'jpeg':
        return probeJpeg(bytes);
      case 'webp':
        return probeWebp(bytes);
      case 'bmp':
        return probeBmp(bytes);
      case 'tiff':
        return probeTiff(bytes);
      case 'wav':
        return probeWav(bytes);
      case 'flac':
        return probeFlac(bytes);
      case 'ogg':
        return probeOgg(bytes);
      case 'mp3':
        return probeMp3(bytes);
      default:
        return null;
    }
  } catch {
    return { ok: false, errors: ['the header could not be read safely; nothing was decoded'] };
  }
}
