import test from "node:test";
import assert from "node:assert/strict";
import {
  COACH_CHAT_SYSTEM_PROMPT, COACH_CHAT_PERSONA_ID,
  buildCoachChatSystemPrompt, buildCoachChatMessages, normalizePersonaMode
} from "../src/ai-coach.js";
import {
  PERSONALITY_MODES, PERSONA_RULES, DEFAULT_PERSONALITY_MODE, personaSystemPromptExtension
} from "../src/companion/personality.js";
import { searchCompanionKnowledge } from "../src/companion/knowledge.js";

test("the persona prompt extension is wired into the server-side system prompt", () => {
  for (const mode of Object.keys(PERSONALITY_MODES)) {
    const prompt = buildCoachChatSystemPrompt(mode);
    // The exact extension text the offline companion hands out must appear verbatim.
    assert.ok(prompt.includes(personaSystemPromptExtension(mode)), `persona extension missing for mode ${mode}`);
    assert.match(prompt, /You answer as Hattori/);
    assert.match(prompt, new RegExp(PERSONA_RULES[0].slice(0, 30)));
    // And the evidence rules ride behind it, unchanged.
    assert.ok(prompt.includes(COACH_CHAT_SYSTEM_PROMPT));
    assert.match(prompt, /recorded input flags/);
    assert.match(prompt, /one coach with two engines/);
  }
});

test("default persona mode is the companion default; unknown strings fail closed", () => {
  const fallback = normalizePersonaMode(undefined);
  assert.equal(fallback.ok, true);
  assert.equal(fallback.mode, DEFAULT_PERSONALITY_MODE);
  assert.equal(fallback.fallback, true);
  const empty = normalizePersonaMode("");
  assert.equal(empty.ok, true);
  assert.equal(empty.mode, DEFAULT_PERSONALITY_MODE);
  const unknown = normalizePersonaMode("warlord");
  assert.equal(unknown.ok, false);
  assert.match(unknown.error, /Unknown persona mode/);
  const nonString = normalizePersonaMode(42);
  assert.equal(nonString.ok, false);
  for (const mode of Object.keys(PERSONALITY_MODES)) {
    const valid = normalizePersonaMode(mode);
    assert.equal(valid.ok, true);
    assert.equal(valid.fallback, false);
  }
});

test("the chat builder carries the persona mode into the request", () => {
  const history = [{ role: "user", content: "what next?" }];
  const messages = buildCoachChatMessages(history, {}, { personaMode: "disciplined" });
  assert.equal(messages[0].role, "assistant");
  assert.match(messages[0].content, /Terse, demanding, drill-first/);
  assert.match(messages[1].content, /PERSONA MODE: disciplined/);
  const balanced = buildCoachChatMessages(history, {}, { personaMode: "balanced" });
  assert.match(balanced[0].content, /Steady coach default/);
  assert.match(balanced[1].content, /PERSONA MODE: balanced/);
  // Absent mode falls back to the default without failing.
  const noMode = buildCoachChatMessages(history, {});
  assert.match(noMode[1].content, new RegExp(`PERSONA MODE: ${DEFAULT_PERSONALITY_MODE}`));
  // History passes through untouched at the tail.
  assert.equal(messages.at(-1).content, "what next?");
});

test("both layers share one voice: the persona id is fixed and rules are persona-level", () => {
  assert.equal(COACH_CHAT_PERSONA_ID, "hattori");
  assert.ok(PERSONA_RULES.some((rule) => /Never invent frame data/.test(rule)));
  assert.ok(PERSONA_RULES.some((rule) => /recorded input flags/.test(rule)));
  assert.ok(PERSONA_RULES.some((rule) => /one next action/.test(rule)));
  assert.match(COACH_CHAT_SYSTEM_PROMPT, /same persona the player talks to offline through the Hattori Companion/);
});

test("the shared voice can cite the expanded Brawlhalla domains by name", () => {
  const legendHits = searchCompanionKnowledge("hattori gameplan");
  assert.ok(legendHits.length >= 1);
  assert.ok(legendHits.some((hit) => hit.entry.id === "LG-119"), "hattori's composed gameplan should surface");
  const matchupHits = searchCompanionKnowledge("reach versus speed matchup");
  assert.ok(matchupHits.some((hit) => hit.entry.domain === "matchup-theory"));
});
