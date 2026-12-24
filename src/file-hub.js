// SAGE FORGE — Universal File Hub v1 (v10.0.0).
// The FORGE 3.0 directive's "Universal File Hub" cluster, first breadth
// milestone: fail-closed importers for the study-file formats a coaching
// workspace actually receives — CSV, SRT/VTT subtitles and Markdown/TXT
// documents — with content sniffing (a matching filename extension is never
// trusted alone), size caps and import records that store METADATA only.
//
// Honesty envelope (enforced here, printed in UI):
//  - Importers validate and stage; nothing they accept is ever executed, and
//    no importer writes into an evidence store automatically — CSV lands in
//    the hub's own record store, subtitle cues become VOD-bookmark DRAFTS the
//    user must explicitly save, Markdown becomes a research-record draft with
//    provenance "user-imported" and a tier the user chooses.
//  - The hub persists import metadata (name, kind, size, hash, counts) and a
//    bounded preview, never whole file bytes.

import { sha256Hex } from "./forge-hash.js";
import { MAX_BOOKMARKS_PER_VOD } from "./vod-study.js";

export { MAX_BOOKMARKS_PER_VOD };

export const FILE_HUB_SCHEMA = "forge.file-hub-imports.v1";
export const FILE_HUB_STORAGE_KEY = "forge.file-hub-imports.v1";
export const IMPORTS_CAP = 50;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_ROWS = 2000;
export const MAX_CSV_COLUMNS = 40;
export const MAX_CUES = 2000;
export const MAX_PREVIEW_CHARS = 600;
export const FILE_KINDS = Object.freeze(["csv", "srt", "vtt", "markdown", "json", "text"]);

export const FILE_HUB_NOTE = "The File Hub validates and stages files. Nothing is executed, nothing is auto-written to evidence stores, and a matching filename extension is never trusted alone — kind detection sniffs content first. The hub stores import metadata, not file bytes.";

