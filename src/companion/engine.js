/**
 * Hattori Companion — intent engine (v12.0.0).
 *
 * The deterministic, offline brain of the companion: routes each message to
 * an intent (reminder, timer, memory, tip, focus, knowledge, help, greet)
 * and composes the reply in the selected personality mode's voice, always
 * citing the knowledge entries it used and always ending with ONE next
 * action. It runs with zero network access and zero credentials — the LLM
 * dock (when configured) is the optional interpretation layer on top, not a
 * dependency.
 *
 * Pure functions in, pure results out: the engine receives the current
 * states and returns the reply plus the next states; the UI applies them.
 */

import {
  COMPANION_KNOWLEDGE_ENTRIES,
  KNOWLEDGE_TIERS,
  KNOWLEDGE_DOMAINS,
  searchCompanionKnowledge,
  pickKnowledgeTip,
  getCompanionKnowledgeEntry
} from "./knowledge.js";
import {
  resolveMode,
  DEFAULT_PERSONALITY_MODE,
  applyTrustDelta,
  greetingForHour,
  checkInOpener
} from "./personality.js";
import {
  parseReminderRequest,
  createReminderItem,
  cancelReminderItem,
  formatReminderTime,
  REMINDER_BOUNDARY
} from "./reminders.js";
import {
  addMemoryNote,
  recallMemory,
  recordMemoryTurn
} from "./memory.js";
import { nextMascotState, MASCOT_STATES } from "./mascot.js";

export const COMPANION_ENGINE_SCHEMA = "forge.companion.engine.v1";

export const COMPANION_INTENTS = Object.freeze([
  "greet", "help", "reminder", "timer", "reminder-list", "reminder-cancel",
  "memory-store", "memory-recall", "tip", "focus", "knowledge", "unknown"
]);

const REPLY_LIMIT_KEYS = 2;
const MEMORY_DEFAULTS = Object.freeze({ schema: "forge.companion.memory.v1", notes: [], turns: [], trust: 5, retentionDays: 30 });
const REMINDER_DEFAULTS = Object.freeze({ schema: "forge.companion.reminders.v1", items: [] });

function modeLine(mode, lineKey) {
  return resolveMode(mode)[lineKey];
}

function citationTag(entry) {
  return `[${entry.id} · ${KNOWLEDGE_TIERS[entry.provenance.tier].label}]`;
}

function composeKnowledgeAnswer(query, { domain = null, limit = REPLY_LIMIT_KEYS } = {}) {
  const hits = searchCompanionKnowledge(query, { domain, limit });
  if (!hits.length) return { ok: false, reply: null, citations: [] };
  const lines = [];
  const citations = [];
  for (const { entry } of hits) {
    citations.push({ id: entry.id, topic: entry.topic, tier: entry.provenance.tier });
    lines.push(`**${entry.topic}** ${citationTag(entry)}`);
    lines.push(entry.summary);
    lines.push(`→ ${entry.keyPoints[0]}`);
    if (entry.related.length) lines.push(`Related in the library: ${entry.related.join(", ")}.`);
  }
  return { ok: true, reply: lines.join("\n\n"), citations };
}

const HELP_TEXT = [
  "Here is what I do, without any AI provider configured:",
  "",
  "**Ask** — anything on gaming fundamentals, Brawlhalla systems, ranked and tournaments, training science, pro play, mindset, or this workspace. I answer from the provenance-tagged library and cite every entry.",
  "**Remind** — \"remind me at 7pm to drill throw rhythm\", \"remind me in 30 minutes to review my replay\", \"every day at 8pm remind me to write my session note\".",
  "**Timer** — \"set a timer for 10 minutes\".",
  "**Remember** — \"remember that my main is Hattori\" or \"note that I freeze up at ledge\". Memory is local, capped and wipeable.",
  "**Recall** — \"what do you remember about me?\".",
  "**Tip** — \"give me a tip\" for a seeded pick from the library.",
  "**Focus** — \"what should I work on?\" reads the Training Director's focus when the panel is wired to it.",
  "**Navigate** — \"build me a warmup\", \"I'm tilted\", \"bow true combos\", \"stage striking rules\", \"road to chosen\" point you at the real workspace for the job.",
  "",
  REMINDER_BOUNDARY
].join("\n");

