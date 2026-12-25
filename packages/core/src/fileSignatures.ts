/**
 * File signature sniffing for the Lab inspector (Track A, ADR 0009 / ADR 0010).
 * Reads the first bytes of a user-picked file and names what it claims to be; nothing
 * is decoded, executed, parsed or stored. The signature table itself is a data module
 * in `@sage-forge/content` (`file-signatures.json`) and is passed in here, so the core
 * stays pure and the table is testable as data.
 */

export type SignatureFamily = 'video' | 'image' | 'audio' | 'data' | 'font' | 'document' | 'archive' | 'crypto' | 'executable' | 'text';

/**
 * `inspect-header`: the type may be named and, where a probe exists, its header fields
 * read. `refuse-run`: the type is recognised and refused — never opened past the bytes
 * that identified it, never loaded or run.
 */
export type SignatureDisposition = 'inspect-header' | 'refuse-run';

/** One alternative match clause. A signature matches when any of its clauses matches. */
export interface SignatureClause {
  /** Byte offset, default 0. */
  offset?: number;
  /** ASCII text to find at the offset (case-sensitive). */
  text?: string;
  /** Bytes to compare at the offset; with `mask`, only bits set in the mask are compared. */
  bytes?: number[];
  mask?: number[];
  /** Conjunction: every nested clause must match. */
  all?: SignatureClause[];
  /** Named computed matcher (only `tfrecord-crc` is defined). */
  test?: string;
}

export interface FileSignatureSpec {
  id: string;
  label: string;
  family: SignatureFamily;
  /** Container framing, e.g. RIFF, ISO-BMFF, Matroska / EBML, raw. */
  container: string;
  /** Extensions this signature usually carries; an extension never decides on its own. */
  ext: string[];
  disposition: SignatureDisposition;
  magic: string;
  reason: string;
  minBytes?: number;
  match: SignatureClause[];
}

export interface FileSignature {
  id: string;
  label: string;
  family: SignatureFamily;
  container: string;
  ext: string[];
  disposition: SignatureDisposition;
  magic: string;
  reason: string;
}

export interface FileSignatureMatch extends FileSignature {
  /** Byte offset where the signature matched. */
  offset: number;
}

function ascii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (offset < 0 || offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  return true;
}

