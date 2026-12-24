// SAGE FORGE — Frame Academy (v9.3.0).
// The FORGE 3.0 directive, Section 7 (FORGE Game Systems Academy) plus the
// ForgeGlossary / ForgeFrame Lab modules from the SAGE-turn curriculum:
// gaming-term education, frame-time mathematics and synthetic timing demos.
//
// Honesty envelope (enforced here, printed in UI):
//  - The glossary teaches CONCEPTS with sources and a checked date. It holds
//    no weapon frame data and no damage values (hard boundary 3 still holds;
//    the validator below rejects invented per-move numbers).
//  - The only numeric windows reused here are ones already documented in the
//    platform's validated set (weapon-throw lifecycle: 11-frame self-pickup,
//    10-frame fadeout; dash-jump nine-frame window), always cited.
//  - Frame-time math is real arithmetic over stated constants; frame
//    ADVANTAGE is a calculator over numbers the user supplies with their own
//    provenance — Forge does not look up move data.
//  - Timing demonstrations are synthetic and labelled synthetic; they are
//    never presented as verified Brawlhalla data.

export const GLOSSARY_SCHEMA = "forge.glossary.v1";
export const FRAME_ACADEMY_PATCH_CONTEXT = "Patch 11.01 (published 2026-11-18) — concepts are patch-general unless a row states otherwise";
export const GLOSSARY_CHECKED_DATE = "2026-11-24";

/**
 * ForgeGlossary — each term: simple explanation, advanced explanation,
 * related terms, source, verification date and patch context.
 */