const GREET_LINE = "Library loaded, timers standing by. Ask, or tell me what to remember.";

/* ---------------------------------------------------------------- routing */

export function routeIntent(text) {
  const lower = String(text ?? "").trim().toLowerCase();
  if (!lower) return "help";
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening)|sup)\b/.test(lower)) return "greet";
  if (/(what can you do|^help$|capabilit|what do you do|how do you work)/.test(lower)) return "help";
  if (/^every\s+day\s+at\s+/.test(lower) || /\bremind me\b/.test(lower) || /\balarm\b/.test(lower)) return "reminder";
  if (/\b(set a timer|timer for|start a timer)\b/.test(lower)) return "timer";
  if (/(cancel|remove|delete)\b.*\b(reminder|timer|alarm)/.test(lower) || /forget the (reminder|timer)/.test(lower)) return "reminder-cancel";
  if (/(what|show|list)\b.*\b(reminders?|timers?|alarms?)\b/.test(lower) || /^(my|show) reminders?$/.test(lower)) return "reminder-list";
  if (/^(remember( that)?|note that)\b/.test(lower)) return "memory-store";
  if (/\bmy (main|mains|legend|weapon|focus|goal)\b.*\b(is|are)\b/.test(lower)) return "memory-store";
  if (/(what do you (remember|know)|who am i|my notes|my profile)/.test(lower)) return "memory-recall";
  if (/(wipe|clear|erase)\b.*\b(memory|everything)/.test(lower)) return "memory-recall"; // wipe is a UI action; the engine explains it
  if (/\b(tip|advice)\b/.test(lower)) return "tip";
  if (/(what should i (work|practice|train)|my focus|one focus)/.test(lower)) return "focus";
  // v14.0.0 workflow pointers — absorbed from the retired floating-chat brain
  // so the ONE conversation answers the same questions from one engine.
  if (/(15\s*-?\s*min|daily dojo|today'?s? (plan|session)|build (me )?(a |the )?.*(warm ?up|plan)|give me a warm ?up|my warm ?up (plan|routine))/.test(lower)) return "workflow-warmup";
  if (/\btilt(ed)?\b|angry|frustrat|losing streak|\brage\b/.test(lower)) return "workflow-tilt";
  if (/(true combos?|kill confirms?|combo routes?|\bstrings?\b|\bcombos\b)/.test(lower)) return "workflow-combos";
  if (/stage strik|\bban(s|ned)?\b|ruleset|in-?game tournament|\branked\b|\belo\b/.test(lower)) return "workflow-competitive";
  if (/panic dodg|dodge burst|spot dodg/.test(lower)) return "workflow-dodge";
  if (/road to chosen|chosen (bot|ladder|journey)|bot ladder|bot difficult/.test(lower)) return "workflow-journey";
  return "knowledge";
}

/* ---------------------------------------------------------------- handlers */

function handleReminder(text, { reminderStore, mode, now }) {
  const parsed = parseReminderRequest(text, now);
  if (!parsed.ok) {
    const lines = [`I could not set that: ${parsed.reason}`, ...parsed.examples.map((example) => `· "${example}"`)];
    return { reply: lines.join("\n"), citations: [], actions: [] };
  }
  const created = createReminderItem(reminderStore, parsed, { now });
  if (!created.ok) return { reply: created.error, citations: [], actions: [] };
  const when = formatReminderTime(created.item.dueAt, now);
  const kind = created.item.kind === "timer" ? "Timer set" : "Reminder set";
  const daily = created.item.recurrence === "daily" ? " It repeats daily." : "";
  const reply = [
    `${kind}: **${created.item.label}** for ${when}.${daily}`,
    REMINDER_BOUNDARY
  ].join("\n\n");
  return {
    reply,
    citations: [],
    actions: [{ type: "reminder-created", item: created.item }],
    mascotEvent: "reminder-fired",
    nextStateUpdates: { reminders: created.state }
  };
}

function handleReminderList({ reminderStore, now }) {
  const active = reminderStore.items.filter((item) => !item.done);
  if (!active.length) {
    return { reply: "No active reminders or timers. Set one with \"remind me at 7pm to drill throws\".", citations: [], actions: [] };
  }
  const lines = active.slice(0, 12).map((item) => {
    const when = formatReminderTime(item.dueAt, now);
    const icon = item.kind === "timer" ? "timer" : item.recurrence === "daily" ? "daily" : "once";
    return `· **${item.label}** — ${when} (${icon})`;
  });
  if (active.length > 12) lines.push(`…and ${active.length - 12} more.`);
  return { reply: lines.join("\n"), citations: [], actions: [] };
}

function handleReminderCancel(text, { reminderStore, now }) {
  const match = String(text).match(/(?:cancel|remove|delete|forget)\s+(?:the\s+)?(?:reminder|timer|alarm)?\s*(#[\w-]+|rem-[\w-]+)?/i);
  if (!match || !match[1]) {
    return { reply: "Which one? Cancel from the reminder list below (each row has a ✕), or say \"cancel reminder #<id>\".", citations: [], actions: [] };
  }
  const id = match[1].replace("#", "");
  const cancelled = cancelReminderItem(reminderStore, id, now);
  if (!cancelled.ok) return { reply: cancelled.error, citations: [], actions: [] };
  const label = cancelled.state.items.find((item) => item.id === id)?.label ?? id;
  return {
    reply: `Cancelled: **${label}**.`,
    citations: [],
    actions: [{ type: "reminder-cancelled", id }],
    nextStateUpdates: { reminders: cancelled.state }
  };
}

function handleMemoryStore(text, { memoryState, mode, now }) {
  const content = String(text)
    .replace(/^(remember(?: that)?|note that)\s*:?\s*/i, "")
    .trim();
  if (!content) {
    return { reply: "Tell me the fact and I will hold it — \"remember that my main is Hattori\".", citations: [], actions: [] };
  }
  const added = addMemoryNote(memoryState, content, { source: "chat", now });
  if (!added.ok) return { reply: added.error, citations: [], actions: [] };
  return {
    reply: `Held in memory (${added.note.kind}): "${added.note.content}". It stays on this device and you can wipe it any time.`,
    citations: [],
    actions: [{ type: "memory-note-added", note: added.note }],
    mascotEvent: "answered",
    nextStateUpdates: { memory: added.state }
  };
}

function handleMemoryRecall({ memoryState, mode, now }) {
  const total = memoryState.notes.length;
  if (!total) {
    return {
      reply: `${modeLine(mode, "ack")} Nothing held yet. Tell me things with "remember that …" — my memory is local, capped and yours to wipe.`,
      citations: [],
      actions: []
    };
  }
  const lines = memoryState.notes.slice(-6).map((note) => `· (${note.kind}) ${note.content}`);
  return {
    reply: `Here is what I hold — ${total} note${total === 1 ? "" : "s"}, all local:\n${lines.join("\n")}\n\nWipe or edit any of it from the memory panel below.`,
    citations: [],
    actions: []
  };
}

function handleTip({ mode, now, tipSeed }) {
  const seed = Number.isFinite(tipSeed) ? tipSeed : Math.trunc(now.getTime() / 86_400_000);
  const picked = pickKnowledgeTip(seed);
  if (!picked) return { reply: "The library is empty — that should never happen.", citations: [], actions: [] };
  const reply = [
    `Tip of the day ${citationTag(picked.entry)}`,
    `**${picked.entry.topic}** — ${picked.keyPoint}`,
    "→ One next action: pick the smallest drill that uses this today and log the result."
  ].join("\n\n");
  return {
    reply,
    citations: [{ id: picked.entry.id, topic: picked.entry.topic, tier: picked.entry.provenance.tier }],
    mascotEvent: "tip-shared",
    actions: [{ type: "tip-shared", entryId: picked.entry.id }]
  };
}

function handleFocus({ memoryState, mode, deps }) {
  const focus = deps?.getFocus?.();
  const memoryFocus = memoryState.notes.filter((note) => note.kind === "focus").at(-1);
  if (focus?.statement) {
    return {
      reply: [
        `Your Training Director focus: **${focus.statement}**${focus.category ? ` (${focus.category})` : ""}.`,
        "→ One next action: run the smallest drill that moves it, then write the review line."
      ].join("\n\n"),
      citations: [],
      mascotEvent: "coaching"
    };
  }
  if (memoryFocus) {
    return {
      reply: [
        `From memory, your last stated focus: **${memoryFocus.content}**.`,
        "→ One next action: turn it into a criterion you can grade tonight."
      ].join("\n\n"),
      citations: [],
      mascotEvent: "coaching"
    };
  }
  const picked = pickKnowledgeTip("focus", { domain: "training-science" });
  return {
    reply: [
      "No active focus is set yet — that is the first thing to fix.",
      `Doctrine says: one focus per session, with a written criterion ${picked ? citationTag(picked.entry) : ""}`.trim(),
      "→ One next action: open the Training Lab and accept the proposed focus, or tell me \"remember that my focus is X\"."
    ].join("\n\n"),
    citations: picked ? [{ id: picked.entry.id, topic: picked.entry.topic, tier: picked.entry.provenance.tier }] : [],
    mascotEvent: "coaching"
  };
}

function handleKnowledge(text, { mode, memoryState, now }) {
  const recall = recallMemory(memoryState, text, { limit: 1, now });
  const result = composeKnowledgeAnswer(text);
  if (!result.ok) {
    const memoryNote = recall.notes[0];
    if (memoryNote) {
      return {
        reply: `That is not in the library, but it is in your memory: "${memoryNote.content}".\n\n→ One next action: rephrase with a keyword I can search, or check the Codex.`,
        citations: [],
        actions: []
      };
    }
    return {
      reply: [
        "I will not invent an answer: nothing in the library matched that.",
        "→ One next action: rephrase with the key term (\"dodge\", \"striking\", \"tilt\", \"warm-up\"), or type \"help\" to see everything I hold."
      ].join("\n\n"),
      citations: [],
      actions: []
    };
  }
  const memoryPrefix = recall.notes.length ? `From your memory too: "${recall.notes[0].content}".\n\n` : "";
  return {
    reply: `${memoryPrefix}${modeLine(mode, "ack")}\n\n${result.reply}`,
    citations: result.citations,
    mascotEvent: "answered"
  };
}

function handleGreet({ mode, now }) {
  return {
    reply: `${greetingForHour(now.getHours(), mode)} ${GREET_LINE}`,
    citations: [],
    actions: []
  };
}

function handleUnknown() {
  return {
    reply: [
      "I only answer from what I can verify — the library, your memory, your reminders.",
      "→ One next action: try \"what is gravity cancel\", \"give me a tip\", or \"help\" for the full list."
    ].join("\n\n"),
    citations: []
  };
}

/* ---------------------------------------------------------------- workflow
   pointers (v14.0.0 — absorbed from the retired floating-chat brain). Each
   pointer names a real workspace and its honest boundary; none invents game
   facts or player data. */

const WORKFLOW_POINTERS = Object.freeze({
  "workflow-warmup": {
    reply: [
      "Your warmup lives in the **Daily Dojo**: a locally generated 15-minute block — movement calibration, weapon rhythm, then a film quiz or boss survival scaled to your weakest recorded habit. It is generated from your player model on this device.",
      "→ One next action: open the Daily Dojo from the R4 workspace switcher and run today's block."
    ].join("\n\n"),
    cite: null
  },
  "workflow-tilt": {
    reply: [
      "Run the 60-second reset: breathe (4 in / 6 out, twice) → name what the replay **data** actually shows → pick one focus → decide your queue rule and honour it. The tilt guard scales your next session to low-stress movement blocks.",
      "→ One next action: open the Daily Dojo, or say \"what should I work on?\" and I'll read your Training Director focus."
    ].join("\n\n"),
    cite: null
  },
  "workflow-combos": {
    reply: [
      "Every weapon's true combos, strings, dodge-read trees and kill confirms live in the **Weapon Lab**, labelled community-referenced · low confidence · awaitingValidation with the Training-Mode verification procedure printed on each entry.",
      "→ One next action: open the Weapon Lab, inspect your weapon, then set a dodge dummy to each direction and record what actually connects before trusting a route."
    ].join("\n\n"),
    cite: null
  },
  "workflow-competitive": {
    reply: [
      "The **Competitive Hub** holds the ruleset registry (patch-tagged stage and legend pools, the two patch-removed stages flagged), the stage-striking board, set-prep dossiers and 2v2 synergy. Ranked scouting runs through the keyless official-data bridge and fails closed to an honest offline state without a connection.",
      "→ One next action: open destination 08 (Competitive Hub) and start with the striking board."
    ].join("\n\n"),
    cite: null
  },
  "workflow-dodge": {
    reply: [
      "Panic dodging shows up in the habit fingerprint as **dodge bursts** — repeated dodge activations inside one short window. The loop: read your burst number in the Replay Data Player → drill the dodge-pause rhythm in the Weapon Lab timing trainer → set the Training Mode dummy to your most common direction and punish the wait.",
      "Every metric prints its calculation method; nothing claims dodge outcomes the inputs cannot establish."
    ].join("\n\n"),
    cite: null
  },
  "workflow-journey": {
    reply: [
      "The **Road to Chosen** is the Training Lab's journey up the documented bot ladder — Pushover, Easy, Medium, Hard, Extreme, Chosen. Each gate has drills, an in-game environment preset, and an exit criterion you verify in the game itself; Forge cannot watch your matches, so the gates record your own verification, never a guess.",
      "Bot labels describe native Training AI only — Chosen is the highest named bot setting, not a player-rank equivalent.",
      "→ One next action: open destination 03 (Training Lab) → Road to Chosen."
    ].join("\n\n"),
    cite: null
  }
});

function handleWorkflowPointer(intent) {
  const pointer = WORKFLOW_POINTERS[intent];
  if (!pointer) return { reply: "I lost that pointer — try \"help\".", citations: [], actions: [] };
  return {
    reply: pointer.reply,
    citations: [],
    actions: [{ type: "workflow-pointer", intent }],
    mascotEvent: "answered"
  };
}

/* ---------------------------------------------------------------- main entry */

/**
 * @param {string} text
 * @param {object} deps { memoryState, companionState, reminderStore, mode, now, tipSeed, getFocus }
 * @returns {{ reply, intent, citations, mascotEvent, mascotState, actions, nextStateUpdates }}
 */
export function handleCompanionMessage(text, deps = {}) {
  const now = deps.now instanceof Date ? deps.now : new Date();
  const memoryState = deps.memoryState ?? { ...MEMORY_DEFAULTS, notes: [], turns: [] };
  const companionState = deps.companionState ?? {};
  const reminderStore = deps.reminderStore ?? { ...REMINDER_DEFAULTS, items: [], updatedAt: now.toISOString() };
  const mode = deps.mode ?? companionState.personalityMode ?? DEFAULT_PERSONALITY_MODE;
  const intent = routeIntent(text);

  let result;
  switch (intent) {
    case "greet": result = handleGreet({ mode, now }); break;
    case "help": result = { reply: HELP_TEXT, citations: [], actions: [] }; break;
    case "reminder":
    case "timer": result = handleReminder(text, { reminderStore, mode, now }); break;
    case "reminder-list": result = handleReminderList({ reminderStore, now }); break;
    case "reminder-cancel": result = handleReminderCancel(text, { reminderStore, now }); break;
    case "memory-store": result = handleMemoryStore(text, { memoryState, mode, now }); break;
    case "memory-recall": result = handleMemoryRecall({ memoryState, mode, now }); break;
    case "tip": result = handleTip({ mode, now, tipSeed: deps.tipSeed }); break;
    case "focus": result = handleFocus({ memoryState, mode, deps }); break;
    case "workflow-warmup":
    case "workflow-tilt":
    case "workflow-combos":
    case "workflow-competitive":
    case "workflow-dodge":
    case "workflow-journey": result = handleWorkflowPointer(intent); break;
    case "knowledge": result = handleKnowledge(text, { mode, memoryState, now }); break;
    default: result = handleUnknown();
  }

  const mascotEvent = result.mascotEvent ?? (result.citations?.length ? "answered" : "idle-timeout");
  const mascotState = nextMascotState(companionState.mascotState ?? "idle", mascotEvent);

  const nextStateUpdates = { ...(result.nextStateUpdates ?? {}) };
  if (intent !== "greet" && intent !== "help" && intent !== "reminder-list" && intent !== "reminder-cancel") {
    const memoryAfterHandler = result.nextStateUpdates?.memory ?? memoryState;
    const turn = recordMemoryTurn(memoryAfterHandler, `${intent}: ${String(text).slice(0, 160)}`, { now });
    const memoryWithTurn = turn.ok ? turn.state : memoryAfterHandler;
    nextStateUpdates.memory = {
      ...memoryWithTurn,
      trust: applyTrustDelta(memoryWithTurn.trust, "exchange")
    };
  }

  return {
    reply: result.reply,
    intent,
    citations: result.citations ?? [],
    mascotEvent,
    mascotState,
    actions: result.actions ?? [],
    nextStateUpdates
  };
}

/** A check-in composes from the library with the same persona rules. */
export function composeCheckIn({ mode = DEFAULT_PERSONALITY_MODE, seed = 0 } = {}) {
  const picked = pickKnowledgeTip(seed);
  const opener = checkInOpener(seed);
  const body = picked
    ? `While you are here: **${picked.entry.topic}** — ${picked.keyPoint} ${citationTag(picked.entry)}`
    : "";
  return {
    reply: [opener, body, "→ One next action: answer in one line, then get back to the drill."].filter(Boolean).join("\n\n"),
    citations: picked ? [{ id: picked.entry.id, topic: picked.entry.topic, tier: picked.entry.provenance.tier }] : [],
    mascotEvent: "check-in"
  };
}

/** Welcome message shown when the panel first opens. */
export function composeWelcome(mode = DEFAULT_PERSONALITY_MODE) {
  const resolved = resolveMode(mode);
  // Domain count is read live from the registry — v12.1.0 grew the library
  // from 7 to 9 domains and this line had kept saying 7.
  const stats = `${COMPANION_KNOWLEDGE_ENTRIES.length} library entries across ${KNOWLEDGE_DOMAINS.length} domains, all provenance-tagged`;
  return [
    resolved.greeting,
    `I am Hattori, your offline coach: ${stats}, reminders and timers, local memory, a trust meter. No provider needed, nothing leaves this device.`,
    "→ One next action: tell me your focus, ask a question, or type \"help\"."
  ].join("\n");
}

export function entryById(id) {
  return getCompanionKnowledgeEntry(id);
}

export { MASCOT_STATES };
