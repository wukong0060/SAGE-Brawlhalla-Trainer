import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const validator = fileURLToPath(new URL("../scripts/validate-vite-bundle.mjs", import.meta.url));
async function fixture(run) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "sage-vite-release-test-"));
  const dist = path.join(root, "dist");
  const ui = path.join(dist, "ui");
  const assets = path.join(ui, "assets");
  await fs.mkdir(assets, { recursive: true });
  await fs.writeFile(path.join(dist, "index.html"), '<script type="module" src="/ui/forge-ui.js"></script>');
  await fs.writeFile(path.join(ui, "forge-ui.js"), 'import "./assets/main-A.js";');
  await fs.writeFile(path.join(assets, "main-A.js"), 'export const a="' + "x".repeat(55 * 1024) + '"; import("./page-B.js");');
  await fs.writeFile(path.join(assets, "page-B.js"), 'export const b="' + "y".repeat(12 * 1024) + '";');
  try { await run({dist,ui,assets}); } finally { await fs.rm(root,{recursive:true,force:true}); }
}
function run(dist) { return spawnSync(process.execPath,[validator,dist],{encoding:"utf8"}); }

test("accepts Vite's tiny entrypoint when generated application chunks resolve",async()=>{
 await fixture(async({dist,ui})=>{
  assert.ok((await fs.stat(path.join(ui,"forge-ui.js"))).size<64);
  const r=run(dist); assert.equal(r.status,0,r.stderr||r.stdout);
  assert.match(r.stdout,/Application chunks: 2/);
 });
});
test("rejects a missing imported lazy chunk",async()=>{
 await fixture(async({dist,assets})=>{
  await fs.writeFile(path.join(assets,"main-A.js"),'export const a="'+"x".repeat(55*1024)+'"; import("./missing.js");');
  const r=run(dist); assert.notEqual(r.status,0); assert.match(r.stderr,/missing/);
 });
});
test("rejects an undersized application payload",async()=>{
 await fixture(async({dist,assets})=>{
  await fs.writeFile(path.join(assets,"main-A.js"),"export const a=1;");
  await fs.writeFile(path.join(assets,"page-B.js"),"export const b=2;");
  const r=run(dist); assert.notEqual(r.status,0); assert.match(r.stderr,/too small/);
 });
});
test("rejects HTML that omits the React entrypoint",async()=>{
 await fixture(async({dist})=>{
  await fs.writeFile(path.join(dist,"index.html"),"<title>SAGE FORGE</title>");
  const r=run(dist); assert.notEqual(r.status,0); assert.match(r.stderr,/does not load/);
 });
});
test("resolves static and dynamic local ESM imports",async()=>{
 await fixture(async({dist,ui,assets})=>{
  await fs.writeFile(path.join(ui,"forge-ui.js"),'import {a} from "./assets/main-A.js"; console.log(a);');
  await fs.writeFile(path.join(assets,"main-A.js"),'export const a="'+"x".repeat(55*1024)+'"; import("./page-B.js");');
  const r=run(dist); assert.equal(r.status,0,r.stderr||r.stdout);
  assert.match(r.stdout,/Resolved local ESM imports: 2/);
 });
});