export const GLOSSARY = Object.freeze([
  { term: "Frame", simple: "One unit of game simulation time. At 60 FPS one frame lasts about 16.67 milliseconds.", advanced: "Game logic advances in discrete ticks. A move's startup, active and recovery windows are counted in these ticks; the display may show more or fewer frames per second than the simulation runs.", related: ["Startup", "Active frames", "Recovery", "Frame pacing"], source: "Brawlhalla Wiki — game mechanics glossary", checked: GLOSSARY_CHECKED_DATE },
  { term: "Startup", simple: "The time before an action becomes active and can interact with the opponent.", advanced: "During startup the attacker is usually still able to be interrupted; reading startup is the basis of timing-based punishment. Per-move startup numbers are not recorded in Forge.", related: ["Frame", "Active frames", "Whiff"], source: "Brawlhalla Wiki — attack phases", checked: GLOSSARY_CHECKED_DATE },
  { term: "Active frames", simple: "The period during which an interaction (an attack or dodge) is active.", advanced: "An attack only registers during its active window. Dodges also have active windows — their invulnerability phase — which is why timing a dodge late can beat an attack that was aimed at an earlier dodge.", related: ["Invulnerability", "Startup", "Recovery"], source: "Brawlhalla Wiki — attack phases", checked: GLOSSARY_CHECKED_DATE },
  { term: "Recovery", simple: "The time after an action completes before you can act again.", advanced: "Recovery frames are the classic punishable window: if an attack misses, its recovery is when the opponent gets a free window. Recovery can often be cancelled in specific ways (dodge, jump or gravity cancel) depending on the move.", related: ["Whiff", "Gravity cancel", "Punishment"], source: "Brawlhalla Wiki — attack phases", checked: GLOSSARY_CHECKED_DATE },
  { term: "Hitbox", simple: "The area of an attack that can register an interaction with the opponent.", advanced: "Visual character models are not hitboxes: active hitboxes extend beyond the visible sprite during an attack's active frames. The 2027 Training-Mode plans include visible hitbox displays — treat them as forthcoming until they ship.", related: ["Hurtbox", "Active frames"], source: "Brawlhalla Wiki — hitboxes", checked: GLOSSARY_CHECKED_DATE },
  { term: "Hurtbox", simple: "The area of a character that can receive an interaction.", advanced: "Dodging, crouching or moving can change where your vulnerable area is; attack ranges are measured against hurtboxes, not character outlines.", related: ["Hitbox", "Invulnerability"], source: "Brawlhalla Wiki — hitboxes", checked: GLOSSARY_CHECKED_DATE },
  { term: "Hitstun", simple: "A temporary state in which a character cannot freely act after being hit.", advanced: "Hitstun length scales with the knockback of the hit. Whether a follow-up connects before the opponent can act again is exactly what separates a true combo from a string.", related: ["True combo", "String", "Hitstop"], source: "Brawlhalla Wiki — hitstun", checked: GLOSSARY_CHECKED_DATE },
  { term: "Hitstop", simple: "A brief impact-related pause on both characters when an attack connects.", advanced: "Hitstop makes hits feel weighty and slightly extends the attacker's advantage window; it is separate from hitstun, which only affects the character that was hit.", related: ["Hitstun", "Frame"], source: "Brawlhalla Wiki — game feel", checked: GLOSSARY_CHECKED_DATE },
  { term: "Knockback", simple: "The displacement caused by an interaction.", advanced: "Knockback grows with accumulated damage, which is why the same move KOes later in a stock than it would early. Launch angle matters as much as distance for whether a hit threatens the blast zones.", related: ["Force", "Blast zone", "DI"], source: "Brawlhalla Wiki — knockback", checked: GLOSSARY_CHECKED_DATE },
  { term: "Force", simple: "A game parameter influencing how much knockback a hit delivers.", advanced: "Force (often abbreviated in community tools as F or 'FX') drives how far a hit sends a character and therefore at what damage ranges a move starts KOing. Forge records no numeric force values.", related: ["Knockback", "Damage"], source: "Brawlhalla Wiki — combat parameters", checked: GLOSSARY_CHECKED_DATE },
  { term: "True combo", simple: "A sequence with no actionable escape opportunity between its parts.", advanced: "True means the opponent cannot dodge, jump or attack before the next hit lands — verifiable only in Training Mode per game version. Forge marks combo claims community-referenced until you verify them.", related: ["String", "Hitstun", "Dodge window"], source: "Brawlhalla Wiki — combo terminology", checked: GLOSSARY_CHECKED_DATE },
  { term: "String", simple: "A sequence of connected interactions that may contain escape opportunities.", advanced: "Strings are pressure tools rather than guarantees: the opponent has windows to act. Good strings cover the opponent's likely escapes instead of pretending to be true.", related: ["True combo", "Mixup"], source: "Brawlhalla Wiki — combo terminology", checked: GLOSSARY_CHECKED_DATE },
  { term: "DI", simple: "Directional Influence — influencing your knockback direction while launched.", advanced: "Holding a direction during knockback shifts your trajectory; good DI turns survivable hits into recoverable positions and bad DI hands the opponent a better edgeguard angle.", related: ["Knockback", "Recovery"], source: "Brawlhalla Wiki — directional influence", checked: GLOSSARY_CHECKED_DATE },
  { term: "Invulnerability", simple: "A temporary state in which certain interactions do not register.", advanced: "Dodge invulnerability windows are finite and followed by recovery and cooldown — the reason dodge timing, not dodge spamming, wins interactions. Exact per-state window numbers are not recorded in Forge.", related: ["Active frames", "Cooldown", "Dodge window"], source: "Brawlhalla Wiki — dodge mechanics", checked: GLOSSARY_CHECKED_DATE },
  { term: "Cooldown", simple: "The time before an ability or action becomes available again.", advanced: "Dodges carry a cooldown after use; burning both dodge charges early is exactly how edges get guarded. Track cooldown as a resource, not just as a number.", related: ["Invulnerability", "Dodge window"], source: "Brawlhalla Wiki — dodge mechanics", checked: GLOSSARY_CHECKED_DATE },
  { term: "Whiff", simple: "An attempted action that fails to connect.", advanced: "A whiff exposes recovery frames. Punishing whiffs consistently — not chasing them — is one of the highest-value habits a developing player can build.", related: ["Recovery", "Punishment"], source: "Brawlhalla Wiki — terminology", checked: GLOSSARY_CHECKED_DATE },
  { term: "Neutral", simple: "The phase where neither player has established control.", advanced: "Neutral is a negotiation over spacing and risk: who has to commit first, and who gets to punish the commitment. The goal is not to 'win neutral instantly' but to leave it in a position you chose.", related: ["Spacing", "Footsies"], source: "Brawlhalla Wiki — terminology", checked: GLOSSARY_CHECKED_DATE },
  { term: "Spacing", simple: "Relative distance and positioning between players.", advanced: "Spacing is about threat ranges: standing just outside the range the opponent wants to use, inside the range you want to use. Ranges change per weapon — which is why weapon matchup study exists.", related: ["Neutral", "Footsies", "Matchup"], source: "Brawlhalla Wiki — terminology", checked: GLOSSARY_CHECKED_DATE },
  { term: "Elo", simple: "A rating system used to estimate competitive skill.", advanced: "Elo updates on match results with expectation-based gains: beating a stronger opponent moves you more. Brawlhalla's ranked ladder is its own Elo family — Forge's practice league uses Glicko-2 and is deliberately separate.", related: ["Glicko-2", "Rating confidence"], source: "Brawlhalla Wiki — ranked", checked: GLOSSARY_CHECKED_DATE },
  { term: "Ping", simple: "Network round-trip delay between two endpoints.", advanced: "A general internet RTT test does not measure Brawlhalla's server ping — different endpoints, different paths. Forge's Network records label the two separately and never fabricate a game-server number.", related: ["Jitter", "Rollback"], source: "Brawlhalla Wiki — netcode", checked: GLOSSARY_CHECKED_DATE },
  { term: "Jitter", simple: "Variation in network delay over time.", advanced: "Stable-but-slow connections often feel better than fast-but-jittery ones; jitter shows up as inconsistent dodge timing and dropped inputs in online play.", related: ["Ping", "Rollback"], source: "Brawlhalla Wiki — netcode", checked: GLOSSARY_CHECKED_DATE },
  { term: "Rollback", simple: "A netcode technique that corrects predicted game states.", advanced: "Rollback predicts your opponent's inputs and rewinds when wrong; heavy prediction errors appear as visible snaps. It is why local practice timing and online timing can differ.", related: ["Ping", "Jitter"], source: "Brawlhalla Wiki — netcode", checked: GLOSSARY_CHECKED_DATE },
  { term: "Dodge window", simple: "The time span in which a dodge is invulnerable and can be read.", advanced: "Dodge reads work because dodge options are finite and habitual: dodge timing, direction and charge create patterns. The Dodge Read Explorer trains pattern recognition, not memorised numbers.", related: ["Invulnerability", "Cooldown", "Read"], source: "Brawlhalla Wiki — dodge mechanics", checked: GLOSSARY_CHECKED_DATE },
  { term: "Gravity cancel", simple: "A technique that interrupts an aerial attack with a dodge to reset your state mid-air.", advanced: "Gravity cancels convert aerial commitment into grounded options; they cost a dodge and specific timing, so they are a resource decision as much as a technique. Verify execution in Training Mode.", related: ["Recovery", "Dodge window", "Cooldown"], source: "Brawlhalla Wiki — advanced techniques", checked: GLOSSARY_CHECKED_DATE },
  { term: "Fast-fall", simple: "Pressing down during a jump to accelerate your descent.", advanced: "Fast-falling shortens airtime and changes landing timing — the double-edged tool behind both faster pressure and accidental self-destructs. The Movement Lab trains it as a control skill, not a reflex.", related: ["Short hop", "Movement control"], source: "Brawlhalla Wiki — movement", checked: GLOSSARY_CHECKED_DATE },
  { term: "Blast zone", simple: "The boundary beyond which a character is knocked out.", advanced: "Blast zones sit outside the visible stage edges; knockback angle decides which zone a launch threatens. Stage sizes and layouts are documented per stage in the Stage references.", related: ["Knockback", "DI"], source: "Brawlhalla Wiki — stages", checked: GLOSSARY_CHECKED_DATE }
]);