export const FILE_HUB_BOUNDARIES = Object.freeze({
  execution: "No importer executes content or evaluates it as code. CSV cells, subtitle text and Markdown bodies are opaque strings from the hub's point of view.",
  autoWrite: "Subtitle cues become bookmark drafts only when the user clicks through; Markdown drafts enter the Research Hub record store only on explicit save, stamped user-imported with the tier you pick.",
  extensions: "Detection is content-first: magic headers and structure sniffs decide the kind; the filename is consulted last and never trusted.",
  storage: "Import records carry name, kind, size, SHA-256, counts and a bounded preview — the hub never persists whole files."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function byteLength(text) {
  return new TextEncoder().encode(text).length;
}

/** Content-first kind detection; `filename` is consulted last, never first. */
export function detectFileKind(filename, text) {
  if (typeof text !== "string") throw new Error("detectFileKind needs file text");
  const head = text.slice(0, 512);
  if (/^\uFEFF?WEBVTT([ \t].*)?(\r?\n|$)/.test(head)) return "vtt";
  if (/^(\uFEFF)?\s*\d+\s*\r?\n\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s+-->\s+/.test(head)) return "srt";
  if (head.trimStart().startsWith("{") || head.trimStart().startsWith("[")) {
    try {
      JSON.parse(text);
      return "json";
    } catch {
      /* fall through to structure sniffs */
    }
  }
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const headingLines = lines.filter((line) => /^#{1,6}\s+\S/.test(line.trim())).length;
  if (headingLines >= 1 && lines.length && headingLines / Math.max(lines.length, 1) >= 0.02) return "markdown";
  const commaLines = lines.filter((line) => line.includes(",") || /(^|,)\s*"/.test(line)).length;
  if (lines.length >= 2 && commaLines / lines.length >= 0.6) return "csv";
  const lower = String(filename ?? "").toLowerCase();
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "markdown";
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".srt")) return "srt";
  if (lower.endsWith(".vtt")) return "vtt";
  if (lower.endsWith(".json")) return "json";
  return "text";
}

/* ------------------------------------------------------------------ */
/* CSV (RFC 4180: quoted fields, "" escapes, CRLF/newline separators)  */
/* ------------------------------------------------------------------ */

export function parseCsv(text, { maxRows = MAX_CSV_ROWS } = {}) {
  if (typeof text !== "string") throw new Error("parseCsv needs text");
  if (byteLength(text) > MAX_IMPORT_BYTES) throw new Error(`CSV exceeds the ${MAX_IMPORT_BYTES} byte import limit`);
  const rows = [];
  let field = "";
  let row = [];
  let inQuotes = false;
  let sawAny = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; }
        else inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      if (field === "") inQuotes = true;
      else field += char; // stray quote inside an unquoted field is data
      sawAny = true;
      continue;
    }
    if (char === ",") { row.push(field); field = ""; sawAny = true; continue; }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "" || sawAny) rows.push(row);
      row = [];
      sawAny = false;
      continue;
    }
    field += char;
    sawAny = true;
  }
  row.push(field);
  if (row.length > 1 || row[0] !== "") rows.push(row);
  if (!rows.length) throw new Error("CSV contains no rows");
  if (inQuotes) throw new Error("CSV has an unterminated quoted field");
  const headers = rows[0].map((header) => header.trim());
  if (headers.some((header) => !header)) throw new Error("CSV header row contains an empty column name");
  if (headers.length > MAX_CSV_COLUMNS) throw new Error(`CSV exceeds the ${MAX_CSV_COLUMNS}-column limit (${headers.length})`);
  const body = rows.slice(1);
  const warnings = [];
  let truncated = false;
  if (body.length > maxRows) {
    warnings.push(`row cap: ${body.length} data rows found, first ${maxRows} parsed`);
    truncated = true;
  }
  const parsedRows = body.slice(0, maxRows).map((cells, index) => {
    if (cells.length !== headers.length) warnings.push(`row ${index + 2}: ${cells.length} cells, expected ${headers.length}`);
    const record = {};
    headers.forEach((header, columnIndex) => { record[header] = cells[columnIndex] ?? ""; });
    return record;
  });
  return {
    headers,
    rows: parsedRows,
    rowCount: parsedRows.length,
    truncated,
    warnings: [...new Set(warnings)].slice(0, 10),
    note: "CSV cells are staged as opaque strings; the hub applies no type inference and never executes cell content."
  };
}

/* ------------------------------------------------------------------ */
/* Subtitles: SRT + WebVTT -> cues (start/end ms + text)               */
/* ------------------------------------------------------------------ */

