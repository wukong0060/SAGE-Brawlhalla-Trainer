#!/usr/bin/env node
// ============================================================================
// SAGE FORGE — native launcher build (v12.4.0).
//
// Cross-compiles launcher/forge-launcher.c into a real Windows GUI
// executable (FORGE-Launcher.exe) with zig cc — no Windows machine and no
// mingw install required. Locates zig via:
//   1. the FORGE_ZIG environment variable,
//   2. `zig` on PATH,
//   3. <project>/tools/zig/zig (a pinned toolchain copy).
//
// Exit codes: 0 built (path on stdout) · 2 zig not found (honest skip — the
// release gate prints a warning and ships without the launcher).
// Usage: node scripts/build_launcher.mjs [--out <dir>]
// ============================================================================

import { existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(REPO, "launcher", "forge-launcher.c");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const OUT_DIR = outIndex >= 0 ? path.resolve(args[outIndex + 1]) : path.join(REPO, "build", "launcher");
const OUT_EXE = path.join(OUT_DIR, "FORGE-Launcher.exe");

function fail(message, code = 1) {
  console.error(`[launcher-build] FAIL: ${message}`);
  process.exit(code);
}

if (!existsSync(SOURCE)) fail(`launcher source missing: ${SOURCE}`);

function findZig() {
  const candidates = [];
  if (process.env.FORGE_ZIG) candidates.push(process.env.FORGE_ZIG);
  candidates.push("zig");
  candidates.push(path.join(REPO, "tools", "zig", "zig"));
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ["version"], { encoding: "utf8", shell: process.platform === "win32" });
    if (probe.status === 0 && /\d+\.\d+/.test(probe.stdout ?? "")) {
      console.log(`[launcher-build] zig ${probe.stdout.trim()} -> ${candidate}`);
      return candidate;
    }
  }
  return null;
}

const zig = findZig();
if (!zig) {
  console.error("[launcher-build] zig not found (FORGE_ZIG, PATH or tools/zig). The native launcher cannot be built right now.");
  console.error("[launcher-build] install zig from https://ziglang.org and re-run, or ship without FORGE-Launcher.exe.");
  process.exit(2);
}

mkdirSync(OUT_DIR, { recursive: true });
const common = [
  "cc", "-target", "x86_64-windows-gnu", "-O2", "-municode",
  "-Wl,/subsystem:windows",
  "-lkernel32", "-luser32", "-lshell32", "-lgdi32",
  SOURCE, "-o", OUT_EXE
];

console.log(`[launcher-build] $ ${zig} ${common.join(" ")}`);
const result = spawnSync(zig, common, { stdio: "inherit" });
if (result.status !== 0 || !existsSync(OUT_EXE)) {
  fail(`zig cc failed with exit code ${result.status}`);
}
console.log(`[launcher-build] OK: ${OUT_EXE}`);
process.exit(0);