/** Terms whose definitions must never carry invented per-move frame numbers. */
const FORBIDDEN_FRAME_PATTERN = /\b(startup|recovery|hitstun)\s*[:=]\s*\d+\s*f/i;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Validate the shipped glossary (and any user-authored additions). */
export function validateGlossaryEntry(entry) {
  const errors = [];
  if (!isRecord(entry)) return { ok: false, errors: ["glossary entry must be an object"] };
  const term = typeof entry.term === "string" ? entry.term.trim().slice(0, 60) : "";
  if (!term) errors.push("term is required");
  for (const field of ["simple", "advanced"]) {
    if (typeof entry[field] !== "string" || entry[field].trim().length < 10) {
      errors.push(`${field} explanation is required`);
    }
  }
  if (!Array.isArray(entry.related) || !entry.related.length) errors.push("related terms are required");
  if (typeof entry.source !== "string" || !entry.source.trim()) errors.push("source is required");
  if (typeof entry.checked !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.checked)) errors.push("checked date must be YYYY-MM-DD");
  const texts = [entry.simple, entry.advanced].filter((t) => typeof t === "string").join(" ");
  if (FORBIDDEN_FRAME_PATTERN.test(texts)) errors.push("glossary entries must not carry per-move frame numbers (hard boundary 3)");
  return { ok: errors.length === 0, errors, value: { ...entry, term } };
}

