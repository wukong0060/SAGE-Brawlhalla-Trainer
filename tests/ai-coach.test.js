import test from "node:test";
import assert from "node:assert/strict";
import {
  COACH_CHAT_SYSTEM_PROMPT, COACH_CHAT_LIMITS,
  normalizeChatHistory, buildCoachChatContext, buildCoachChatMessages, validateChatReply,
  buildDebriefBundle, buildDebriefUserPrompt, validateDebriefResponse, DEBRIEF_SYSTEM_PROMPT
} from "../src/ai-coach.js";
import { buildEvidenceRegistry } from "../src/analyst-bridge.js";

const DIAGNOSTICS = {
  filename: "[11.00] SmallWasteland (7).replay",
  parserPath: "binary",
  formatVersion: 271,
  checksumValid: true,
  declaredLengthMs: 542_132,
  viewerDurationMs: 542_132,
  participantCount: 2,
  participants: [{ entityId: 1 }, { entityId: 2 }],
  inputSampleCount: 72,
  deathEventCount: 0,
  warnings: []
};

const BUNDLE = {
  director: {
    rule: "cold-start",
    rationale: "No local evidence yet.",
    focus: {
      schema: "forge.recommendation.v1", id: "rec-1", createdAt: "2026-11-11T08:00:00.000Z",
      observation: "no data", interpretation: "start recording",
      evidence: [{ id: "replay-snapshot", kind: "replay", label: "Imported replay" }],
      confidence: "low", generalLesson: true,
      focus: { statement: "Record one replay per session", category: "general", drillRef: null },
      successCriterion: "One replay imported", reviewTrigger: { kind: "next-sessions", value: 2 },
      source: "rule", sampleSize: 0
    }
  },
  progress: { sessionCount: 4, totalMinutes: 180, currentStreak: 2 },
  replaySummary: { id: "replay-snapshot", label: "SmallWasteland replay · 72 input samples", participantCount: 2, inputSampleCount: 72, deathEventCount: 0, checksumValid: true, viewerDurationMs: 542_132 },
  reports: [{ id: "report-1", title: "Loss vs Rival A", createdAt: "2026-11-10T10:00:00.000Z" }],
  tendencies: { opponents: [{ id: "opp-1", label: "Rival A", observations: [{ id: "tend-1", category: "defence", status: "hypothesis", statement: "rolls away when cornered", evidence: [] }] }] },
  annotations: [{ timestampMs: 12_000, tag: "observation", note: "opening dash felt rushed" }]
};

test("the coach chat prompt encodes input-state boundaries and single-action rule", () => {
  assert.match(COACH_CHAT_SYSTEM_PROMPT, /recorded input flags/);
  assert.match(COACH_CHAT_SYSTEM_PROMPT, /Never invent frame data/);
  assert.match(COACH_CHAT_SYSTEM_PROMPT, /ONE drill, check or review step/);
  assert.match(DEBRIEF_SYSTEM_PROMPT, /forge\.debrief\.v1/);
  assert.match(DEBRIEF_SYSTEM_PROMPT, /EVIDENCE REGISTRY/);
});

test("chat history validation rejects forged roles, oversize and empty content", () => {
  assert.equal(normalizeChatHistory("not an array").ok, false);
  assert.equal(normalizeChatHistory([{ role: "system", content: "x" }]).ok, false);
  assert.equal(normalizeChatHistory([{ role: "user", content: "" }]).ok, false);
  assert.equal(normalizeChatHistory([{ role: "user", content: "a".repeat(COACH_CHAT_LIMITS.maxMessageChars + 1) }]).ok, false);
  assert.equal(normalizeChatHistory([{ role: "assistant", content: "last" }]).ok, false);
  const ok = normalizeChatHistory([
    { role: "assistant", content: "earlier reply" },
    { role: "user", content: "  what next?  " }
  ]);
  assert.equal(ok.ok, true);
  assert.equal(ok.messages[1].content, "what next?");
  const tooMany = normalizeChatHistory(Array.from({ length: COACH_CHAT_LIMITS.maxTurns * 2 + 2 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "m" })));
  assert.equal(tooMany.ok, false);
});

test("coach chat context is grounded in the bundle and builds a citable registry", () => {
  const context = buildCoachChatContext(BUNDLE);
  assert.match(context.text, /ACTIVE FOCUS RULE: cold-start/);
  assert.match(context.text, /PRACTICE SESSIONS LOGGED: 4/);
  assert.match(context.text, /REPLAY INPUT SAMPLES: 72/);
  assert.match(context.text, /opening dash felt rushed/);
  const ids = context.evidenceRegistry.map((entry) => entry.id);
  assert.ok(ids.includes("replay-snapshot"));
  assert.ok(ids.includes("report-1"));
  assert.ok(ids.includes("tend-1"));
  const messages = buildCoachChatMessages([{ role: "user", content: "what now?" }], BUNDLE);
  assert.equal(messages[0].role, "assistant");
  assert.match(messages[1].content, /EVIDENCE REGISTRY/);
  assert.equal(messages[2].content, "what now?");
});

