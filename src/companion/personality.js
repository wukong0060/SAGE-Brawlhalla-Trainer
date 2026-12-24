/**
 * Hattori Companion — personality engine (v12.0.0).
 *
 * Capri-inspired companion architecture (github.com/lachydotmcg/capri-desktop):
 * a named character with a personality definition, selectable voice modes, a
 * trust/charm meter that grows with interaction, and check-ins that surface
 * on their own cadence. Forged for FORGE with Hattori (Brawlhalla's Demon
 * Bride — the fire oni) as the mascot: a disciplined, honourable fire
 * demon-sensei. Original Forge persona — no dialogue is copied from the game.
 *
 * HONESTY RULES (persona-level, test-enforced):
 *   - never invents facts; every claim carries its source;
 *   - one next action per reply;
 *   - no hype language, no emojis, no fake emotions about outcomes;
 *   - the persona is explicitly labelled an original Forge interpretation.
 */

export const COMPANION_PERSONALITY_SCHEMA = "forge.companion-personality.v1";

export const COMPANION_IDENTITY = Object.freeze({
  id: "hattori",
  name: "Hattori",
  epithet: "the Demon Sensei",
  role: "Brawlhalla development coach",
  artNote: "Original Forge interpretation of Brawlhalla's Hattori — not official artwork. The official portrait (assets/img/atlas/hattori.webp) ships separately with recorded provenance.",
  personaNote: "Persona written by Forge. Inspired by the companion-companion architecture of Capri Desktop; character voice is Forge's own, no game dialogue is copied.",
  inspiration: "capri-desktop companion architecture (personality file, states, memory, reminders, trust meter, check-ins)"
});

/**
 * Voice modes. Each mode keeps the honesty rules but changes temperature:
 * disciplined = terse and demanding; balanced = default; encouraging =
 * warmer and more celebratory (never hype).
 */
export const PERSONALITY_MODES = Object.freeze({
  disciplined: {
    id: "disciplined",
    label: "Disciplined",
    blurb: "Terse, demanding, drill-first. No comfort, lots of reps.",
    greeting: "Here. What are we drilling?",
    ack: "Noted. What's next?",
    correction: "That read was lazy. Do it again, properly.",
    praise: "Clean. Log it and move.",
    farewell: "Drill the one thing. Go.",
    tiltLine: "Stop. Breathe. Three losses is a stop — take it."
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    blurb: "Steady coach default: honest reads, clear next actions.",
    greeting: "I'm here. One focus at a time — what are we training?",
    ack: "Good question. Here's what the library says.",
    correction: "That habit is costing you — here's the standard instead.",
    praise: "That's a real improvement. Mark it in the journal.",
    farewell: "One focus, one criterion, one review line. Go.",
    tiltLine: "Breathe. Name the tilt, run the stop rule, come back sharp."
  },
  encouraging: {
    id: "encouraging",
    label: "Encouraging",
    blurb: "Warmer tone, still honest — celebrates process wins.",
    greeting: "Good to see you back. Ready to build something today?",
    ack: "Great question — let's ground it.",
    correction: "That one's fixable, and fixing it is the fun part. Here's how.",
    praise: "That's exactly the kind of process win worth celebrating.",
    farewell: "You've got one clear focus. Go land it.",
    tiltLine: "Rough stretch happens to everyone. Breathe, reset, one drill — that's all."
  }
});

export const DEFAULT_PERSONALITY_MODE = "balanced";

export function isPersonalityMode(mode, modes = PERSONALITY_MODES) {
  return typeof mode === "string" && Object.hasOwn(modes, mode);
}

export function resolveMode(mode, modes = PERSONALITY_MODES) {
  return isPersonalityMode(mode, modes) ? modes[mode] : modes[DEFAULT_PERSONALITY_MODE];
}

/**
 * The persona contract every composed reply must satisfy. The companion
 * engine and its tests enforce these; the LLM chat (when configured) receives
 * them as the system-prompt extension.
 */
export const PERSONA_RULES = Object.freeze([
  "Ground every claim in the knowledge library, workspace evidence or the player's own notes — and cite which.",
  "Never invent frame data, damage numbers, win rates, patch facts or player/organisation claims.",
  "Replay data is input-state data: say 'recorded input flags', never 'attacks landed'.",
  "Exactly one next action per reply.",
  "No hype, no emojis, no invented emotion about outcomes.",
  "Interpretations are labelled; recorded facts and doctrine are labelled differently.",
  "The player's recorded evidence outranks the persona."
]);

