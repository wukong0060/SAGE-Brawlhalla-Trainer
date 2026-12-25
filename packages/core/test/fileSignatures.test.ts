import { describe, expect, it } from 'vitest';
import {
  TEXT_KINDS,
  classifyTextHead,
  crc32c,
  detectFileSignature,
  extensionMismatch,
  fileExtensionOf,
  inspectLeadingBytes,
  isRefusedTextKind,
  knownSignatures,
  looksLikeText,
  maskedCrc32c,
  textKindInfo,
  type FileSignatureSpec,
} from '../src/index';
import rawSignatures from '../../content/data/file-signatures.json';

const TABLE = rawSignatures.signatures as unknown as FileSignatureSpec[];

const ascii = (text: string): number[] => [...text].map((c) => c.charCodeAt(0));
const bytes = (...parts: (number[] | string)[]): Uint8Array =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? ascii(p) : p)));

describe('file signature detection', () => {
  it('names common media containers from their magic bytes', () => {
    expect(detectFileSignature(bytes('RIFF', [0, 0, 0, 0], 'AVI ', 'rest'), TABLE)).toMatchObject({ id: 'avi', family: 'video', disposition: 'inspect-header', offset: 0 });
    expect(detectFileSignature(bytes('RIFF', [0, 0, 0, 0], 'WAVE', 'fmt '), TABLE)).toMatchObject({ id: 'wav', family: 'audio' });
    expect(detectFileSignature(bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8 '), TABLE)).toMatchObject({ id: 'webp', family: 'image' });
    expect(detectFileSignature(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'IHDR'), TABLE)).toMatchObject({ id: 'png', family: 'image' });
    expect(detectFileSignature(bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF'), TABLE)).toMatchObject({ id: 'jpeg' });
    expect(detectFileSignature(bytes('BM', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'bmp' });
    expect(detectFileSignature(bytes([0, 0, 0, 0x18], 'ftypisom', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'mp4', offset: 4 });
    expect(detectFileSignature(bytes([0x1a, 0x45, 0xdf, 0xa3], 'webm'), TABLE)).toMatchObject({ id: 'webm' });
    expect(detectFileSignature(bytes('FLV', [0x01, 0, 0, 0, 0, 0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'flv' });
    expect(detectFileSignature(bytes('fLaC', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'flac' });
    expect(detectFileSignature(bytes('OggS', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'ogg' });
    expect(detectFileSignature(bytes('ID3', [3, 0]), TABLE)).toMatchObject({ id: 'mp3' });
    expect(detectFileSignature(bytes([0xff, 0xfb, 0x90, 0x00]), TABLE)).toMatchObject({ id: 'mp3' });
    expect(detectFileSignature(bytes('SQLite format 3', [0, 0, 0]), TABLE)).toMatchObject({ id: 'sqlite', family: 'data' });
    expect(detectFileSignature(bytes([0x50, 0x4b, 0x03, 0x04], 'zipdata'), TABLE)).toMatchObject({ id: 'zip', family: 'archive' });
    expect(detectFileSignature(bytes('%PDF-1.7'), TABLE)).toMatchObject({ id: 'pdf', family: 'document' });
    expect(detectFileSignature(bytes('FORM', [0, 0, 0, 0], 'AIFF'), TABLE)).toMatchObject({ id: 'aiff', family: 'audio' });
    expect(detectFileSignature(bytes('ORM', [0, 0, 0, 0], 'AIFF'), TABLE)).toBeNull();
  });

  it('names data and font formats the plans listed', () => {
    expect(detectFileSignature(bytes('PAR1', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'parquet', family: 'data' });
    expect(detectFileSignature(bytes('FEA1', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'feather' });
    expect(detectFileSignature(bytes('ARROW1', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'arrow' });
    expect(detectFileSignature(bytes('ORC', [0, 0, 0, 0]), TABLE)).toMatchObject({ id: 'orc' });
    expect(detectFileSignature(bytes([0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0]), TABLE)).toMatchObject({ id: 'hdf5' });
    expect(detectFileSignature(bytes([0x93], 'NUMPY', [0, 0]), TABLE)).toMatchObject({ id: 'npy' });
    expect(detectFileSignature(bytes([0x89], 'MCAP0', [0, 0]), TABLE)).toMatchObject({ id: 'mcap' });
    expect(detectFileSignature(bytes([0xd4, 0xc3, 0xb2, 0xa1], [0, 0]), TABLE)).toMatchObject({ id: 'pcap' });
    expect(detectFileSignature(bytes([0x0a, 0x0d, 0x0d, 0x0a], [0, 0]), TABLE)).toMatchObject({ id: 'pcapng' });
    expect(detectFileSignature(bytes('BLENDER', [0, 0]), TABLE)).toMatchObject({ id: 'blend' });
    expect(detectFileSignature(bytes([0, 1, 0, 0, 0], [0, 0]), TABLE)).toMatchObject({ id: 'ttf', family: 'font' });
    expect(detectFileSignature(bytes('OTTO', [0, 0]), TABLE)).toMatchObject({ id: 'otf', family: 'font' });
    expect(detectFileSignature(bytes([0x76, 0x2f, 0x31, 0x01], [0, 0]), TABLE)).toMatchObject({ id: 'exr', family: 'image' });
    expect(detectFileSignature(bytes([0, 0, 1, 0], [1, 0, 0, 0]), TABLE)).toMatchObject({ id: 'ico' });
    expect(detectFileSignature(bytes([0x49, 0x49, 0x2a, 0x00], [8, 0, 0, 0]), TABLE)).toMatchObject({ id: 'tiff' });
    expect(detectFileSignature(bytes([0x1f, 0x8b, 0x08, 0x00]), TABLE)).toMatchObject({ id: 'gzip', family: 'archive' });
  });

  it('detects a transport stream by its 188-byte sync bytes', () => {
    const ts = new Uint8Array(200);
    ts[0] = 0x47;
    ts[188] = 0x47;
    expect(detectFileSignature(ts, TABLE)).toMatchObject({ id: 'mpeg-ts' });
    ts[188] = 0x00;
    expect(detectFileSignature(ts, TABLE)).toBeNull();
  });

  it('treats a valid masked CRC32C on the first length field as a weak TFRecord hint', () => {
    const sample = new Uint8Array(16);
    const view = new DataView(sample.buffer);
    view.setUint32(0, 16, true);
    view.setUint32(4, 0, true);
    view.setUint32(8, maskedCrc32c(crc32c(sample, 0, 8)), true);
    expect(detectFileSignature(sample, TABLE)).toMatchObject({ id: 'tfrecord', family: 'data', disposition: 'inspect-header' });
    view.setUint32(8, (view.getUint32(8, true) ^ 1) >>> 0, true);
    expect(detectFileSignature(sample, TABLE)).toBeNull();
  });

  it('flags executables, plugins and pickles for refusal', () => {
    for (const sample of [
      bytes('MZ', [0x90, 0, 3]),
      bytes([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1]),
      bytes([0xfe, 0xed, 0xfa, 0xce, 0, 0, 0, 0]),
      bytes([0xcf, 0xfa, 0xed, 0xfe, 0, 0, 0, 0]),
      bytes([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0]),
      bytes([0x80, 0x02, 0x95, 0x10]),
      bytes([0x80, 0x05, 0x95, 0x10]),
      bytes('-----BEGIN PRIVATE KEY-----'),
    ]) {
      const match = detectFileSignature(sample, TABLE);
      expect(match).not.toBeNull();
      expect(match?.disposition).toBe('refuse-run');
    }
    expect(detectFileSignature(bytes([0x80, 0x01, 0x95, 0x10]), TABLE)).toBeNull();
    expect(knownSignatures(TABLE).filter((s) => s.disposition === 'refuse-run').map((s) => s.id).sort()).toEqual([
      'elf', 'macho', 'pe', 'pem', 'pickle', 'wasm',
    ]);
  });

  it('returns null for unknown or text content and exposes every signature', () => {
    expect(detectFileSignature(bytes('hello world'), TABLE)).toBeNull();
    expect(detectFileSignature(new Uint8Array(0), TABLE)).toBeNull();
    const all = knownSignatures(TABLE);
    expect(all).toEqual(knownSignatures(TABLE));
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
    for (const s of all) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.ext.length).toBeGreaterThan(0);
      expect(s.reason.length).toBeGreaterThan(0);
      expect(s.disposition === 'inspect-header' || s.disposition === 'refuse-run').toBe(true);
    }
    expect('match' in all[0]!).toBe(false);
  });
});

describe('CRC32C and masked CRC (TFRecord helper)', () => {
  it('matches the Castagnoli check vector', () => {
    expect(crc32c(bytes('123456789'))).toBe(0xe3069283);
  });
  it('masks by rotating right 15 and adding the TFRecord constant', () => {
    const crc = 0xe3069283;
    const expected = (((crc >>> 15) | (crc << 17)) + 0xa282ead8) >>> 0;
    expect(maskedCrc32c(crc)).toBe(expected);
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

  it('classifies JSON Lines and GeoJSON heuristics', () => {
    expect(classifyTextHead('{"a":1}\n{"a":2}\n{"a":3}')).toBe('jsonl');
    expect(classifyTextHead('{"type":"FeatureCollection","features":[]}')).toBe('geojson');
    expect(classifyTextHead('{"type":"Feature","geometry":null,"properties":{}}')).toBe('geojson');
    expect(classifyTextHead('{"type":"other"}')).toBe('json');
  });

  it('classifies markup, document and config heads', () => {
    expect(classifyTextHead('<!DOCTYPE html><html><body></body></html>')).toBe('html');
    expect(classifyTextHead('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).toBe('svg');
    expect(classifyTextHead('<?xml version="1.0"?>\n<graphml xmlns="x"></graphml>')).toBe('graphml');
    expect(classifyTextHead('Title\n=====\n\nSome text.')).toBe('rst');
    expect(classifyTextHead('\\documentclass{article}\n\\begin{document}\\end{document}')).toBe('tex');
    expect(classifyTextHead('---\ntitle: x\n```{r}\n1+1\n```')).toBe('rmd');
    expect(classifyTextHead('[package]\nname = "forge"\nversion = "1.0"')).toBe('toml');
    expect(classifyTextHead('[server]\nhost=localhost\nport=8080')).toBe('ini');
    expect(classifyTextHead('name: forge\nversion: 1\nowner: sage')).toBe('yaml');
    expect(classifyTextHead('# comment\nname: forge\nversion: 1')).toBe('yaml');
    expect(classifyTextHead('package train\n\ntrial: {\n  window: 20\n}')).toBe('cue');
    expect(classifyTextHead('9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08')).toBe('hash');
  });

  it('refuses PEM and shebang scripts by name', () => {
    expect(classifyTextHead('-----BEGIN CERTIFICATE-----\nMIIB')).toBe('pem');
    expect(classifyTextHead('#!/bin/sh\necho hi')).toBe('script');
    expect(classifyTextHead('#!/usr/bin/env python3\nprint(1)')).toBe('script');
    expect(isRefusedTextKind('pem')).toBe(true);
    expect(isRefusedTextKind('script')).toBe(true);
    expect(isRefusedTextKind('json')).toBe(false);
    expect(textKindInfo('json').label).toBe('JSON');
    expect(TEXT_KINDS.filter((t) => t.disposition === 'refuse-run').map((t) => t.id).sort()).toEqual(['pem', 'script']);
  });

  it('tells text-like bytes from binary', () => {
    expect(looksLikeText(bytes('hello\nworld\t!'))).toBe(true);
    expect(looksLikeText(bytes([0x00, 0x01, 0x02, 0x61]))).toBe(false);
    expect(looksLikeText(new Uint8Array(0))).toBe(false);
    expect(looksLikeText(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(false);
  });
});

describe('extension hints, mismatch and first-pass inspection', () => {
  it('reads extensions and warns when the name disagrees with the bytes', () => {
    expect(fileExtensionOf('C:\\clips\\match.MP4')).toBe('mp4');
    expect(fileExtensionOf('noext')).toBeNull();
    expect(fileExtensionOf('.hidden')).toBeNull();
    expect(extensionMismatch({ ext: ['png'], label: 'PNG image' }, 'shot.png')).toBeNull();
    expect(extensionMismatch({ ext: ['png'], label: 'PNG image' }, 'shot')).toBeNull();
    const warning = extensionMismatch({ ext: ['png'], label: 'PNG image' }, 'shot.bin');
    expect(warning).toContain('.bin');
    expect(warning).toContain('PNG image');
  });

  it('inspects an empty file, a refused binary, a header-only binary and a refused text file', () => {
    expect(inspectLeadingBytes('a.bin', new Uint8Array(0), TABLE)).toMatchObject({ kind: 'empty', format: null, refused: false, textKind: null });

    const exe = inspectLeadingBytes('tool.txt', bytes('MZ', [0x90, 0, 3, 0]), TABLE);
    expect(exe.kind).toBe('binary');
    expect(exe.refused).toBe(true);
    expect(exe.format).toMatchObject({ id: 'pe' });
    expect(exe.extMismatch).toContain('.txt');

    const png = inspectLeadingBytes('shot.png', bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 13], 'IHDR'), TABLE);
    expect(png).toMatchObject({ kind: 'binary', refused: false, extMismatch: null, textKind: null });
    expect(png.format).toMatchObject({ id: 'png' });

    const pemText = inspectLeadingBytes('id.pem', bytes('-----BEGIN PUBLIC KEY-----\nAAAA'), TABLE);
    expect(pemText).toMatchObject({ kind: 'binary', refused: true, textKind: null, extMismatch: null });
    expect(pemText.format).toMatchObject({ id: 'pem', disposition: 'refuse-run' });

    const script = inspectLeadingBytes('run.sh', bytes('#!/bin/sh\necho hi\n'), TABLE);
    expect(script).toMatchObject({ kind: 'text', refused: true, textKind: 'script', extMismatch: null });
    expect(script.format).toMatchObject({ id: 'script', disposition: 'refuse-run' });

    const json = inspectLeadingBytes('stats.json', bytes('{"type":"stats"}'), TABLE);
    expect(json).toMatchObject({ kind: 'text', refused: false, textKind: 'json', extMismatch: null });
    expect(json.format).toMatchObject({ id: 'json' });

    const unknown = inspectLeadingBytes('blob.dat', new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x00, 0x10, 0x20, 0x30]), TABLE);
    expect(unknown).toMatchObject({ kind: 'binary', format: null, refused: false, extMismatch: null });
  });
});
