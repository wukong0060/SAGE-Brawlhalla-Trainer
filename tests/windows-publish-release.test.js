import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("GitHub publisher validates build output before pushing and can publish a prerelease asset",async()=>{
 const s=await readFile(new URL("../PUBLISH-SAGE-FORGE-GITHUB.ps1",import.meta.url),"utf8");
 assert.match(s,/gh auth status/);
 assert.match(s,/npm\\.Source/);
 assert.match(s,/validate-vite-bundle\\.mjs/);
 assert.match(s,/PUSH-SAGE-FORGE-SOURCE\\.ps1/);
 assert.match(s,/release','create/);
 assert.match(s,/--prerelease/);
 assert.match(s,/gh release upload/);
 assert.match(s,/ReleaseAsset/);
});