/** The full glossary with the platform's honesty header attached. */
export function getGlossary() {
  const entries = GLOSSARY.map((entry) => validateGlossaryEntry(entry));
  const broken = entries.filter((entry) => !entry.ok);
  if (broken.length) throw new Error(`glossary integrity failure: ${broken.flatMap((entry) => entry.errors).join("; ")}`);
  return {
    schema: GLOSSARY_SCHEMA,
    patchContext: FRAME_ACADEMY_PATCH_CONTEXT,
    terms: entries.map((entry) => entry.value),
    note: "Concept education with sources and a checked date. Forge records no per-move frame data — verify specific timings in Training Mode."
  };
}

// ---------------------------------------------------------------------------
// Frame-time mathematics (real arithmetic over stated constants)
// ---------------------------------------------------------------------------

export const REFRESH_PRESETS = Object.freeze([
  { fps: 60, label: "60 FPS" },
  { fps: 120, label: "120 FPS" },
  { fps: 144, label: "144 FPS" },
  { fps: 240, label: "240 FPS" }
]);

/** Convert frames to milliseconds at a given rate (60 FPS: 1f ≈ 16.67 ms). */
export function framesToMs(frames, fps = 60) {
  if (!Number.isFinite(frames) || frames < 0) throw new Error("frames must be a non-negative finite number");
  if (!Number.isFinite(fps) || fps <= 0) throw new Error("fps must be a positive finite number");
  return Math.round((frames / fps) * 1000 * 1000) / 1000;
}

/** Convert milliseconds to frames at a given rate. */
export function msToFrames(ms, fps = 60) {
  if (!Number.isFinite(ms) || ms < 0) throw new Error("ms must be a non-negative finite number");
  if (!Number.isFinite(fps) || fps <= 0) throw new Error("fps must be a positive finite number");
  return Math.round((ms / 1000) * fps * 1000) / 1000;
}

/**
 * Frame advantage over numbers the user supplies with their own provenance.
 * advantage = defender's actionable frames earlier (positive) or later
 * (negative) than the attacker's. Forge supplies the arithmetic only.
 */
export function frameAdvantage({ attackerStartup = null, attackerRecovery = null, defenderHitstun = null, defenderActionable = null, provenance }) {
  if (typeof provenance !== "string" || provenance.trim().length < 4) {
    throw new Error("frame advantage needs provenance for the supplied numbers — Forge does not look up move data");
  }
  let value = null;
  if (Number.isFinite(defenderActionable) && Number.isFinite(attackerRecovery)) {
    value = defenderActionable - attackerRecovery;
  } else if (Number.isFinite(attackerStartup) && Number.isFinite(attackerRecovery) && Number.isFinite(defenderHitstun)) {
    value = defenderHitstun - (attackerRecovery + attackerStartup);
  } else {
    throw new Error("supply either (defenderActionable + attackerRecovery) or (attackerStartup + attackerRecovery + defenderHitstun)");
  }
  const band = value > 2 ? "attacker-favoured" : value < -2 ? "defender-favoured" : "near-neutral";
  return {
    advantageFrames: value,
    band,
    ms: Math.round((value / 60) * 1000 * 1000) / 1000,
    note: "Arithmetic over the numbers you supplied, at the 60 Hz simulation rate. Provenance on-panel: " + provenance.slice(0, 200),
    label: "user-supplied data · Forge-computed arithmetic"
  };
}

// ---------------------------------------------------------------------------
// Synthetic timing demonstrations — always labelled synthetic
// ---------------------------------------------------------------------------

export const SYNTHETIC_DEMO_LABEL = "Synthetic demonstration — not verified Brawlhalla data";