function bytesAt(bytes: Uint8Array, offset: number, pattern: readonly number[], mask?: readonly number[]): boolean {
  if (offset < 0 || offset + pattern.length > bytes.length) return false;
  for (let i = 0; i < pattern.length; i++) {
    const want = pattern[i]!;
    const m = mask ? (mask[i] ?? 0xff) : 0xff;
    if ((bytes[offset + i]! & m) !== (want & m)) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* TFRecord weak heuristic: masked CRC32C of the first length field    */
/* ------------------------------------------------------------------ */

const CRC32C_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0x82f63b78 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC32C (Castagnoli) of a byte range, as TFRecord stores it (unmasked). */
export function crc32c(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let crc = 0xffffffff;
  for (let i = start; i < end; i++) crc = CRC32C_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** TFRecord's masked CRC: rotate right 15 and add a constant, modulo 2^32. */
export function maskedCrc32c(crc: number): number {
  return (((crc >>> 15) | (crc << 17)) + 0xa282ead8) >>> 0;
}

function tfrecordLooksValid(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lo = view.getUint32(0, true);
  const hi = view.getUint32(4, true);
  if (hi !== 0 || lo === 0 || lo > 0x7fffffff) return false;
  const stored = view.getUint32(8, true);
  return stored === maskedCrc32c(crc32c(bytes, 0, 8));
}

function matchClause(clause: SignatureClause, bytes: Uint8Array): number | null {
  if (Array.isArray(clause.all)) {
    if (clause.all.length === 0) return null;
    let first: number | null = null;
    for (const sub of clause.all) {
      const at = matchClause(sub, bytes);
      if (at === null) return null;
      if (first === null) first = at;
    }
    return first ?? 0;
  }
  if (clause.test === 'tfrecord-crc') return tfrecordLooksValid(bytes) ? 0 : null;
  const offset = clause.offset ?? 0;
  if (typeof clause.text === 'string') return ascii(bytes, offset, clause.text) ? offset : null;
  if (Array.isArray(clause.bytes)) return bytesAt(bytes, offset, clause.bytes, clause.mask) ? offset : null;
  return null;
}

function baseOf(spec: FileSignatureSpec): FileSignature {
  const { id, label, family, container, ext, disposition, magic, reason } = spec;
  return { id, label, family, container, ext: [...ext], disposition, magic, reason };
}

/** Match signatures in table order; the first hit wins. */
export function detectFileSignature(bytes: Uint8Array, signatures: readonly FileSignatureSpec[]): FileSignatureMatch | null {
  for (const spec of signatures) {
    if (spec.minBytes !== undefined && bytes.length < spec.minBytes) continue;
    for (const clause of spec.match) {
      const offset = matchClause(clause, bytes);
      if (offset !== null) return { ...baseOf(spec), offset };
    }
  }
  return null;
}

/** All signatures in the table, without their match clauses. */
export function knownSignatures(signatures: readonly FileSignatureSpec[]): FileSignature[] {
  return signatures.map(baseOf);
}

/** Lower-case extension of a file name or path, without the dot, or null when it has none. */
export function fileExtensionOf(fileName: string): string | null {
  const base = (fileName.split(/[\\/]/).pop() ?? '').trim();
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return null;
  return base.slice(dot + 1).toLowerCase();
}

/**
 * Compare the file's extension with the signature's usual extensions. Returns a
 * plain warning when they disagree, null when the extension is one of them or the
 * file has none. A mismatch is only a warning: the bytes were trusted, not the name.
 */
export function extensionMismatch(format: Pick<FileSignature, 'ext' | 'label'>, fileName: string): string | null {
  const ext = fileExtensionOf(fileName);
  if (ext === null) return null;
  if (format.ext.includes(ext)) return null;
  return `The extension .${ext} does not match the detected format (${format.label}); it usually carries .${format.ext.join(', .')}. The bytes decided the match, not the name.`;
}

/* ------------------------------------------------------------------ */
/* Text kinds                                                          */
/* ------------------------------------------------------------------ */

export type TextKind =
  | 'json'
  | 'jsonl'
  | 'geojson'
  | 'fg-notation'
  | 'csv'
  | 'tsv'
  | 'xml'
  | 'graphml'
  | 'svg'
  | 'html'
  | 'yaml'
  | 'toml'
  | 'ini'
  | 'rst'
  | 'tex'
  | 'rmd'
  | 'cue'
  | 'hash'
  | 'pem'
  | 'script'
  | 'text';

export interface TextKindInfo {
  id: TextKind;
  label: string;
  /** Extensions this text kind usually carries; hints only. */
  ext: string[];
  /** `refuse-run` kinds are recognised and refused, never read further. */
  disposition: 'inspect-text' | 'refuse-run';
  note: string;
}

const INSPECT_TEXT = 'Classified from its first lines; nothing is imported, executed or stored.';

/** Every text kind the Lab can name, with its usual extensions and disposition. */
export const TEXT_KINDS: readonly TextKindInfo[] = [
  { id: 'json', label: 'JSON', ext: ['json'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'jsonl', label: 'JSON Lines', ext: ['jsonl', 'ndjson'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'geojson', label: 'GeoJSON (heuristic)', ext: ['geojson', 'json'], disposition: 'inspect-text', note: 'JSON whose text names a GeoJSON type; nothing is mapped or imported.' },
  { id: 'fg-notation', label: 'Numpad notation', ext: ['txt', 'fg'], disposition: 'inspect-text', note: 'One line of numpad tokens; parsed by the Lab, never a game claim.' },
  { id: 'csv', label: 'CSV', ext: ['csv'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'tsv', label: 'TSV', ext: ['tsv', 'tab'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'xml', label: 'XML', ext: ['xml'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'graphml', label: 'GraphML', ext: ['graphml'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'svg', label: 'SVG image (text)', ext: ['svg'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'html', label: 'HTML document', ext: ['html', 'htm'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'yaml', label: 'YAML (heuristic)', ext: ['yaml', 'yml'], disposition: 'inspect-text', note: 'Classified from its first lines; nothing is evaluated or imported.' },
  { id: 'toml', label: 'TOML (heuristic)', ext: ['toml'], disposition: 'inspect-text', note: 'Classified from its first lines; nothing is evaluated or imported.' },
  { id: 'ini', label: 'INI / config (heuristic)', ext: ['ini', 'cfg', 'conf'], disposition: 'inspect-text', note: 'Classified from its first lines; nothing is evaluated or imported.' },
  { id: 'rst', label: 'reStructuredText', ext: ['rst'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'tex', label: 'TeX / LaTeX', ext: ['tex'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'rmd', label: 'R Markdown / Quarto', ext: ['rmd', 'qmd'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'cue', label: 'CUE (heuristic)', ext: ['cue'], disposition: 'inspect-text', note: 'Classified from its first lines; nothing is evaluated or imported.' },
  { id: 'hash', label: 'Hash list', ext: ['sha256', 'sha1', 'md5', 'hash'], disposition: 'inspect-text', note: INSPECT_TEXT },
  { id: 'pem', label: 'PEM key or certificate (text)', ext: ['pem', 'crt', 'cer', 'key', 'pub', 'sig'], disposition: 'refuse-run', note: 'Recognised as key or certificate material — never opened, imported or stored.' },
  { id: 'script', label: 'Script (shebang)', ext: ['sh', 'bash', 'ps1', 'bat', 'cmd', 'js', 'mjs', 'py', 'rb', 'pl', 'php'], disposition: 'refuse-run', note: 'Recognised as a script by its shebang line — never opened, executed or stored.' },
  { id: 'text', label: 'Plain text', ext: ['txt', 'md'], disposition: 'inspect-text', note: INSPECT_TEXT },
];

export function textKindInfo(kind: TextKind): TextKindInfo {
  return TEXT_KINDS.find((t) => t.id === kind) ?? TEXT_KINDS[TEXT_KINDS.length - 1]!;
}

export function isRefusedTextKind(kind: TextKind): boolean {
  return textKindInfo(kind).disposition === 'refuse-run';
}

const firstLines = (text: string, max: number): string[] => text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0).slice(0, max);

function looksLikeJsonl(lines: string[]): boolean {
  const sample = lines.slice(0, 18);
  if (sample.length < 2) return false;
  return sample.every((l) => l.startsWith('{') && l.endsWith('}'));
}

/**
 * Classify the start of a UTF-8 text file from its first lines. Heuristics are named
 * as such: `yaml`, `toml`, `ini`, `cue` and `geojson` say "possible", nothing more.
 */
export function classifyTextHead(head: string): TextKind {
  const text = head.replace(/^\uFEFF/, '').trim();
  if (text.length === 0) return 'text';

  if (text.startsWith('-----BEGIN ')) return 'pem';
  if (text.startsWith('#!')) return 'script';

  const lines = firstLines(text, 40);
  const first = lines[0] ?? '';
  const lower = text.slice(0, 400).toLowerCase();

  if (text.startsWith('{') || text.startsWith('[')) {
    // TOML / INI table headers such as `[package]` also start with `[`; a JSON array does not.
    const tableHead = /^\[\[?(?:true|false|null)\]\]?\s*(?:\r?\n|$)/.test(text) === false
      && /^\[\[?[A-Za-z_][A-Za-z0-9_.\-"']*\]\]?\s*(?:\r?\n|$)/.test(text);
    if (text.startsWith('{') || !tableHead) {
      if (looksLikeJsonl(lines)) return 'jsonl';
      if (/"type"\s*:\s*"(FeatureCollection|Feature|GeometryCollection|Point|MultiPoint|LineString|MultiLineString|Polygon|MultiPolygon)"/.test(text.slice(0, 2000))) {
        return 'geojson';
      }
      return 'json';
    }
  }

  if (text.startsWith('<')) {
    if (/^<!doctype\s+html/i.test(first) || /<html[\s>]/i.test(text.slice(0, 600))) return 'html';
    if (/<svg[\s>]/i.test(text.slice(0, 600))) return 'svg';
    if (/<graphml[\s>]/i.test(text.slice(0, 600))) return 'graphml';
    return 'xml';
  }

  if (text.includes('\\documentclass') || (/\\begin\{/.test(text) && /\\end\{/.test(text))) return 'tex';
  if (first === '---' && /```\{(r|python|bash|sh)\b/.test(text.slice(0, 1500))) return 'rmd';

  // reStructuredText: a title line underlined with a run of = - ~ ^ or " characters.
  for (let i = 0; i + 1 < Math.min(lines.length, 6); i++) {
    const title = lines[i]!;
    const under = lines[i + 1]!;
    if (title.length >= 3 && /^[=\-~^"']{3,}$/.test(under) && under.length >= title.length - 2 && !/^[=\-~^"']+$/.test(title)) return 'rst';
  }

  // Config-style files: [section] headings followed by key = value or key: value lines.
  if (/^\[\[?[A-Za-z0-9_.\-" ]+\]\]?$/.test(first)) {
    const dottedOrArray = first.startsWith('[[') || /^\[[^\]]*[."][^\]]*\]$/.test(first);
    const hasEquals = lines.slice(1).some((l) => /^[A-Za-z0-9_.\-"']+\s*=/.test(l));
    if (hasEquals && (dottedOrArray || lines.slice(1).some((l) => /^[A-Za-z0-9_.\-"']+\s*=\s*".*"$/.test(l)))) return 'toml';
    if (lines.slice(1).some((l) => /^[A-Za-z0-9_.\-]+\s*=/.test(l))) return 'ini';
    return 'ini';
  }

  // CUE: a package clause followed by field lines and no Go-style func declaration.
  if (/^package\s+[A-Za-z_][A-Za-z0-9_]*$/.test(first) && lines.some((l) => /^[A-Za-z_][A-Za-z0-9_]*:[\s{]/.test(l)) && !/\bfunc\s+/.test(text)) {
    return 'cue';
  }

  // YAML: at least two `key: value` / `key:` lines (or a `---` document marker before them).
  const yamlLines = lines.filter((l) => !l.startsWith('#') && /^[A-Za-z0-9_.\-"']+:(\s|$)/.test(l));
  if (yamlLines.length >= 2 && (first !== '---' || yamlLines.length >= 1)) return 'yaml';

  // Hash list: one hex digest (32–128 chars) and nothing else on the line.
  if (/^[0-9a-fA-F]{32,128}(\s+\*?\S.*)?$/.test(first) && lines.length === 1) return 'hash';

  const firstLine = text.split(/\r?\n/, 1)[0]?.trim() ?? '';
  if (firstLine.length > 0 && /^[1-9A-Z~>]+$/.test(firstLine) && /[1-9]/.test(firstLine) && (/^[1-9]+$/.test(firstLine) || /[A-Z~>]/.test(firstLine))) {
    return 'fg-notation';
  }

  const sample = lines.slice(0, 5);
  if (sample.length >= 2) {
    const tabbed = sample.filter((l) => l.includes('\t')).length;
    if (tabbed === sample.length) return 'tsv';
    const comma = sample.filter((l) => l.includes(',')).length;
    if (comma === sample.length) return 'csv';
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

/* ------------------------------------------------------------------ */
/* Inspection entry point                                              */
/* ------------------------------------------------------------------ */

export interface FileInspection {
  kind: 'binary' | 'text' | 'empty';
  /** Signature match for binary files, or the text kind info for text files. */
  format: FileSignature | TextKindInfo | null;
  /** True when the bytes are text but the kind is refused (shebang script, PEM text). */
  refused: boolean;
  /** Plain warning when the file's extension disagrees with what the bytes say. */
  extMismatch: string | null;
  /** Text-head classification when the bytes look like text; null for binary. */
  textKind: TextKind | null;
}

/**
 * First-pass inspection of a picked file from its leading bytes: binary signature or
 * text kind, refusal state and extension-mismatch warning. Pure; reads nothing beyond
 * `bytes` and stores nothing.
 */
export function inspectLeadingBytes(fileName: string, bytes: Uint8Array, signatures: readonly FileSignatureSpec[]): FileInspection {
  if (bytes.length === 0) return { kind: 'empty', format: null, refused: false, extMismatch: null, textKind: null };
  const sig = detectFileSignature(bytes, signatures);
  if (sig) {
    return { kind: 'binary', format: sig, refused: sig.disposition === 'refuse-run', extMismatch: extensionMismatch(sig, fileName), textKind: null };
  }
  if (looksLikeText(bytes)) {
    const head = decodeTextHead(bytes);
    const kind = classifyTextHead(head);
    const info = textKindInfo(kind);
    return { kind: 'text', format: info, refused: info.disposition === 'refuse-run', extMismatch: extensionMismatch(info, fileName), textKind: kind };
  }
  return { kind: 'binary', format: null, refused: false, extMismatch: null, textKind: null };
}

/** Decode the first bytes as UTF-8 without TextDecoder (core has no DOM lib). */
export function decodeTextHead(bytes: Uint8Array, maxBytes = 8192): string {
  const n = Math.min(bytes.length, maxBytes);
  let out = '';
  for (let i = 0; i < n; i++) {
    const b = bytes[i]!;
    if (b < 0x80) {
      out += String.fromCharCode(b);
    } else if (b >= 0xc0 && b < 0xe0 && i + 1 < n) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1]! & 0x3f));
      i += 1;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < n) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1]! & 0x3f) << 6) | (bytes[i + 2]! & 0x3f));
      i += 2;
    } else if (b >= 0xf0 && b < 0xf8 && i + 3 < n) {
      let cp = ((b & 0x07) << 18) | ((bytes[i + 1]! & 0x3f) << 12) | ((bytes[i + 2]! & 0x3f) << 6) | (bytes[i + 3]! & 0x3f);
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      i += 3;
    } else {
      out += '\uFFFD';
    }
  }
  return out;
}
