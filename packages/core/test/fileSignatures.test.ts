import { describe, expect, it } from 'vitest';
import { classifyTextHead, detectFileSignature, knownSignatures, looksLikeText } from '../src/index';

const ascii = (text: string): number[] => [...text].map((c) => c.charCodeAt(0));
const bytes = (...parts: (number[] | string)[]): Uint8Array =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? ascii(p) : p)));

describe('file signature detection', () => {
  it('names common media containers from their magic bytes', () => {
    expect(detectFileSignature(bytes('RIFF', [0, 0, 0, 0], 'AVI ', 'rest'))).toMatchObject({ id: 'avi', family: 'video', disposition: 'inspect-header', offset: 0 });
    expect(detectFileSignature(bytes('RIFF', [0, 0, 0, 0], 'WAVE', 'fmt '))).toMatchObject({ id: 'wav', family: 'audio' });
    expect(detectFileSignature(bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8 '))).toMatchObject({ id: 'webp', family: 'image' });
    expect(detectFileSignature(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'IHDR'))).toMatchObject({ id: 'png', family: 'image' });
    expect(detectFileSignature(bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF'))).toMatchObject({ id: 'jpeg' });
    expect(detectFileSignature(bytes('BM', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ id: 'bmp' });
    expect(detectFileSignature(bytes([0, 0, 0, 0x18], 'ftypisom', [0, 0, 0, 0]))).toMatchObject({ id: 'mp4', offset: 4 });
    expect(detectFileSignature(bytes([0x1a, 0x45, 0xdf, 0xa3], 'webm'))).toMatchObject({ id: 'webm' });
    expect(detectFileSignature(bytes('FLV', [0x01, 0, 0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ id: 'flv' });
    expect(detectFileSignature(bytes('fLaC', [0, 0, 0, 0]))).toMatchObject({ id: 'flac' });
    expect(detectFileSignature(bytes('OggS', [0, 0, 0, 0]))).toMatchObject({ id: 'ogg' });
    expect(detectFileSignature(bytes('ID3', [3, 0]))).toMatchObject({ id: 'mp3' });
    expect(detectFileSignature(bytes([0xff, 0xfb, 0x90, 0x00]))).toMatchObject({ id: 'mp3' });
    expect(detectFileSignature(bytes('SQLite format 3', [0, 0, 0]))).toMatchObject({ id: 'sqlite', family: 'data' });
    expect(detectFileSignature(bytes([0x50, 0x4b, 0x03, 0x04], 'zipdata'))).toMatchObject({ id: 'zip', family: 'archive' });
    expect(detectFileSignature(bytes('%PDF-1.7'))).toMatchObject({ id: 'pdf', family: 'document' });
  });

  it('detects a transport stream by its 188-byte sync bytes', () => {
    const ts = new Uint8Array(200);
    ts[0] = 0x47;
    ts[188] = 0x47;
    expect(detectFileSignature(ts)).toMatchObject({ id: 'mpeg-ts' });
    ts[188] = 0x00;
    expect(detectFileSignature(ts)).toBeNull();
  });

  it('flags executables, plugins and pickles for refusal', () => {
    for (const sample of [
      bytes('MZ', [0x90, 0, 3]),
      bytes([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1]),
      bytes([0xfe, 0xed, 0xfa, 0xce, 0, 0, 0, 0]),
      bytes([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0]),
      bytes([0x80, 0x04, 0x95, 0x10]),
      bytes('-----BEGIN PRIVATE KEY-----'),
    ]) {
      const match = detectFileSignature(sample);
      expect(match).not.toBeNull();
      expect(match?.disposition).toBe('refuse-run');
    }
    expect(knownSignatures().filter((s) => s.disposition === 'refuse-run').map((s) => s.id).sort()).toEqual([
      'elf', 'macho', 'pe', 'pem', 'pickle', 'wasm',
    ]);
  });

  it('returns null for unknown or text content and exposes every signature', () => {
    expect(detectFileSignature(bytes('hello world'))).toBeNull();
    expect(detectFileSignature(new Uint8Array(0))).toBeNull();
    const all = knownSignatures();
    expect(all.length).toBeGreaterThanOrEqual(20);
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
    for (const s of all) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.ext.length).toBeGreaterThan(0);
    }
  });
});

describe('text head classification', () => {
  it('classifies JSON, XML, notation, CSV and TSV heads', () => {
    expect(classifyTextHead('{"a":1}')).toBe('json');
    expect(classifyTextHead('  [1,2]')).toBe('json');
    expect(classifyTextHead('<?xml version="1.0"?><root/>')).toBe('xml');
    expect(classifyTextHead('236P')).toBe('fg-notation');
    expect(classifyTextHead('5LP~2K>236K\n')).toBe('fg-notation');
    expect(classifyTextHead('66')).toBe('fg-notation');
    expect(classifyTextHead('a,b,c\n1,2,3\n')).toBe('csv');
    expect(classifyTextHead('a\tb\tc\n1\t2\t3\n')).toBe('tsv');
    expect(classifyTextHead('just some words\nand more words')).toBe('text');
    expect(classifyTextHead('')).toBe('text');
    expect(classifyTextHead('\uFEFF{"bom":true}')).toBe('json');
  });

  it('tells text-like bytes from binary', () => {
    expect(looksLikeText(bytes('hello\nworld\t!'))).toBe(true);
    expect(looksLikeText(bytes([0x00, 0x01, 0x02, 0x61]))).toBe(false);
    expect(looksLikeText(new Uint8Array(0))).toBe(false);
    expect(looksLikeText(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(false);
  });
});
