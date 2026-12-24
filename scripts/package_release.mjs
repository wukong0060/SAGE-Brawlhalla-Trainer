#!/usr/bin/env node
// ============================================================================
// SAGE FORGE release packaging gate (workspace scripts).
//
// Recreated for v11.1.0 per the contract documented in
// docs/RELEASE_NOTES_v7.0.1.md and used by every release since: the sole
// release channel, born from the v7.0.0 defect (an ad-hoc zip shipped an
// empty .github/ directory and failed its own suite from a clean extract).
//
// Pipeline: stage → zip → sha256 → clean-extract → npm install → npm test
//           → npm run build → npm run check:budget
//
// Rules:
//  - refuses to package if staging loses .github/workflows/windows-desktop.yml
//    (the exact defect this gate exists to prevent);
//  - refuses to run if the staged version is not a X.Y.Z string or the output
//    file already exists (a release archive is never silently overwritten);
//  - exits non-zero on any gate failure and prints every command it ran.
//
// Usage: node scripts/package_release.mjs [--out <dir>]
// Output: <out>/SAGE-FORGE-v<version>.zip + .sha256 sidecar.
// ============================================================================

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_OUT = path.resolve(REPO, "..", "download");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const OUT_DIR = outIndex >= 0 ? path.resolve(args[outIndex + 1]) : DEFAULT_OUT;

function fail(message) {
  console.error(`\n[release-gate] FAIL: ${message}`);
  process.exit(1);
}

function run(command, cwd, { capture = false } = {}) {
  console.log(`\n[release-gate] $ ${command}`);
  const result = spawnSync(command, {
    cwd,
    shell: true,
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    env: { ...process.env, FORGE_RELEASE_GATE: "1" }
  });
  if (result.status !== 0) fail(`command failed with exit code ${result.status}: ${command}`);
  return result.stdout?.toString() ?? "";
}

const pkg = JSON.parse(readFileSync(path.join(REPO, "package.json"), "utf8"));
const VERSION = pkg.version;
if (!/^\d+\.\d+\.\d+$/.test(VERSION)) fail(`package.json version "${VERSION}" is not X.Y.Z`);
const tauri = JSON.parse(readFileSync(path.join(REPO, "src-tauri", "tauri.conf.json"), "utf8"));
if (tauri.version !== VERSION) fail(`tauri.conf.json version ${tauri.version} != package.json ${VERSION}`);
const cargo = readFileSync(path.join(REPO, "src-tauri", "Cargo.toml"), "utf8");
if (!cargo.includes(`version = "${VERSION}"`)) fail(`Cargo.toml does not pin version ${VERSION}`);
console.log(`[release-gate] packaging SAGE FORGE v${VERSION} from ${REPO}`);

// 0. Output hygiene: never silently overwrite a shipped archive.
mkdirSync(OUT_DIR, { recursive: true });
const zipName = `SAGE-FORGE-v${VERSION}.zip`;
const zipPath = path.join(OUT_DIR, zipName);
const shaPath = `${zipPath}.sha256`;
for (const existing of [zipPath, shaPath]) {
  if (existsSync(existing)) fail(`${existing} already exists — a release archive is never overwritten. Move or delete it first.`);
}

// 1. Stage (clean copy — node_modules and build intermediates excluded; the
//    prebuilt dist/ IS shipped so the native launcher works with zero build
//    step, while the clean-extract gate below still rebuilds to prove it).
const stage = mkdtempSync(path.join(process.env.TMPDIR ?? "/tmp", "forge-release-"));
const staged = path.join(stage, "SAGE-FORGE-v" + VERSION);
console.log(`[release-gate] staging to ${staged}`);
cpSync(REPO, staged, {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(REPO, src);
    if (!rel) return true;
    const top = rel.split(path.sep)[0];
    if (top === "build" && rel.split(path.sep).length === 1) return false; // build intermediates; the launcher exe is re-staged below
    if (["node_modules", ".git", "AUDIT-LOCAL"].includes(top)) return false;
    return true;
  }
});