const SRT_TIME = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})\s+-->\s+(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})/;
const VTT_TIME = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\.(\d{3})\s+-->\s+(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\.(\d{3})/;

function toMs(h1, m1, s1, ms1, h2, m2, s2, ms2, hasHour1, hasHour2) {
  const start = (hasHour1 ? Number(h1) * 3600000 : 0) + Number(m1) * 60000 + Number(s1) * 1000 + Number(ms1);
  const end = (hasHour2 ? Number(h2) * 3600000 : 0) + Number(m2) * 60000 + Number(s2) * 1000 + Number(ms2);
  return { start, end };
}

/** Parse SRT or WebVTT text into validated cues (start < end, non-empty). */
export function parseSubtitles(text) {
  if (typeof text !== "string") throw new Error("parseSubtitles needs text");
  if (byteLength(text) > MAX_IMPORT_BYTES) throw new Error(`subtitles exceed the ${MAX_IMPORT_BYTES} byte import limit`);
  const isVtt = /^\uFEFF?WEBVTT/.test(text.slice(0, 8));
  const isSrt = !isVtt && /-->/.test(text) && /\d{1,2}:\d{2}:\d{2}[,.]\d{3}/.test(text);
  if (!isVtt && !isSrt) throw new Error("no SRT or WebVTT cue timing found — subtitles need at least one '-->' timing line");
  const lines = text.split(/\r?\n/);
  const cues = [];
  const warnings = [];
  let current = null;
  const flush = () => {
    if (!current) return;
    const body = current.text.join(" ").trim().replaceAll(/<\/?[^>]+>/g, "");
    if (current.start === null || current.end === null) {
      warnings.push(`cue near line ${current.line}: timing line missing or malformed — skipped`);
    } else if (!body) {
      warnings.push(`cue at ${current.start} ms: empty text — skipped`);
    } else if (current.end <= current.start) {
      warnings.push(`cue at ${current.start} ms: end is not after start — skipped`);
    } else {
      cues.push({ startMs: current.start, endMs: current.end, text: body.slice(0, 400) });
    }
    current = null;
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const srtMatch = line.match(SRT_TIME);
    const vttMatch = !srtMatch ? line.match(VTT_TIME) : null;
    if (srtMatch || vttMatch) {
      flush();
      const groups = srtMatch ?? vttMatch;
      const hasHour1 = srtMatch ? true : groups[1] !== undefined;
      const hasHour2 = srtMatch ? true : groups[5] !== undefined;
      const g = srtMatch
        ? { h1: groups[1], m1: groups[2], s1: groups[3], ms1: groups[4], h2: groups[5], m2: groups[6], s2: groups[7], ms2: groups[8] }
        : { h1: groups[1] ?? "0", m1: groups[2], s1: groups[3], ms1: groups[4], h2: groups[5] ?? "0", m2: groups[6], s2: groups[7], ms2: groups[8] };
      const { start, end } = toMs(g.h1, g.m1, g.s1, g.ms1, g.h2, g.m2, g.s2, g.ms2, hasHour1, hasHour2);
      current = { start, end, text: [], line: i + 1 };
      continue;
    }
    if (!current) continue;
    if (isSrt && /^\s*\d+\s*$/.test(line)) continue; // SRT sequence counter
    if (line.trim() === "") flush();
    else current.text.push(line.trim());
  }
  flush();
  if (!cues.length) throw new Error("no valid cues parsed — every cue must have start < end and non-empty text");
  if (cues.length > MAX_CUES) {
    warnings.unshift(`cue cap: ${cues.length} cues found, first ${MAX_CUES} kept`);
    cues.length = MAX_CUES;
  }
  let overlapping = 0;
  for (let i = 1; i < cues.length; i += 1) {
    if (cues[i].startMs < cues[i - 1].endMs) overlapping += 1;
  }
  if (overlapping) warnings.push(`${overlapping} cue(s) overlap their predecessor — kept as authored`);
  return {
    format: isVtt ? "vtt" : "srt",
    cues,
    cueCount: cues.length,
    warnings: [...new Set(warnings)].slice(0, 10),
    note: "Cues are timing + opaque text only. Nothing in a subtitle file is interpreted as game data."
  };
}

/** Bridge cues to VOD-study bookmark drafts (shape matches validateBookmark). */
export function cuesToBookmarkDrafts(parsed, { category = "study", maxBookmarks = MAX_BOOKMARKS_PER_VOD } = {}) {
  if (!isRecord(parsed) || !Array.isArray(parsed.cues)) throw new Error("cuesToBookmarkDrafts needs a parseSubtitles result");
  const drafts = parsed.cues.slice(0, maxBookmarks).map((cue, index) => ({
    seconds: Math.floor(cue.startMs / 1000),
    label: cue.text.slice(0, 120),
    category,
    source: "subtitle-import"
  })).filter((draft, index, all) => all.findIndex((other) => other.seconds === draft.seconds) === index);
  return {
    drafts,
    dropped: Math.max(0, parsed.cueCount - drafts.length),
    cap: maxBookmarks,
    note: `Drafts only — bookmarks enter the VOD Study library when you explicitly save them for an entry (max ${maxBookmarks} per entry).${parsed.cueCount > maxBookmarks ? ` ${parsed.cueCount - maxBookmarks} cues beyond the cap were not staged.` : ""}`
  };
}

/* ------------------------------------------------------------------ */
/* Markdown / TXT documents -> structure + research-record draft       */
/* ------------------------------------------------------------------ */

export function parseMarkdownDocument(text, { filename = "" } = {}) {
  if (typeof text !== "string") throw new Error("parseMarkdownDocument needs text");
  if (byteLength(text) > MAX_IMPORT_BYTES) throw new Error(`document exceeds the ${MAX_IMPORT_BYTES} byte import limit`);
  const lines = text.split(/\r?\n/);
  const headings = [];
  let wordCount = 0;
  let title = "";
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const fenceSafe = !inFence;
    const heading = fenceSafe ? line.match(/^(#{1,6})\s+(.+?)\s*#*$/) : null;
    if (heading && !title && heading[1].length === 1) title = heading[2].trim();
    if (heading) headings.push({ level: heading[1].length, text: heading[2].trim(), line: lines.indexOf(line) + 1 });
    if (fenceSafe) wordCount += line.trim() ? line.trim().split(/\s+/).length : 0;
  }
  if (!title) title = filename.replace(/\.[a-z0-9]+$/i, "").trim() || "Imported document";
  return {
    title: title.slice(0, 160),
    headings,
    wordCount,
    readingMinutes: Math.max(1, Math.round(wordCount / 220)),
    toc: headings.filter((heading) => heading.level <= 3).map((heading) => `${"  ".repeat(heading.level - 1)}- ${heading.text}`),
    note: "Structure extraction only — the document's claims are yours, not Forge's; a research record built from it is stamped user-imported."
  };
}

/* ------------------------------------------------------------------ */
/* Import records: metadata + bounded preview, never whole bytes       */
/* ------------------------------------------------------------------ */

export function recordImport({ filename, kind, text, summary = {} }) {
  if (!FILE_KINDS.includes(kind)) throw new Error(`import kind must be one of ${FILE_KINDS.join(", ")}`);
  if (typeof text !== "string") throw new Error("recordImport needs the file text to hash and preview");
  const bytes = byteLength(text);
  if (bytes > MAX_IMPORT_BYTES) throw new Error(`import exceeds the ${MAX_IMPORT_BYTES} byte limit (${bytes} bytes)`);
  const record = {
    schema: FILE_HUB_SCHEMA,
    id: `fhi-${sha256Hex(text).slice(0, 12)}`,
    filename: String(filename ?? "untitled").slice(0, 120),
    kind,
    bytes,
    sha256: sha256Hex(text),
    importedAt: new Date().toISOString(),
    summary: {
      rows: summary.rows ?? null,
      columns: summary.columns ?? null,
      cues: summary.cues ?? null,
      headings: summary.headings ?? null,
      words: summary.words ?? null,
      warnings: Array.isArray(summary.warnings) ? summary.warnings.slice(0, 6) : []
    },
    preview: text.replace(/\s+/g, " ").trim().slice(0, MAX_PREVIEW_CHARS),
    boundaries: FILE_HUB_BOUNDARIES
  };
  return Object.freeze(record);
}

export function saveImports(records, storage = globalThis.localStorage) {
  if (!Array.isArray(records)) throw new Error("imports must be an array");
  const capped = records.slice(-IMPORTS_CAP);
  const payload = { format: FILE_HUB_SCHEMA, savedAt: new Date().toISOString(), records: capped };
  storage?.setItem?.(FILE_HUB_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function loadImports(storage = globalThis.localStorage) {
  let raw = null;
  try {
    raw = storage?.getItem?.(FILE_HUB_STORAGE_KEY) ?? null;
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isRecord(parsed) || parsed.format !== FILE_HUB_SCHEMA || !Array.isArray(parsed.records)) return [];
  return parsed.records.filter((record) => isRecord(record) && record.schema === FILE_HUB_SCHEMA);
}

/** One-stop import: detect, parse, record. Throws with the specific reason. */
export function importFile({ filename, text }) {
  const kind = detectFileKind(filename, text);
  let summary = {};
  let parsed = null;
  if (kind === "csv") {
    parsed = parseCsv(text);
    summary = { rows: parsed.rowCount, columns: parsed.headers.length, warnings: parsed.warnings };
  } else if (kind === "srt" || kind === "vtt") {
    parsed = parseSubtitles(text);
    summary = { cues: parsed.cueCount, warnings: parsed.warnings };
  } else if (kind === "markdown" || kind === "text") {
    parsed = parseMarkdownDocument(text, { filename });
    summary = { headings: parsed.headings.length, words: parsed.wordCount, warnings: [] };
  } else if (kind === "json") {
    try {
      JSON.parse(text);
      summary = { warnings: [] };
    } catch (error) {
      throw new Error(`declared JSON does not parse: ${error.message}`);
    }
  }
  const record = recordImport({ filename, kind, text, summary });
  return { kind, parsed, record };
}

/* ------------------ binary media inspection (v13.1.0). ------------------
   Container-signature validation for the binary files a review workspace is
   offered: images, video/audio containers, documents and archives. This is a
   VALIDATOR, not a decoder: it reads at most the first 64 bytes, matches the
   container signature, checks the filename extension against it, and returns
   honest metadata. It never parses payloads, never executes anything, and
   never claims codec-level knowledge from a signature sniff. */

export const MEDIA_SNIFF_BYTES = 64;
export const FILE_INSPECT_SCHEMA = "forge.file-inspect.v1";

const MEDIA_SIGNATURES = [
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], container: "png", type: "image/png", family: "image", extensions: [".png", ".apng"] },
  { bytes: [0xff, 0xd8, 0xff], container: "jpeg", type: "image/jpeg", family: "image", extensions: [".jpg", ".jpeg"] },
  { ascii: "GIF87a", container: "gif", type: "image/gif", family: "image", extensions: [".gif"] },
  { ascii: "GIF89a", container: "gif", type: "image/gif", family: "image", extensions: [".gif"] },
  { riff: "WEBP", container: "webp", type: "image/webp", family: "image", extensions: [".webp"] },
  { riff: "WAVE", container: "wav", type: "audio/wav", family: "audio", extensions: [".wav"] },
  { ascii: "OggS", container: "ogg", type: "audio/ogg", family: "audio", extensions: [".ogg", ".oga", ".opus"] },
  { ascii: "fLaC", container: "flac", type: "audio/flac", family: "audio", extensions: [".flac"] },
  { bytes: [0x1a, 0x45, 0xdf, 0xa3], container: "ebml", type: "video/webm", family: "video", extensions: [".webm", ".mkv"],
    note: "EBML container (WebM and Matroska share it); the signature alone cannot tell which." },
  { ascii: "ID3", container: "mp3", type: "audio/mpeg", family: "audio", extensions: [".mp3"] },
  { bytes: [0xff, 0xe0], mask: [0xff, 0xe0], container: "mp3-frame", type: "audio/mpeg", family: "audio", extensions: [".mp3"],
    note: "MPEG audio frame sync without an ID3 tag." },
  { ascii: "%PDF-", container: "pdf", type: "application/pdf", family: "document", extensions: [".pdf"] },
  { bytes: [0x50, 0x4b, 0x03, 0x04], container: "zip", type: "application/zip", family: "archive",
    extensions: [".zip", ".docx", ".xlsx", ".pptx", ".forgepack", ".jar"],
    note: "ZIP container — OOXML documents (.docx/.xlsx/.pptx) and Forge packs are ZIPs; the extension labels which, never the signature." }
];

function asciiHead(head, offset, length) {
  let out = "";
  for (let i = offset; i < offset + length && i < head.length; i += 1) out += String.fromCharCode(head[i]);
  return out;
}

function bytesMatch(head, sig) {
  for (let i = 0; i < sig.bytes.length; i += 1) {
    const expected = sig.mask ? sig.bytes[i] & sig.mask[i] : sig.bytes[i];
    const actual = sig.mask ? head[i] & sig.mask[i] : head[i];
    if (actual !== expected) return false;
  }
  return true;
}

function detectMediaSignature(head) {
  for (const sig of MEDIA_SIGNATURES) {
    if (sig.bytes && head.length >= sig.bytes.length && bytesMatch(head, sig)) return sig;
    if (sig.ascii && asciiHead(head, 0, sig.ascii.length) === sig.ascii) return sig;
    if (sig.riff && asciiHead(head, 0, 4) === "RIFF" && asciiHead(head, 8, 4) === sig.riff) return sig;
  }
  if (asciiHead(head, 4, 4) === "ftyp") {
    const brand = asciiHead(head, 8, 4);
    if (brand === "M4A " || brand === "M4B ") {
      return { container: "ftyp", type: "audio/mp4", family: "audio", extensions: [".m4a", ".m4b"], note: "MP4 container with an audio brand." };
    }
    return { container: "ftyp", type: "video/mp4", family: "video", extensions: [".mp4", ".m4v", ".mov"], note: `MP4 container, brand ${brand.trim() || "unknown"}.` };
  }
  return null;
}

/**
 * Inspect a binary file by container signature. Reads nothing beyond the
 * supplied head bytes; the caller decides how many to read (the UI reads 64).
 * Throws on malformed arguments (fail-closed); an unknown signature is a
 * RESULT (ok: false), not a throw.
 */
export function inspectBinaryFile({ filename, size, head }) {
  if (typeof filename !== "string" || !filename.trim()) throw new Error("a non-empty filename is required");
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) throw new Error("size must be a positive finite number of bytes");
  if (!(head instanceof Uint8Array) || head.length < 8) throw new Error("head must be a Uint8Array of at least 8 sniffed bytes");
  const sniffed = head.length > MEDIA_SNIFF_BYTES ? head.slice(0, MEDIA_SNIFF_BYTES) : head;
  const sig = detectMediaSignature(sniffed);
  const dot = filename.lastIndexOf(".");
  const extension = dot > 0 ? filename.slice(dot).toLowerCase() : null;
  const warnings = [];
  let extensionMatch = null;
  if (sig) {
    if (extension) {
      extensionMatch = sig.extensions.includes(extension);
      if (!extensionMatch) warnings.push(`filename says "${extension}" but the container signature is ${sig.type} (expected one of ${sig.extensions.join(", ")})`);
    } else {
      warnings.push("filename carries no extension — the container signature is the only type evidence");
    }
    if (sig.note) warnings.push(sig.note);
    if (sig.type === "application/zip" && extension && [".zip", ".docx", ".xlsx", ".pptx", ".forgepack"].includes(extension)) {
      warnings.push(`labelled ${extension} by its extension on top of the ZIP signature; contents were not opened`);
    }
  }
  return {
    schema: FILE_INSPECT_SCHEMA,
    filename: filename.trim(),
    reportedSize: Math.floor(size),
    ok: Boolean(sig),
    detected: sig ? sig.type : null,
    container: sig ? sig.container : null,
    family: sig ? (sig.family ?? null) : null,
    extension,
    extensionMatch,
    signature: sig ? Array.from(sniffed.slice(0, 8)).map((b) => b.toString(16).padStart(2, "0")).join(" ") : null,
    warnings,
    boundaries: "Container-signature inspection only: at most the first 64 bytes were read, no payload was parsed or executed, and codec/container internals beyond the signature are unknown. Content claims require opening the file in its own reviewed workflow."
  };
}
