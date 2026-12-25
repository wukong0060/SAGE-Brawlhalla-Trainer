/**
 * File signature sniffing for the Lab inspector (Track A, ADR 0009). Reads the first
 * bytes of a user-picked file and names what it is; nothing is decoded, executed,
 * parsed or stored. Executable and plugin containers are reported as refused.
 */

export type SignatureFamily = 'video' | 'image' | 'audio' | 'data' | 'executable' | 'document' | 'archive' | 'crypto' | 'text';

export interface FileSignature {
  id: string;
  label: string;
  family: SignatureFamily;
  /** Extensions this signature usually carries; an extension never decides on its own. */
  ext: string[];
  /** `inspect-header`: header may be read (e.g. AVI probe). `refuse-run`: named and refused. */
  disposition: 'inspect-header' | 'refuse-run';
}

export interface FileSignatureMatch extends FileSignature {
  /** Byte offset where the signature matched. */
  offset: number;
  /** Short human-readable form of the signature, e.g. "RIFF….AVI ". */
  magic: string;
}

interface SignatureRule extends FileSignature {
  magic: string;
  test(bytes: Uint8Array): number | null;
}

function ascii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  return true;
}

function bytesAt(bytes: Uint8Array, offset: number, pattern: readonly number[]): boolean {
  if (offset + pattern.length > bytes.length) return false;
  for (let i = 0; i < pattern.length; i++) {
    const want = pattern[i]!;
    if (want >= 0 && bytes[offset + i] !== want) return false;
  }
  return true;
}

const startsWith = (pattern: readonly number[]) => (b: Uint8Array): number | null => (bytesAt(b, 0, pattern) ? 0 : null);

function riffForm(form: string): (b: Uint8Array) => number | null {
  return (b) => (b.length >= 12 && ascii(b, 0, 'RIFF') && ascii(b, 8, form) ? 0 : null);
}

function ftyp(b: Uint8Array): number | null {
  return b.length >= 12 && ascii(b, 4, 'ftyp') ? 4 : null;
}

function mpegTs(b: Uint8Array): number | null {
  if (b.length < 189) return null;
  return b[0] === 0x47 && b[188] === 0x47 ? 0 : null;
}

function mp3(b: Uint8Array): number | null {
  if (ascii(b, 0, 'ID3')) return 0;
  if (b.length >= 2 && b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) return 0;
  return null;
}

function pickle(b: Uint8Array): number | null {
  // Protocol 2–5 header: 0x80 followed by a protocol byte.
  if (b.length >= 2 && b[0] === 0x80 && b[1]! >= 2 && b[1]! <= 5) return 0;
  return null;
}

function pem(b: Uint8Array): number | null {
  return ascii(b, 0, '-----BEGIN ') ? 0 : null;
}

