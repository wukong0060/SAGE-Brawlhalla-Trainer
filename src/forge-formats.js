// SAGE FORGE — Forge Format Layer (SFS 1.0) (v9.3.0).
// The SAGE Format System turn, scoped to what this platform can honestly
// ship today: a central format registry, portable text containers with
// real integrity hashes, and fail-closed import validation.
//
// Scope (SFS 1.0):
//  - Eight FORGE-domain formats with unique IDs (extension alone is never
//    trusted), documented schemas and sha-256 integrity.
//  - .forgepack: a portable manifest + payload container for exchanging a
//    review bundle, a tournament record or a knowledge pack. Import never
//    executes anything it contains.
//  - Safe import: size limits, per-file limits, path-traversal rejection,
//    executable-content rejection, magic-header detection, version checks,
//    hash verification and duplicate-path rejection.
//
// Not claimed (SFS 2.0/3.0 scope): binary layouts, encryption, signatures,
// streaming formats, Format Studio tooling, recovery and migration.

import { sha256Hex } from "./forge-hash.js";

export const SFS_STAGE = "1.0";
export const FORGEPACK_MAGIC = "FORGEPACK1";
export const FORGEPACK_VERSION = 1;
export const FORGEPACK_MAX_BYTES = 8 * 1024 * 1024;
export const FORGEPACK_MAX_FILES = 64;
export const FORGEPACK_MAX_FILE_BYTES = 4 * 1024 * 1024;

/**
 * The FORGE-domain format registry (unique IDs, not just extensions).
 * Each format's schema name matches the record the platform validates.
 */
export const FORMAT_REGISTRY = Object.freeze([
  { id: "forge.pack.v1", extension: ".forgepack", mediaType: "application/vnd.forge.pack+json", schema: "forge.pack.v1", integrity: "sha256", note: "Portable manifest + payload container (this module)" },
  { id: "forge.player.v1", extension: ".forgeplayer", mediaType: "application/json", schema: "forge.player-model.v1", integrity: "sha256", note: "Player profile and development history" },
  { id: "forge.match.v1", extension: ".forgematch", mediaType: "application/json", schema: "forge.match-record.v1", integrity: "sha256", note: "Match metadata and analysis" },
  { id: "forge.replay-analysis.v1", extension: ".forgereplay", mediaType: "application/json", schema: "forge.replay-analysis.v1", integrity: "sha256", note: "Forge replay-analysis export" },
  { id: "forge.coach.v1", extension: ".forgecoach", mediaType: "application/json", schema: "forge.coach-report.v1", integrity: "sha256", note: "Coaching configuration and reports" },
  { id: "forge.training.v1", extension: ".forgetraining", mediaType: "application/json", schema: "forge.drillpack.v1", integrity: "sha256", note: "Practice plans and training records" },
  { id: "forge.tournament.v1", extension: ".forgetournament", mediaType: "application/json", schema: "forge.tournament.v1", integrity: "sha256", note: "Tournament configuration and records" },
  { id: "forge.knowledge.v1", extension: ".forgeknowledge", mediaType: "application/json", schema: "forge.knowledge-pack.v1", integrity: "sha256", note: "Structured game knowledge" },
  { id: "forge.workspace.v1", extension: ".forgeworkspace", mediaType: "application/json", schema: "forge.workspace-layout.v1", integrity: "sha256", note: "Custom workspace layout" }
]);

export function formatForExtension(extension) {
  return FORMAT_REGISTRY.find((format) => format.extension === extension) ?? null;
}

function sha256(text) {
  return sha256Hex(text);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Entries: { path, content } where content is a string or JSON value. */
export function encodeForgePack({ name, files, note = "" }) {
  if (!isRecord(files)) throw new Error("forgepack needs a files object");
  if (typeof name !== "string" || !name.trim()) throw new Error("forgepack needs a name");
  if (Object.keys(files).length === 0) throw new Error("a forgepack without files is not a pack");
  if (Object.keys(files).length > FORGEPACK_MAX_FILES) throw new Error(`at most ${FORGEPACK_MAX_FILES} files per pack`);
  const entries = [];
  for (const [path, rawContent] of Object.entries(files)) {
    validatePackPath(path);
    const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent, null, 2);
    const bytes = Buffer.byteLength(content, "utf8");
    if (bytes > FORGEPACK_MAX_FILE_BYTES) throw new Error(`file "${path}" exceeds the ${FORGEPACK_MAX_FILE_BYTES} byte per-file limit`);
    rejectExecutableContent(path, content);
    entries.push({ path, bytes, sha256: sha256(content) });
  }
  const manifest = {
    magic: FORGEPACK_MAGIC,
    format: "forge.pack.v1",
    version: FORGEPACK_VERSION,
    sfsStage: SFS_STAGE,
    name: name.slice(0, 120),
    createdAt: new Date().toISOString(),
    note: String(note).slice(0, 400),
    entries
  };
  const payload = {};
  for (const [path, rawContent] of Object.entries(files)) {
    // Payload entries are always the exact string that was hashed above, so
    // manifest sizes and digests match the wire format on every import.
    payload[path] = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent, null, 2);
  }
  const pack = { manifest, payload };
  return {
    text: `${FORGEPACK_MAGIC}\n${JSON.stringify(pack, null, 2)}`,
    manifest,
    integrity: sha256(JSON.stringify(pack))
  };
}

