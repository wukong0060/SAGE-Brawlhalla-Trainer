// Launcher suite (v11.1.0) — the dossier's launch-culture gate applied to the
// main line: START-FORGE.cmd (Windows) and start-forge.sh (macOS/Linux) must
// check Node 20+, build on first run, and start the local server. Static
// assertions mirror the desktop-config test pattern (no shell execution —
// these scripts are for the user's machine, and the sandbox is not Windows).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const cmd = readFileSync(new URL("../START-FORGE.cmd", import.meta.url), "utf8");
const sh = readFileSync(new URL("../start-forge.sh", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("START-FORGE.cmd exists and follows the launch-gate sequence", () => {
  assert.ok(existsSync(new URL("../START-FORGE.cmd", import.meta.url)));
  assert.match(cmd, /cd \/d "%~dp0"/, "must run from its own directory");
  assert.match(cmd, /where node/, "must check Node exists first");
  assert.match(cmd, /process\.versions\.node/, "must read the Node version");
  assert.match(cmd, /LSS 20/, "must require Node major >= 20");
  assert.match(cmd, /if not exist "node_modules"/, "must install dependencies on first run");
  assert.match(cmd, /npm install --no-audit --no-fund/);
  assert.match(cmd, /if not exist "dist\\index\.html"/, "must build on first run");
  assert.match(cmd, /npm run build/);
  assert.match(cmd, /--rebuild/, "must support forced rebuild");
  assert.match(cmd, /node server\.mjs/, "must start the local server");
  assert.match(cmd, /pause/, "must keep the window open so errors are readable");
});

test("START-FORGE.cmd contains no destructive or game-touching commands", () => {
  assert.ok(!/\bdel\b/i.test(cmd), "no delete commands");
  assert.ok(!/\brd\b/i.test(cmd), "no rmdir commands");
  assert.ok(!/format/i.test(cmd), "no format commands");
  assert.ok(!/reg add|regedit/i.test(cmd), "no registry writes");
  assert.ok(!/taskkill|powersett|curl|iwr|invoke-webrequest/i.test(cmd), "no process killing or downloads beyond npm install");
});

test("start-forge.sh mirrors the same launch gate for macOS/Linux", () => {
  assert.match(sh, /cd "\$\(dirname "\$0"\)"/, "must run from its own directory");
  assert.match(sh, /command -v node/, "must check Node exists first");
  assert.match(sh, /-lt 20/, "must require Node major >= 20");
  assert.match(sh, /\[ ! -d node_modules \]/, "must install dependencies on first run");
  assert.match(sh, /npm install --no-audit --no-fund/);
  assert.match(sh, /\[ ! -f dist\/index\.html \]/, "must build on first run");
  assert.match(sh, /npm run build/);
  assert.match(sh, /--rebuild/, "must support forced rebuild");
  assert.match(sh, /exec node server\.mjs/, "must start the local server");
  assert.ok(!/rm -rf|sudo /i.test(sh), "no destructive or privileged commands");
});

test("both launchers agree on the minimum Node major version", () => {
  const cmdMajor = Number(cmd.match(/LSS (\d+)/)?.[1]);
  const shMajor = Number(sh.match(/-lt (\d+)/)?.[1]);
  assert.equal(cmdMajor, shMajor, "launchers must not disagree on the Node floor");
  assert.equal(cmdMajor, 20);
});

test("the server entry honours the launcher contract (build gate + port scan)", () => {
  const server = readFileSync(new URL("../server.mjs", import.meta.url), "utf8");
  assert.match(server, /resolveServerPort/, "server must resolve its port through src/server-port.js");
  assert.match(server, /EADDRINUSE/, "a lost listen race must produce the clear guidance message");
  assert.equal(pkg.scripts.dev, "npm run build && node server.mjs");
});

// ---------------------------------------------------------------------------
// v12.5.0 — the REAL launcher: a native Win32 GUI application
// (launcher/forge-launcher.c -> FORGE-Launcher.exe), replacing the
// "cmd script that makes the user install Node" experience. The exe is
// cross-compiled with zig cc at packaging time; these are static contract
// assertions on the source + build pipeline (no shell execution).
// ---------------------------------------------------------------------------
const launcherC = readFileSync(new URL("../launcher/forge-launcher.c", import.meta.url), "utf8");
const buildLauncher = readFileSync(new URL("../scripts/build_launcher.mjs", import.meta.url), "utf8");
const fetchRuntime = readFileSync(new URL("../scripts/fetch_runtime.mjs", import.meta.url), "utf8");
const packageRelease = readFileSync(new URL("../scripts/package_release.mjs", import.meta.url), "utf8");

test("the native launcher is a real Win32 GUI app with the double-click contract", () => {
  assert.match(launcherC, /int WINAPI wWinMain/, "GUI entry point (no console)");
  assert.match(launcherC, /CreateMutexW/, "single-instance mutex is created");
  assert.match(launcherC, /SAGE-FORGE-Launcher-SingleInstance/, "single-instance mutex name");
  assert.match(launcherC, /runtime\\\\node\.exe/, "bundled portable runtime wins over PATH node");
  assert.match(launcherC, /SearchPathW/, "system PATH node.exe is the fallback");
  assert.match(launcherC, /CREATE_NO_WINDOW/, "the server child must run hidden");
  assert.match(launcherC, /Forge local workspace/, "parses the server's ready line from stdout");
  assert.match(launcherC, /ShellExecuteW\(NULL, L"open", g_url/, "opens the workspace in the default browser");
  assert.match(launcherC, /Shell_NotifyIconW/, "tray icon keeps Forge alive");
  assert.match(launcherC, /TerminateProcess\(g_childProcess/, "clean child teardown through its own handle");
  assert.match(launcherC, /launcher-state\.json/, "second launch reopens the running workspace");
  assert.match(launcherC, /dist\\\\index\.html/, "guards on the built workspace being present");
  assert.match(launcherC, /forge-launcher\.log/, "a readable log lives next to the launcher");
});

test("the native launcher contains no destructive, network or registry behaviour", () => {
  assert.ok(!/RegSetValue|RegCreateKey|RegOpenKey/i.test(launcherC), "no registry API calls");
  assert.ok(!/system\s*\(|"taskkill|"powershell/i.test(launcherC), "no shell-outs to external tools");
  assert.ok(!/https?:\/\/(?!127\.0\.0\.1)/i.test(launcherC), "the launcher never touches remote URLs (localhost only)");
  assert.ok(!/brawlhalla\.com|steam|game_dir|SaveData/i.test(launcherC), "never touches the game");
  assert.ok(!/format\b|del \/[sf]|RemoveDirectory/i.test(launcherC), "no destructive disk operations");
});

test("the launcher build pipeline pins the cross-compile target and honest degradation", () => {
  assert.match(buildLauncher, /x86_64-windows-gnu/, "must target 64-bit Windows");
  assert.match(buildLauncher, /-municode/, "wide-character GUI entry");
  assert.match(buildLauncher, /subsystem:windows/, "GUI subsystem: no console window flash");
  assert.match(buildLauncher, /process\.exit\(2\)/, "missing zig degrades honestly (exit 2), it does not fake success");
  assert.match(fetchRuntime, /https:\/\/nodejs\.org\/dist\//, "runtime comes from the official Node distribution");
  assert.match(fetchRuntime, /SHASUMS256\.txt/, "integrity is verified against the official checksums");
  const runtimeMajor = Number(fetchRuntime.match(/NODE_VERSION = "v(\d+)\.\d+\.\d+"/)?.[1]);
  assert.ok(runtimeMajor >= 20, "the portable runtime satisfies the Node >= 20 launcher floor");
  assert.match(packageRelease, /FORGE-Launcher\.exe/, "the release gate stages the native launcher");
  assert.match(packageRelease, /runtime.*node\.exe/, "the release gate stages the portable runtime");
  assert.match(packageRelease, /WARNING: native launcher NOT staged/, "a launcher-less release says so out loud instead of hiding it");
});
