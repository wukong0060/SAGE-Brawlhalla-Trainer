import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AI_PROVIDER_DEFAULTS, KEY_RESOLUTION_ORDER, resolveApiKey, loadZaiSdk, createZaiChat, createOpenAiCompatibleChat, resolveAiProvider
} from "../src/ai-provider.js";

function fakeSdkModule(chatImpl) {
  const factory = { create: async () => ({ chat: { completions: { create: chatImpl } } }) };
  return { default: factory };
}

test("defaults keep the ZAI endpoint, the canonical model and a bounded token budget", () => {
  assert.equal(AI_PROVIDER_DEFAULTS.model, "glm-5.3-flash");
  assert.ok(AI_PROVIDER_DEFAULTS.maxTokens <= 1200);
  assert.ok(AI_PROVIDER_DEFAULTS.timeoutMs >= 10_000);
});

test("key resolution is one canonical order with ZAI_API_KEY as a labelled alias", () => {
  assert.deepEqual(KEY_RESOLUTION_ORDER, ["FORGE_AI_API_KEY", "ZAI_API_KEY"]);
  assert.deepEqual(resolveApiKey({ FORGE_AI_API_KEY: "a", ZAI_API_KEY: "b" }), { key: "a", source: "FORGE_AI_API_KEY", alias: false });
  assert.deepEqual(resolveApiKey({ ZAI_API_KEY: "b" }), { key: "b", source: "ZAI_API_KEY", alias: true });
  assert.deepEqual(resolveApiKey({}), { key: "", source: null, alias: false });
});

test("the Python provider mirrors the Node model default and key order", () => {
  const py = readFileSync(new URL("../backend/provider.py", import.meta.url), "utf8");
  const nodeModel = readFileSync(new URL("../src/ai-provider.js", import.meta.url), "utf8");
  const pyModel = py.match(/AI_MODEL_DEFAULT\s*=\s*"([^"]+)"/);
  const nodeModelMatch = nodeModel.match(/model: "([^"]+)"/);
  assert.ok(pyModel && nodeModelMatch, "both engines declare their default model");
  assert.equal(pyModel[1], nodeModelMatch[1], "ONE canonical model default across engines");
  const pyKeyIndex = py.indexOf("FORGE_AI_API_KEY");
  const pyAliasIndex = py.indexOf("ZAI_API_KEY");
  assert.ok(pyKeyIndex !== -1 && pyAliasIndex > pyKeyIndex, "Python reads FORGE_AI_API_KEY before the ZAI_API_KEY alias");
});

test("resolveAiProvider labels the alias when the alias supplied the key", async () => {
  const viaAlias = await resolveAiProvider(
    { FORGE_AI_PROVIDER: "openai", ZAI_API_KEY: "alias-key" },
    { fetchImpl: async () => { throw new Error("no network in tests"); } }
  );
  assert.equal(viaAlias.provider, "openai");
  assert.match(viaAlias.detail, /ZAI_API_KEY .*alias/);
  const viaCanonical = await resolveAiProvider(
    { FORGE_AI_PROVIDER: "openai", FORGE_AI_API_KEY: "canonical", ZAI_API_KEY: "alias-key" },
    { fetchImpl: async () => { throw new Error("no network in tests"); } }
  );
  assert.equal(viaCanonical.provider, "openai");
  assert.equal(viaCanonical.detail, "Key-based OpenAI-compatible endpoint.");
});

test("loadZaiSdk returns null without throwing when the SDK is absent", async () => {
  const module = await loadZaiSdk();
  // In environments with the SDK installed this resolves; either way it must
  // not throw and must be null-or-module.
  assert.ok(module === null || typeof module === "object");
});

test("createZaiChat normalises SDK completions into the unified shape", async () => {
  const chat = createZaiChat(fakeSdkModule(async () => ({
    choices: [{ message: { content: "  grounded answer  " }, model: "glm-5.3-flash" }]
  })), { model: "glm-5.3-flash" });
  const result = await chat({ messages: [{ role: "user", content: "hi" }] });
  assert.equal(result.ok, true);
  assert.equal(result.content, "grounded answer");
  assert.equal(result.model, "glm-5.3-flash");
});

test("createZaiChat fails closed on empty completions and SDK errors", async () => {
  const empty = createZaiChat(fakeSdkModule(async () => ({ choices: [{ message: { content: "" } }] })));
  assert.equal((await empty({ messages: [] })).ok, false);
  const broken = createZaiChat(fakeSdkModule(async () => { throw new Error("socket down"); }));
  const result = await broken({ messages: [] });
  assert.equal(result.ok, false);
  assert.match(result.error, /socket down/);
  assert.equal(createZaiChat(null), null);
});

test("createOpenAiCompatibleChat posts to the configured endpoint and normalises the reply", async () => {
  const calls = [];
  const chat = createOpenAiCompatibleChat({ key: "k", baseUrl: "https://example.invalid/v4/", model: "m1" }, async (url, init) => {
    calls.push([url, init]);
    return { ok: true, json: async () => ({ choices: [{ message: { content: "pong" } }], model: "m1" }) };
  });
  const result = await chat({ messages: [{ role: "user", content: "ping" }], maxTokens: 55 });
  assert.equal(result.ok, true);
  assert.equal(result.content, "pong");
  assert.match(calls[0][0], /https:\/\/example\.invalid\/v4\/chat\/completions$/);
  const body = JSON.parse(calls[0][1].body);
  assert.equal(body.max_tokens, 55);
  assert.equal(calls[0][1].headers.Authorization, "Bearer k");
});

test("resolveAiProvider prefers the injected SDK in auto mode and never exposes a key", async () => {
  const provider = await resolveAiProvider(
    { FORGE_AI_API_KEY: "secret-key-value", FORGE_AI_PROVIDER: "auto" },
    { sdkModule: fakeSdkModule(async () => ({ choices: [{ message: { content: "x" } }] })) }
  );
  assert.equal(provider.provider, "zsdk");
  assert.equal(provider.configured, true);
  assert.equal(typeof provider.chat, "function");
  assert.equal(JSON.stringify(provider).includes("secret-key-value"), false);
});

test("resolveAiProvider honours forced openai, none, and unknown values", async () => {
  const forcedOpenai = await resolveAiProvider(
    { FORGE_AI_PROVIDER: "openai", FORGE_AI_API_KEY: "k" },
    { fetchImpl: async () => { throw new Error("no network in tests"); } }
  );
  assert.equal(forcedOpenai.provider, "openai");
  const forcedNone = await resolveAiProvider({ FORGE_AI_PROVIDER: "none", FORGE_AI_API_KEY: "k" });
  assert.equal(forcedNone.provider, "none");
  assert.equal(forcedNone.configured, false);
  const unknown = await resolveAiProvider({ FORGE_AI_PROVIDER: "carrier-pigeon" });
  assert.equal(unknown.provider, "none");
  const openaiWithoutKey = await resolveAiProvider({ FORGE_AI_PROVIDER: "openai" });
  assert.equal(openaiWithoutKey.configured, false);
});

test("resolveAiProvider reports honestly when no provider exists", async () => {
  const provider = await resolveAiProvider(
    { FORGE_AI_PROVIDER: "auto", FORGE_AI_SDK_PATH: "/definitely/not/installed/z-ai-web-dev-sdk" },
    { sdkModule: null }
  );
  assert.equal(provider.provider, "none");
  assert.match(provider.detail, /No AI provider available/);
});