test("empty bundles still produce an honest, usable context", () => {
  const context = buildCoachChatContext({});
  assert.match(context.text, /workspace is empty/);
  assert.equal(context.evidenceRegistry.length, 0);
});

test("chat replies are sanity-checked, not contract-parsed", () => {
  assert.equal(validateChatReply("").ok, false);
  assert.equal(validateChatReply("   \n  ").ok, false);
  assert.equal(validateChatReply("x".repeat(COACH_CHAT_LIMITS.maxReplyChars + 1)).ok, false);
  assert.equal(validateChatReply("One focus: dash-dance timing. Test it next session.").ok, true);
});

test("debrief bundle refuses to build without verified import diagnostics", () => {
  assert.throws(() => buildDebriefBundle({}), /verified import diagnostics/);
  assert.throws(() => buildDebriefBundle({ diagnostics: { participants: "nope" } }), /verified import diagnostics/);
  const bundle = buildDebriefBundle({
    diagnostics: DIAGNOSTICS,
    replaySummary: BUNDLE.replaySummary,
    reports: BUNDLE.reports,
    tendencies: BUNDLE.tendencies,
    director: BUNDLE.director,
    annotations: [{ timestampMs: 9000, tag: "question", note: "was this a dodge?" }],
    clips: [{ label: "Opening", startMs: 0, endMs: 15_000 }]
  });
  assert.equal(bundle.debriefFacts.formatVersion, 271);
  assert.equal(bundle.debriefFacts.checksumValid, true);
  assert.equal(bundle.debriefFacts.annotations.length, 1);
  const prompt = buildDebriefUserPrompt(bundle);
  assert.match(prompt, /EVIDENCE REGISTRY/);
  assert.match(prompt, /replay-snapshot/);
});

test("a valid debrief passes; invented evidence IDs fail closed", () => {
  const bundle = buildDebriefBundle({ diagnostics: DIAGNOSTICS, replaySummary: BUNDLE.replaySummary, reports: BUNDLE.reports, tendencies: BUNDLE.tendencies, director: BUNDLE.director });
  const good = JSON.stringify({
    schema: "forge.debrief.v1", id: "debrief-1", createdAt: "2026-11-11T09:00:00.000Z",
    headline: "Two participants, 72 recorded input samples, checksum verified.",
    observations: [
      { statement: "The replay records 72 input-state samples across 2 participants.", evidenceIds: ["replay-snapshot"], kind: "recorded" },
      { statement: "The cornered roll-away tendency may relate to the opening dash pattern.", evidenceIds: ["tend-1"], kind: "interpretation" }
    ],
    hypotheses: [{ statement: "Opening dash is rushed under pressure.", test: "Run three calibration passes and compare landing error." }],
    nextCheck: "Tag one opening dash in the next replay.",
    confidence: "medium",
    boundariesAcknowledged: true
  });
  const validated = validateDebriefResponse(good, bundle);
  assert.equal(validated.ok, true, validated.errors?.join("; "));
  assert.equal(validated.value.observations.length, 2);

  const invented = good.replace('"tend-1"', '"frame-data-i-made-up"');
  const rejected = validateDebriefResponse(invented, bundle);
  assert.equal(rejected.ok, false);
  assert.ok(rejected.errors.some((error) => error.includes("not in the supplied registry")));

  assert.equal(validateDebriefResponse('{"schema":"forge.debrief.v1"}', bundle).ok, false);
  assert.equal(validateDebriefResponse("no json", bundle).ok, false);
  const wrongKind = good.replace('"interpretation"', '"prediction"');
  assert.equal(validateDebriefResponse(wrongKind, bundle).ok, false);
  const noBoundaries = good.replace('"boundariesAcknowledged":true', '"boundariesAcknowledged":false');
  assert.equal(validateDebriefResponse(noBoundaries, bundle).ok, false);
  const tooManyObservations = good.replace(
    '"observations":[',
    '"observations":[{"statement":"a","evidenceIds":[],"kind":"recorded"},{"statement":"b","evidenceIds":[],"kind":"recorded"},{"statement":"c","evidenceIds":[],"kind":"recorded"},{"statement":"d","evidenceIds":[],"kind":"recorded"},{"statement":"e","evidenceIds":[],"kind":"recorded"},'
  );
  assert.equal(validateDebriefResponse(tooManyObservations, bundle).ok, false);
});

test("debrief registry and analyst registry agree on the citable IDs", () => {
  const bundle = buildDebriefBundle({ diagnostics: DIAGNOSTICS, replaySummary: BUNDLE.replaySummary, reports: BUNDLE.reports, tendencies: BUNDLE.tendencies, director: BUNDLE.director });
  const analystIds = buildEvidenceRegistry({ reports: BUNDLE.reports, replaySummaries: [BUNDLE.replaySummary], tendencies: BUNDLE.tendencies, director: BUNDLE.director }).map((entry) => entry.id).sort();
  const debriefIds = bundle.evidenceRegistry.map((entry) => entry.id).sort();
  assert.deepEqual(debriefIds, analystIds);
});