// 1b. Native launcher (v12.4.0): build FORGE-Launcher.exe and stage it at the
//     archive root next to the portable runtime, so the release is a real
//     double-click application instead of a cmd script. zig missing -> honest
//     warning and the release ships with the cmd/sh fallback only.
//     (spawnSync, not run(): run() fail()s the whole gate, and a missing zig
//     must degrade the launcher, not kill the release.)
let launcherStaged = false;
const launcherBuild = spawnSync(`node scripts/build_launcher.mjs --out "${stage}/launcher-bin"`, {
  cwd: REPO, shell: true, stdio: ["ignore", "pipe", "inherit"],
  env: { ...process.env, FORGE_RELEASE_GATE: "1" }
});
const launcherExe = path.join(stage, "launcher-bin", "FORGE-Launcher.exe");
if (launcherBuild.status === 0 && existsSync(launcherExe)) {
  cpSync(launcherExe, path.join(staged, "FORGE-Launcher.exe"));
  launcherStaged = true;
  console.log("[release-gate] native launcher staged: FORGE-Launcher.exe (x64 GUI) ✓");
} else {
  console.warn(`[release-gate] WARNING: native launcher NOT staged (build_launcher exit ${launcherBuild.status}; zig missing?). The release ships START-FORGE.cmd / start-forge.sh only — recorded, not hidden.`);
}

// 1c. Portable runtime (v12.4.0): official Node build, SHA-256 verified
//     against SHASUMS256.txt, extracted node.exe staged under runtime/. The
//     end user therefore downloads nothing. Failure -> honest warning; the
//     launcher falls back to a system PATH node.exe.
let runtimeStaged = false;
const runtimeResult = spawnSync(`node scripts/fetch_runtime.mjs --out "${staged}/runtime"`, {
  cwd: REPO, shell: true, stdio: ["ignore", "pipe", "inherit"],
  env: { ...process.env, FORGE_RELEASE_GATE: "1" }
});
if (runtimeResult.status === 0 && existsSync(path.join(staged, "runtime", "node.exe"))) {
  runtimeStaged = true;
  console.log("[release-gate] portable runtime staged: runtime/node.exe (official, sha256-verified) \u2713");
} else {
  console.warn("[release-gate] WARNING: portable runtime NOT staged. FORGE-Launcher.exe will fall back to a system-installed Node.js 20+.");
}

// 2. The v7.0.0 guardrail: staging must not lose the desktop workflow.
const workflow = path.join(staged, ".github", "workflows", "windows-desktop.yml");
if (!existsSync(workflow)) fail("staging lost .github/workflows/windows-desktop.yml — refusing to package (the v7.0.0 defect this gate prevents)");
console.log("[release-gate] workflow file present in staging ✓");

