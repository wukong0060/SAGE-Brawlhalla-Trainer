import test from "node:test";
import assert from "node:assert/strict";
import {
  ANALYST_SYSTEM_PROMPT, buildEvidenceRegistry, buildAnalystUserPrompt, extractJsonBlock,
  validateAnalystResponse, requestAnalystRecommendation, resolveAnalystEnv
} from "../src/analyst-bridge.js";

const BUNDLE = {
  director: {
    rule: "adaptive-fallback",
    rationale: "test",
    focus: {
      schema: "forge.recommendation.v1", id: "rec-1", createdAt: "2026-11-07T10:00:00.000Z",
      observation: "obs", interpretation: "interp",
      evidence: [{ id: "replay-snapshot", kind: "replay", label: "snapshot" }],
      confidence: "medium", generalLesson: false,
      focus: { statement: "keep going", category: "general", drillRef: null },
      successCriterion: "sc", reviewTrigger: { kind: "next-sessions", value: 3 },
      source: "rule", sampleSize: 0
    }
  },
  reports: [{ id: "report-7", title: "Loss vs Rival A", createdAt: "2026-11-06T10:00:00.000Z" }],
  replaySummaries: [{ id: "replay-3", label: "Ranked 1v1 replay" }],
  tendencies: { opponents: [{ id: "opp-1", label: "Rival A", observations: [{ id: "tend-9", category: "defence", status: "hypothesis", statement: "rolls away when cornered" }] }] }
};

const GOOD_ANALYST_JSON = JSON.stringify({
  schema: "forge.recommendation.v1", id: "analyst-1", createdAt: "2026-11-07T18:00:00.000Z",
  observation: "The registered replay shows repeated cornered dodge-roll habits in the notebook.",
  interpretation: "A possible escape habit worth testing deliberately.",
  evidence: [{ id: "tend-9", kind: "hypothesis", label: "Tendency" }],
  confidence: "medium", generalLesson: false,
  focus: { statement: "Punish the cornered roll-away once per match, deliberately.", category: "F05", drillRef: null },
  successCriterion: "One tagged confirm or counterexample in the notebook.",
  reviewTrigger: { kind: "next-sessions", value: 2 }, source: "analyst", sampleSize: 2
});

test("the system prompt encodes the merged analyst contract", () => {
  assert.match(ANALYST_SYSTEM_PROMPT, /EXACTLY ONE focus/);
  assert.match(ANALYST_SYSTEM_PROMPT, /EVIDENCE REGISTRY/);
  assert.match(ANALYST_SYSTEM_PROMPT, /Never invent frame data/);
  assert.match(ANALYST_SYSTEM_PROMPT, /generalLesson/);
});

test("evidence registry is built from reports, replays, tendencies and director evidence", () => {
  const registry = buildEvidenceRegistry(BUNDLE);
  const ids = registry.map((entry) => entry.id);
  // Opponent profile IDs are not registered — only their observations are,
  // since observations are the citable unit of notebook evidence.
  assert.deepEqual(ids.sort(), ["replay-3", "replay-snapshot", "report-7", "tend-9"].sort());
  assert.ok(registry.find((entry) => entry.id === "tend-9").label.includes("cornered"));
  const prompt = buildAnalystUserPrompt(BUNDLE);
  assert.match(prompt, /"tend-9"/);
  assert.match(prompt, /evidenceRegistry/);
});

test("extractJsonBlock tolerates fences and prose, rejects garbage", () => {
  assert.deepEqual(extractJsonBlock('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJsonBlock('Sure! {"a":{"b":"} x"}} done'), { a: { b: "} x" } });
  assert.equal(extractJsonBlock("no json here"), null);
  assert.equal(extractJsonBlock('{"unbalanced": true'), null);
});

test("a valid analyst response passes contract and registry validation", () => {
  const result = validateAnalystResponse(GOOD_ANALYST_JSON, BUNDLE);
  assert.equal(result.ok, true, result.errors?.join("; "));
  assert.equal(result.value.source, "analyst");
});

test("invented evidence IDs are rejected even when the contract shape is valid", () => {
  const invented = GOOD_ANALYST_JSON.replace('"tend-9"', '"frame-data-i-made-up"');
  const result = validateAnalystResponse(invented, BUNDLE);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("not in the supplied registry")));
});

test("non-analyst source and multi-focus shapes fail closed", () => {
  const wrongSource = validateAnalystResponse(GOOD_ANALYST_JSON.replace('"source":"analyst"', '"source":"rule"'), BUNDLE);
  assert.equal(wrongSource.ok, false);
  const listFocus = validateAnalystResponse(GOOD_ANALYST_JSON.replace('"statement":"Punish the cornered roll-away once per match, deliberately."', '"statement":["a","b"]'), BUNDLE);
  assert.equal(listFocus.ok, false);
  assert.ok(listFocus.errors.some((error) => error.includes("exactly one focus")));
});

test("requestAnalystRecommendation: unconfigured key short-circuits without any network call", async () => {
  let called = 0;
  const result = await requestAnalystRecommendation(BUNDLE, {
    config: { configured: false, key: "", baseUrl: "https://example.invalid", model: "test" },
    fetchImpl: () => { called++; return Promise.reject(new Error("must not be called")); }
  });
  assert.equal(result.status, "unconfigured");
  assert.equal(called, 0);
});

test("requestAnalystRecommendation returns a validated recommendation on a well-formed LLM reply", async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: GOOD_ANALYST_JSON } }] }) });
  const result = await requestAnalystRecommendation(BUNDLE, {
    config: { configured: true, key: "k", baseUrl: "https://example.invalid", model: "test" },
    fetchImpl
  });
  assert.equal(result.status, "ok");
  assert.equal(result.recommendation.focus.category, "F05");
});

test("requestAnalystRecommendation discards contract-violating replies with status invalid", async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"not":"a recommendation"}' } }] }) });
  const result = await requestAnalystRecommendation(BUNDLE, {
    config: { configured: true, key: "k", baseUrl: "https://example.invalid", model: "test" },
    fetchImpl
  });
  assert.equal(result.status, "invalid");
  assert.ok(Array.isArray(result.errors) && result.errors.length > 0);
});

test("requestAnalystRecommendation reports HTTP failures without throwing", async () => {
  const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const result = await requestAnalystRecommendation(BUNDLE, {
    config: { configured: true, key: "k", baseUrl: "https://example.invalid", model: "test" },
    fetchImpl
  });
  assert.equal(result.status, "error");
});

test("resolveAnalystEnv never fabricates a key and honours overrides", () => {
  const unconfigured = resolveAnalystEnv({});
  assert.equal(unconfigured.configured, false);
  const custom = resolveAnalystEnv({ FORGE_AI_API_KEY: "k", FORGE_AI_BASE_URL: "https://api.example.com/v4///", FORGE_AI_MODEL: "test-model" });
  assert.equal(custom.configured, true);
  assert.equal(custom.baseUrl, "https://api.example.com/v4");
  assert.equal(custom.model, "test-model");
});