/** A labelled synthetic dodge-vs-attack timing demo over supplied windows. */
export function syntheticTimingDemo({ attackStartupFrames, dodgeInvulnFrames, dodgeStartupFrames = 1 }) {
  const inputs = { attackStartupFrames, dodgeInvulnFrames, dodgeStartupFrames };
  for (const [key, value] of Object.entries(inputs)) {
    if (!Number.isFinite(value) || value < 0 || value > 120) {
      throw new Error(`${key} must be a number between 0 and 120 — supply the windows you are studying`);
    }
  }
  const latestSafeDodgeStart = attackStartupFrames - dodgeInvulnFrames - dodgeStartupFrames;
  return {
    synthetic: true,
    label: SYNTHETIC_DEMO_LABEL,
    inputs,
    ms: {
      attackStartup: framesToMs(attackStartupFrames),
      dodgeInvuln: framesToMs(dodgeInvulnFrames),
      dodgeStartup: framesToMs(dodgeStartupFrames)
    },
    latestSafeDodgeStart,
    verdict: latestSafeDodgeStart >= 0
      ? `In this synthetic setup a dodge started at or before frame ${latestSafeDodgeStart} covers the attack's active start.`
      : "In this synthetic setup the dodge window cannot cover the attack's active start — the numbers describe an unwinnable timing.",
    note: "Arithmetic over the windows you supplied at 60 Hz. Real dodge and attack windows vary per state and patch — verify in Training Mode."
  };
}

// ---------------------------------------------------------------------------
// Knowledge checks (deterministic, generated from the glossary)
// ---------------------------------------------------------------------------

/** Build a deterministic multiple-choice quiz round from the glossary. */
export function buildQuiz({ count = 5, seed = 20261124 } = {}) {
  const glossary = getGlossary();
  const pool = glossary.terms.slice();
  const picks = [];
  let state = seed >>> 0;
  const rand = () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const total = Math.max(1, Math.min(count, pool.length));
  for (let i = 0; i < total; i += 1) {
    const index = Math.floor(rand() * pool.length);
    const term = pool.splice(index, 1)[0];
    const distractors = glossary.terms
      .filter((candidate) => candidate.term !== term.term && !term.related.includes(candidate.term))
      .sort(() => rand() - 0.5)
      .slice(0, 3);
    picks.push({
      term: term.term,
      question: `Which term means: ${term.simple.split(". ")[0].replace(/\.$/, "")}?`,
      answer: term.term,
      options: [term.term, ...distractors.map((d) => d.term)].sort(() => rand() - 0.5),
      explanation: term.simple,
      source: term.source
    });
  }
  return { schema: "forge.frame-quiz.v1", seed, questions: picks, note: "Generated from the sourced glossary. Term definitions are concept-level, not move data." };
}

/** Record one quiz answer pass/fail with the term for spaced review. */
export function validateQuizRecord(input) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["quiz record must be an object"] };
  if (typeof input.term !== "string" || !input.term.trim()) errors.push("term is required");
  if (typeof input.correct !== "boolean") errors.push("correct must be a boolean");
  if (typeof input.answeredAt !== "string" || !Number.isFinite(Date.parse(input.answeredAt))) errors.push("answeredAt must be an ISO-8601 date");
  return errors.length ? { ok: false, errors } : {
    ok: true,
    value: { term: input.term.trim().slice(0, 60), correct: input.correct, answeredAt: new Date(input.answeredAt).toISOString() }
  };
}

/** Retention view: which terms need review (two consecutive misses). */
export function retentionView(records) {
  const byTerm = new Map();
  for (const record of records) {
    const result = validateQuizRecord(record);
    if (!result.ok) continue;
    const list = byTerm.get(result.value.term) ?? [];
    list.push(result.value);
    byTerm.set(result.value.term, list.slice(-6));
  }
  return [...byTerm.entries()].map(([term, list]) => {
    const last = list[list.length - 1];
    const recentMisses = [...list].reverse().slice(0, 2).filter((item) => !item.correct).length;
    const misses = list.filter((item) => !item.correct).length;
    return {
      term,
      attempts: list.length,
      lastCorrect: last.correct,
      needsReview: recentMisses === 2 || (last.correct === false && list.length < 3),
      missStreak: recentMisses,
      totalMisses: misses
    };
  }).sort((a, b) => Number(b.needsReview) - Number(a.needsReview) || b.missStreak - a.missStreak || a.term.localeCompare(b.term));
}
