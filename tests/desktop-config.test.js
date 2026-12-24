import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const tauri = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const cargo = readFileSync(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");

test("v12.5.0 desktop metadata aligns across npm, Tauri and Cargo", () => {
  assert.equal(pkg.version, "17.0.0");
  assert.equal(tauri.version, "17.0.0");
  assert.match(cargo, /version = "17.0.0"/);
  assert.equal(pkg.scripts["desktop:build"], "tauri build");
  assert.ok(pkg.devDependencies["@tauri-apps/cli"]);
});

test("Tauri Windows installer targets and application icons are configured", () => {
  assert.equal(tauri.bundle.active, true);
  assert.deepEqual(tauri.bundle.targets, ["nsis", "msi"]);
  for (const icon of tauri.bundle.icon) {
    assert.ok(existsSync(new URL(`../src-tauri/${icon}`, import.meta.url)), `missing ${icon}`);
  }
});

test("Windows installer workflow validates then builds and uploads both targets", () => {
  const workflow = readFileSync(new URL("../.github/workflows/windows-desktop.yml", import.meta.url), "utf8");
  assert.match(workflow, /npm run check/);
  assert.match(workflow, /npm run desktop:build/);
  assert.match(workflow, /bundle\/nsis/);
  assert.match(workflow, /bundle\/msi/);
});


test("native API command has request limits, endpoint validation and bounded responses", () => {
  const main = readFileSync(new URL("../src-tauri/src/main.rs", import.meta.url), "utf8");
  assert.match(main, /check_api_request_guard\(\)\?/);
  assert.match(main, /Duration::from_secs\(300\)/);
  assert.match(main, /2 \* 1024 \* 1024/);
  assert.match(main, /sanitize_payload\(&endpoint, payload\)/);
  assert.match(main, /filter_by_id/);
});

test("v7 native API bridge attaches the key server-side and enables player search", () => {
  const main = readFileSync(new URL("../src-tauri/src/main.rs", import.meta.url), "utf8");
  assert.match(main, /FORGE_BRAWLHALLA_API_KEY/);
  assert.match(main, /\("api_key", api_key\)/);
  assert.ok(!/api_key.*echo|echo.*api_key/i.test(main));
  assert.match(main, /"search" => Some\(&\["player_name"\]\)/);
  assert.match(main, /rejected the configured key/);
});

test("v9.0.0 R6: the Python FastAPI sidecar is wired into the desktop shell", () => {
  const main = readFileSync(new URL("../src-tauri/src/main.rs", import.meta.url), "utf8");
  assert.match(main, /start_python_sidecar/);
  assert.match(main, /FORGE_BACKEND_PORT/);
  assert.match(main, /shutdown_sidecar/);
  assert.match(main, /CloseRequested/);
  assert.match(main, /offline mode/, "sidecar failure must fall back to the honest offline mode");
  const workflow = readFileSync(new URL("../.github/workflows/windows-desktop.yml", import.meta.url), "utf8");
  assert.match(workflow, /setup-python@v5/);
  assert.match(workflow, /pytest backend\/tests/);
  assert.match(workflow, /Stage the Python sidecar/);
  const env = readFileSync(new URL("../backend/.env.example", import.meta.url), "utf8");
  assert.match(env, /FORGE_AI_API_KEY=/, "the canonical key variable is listed first in the env template");
  assert.match(env, /ZAI_API_KEY=/, "the labelled alias stays documented");
  assert.ok(env.indexOf("FORGE_AI_API_KEY=") < env.indexOf("ZAI_API_KEY="), "canonical key order: FORGE_AI_API_KEY before the ZAI_API_KEY alias");
  assert.match(env, /FORGE_BRAWLHALLA_API_KEY=/);
});