// 3. Essential inventory sanity: entry points, tests, assets manifest,
//    launcher source; launcher artifacts when they were built.
for (const required of ["package.json", "server.mjs", "build.mjs", "index.html", "START-FORGE.cmd", "start-forge.sh", "src/app.js", "tests", "scripts/e2e.mjs", "launcher/forge-launcher.c", "dist/index.html"]) {
  if (!existsSync(path.join(staged, required))) fail(`staging lost required path: ${required}`);
}
if (launcherStaged && !existsSync(path.join(staged, "FORGE-Launcher.exe"))) fail("launcher build succeeded but staging lost FORGE-Launcher.exe");
if (launcherStaged && runtimeStaged && !existsSync(path.join(staged, "runtime", "node.exe"))) fail("runtime fetch succeeded but staging lost runtime/node.exe");
writeFileSync(path.join(staged, "FORGE-LAUNCHER-README.txt"), [
  "SAGE FORGE — how to start (v" + VERSION + ")",
  "",
  "WINDOWS — the real launcher:",
  "  Double-click FORGE-Launcher.exe.",
  "  - " + (runtimeStaged ? "No Node.js install and no download needed: the official portable runtime ships in runtime\\node.exe (SHA-256 verified at packaging time)." : "Uses a system-installed Node.js 20+ (no portable runtime was bundled in this archive)."),
  "  - Forge starts as a hidden local server and the workspace opens in your browser.",
  "  - The tray icon (near the clock) keeps Forge running: Open Workspace / Open Log / Exit.",
  "  - Closing the window minimizes to the tray; Exit stops the server cleanly.",
  "",
  "Fallbacks (also kept for macOS/Linux):",
  "  START-FORGE.cmd (Windows console) and start-forge.sh (macOS/Linux) still work:",
  "  they need a system Node.js 20+ and run npm install + build on first start.",
  "",
  "Privacy: everything runs locally on 127.0.0.1. No telemetry, no background services.",
  ""
].join("\n"));
console.log("[release-gate] inventory check \u2713");

// 4. Zip.
run(`cd "${stage}" && zip -qr "${zipPath}" "SAGE-FORGE-v${VERSION}"`);
const zipBytes = statSync(zipPath).size;
if (zipBytes < 1_000_000) fail(`archive suspiciously small (${zipBytes} bytes)`);
console.log(`[release-gate] archive written: ${zipPath} (${(zipBytes / 1024 / 1024).toFixed(1)} MiB)`);

// 5. sha256 sidecar (real checksum of the archive bytes).
const digest = createHash("sha256").update(readFileSync(zipPath)).digest("hex");
writeFileSync(shaPath, `${digest}  ${zipName}\n`);
console.log(`[release-gate] sha256: ${digest}`);

// 6. Clean-extract gate: the archive must pass its own suite from scratch.
const extract = path.join(stage, "extract");
mkdirSync(extract, { recursive: true });
run(`cd "${extract}" && unzip -q "${zipPath}"`);
const extractedRoot = path.join(extract, `SAGE-FORGE-v${VERSION}`);
if (!existsSync(path.join(extractedRoot, "package.json"))) fail("clean extraction did not produce the package root");
if (!existsSync(path.join(extractedRoot, ".github", "workflows", "windows-desktop.yml"))) fail("clean extraction lost the workflow file again");

run("npm install --no-audit --no-fund", extractedRoot);
const testOutput = run("npm test", extractedRoot, { capture: true });
const summary = [...testOutput.matchAll(/ℹ (tests|pass|fail|skipped) (\d+)/g)];
const counts = Object.fromEntries(summary.map(([, k, v]) => [k, Number(v)]));
if (!counts.tests || counts.fail !== 0) fail(`clean-extract test gate failed: ${JSON.stringify(counts)}`);
console.log(`[release-gate] clean-extract suite: ${counts.tests} tests, ${counts.pass} passed, ${counts.fail} failed, ${counts.skipped} skipped ✓`);

run("npm run build", extractedRoot);
run("npm run check:budget", extractedRoot);

// 7. Done.
rmSync(stage, { recursive: true, force: true });
const launcherLine = launcherStaged
  ? (runtimeStaged ? "launcher ✓ (FORGE-Launcher.exe + portable runtime)" : "launcher ✓ (FORGE-Launcher.exe, no bundled runtime — PATH fallback)")
  : "launcher ✗ (zig unavailable — cmd/sh fallback only)";
console.log(`
[release-gate] OK — SAGE FORGE v${VERSION} packaged through every gate.
  archive: ${zipPath}
  sha256:  ${shaPath} (${digest.slice(0, 16)}…)
  gates:   stage ✓ · workflow-guard ✓ · inventory ✓ · ${launcherLine} · zip ✓ · sha256 ✓ · clean-extract install/test(${counts.pass}/${counts.tests})/build/budget ✓
`);