const RULES: SignatureRule[] = [
  { id: 'avi', label: 'AVI video', family: 'video', ext: ['avi'], disposition: 'inspect-header', test: riffForm('AVI '), magic: 'RIFF….AVI ' },
  { id: 'webp', label: 'WebP image', family: 'image', ext: ['webp'], disposition: 'inspect-header', test: riffForm('WEBP'), magic: 'RIFF….WEBP' },
  { id: 'wav', label: 'WAV audio', family: 'audio', ext: ['wav'], disposition: 'inspect-header', test: riffForm('WAVE'), magic: 'RIFF….WAVE' },
  { id: 'png', label: 'PNG image', family: 'image', ext: ['png'], disposition: 'inspect-header', test: startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), magic: '89 50 4E 47 0D 0A 1A 0A' },
  { id: 'jpeg', label: 'JPEG image', family: 'image', ext: ['jpg', 'jpeg'], disposition: 'inspect-header', test: startsWith([0xff, 0xd8, 0xff]), magic: 'FF D8 FF' },
  { id: 'bmp', label: 'Bitmap image', family: 'image', ext: ['bmp'], disposition: 'inspect-header', test: (b) => (ascii(b, 0, 'BM') && b.length > 14 ? 0 : null), magic: 'BM' },
  { id: 'tiff', label: 'TIFF image', family: 'image', ext: ['tif', 'tiff'], disposition: 'inspect-header', test: (b) => (bytesAt(b, 0, [0x49, 0x49, 0x2a, 0x00]) || bytesAt(b, 0, [0x4d, 0x4d, 0x00, 0x2a]) ? 0 : null), magic: 'II*\\0 / MM\\0*' },
  { id: 'mp4', label: 'MP4 / MOV video', family: 'video', ext: ['mp4', 'mov', 'm4v'], disposition: 'inspect-header', test: ftyp, magic: '….ftyp' },
  { id: 'webm', label: 'WebM / Matroska video', family: 'video', ext: ['webm', 'mkv'], disposition: 'inspect-header', test: startsWith([0x1a, 0x45, 0xdf, 0xa3]), magic: '1A 45 DF A3' },
  { id: 'flv', label: 'FLV video', family: 'video', ext: ['flv'], disposition: 'inspect-header', test: (b) => (ascii(b, 0, 'FLV') && b.length > 3 && b[3] === 0x01 ? 0 : null), magic: 'FLV\\x01' },
  { id: 'mpeg-ts', label: 'MPEG transport stream', family: 'video', ext: ['ts'], disposition: 'inspect-header', test: mpegTs, magic: '47 … 47 (188-byte sync)' },
  { id: 'flac', label: 'FLAC audio', family: 'audio', ext: ['flac'], disposition: 'inspect-header', test: (b) => (ascii(b, 0, 'fLaC') ? 0 : null), magic: 'fLaC' },
  { id: 'ogg', label: 'Ogg audio', family: 'audio', ext: ['ogg', 'oga', 'opus'], disposition: 'inspect-header', test: (b) => (ascii(b, 0, 'OggS') ? 0 : null), magic: 'OggS' },
  { id: 'mp3', label: 'MP3 audio', family: 'audio', ext: ['mp3'], disposition: 'inspect-header', test: mp3, magic: 'ID3 / FF Ex' },
  { id: 'sqlite', label: 'SQLite database', family: 'data', ext: ['sqlite', 'db'], disposition: 'inspect-header', test: (b) => (ascii(b, 0, 'SQLite format 3') ? 0 : null), magic: 'SQLite format 3' },
  { id: 'zip', label: 'ZIP archive', family: 'archive', ext: ['zip', 'xlsx', 'docx'], disposition: 'inspect-header', test: (b) => (bytesAt(b, 0, [0x50, 0x4b, 0x03, 0x04]) || bytesAt(b, 0, [0x50, 0x4b, 0x05, 0x06]) ? 0 : null), magic: 'PK\\x03\\x04' },
  { id: 'gzip', label: 'gzip archive', family: 'archive', ext: ['gz'], disposition: 'inspect-header', test: startsWith([0x1f, 0x8b]), magic: '1F 8B' },
  { id: 'pdf', label: 'PDF document', family: 'document', ext: ['pdf'], disposition: 'inspect-header', test: (b) => (ascii(b, 0, '%PDF-') ? 0 : null), magic: '%PDF-' },
  { id: 'pem', label: 'PEM key or certificate', family: 'crypto', ext: ['pem', 'crt', 'key', 'sig'], disposition: 'refuse-run', test: pem, magic: '-----BEGIN ' },
  { id: 'pe', label: 'Windows executable or library', family: 'executable', ext: ['exe', 'dll'], disposition: 'refuse-run', test: (b) => (ascii(b, 0, 'MZ') ? 0 : null), magic: 'MZ' },
  { id: 'elf', label: 'ELF executable or library', family: 'executable', ext: ['so', 'elf'], disposition: 'refuse-run', test: startsWith([0x7f, 0x45, 0x4c, 0x46]), magic: '7F ELF' },
  { id: 'macho', label: 'Mach-O executable', family: 'executable', ext: ['dylib', 'macho'], disposition: 'refuse-run', test: (b) => (bytesAt(b, 0, [0xfe, 0xed, 0xfa, 0xce]) || bytesAt(b, 0, [0xfe, 0xed, 0xfa, 0xcf]) || bytesAt(b, 0, [0xce, 0xfa, 0xed, 0xfe]) || bytesAt(b, 0, [0xcf, 0xfa, 0xed, 0xfe]) ? 0 : null), magic: 'FE ED FA CE / CF' },
  { id: 'wasm', label: 'WebAssembly module', family: 'executable', ext: ['wasm'], disposition: 'refuse-run', test: startsWith([0x00, 0x61, 0x73, 0x6d]), magic: '00 61 73 6D' },
  { id: 'pickle', label: 'Python pickle data', family: 'executable', ext: ['pkl', 'pickle'], disposition: 'refuse-run', test: pickle, magic: '80 02–05' },
];

function baseOf(rule: SignatureRule): FileSignature {
  return { id: rule.id, label: rule.label, family: rule.family, ext: rule.ext, disposition: rule.disposition };
}

/** Match binary signatures in order; the first hit wins. */
export function detectFileSignature(bytes: Uint8Array): FileSignatureMatch | null {
  for (const rule of RULES) {
    const offset = rule.test(bytes);
    if (offset !== null) return { ...baseOf(rule), offset, magic: rule.magic };
  }
  return null;
}

/** All signatures the Lab inspector knows, without their test functions. */
export function knownSignatures(): FileSignature[] {
  return RULES.map(baseOf);
}

export type TextKind = 'json' | 'fg-notation' | 'csv' | 'tsv' | 'xml' | 'text';

/**
 * Classify the start of a UTF-8 text file. `fg-notation` is a single line of numpad
 * tokens (e.g. `236P` or `5LP~2MK>236K`); JSON is judged by its first non-space byte.
 */
export function classifyTextHead(head: string): TextKind {
  const text = head.replace(/^\uFEFF/, '').trim();
  if (text.startsWith('{') || text.startsWith('[')) return 'json';
  if (text.startsWith('<?xml') || text.startsWith('<')) return 'xml';
  const firstLine = (text.split(/\r?\n/, 1)[0] ?? '').trim();
  if (firstLine.length > 0 && /^[1-9A-Z~>]+$/.test(firstLine) && /[1-9]/.test(firstLine) && (/^[1-9]+$/.test(firstLine) || /[A-Z~>]/.test(firstLine))) {
    return 'fg-notation';
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 5);
  if (lines.length >= 2) {
    const tabbed = lines.filter((l) => l.includes('\t')).length;
    if (tabbed === lines.length) return 'tsv';
    const comma = lines.filter((l) => l.includes(',')).length;
    if (comma === lines.length) return 'csv';
  }
  return 'text';
}

/** True when the first bytes look like UTF-8 text (no NUL byte and few control bytes). */
export function looksLikeText(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 512);
  if (n === 0) return false;
  let control = 0;
  for (let i = 0; i < n; i++) {
    const b = bytes[i]!;
    if (b === 0) return false;
    if (b < 0x09 || (b > 0x0d && b < 0x20)) control++;
  }
  return control / n < 0.05;
}