function validatePackPath(path) {
  if (typeof path !== "string" || !path.trim()) throw new Error("file paths must be non-empty strings");
  if (path.length > 200) throw new Error("file paths must be 200 characters or fewer");
  const normalized = path.replaceAll("\\\\", "/");
  if (/^([a-zA-Z]:|\/)/.test(normalized)) throw new Error(`absolute path rejected: "${path}"`);
  const segments = normalized.split("/").filter((segment) => segment.length);
  if (!segments.length) throw new Error("file paths must point at a file");
  if (segments.some((segment) => segment === ".." || segment === ".")) throw new Error(`path traversal rejected: "${path}"`);
  if (segments.some((segment) => /[\u0000-\u001f]/.test(segment))) throw new Error(`control characters in path rejected: "${path}"`);
  return normalized;
}

const EXECUTABLE_EXTENSIONS = [".js", ".mjs", ".cjs", ".ts", ".sh", ".bash", ".py", ".exe", ".dll", ".bat", ".cmd", ".ps1", ".vbs", ".node", ".wasm", ".scr", ".jar"];
const EXECUTABLE_MAGIC = [/^MZ/, /^\x7fELF/, /^#!/];

function rejectExecutableContent(path, content) {
  const lower = path.toLowerCase();
  if (EXECUTABLE_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    throw new Error(`executable file type rejected: "${path}" — packs are declarative data and never contain scripts`);
  }
  const head = content.slice(0, 120);
  for (const magic of EXECUTABLE_MAGIC) {
    if (magic.test(head)) throw new Error(`executable content rejected in "${path}" (magic-byte signature matched)`);
  }
}

/** Decode a pack: fail-closed on every rule, verifying hashes and sizes. */
export function decodeForgePack(text, options = {}) {
  const maxBytes = Number.isFinite(options.maxBytes) ? options.maxBytes : FORGEPACK_MAX_BYTES;
  if (typeof text !== "string") throw new Error("a forgepack must be text");
  const bytes = Buffer.byteLength(text, "utf8");
  if (bytes > maxBytes) throw new Error(`forgepack exceeds the ${maxBytes} byte import limit (${bytes} bytes)`);
  const newline = text.indexOf("\n");
  if (newline === -1 || text.slice(0, newline).trim() !== FORGEPACK_MAGIC) {
    throw new Error("forgepack magic header missing — a matching filename extension is never sufficient");
  }
  let pack;
  try {
    pack = JSON.parse(text.slice(newline + 1));
  } catch (error) {
    throw new Error(`forgepack payload is not valid JSON: ${error.message}`);
  }
  if (!isRecord(pack) || !isRecord(pack.manifest)) throw new Error("forgepack must carry a manifest object");
  const manifest = pack.manifest;
  if (manifest.magic !== FORGEPACK_MAGIC) throw new Error("manifest magic mismatch");
  if (manifest.format !== "forge.pack.v1") throw new Error(`unknown pack format: ${manifest.format}`);
  if (manifest.version !== FORGEPACK_VERSION) throw new Error(`unsupported pack version: ${manifest.version} (this build supports ${FORGEPACK_VERSION})`);
  if (!Array.isArray(manifest.entries)) throw new Error("manifest.entries must be an array");
  if (!isRecord(pack.payload)) throw new Error("forgepack must carry a payload object");
  if (manifest.entries.length > FORGEPACK_MAX_FILES) throw new Error(`at most ${FORGEPACK_MAX_FILES} files per pack`);
  const seen = new Set();
  const files = [];
  for (const entry of manifest.entries) {
    if (!isRecord(entry)) throw new Error("each manifest entry must be an object");
    const path = validatePackPath(entry.path);
    if (seen.has(path)) throw new Error(`duplicate path in pack: "${path}"`);
    seen.add(path);
    const content = pack.payload[path];
    if (typeof content !== "string") throw new Error(`missing payload for "${path}"`);
    const actualBytes = Buffer.byteLength(content, "utf8");
    if (actualBytes > FORGEPACK_MAX_FILE_BYTES) throw new Error(`file "${path}" exceeds the per-file limit`);
    if (Number.isFinite(entry.bytes) && entry.bytes !== actualBytes) {
      throw new Error(`size mismatch for "${path}": manifest says ${entry.bytes}, payload is ${actualBytes}`);
    }
    const digest = sha256(content);
    if (entry.sha256 !== digest) throw new Error(`integrity check failed for "${path}" — the file does not match its manifest hash`);
    rejectExecutableContent(path, content);
    files.push({ path, content, bytes: actualBytes, sha256: digest });
  }
  return {
    name: typeof manifest.name === "string" ? manifest.name.slice(0, 120) : "unnamed pack",
    createdAt: manifest.createdAt ?? null,
    note: manifest.note ?? "",
    files,
    integrity: sha256(JSON.stringify(pack))
  };
}

/** JSON-parse one payload entry safely (used for .forgematch and friends). */
export function parseForgeRecord(text, expectedSchema) {
  let record;
  try {
    record = JSON.parse(text);
  } catch (error) {
    throw new Error(`record is not valid JSON: ${error.message}`);
  }
  if (!isRecord(record)) throw new Error("record must be a JSON object");
  if (expectedSchema && record.schema !== expectedSchema) {
    throw new Error(`record schema must be "${expectedSchema}" (got "${record.schema ?? "none"}")`);
  }
  return record;
}

/** Round-trip helper: encode, then decode with every rule re-applied. */
export function packRoundTrip(input) {
  return decodeForgePack(encodeForgePack(input).text);
}

/** Standalone integrity digest for any text record (.forgereplay etc.). */
export function recordDigest(text) {
  return sha256(typeof text === "string" ? text : JSON.stringify(text));
}