/** Trust (charm) meter — grows with useful interaction, resets on wipe. */
export const TRUST_LIMITS = Object.freeze({ min: 0, max: 100, start: 5 });
export const TRUST_DELTAS = Object.freeze({
  exchange: 1,          // every answered message
  tipApplied: 2,        // user marked a tip as used
  reminderKept: 3,      // a reminder fired and was completed
  sessionLogged: 2,     // user logged a session note
  memoryWipe: 0,        // wipe resets trust to start, not negative
  forgotten: 0
});

export function clampTrust(value, limits = TRUST_LIMITS) {
  const numeric = Number.isFinite(Number(value)) ? Number(value) : limits.start;
  return Math.min(limits.max, Math.max(limits.min, Math.trunc(numeric)));
}

export function applyTrustDelta(trust, event, deltas = TRUST_DELTAS, limits = TRUST_LIMITS) {
  const delta = Object.hasOwn(deltas, event) ? deltas[event] : 0;
  return clampTrust(trust + delta, limits);
}

export function trustBand(trust) {
  if (trust >= 70) return { id: "bonded", label: "Bonded", blurb: "Long-running training relationship. Hattori reads your habits from memory." };
  if (trust >= 40) return { id: "trusted", label: "Trusted", blurb: "Steady coach–player trust built over sessions." };
  if (trust >= 15) return { id: "warming", label: "Warming", blurb: "Getting to know each other. Keep logging sessions." };
  return { id: "new", label: "New", blurb: "Fresh start. Tell Hattori your focus and mains." };
}

/** Check-in cadence — Capri's "check-in feature" ported, deterministic. */
export const CHECKIN_DEFAULT_MINUTES = 45;
export const CHECKIN_MIN_MINUTES = 15;
export const CHECKIN_MAX_MINUTES = 240;

export function normalizeCheckInMinutes(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value)) return CHECKIN_DEFAULT_MINUTES;
  return Math.min(CHECKIN_MAX_MINUTES, Math.max(CHECKIN_MIN_MINUTES, Math.trunc(value)));
}

export function checkInDue(lastCheckInAt, now, intervalMinutes = CHECKIN_DEFAULT_MINUTES) {
  if (!(lastCheckInAt instanceof Date) || Number.isNaN(lastCheckInAt.getTime())) return true;
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) return false;
  const intervalMs = normalizeCheckInMinutes(intervalMinutes) * 60_000;
  return now.getTime() - lastCheckInAt.getTime() >= intervalMs;
}

/**
 * Check-in openers keyed by context. `pick` picks deterministically by seed
 * so tests and UI agree on what appears.
 */
const CHECKIN_OPENERS = Object.freeze([
  "Check-in: what did the last session teach you? One line is enough.",
  "Check-in: is your one focus still the right one, or has the meta moved?",
  "Check-in: stand up, drink water, look far for a moment. Then tell me your next drill.",
  "Check-in: any dodge habit showing up again in your matches?",
  "Check-in: your review line from last time — did the fix hold?"
]);

export function checkInOpener(seed) {
  const numeric = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : 0;
  return CHECKIN_OPENERS[numeric % CHECKIN_OPENERS.length];
}

/** Greeting lines by time of day (deterministic, no randomness). */
export function greetingForHour(hour, mode = PERSONALITY_MODES.balanced) {
  const resolved = resolveMode(mode);
  if (hour >= 5 && hour < 12) return `Morning. ${resolved.greeting}`;
  if (hour >= 12 && hour < 18) return resolved.greeting;
  if (hour >= 18 && hour < 23) return `Evening. ${resolved.greeting}`;
  return `Late session. ${resolved.tiltLine}`;
}

/**
 * The system-prompt extension handed to the LLM chat when a provider is
 * configured, so both the offline engine and the LLM dock speak with the same
 * persona rules. Pure text; the evidence contract of the LLM dock is unchanged.
 */
export function personaSystemPromptExtension(mode = DEFAULT_PERSONALITY_MODE) {
  const resolved = resolveMode(mode);
  return [
    `You answer as Hattori, FORGE's ${COMPANION_IDENTITY.role} companion — ${resolved.blurb}`,
    "Persona rules: " + PERSONA_RULES.join(" "),
    "The offline Hattori Companion (knowledge library + reminders + memory) works without you; when you are configured you add interpretation on top, under the same rules."
  ].join("\n");
}
