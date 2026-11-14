import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scriptUrl = new URL("../PUBLISH-SAGE-FORGE-GITHUB.ps1", import.meta.url);

test("GitHub publisher builds and validates before pushing source or creating a Release", async () => {
  const script = await readFile(scriptUrl, "utf8");
  for (const contract of [
    "Invoke-Native 'gh' @('auth','status')",
    "npm ci",
    "validate-vite-bundle.mjs",
    "PUSH-SAGE-FORGE-SOURCE.ps1",
    "System.IO.Compression.ZipFile]::CreateFromDirectory",
    "Get-FileHash -Path $zipPath -Algorithm SHA256",
    "'release','create'",
    "'release','upload'",
    "--prerelease",
    "release-assets",
    "synthetic-format271.replay",
    "backend\\.env.example"
  ]) assert.ok(script.includes(contract), `Publisher is missing contract: ${contract}`);
});

test("GitHub release ZIP stays outside Git history and private runtime data is excluded", async () => {
  const script = await readFile(scriptUrl, "utf8");
  for (const contract of [
    "'node_modules'",
    "'.env.*'",
    "'*.replay'",
    "'release-assets'",
    "The ZIP was uploaded as a Release asset only; it was not committed",
    "synthetic-format271.replay"
  ]) assert.ok(script.includes(contract), `Publisher is missing exclusion contract: ${contract}`);
});

test("source publishing keeps only Forge's synthetic replay fixture and ignores user recordings", async () => {
  const script = await readFile(new URL("../PUSH-SAGE-FORGE-SOURCE.ps1", import.meta.url), "utf8");
  assert.ok(script.includes("'*.replay'"));
  assert.ok(script.includes("!tests/fixtures/synthetic-format271.replay"));
  assert.ok(script.includes("Copy-Item -Path $syntheticFixture"));
  assert.ok(script.includes("backend\\.env.example"));
  assert.ok(script.includes("'release-assets'"));
});
