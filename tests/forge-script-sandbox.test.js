// ForgeScript sandbox frame contracts (v12.5.0).
//
// The sandbox document is the ONE place runtime code generation is allowed,
// embedded as an opaque-origin frame. These tests pin:
//   - the frame files exist and the runtime mirrors the engine's fail-closed
//     rules (stripped globals, budget text, output caps);
//   - the server serves them with the SCOPED 'unsafe-eval' policy while the
//     app pages keep script-src 'self';
//   - the build copies sandbox/ into dist/;
//   - the UI routes runs through the sandbox transport, never a direct
//     fengari import in page code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const runtime = readFileSync(new URL("../sandbox/forge-lua-runtime.js", import.meta.url), "utf8");
const frameHtml = readFileSync(new URL("../sandbox/forge-lua.html", import.meta.url), "utf8");
const server = readFileSync(new URL("../server.mjs", import.meta.url), "utf8");
const build = readFileSync(new URL("../build.mjs", import.meta.url), "utf8");
const transport = readFileSync(new URL("../src/forge-script-sandbox.js", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/forge-script-ui.js", import.meta.url), "utf8");

test("the sandbox frame files exist and embed the fail-closed rules", () => {
  assert.ok(existsSync(new URL("../sandbox/forge-lua.html", import.meta.url)));
  assert.ok(existsSync(new URL("../sandbox/forge-lua-runtime.js", import.meta.url)));
  assert.ok(existsSync(new URL("../sandbox/fengari-web.bundle.js", import.meta.url)));
  // the same stripped globals as the Node engine — mirrored, never weaker
  for (const global of ["load", "loadstring", "dofile", "require", '"os"', '"io"', '"debug"', '"package"']) {
    assert.ok(runtime.includes(global), `sandbox strips ${global}`);
  }
  assert.match(runtime, /instruction budget exceeded/);
  assert.match(runtime, /Unknown capability requested — ForgeScript capabilities are fail-closed\./);
  assert.match(runtime, /maxLogLines: 200/);
  assert.match(runtime, /maxMessages: 50/);
  assert.match(frameHtml, /fengari-web\.bundle\.js/);
  assert.match(frameHtml, /forge-lua-runtime\.js/);
});

test("the sandbox document carries a scoped policy; app pages stay strict", () => {
  assert.match(server, /sandbox\/forge-lua\.html/, "the server routes the sandbox document");
  const scoped = (server.match(/script-src 'self' 'unsafe-eval'; frame-ancestors 'self'/g) ?? []).length;
  assert.equal(scoped, 2, "the eval allowance appears ONLY on the two sandbox responses (.js + .html)");
  assert.match(server, /script-src 'self'; connect-src 'self' http:\/\/127\.0\.0\.1:\*/, "app pages keep script-src 'self' (no eval)");
  assert.match(server, /frame-src 'self' https:\/\/www\.youtube-nocookie\.com/, "the app page may frame the same-origin sandbox");
});

test("the build ships the sandbox frame into dist/", () => {
  assert.match(build, /cp\(path\.join\(root, "sandbox"\)/);
});

test("the UI runs scripts through the sandbox transport, never a page-level VM", () => {
  assert.match(ui, /lintInSandbox|runInSandbox/);
  assert.ok(!/from "\.\/fengari|require\("fengari"\)/.test(ui), "no direct fengari import in UI code");
  assert.match(transport, /sandbox="allow-scripts"/, "the frame is opaque-origin");
  assert.match(transport, /\/sandbox\/forge-lua\.html/);
  assert.match(transport, /RUN_TIMEOUT_MS/, "a watchdog recycles a hung frame");
});
