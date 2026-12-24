#!/usr/bin/env node
// ============================================================================
// SAGE FORGE — portable runtime fetch (v12.4.0).
//
// Downloads the official Node.js Windows build ONCE (build time, not user
// time), verifies its SHA-256 against the official SHASUMS256.txt, and
// extracts node.exe so the release zip can ship runtime\node.exe next to
// FORGE-Launcher.exe. This is what removes the "always downloads Node"
// experience of the old cmd-script launcher: the end user downloads nothing.
//
// Cache: <project>/../launcher-runtime-cache/ (kept between runs).
// Usage: node scripts/fetch_runtime.mjs --out <destDir>
//   -> writes <destDir>/node.exe + <destDir>/README.txt
// Exit codes: 0 ok · 1 failure (packaging prints an honest warning and
// continues without the bundled runtime — the launcher falls back to PATH).
// ============================================================================

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Node 22 LTS — satisfies the launcher contract's Node >= 20 floor.
const NODE_VERSION = "v22.14.0";
const ZIP_NAME = `node-${NODE_VERSION}-win-x64.zip`;
const URL = `https://nodejs.org/dist/${NODE_VERSION}/${ZIP_NAME}`;
const SHASUMS_URL = `https://nodejs.org/dist/${NODE_VERSION}/SHASUMS256.txt`;
const CACHE_DIR = path.resolve(REPO, "..", "launcher-runtime-cache");

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
if (outIndex < 0) {
  console.error("[runtime-fetch] usage: node scripts/fetch_runtime.mjs --out <destDir>");
  process.exit(1);
}
const OUT_DIR = path.resolve(args[outIndex + 1]);

function fail(message) {
  console.error(`[runtime-fetch] FAIL: ${message}`);
  process.exit(1);
}

async function downloadTo(url, destPath) {
  const response = await fetch(url, { signal: AbortSignal.timeout(300000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  writeFileSync(destPath, bytes);
  return bytes.length;
}

mkdirSync(CACHE_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
const cacheZip = path.join(CACHE_DIR, ZIP_NAME);
const cacheSums = path.join(CACHE_DIR, `${ZIP_NAME}.sha256`);

// 1. Archive: use the cache when present, otherwise download once.
if (!existsSync(cacheZip)) {
  console.log(`[runtime-fetch] downloading ${URL}`);
  try { await downloadTo(URL, cacheZip); }
  catch (error) {
    rmSync(cacheZip, { force: true });
    fail(`download failed: ${error.message}`);
  }
} else {
  console.log(`[runtime-fetch] using cached ${ZIP_NAME}`);
}

// 2. Integrity: compare against the official SHASUMS256.txt (cached).
console.log("[runtime-fetch] verifying SHA-256 against the official SHASUMS256.txt");
let expected;
try {
  if (!existsSync(cacheSums)) await downloadTo(SHASUMS_URL, cacheSums);
  const sums = readFileSync(cacheSums, "utf8");
  const line = sums.split("\n").find(entry => entry.trim().endsWith(ZIP_NAME));
  if (!line) fail(`SHASUMS256.txt has no entry for ${ZIP_NAME}`);
  expected = line.trim().split(/\s+/)[0];
} catch (error) {
  fail(`could not fetch official checksums: ${error.message}`);
}
const actual = createHash("sha256").update(readFileSync(cacheZip)).digest("hex");
if (actual !== expected) {
  rmSync(cacheZip, { force: true });
  fail(`SHA-256 mismatch: expected ${expected}, got ${actual}. Cached archive deleted.`);
}
console.log(`[runtime-fetch] sha256 verified: ${actual.slice(0, 16)}…`);

// 3. Extract just node.exe into the destination.
const staging = path.join(CACHE_DIR, "extract-node");
rmSync(staging, { recursive: true, force: true });
mkdirSync(staging, { recursive: true });
const unzipResult = spawnSync(`unzip -q "${cacheZip}" -d "${staging}"`, { shell: true, stdio: "inherit" });
if (unzipResult.status !== 0) fail(`extraction failed with exit code ${unzipResult.status}`);
const extracted = path.join(staging, `node-${NODE_VERSION}-win-x64`, "node.exe");
if (!existsSync(extracted)) fail("node.exe not found in the official archive");
const destExe = path.join(OUT_DIR, "node.exe");
renameSync(extracted, destExe);
rmSync(staging, { recursive: true, force: true });

// 4. Provenance note shipped next to the runtime.
writeFileSync(path.join(OUT_DIR, "README.txt"), [
  "SAGE FORGE portable runtime",
  "",
  `node.exe  - official Node.js ${NODE_VERSION} Windows build (x64), extracted unmodified.`,
  `source    - ${URL}`,
  `sha256    - ${expected}`,
  `verified against https://nodejs.org/dist/${NODE_VERSION}/SHASUMS256.txt at packaging time.`,
  "",
  "This runtime is only used by the local Forge workspace server. It makes no",
  "network connections beyond 127.0.0.1 and no system changes. Delete this",
  "folder to fall back to a system-installed Node.js 20+."
].join("\n"));

console.log(`[runtime-fetch] OK: ${destExe}`);
