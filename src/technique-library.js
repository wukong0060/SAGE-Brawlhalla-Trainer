// Technique library (PRO-005) — a sourced, qualitative catalogue of named
// techniques and the Forge environment where each one can be practised.
// Every seed carries a source kind, title and checked date. The library is
// deliberately frame-data-free: no startup, damage, force or combo-truth
// numbers are recorded (the Codex evidence bar governs that).

export const TECHNIQUE_LIBRARY_STORAGE_KEY = "forge.technique-library.v1";
export const MAX_TECHNIQUE_ENTRIES = 400;

export const TECHNIQUE_CATEGORIES = Object.freeze([
  "Movement",
  "Neutral",
  "Defence",
  "Offstage",
  "Weapon play (qualitative)",
  "Training tools",
]);

export const TECHNIQUE_SOURCE_KINDS = Object.freeze([
  "Official patch notes",
  "Official Brawlhalla API",
  "Community-maintained wiki",
  "User-authored (hypothesis)",
]);

const BANNED_CLAIM_PATTERN = /\b(\d{1,2}\s*(?:frames?|dmg|damage)|startup\s*\d|true\s*combo\s*into\s*\d)/i;

export const TECHNIQUE_SEEDS = Object.freeze([
  {
    id: "tech-dash-jump-window",
    name: "Dash-jump input window",
    category: "Movement",
    summary: "The public Movement reference describes forward dash, backdash and dash-jumping inside a nine-frame input window. Forge treats only the named window as documented; the simulator uses an approximated constant for it.",
    practiceEnvironment: "Movement sandbox",
    practiceHint: "Run Dash-Jump Landing and Precision Landing, then compare attempts against a saved calibration profile.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Movement", url: "https://brawlhalla.wiki.gg/wiki/Movement", checked: "2026-11-07" },
    tags: ["dash", "jump", "timing"],
  },
  {
    id: "tech-fast-fall-concept",
    name: "Fast falling for neutral resets",
    category: "Movement",
    summary: "Community movement guidance treats fast-falling as a way to reach the ground sooner between interactions. Brawlhalla's aerial drop is qualitative here — no speed values are recorded.",
    practiceEnvironment: "Movement sandbox",
    practiceHint: "Use free movement: alternate aerial drift with fast drops and watch the Forge simulator result label.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Movement", url: "https://brawlhalla.wiki.gg/wiki/Movement", checked: "2026-11-07" },
    tags: ["aerial", "neutral"],
  },
  {
    id: "tech-stage-control",
    name: "Stage control positioning",
    category: "Neutral",
    summary: "Stage control means holding the centre and ledges so the opponent has to approach. The Codex keeps this qualitative; positioning claims from input-only replays are not possible.",
    practiceEnvironment: "Scenario lab",
    practiceHint: "Run the neutral-phase evidence checks and log which calls relied on position assumptions.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Controls & terminology", url: "https://brawlhalla.wiki.gg/wiki/Controls", checked: "2026-11-07" },
    tags: ["neutral", "positioning"],
  },
  {
    id: "tech-whiff-punish",
    name: "Whiff punishment (observation-first)",
    category: "Neutral",
    summary: "Punishing a missed swing starts with recognising the miss. Forge records whiff recognition as a review habit — actual punish windows depend on frame data that is not recorded here.",
    practiceEnvironment: "Scenario lab",
    practiceHint: "After a replay review, note one moment where a whiff was visible in hindsight and what you did next.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Terminology", url: "https://brawlhalla.wiki.gg/wiki/Terminology", checked: "2026-11-07" },
    tags: ["punish", "review"],
  },
  {
    id: "tech-edgeguard-literacy",
    name: "Edgeguard literacy",
    category: "Offstage",
    summary: "Offstage pressure and its risks are described qualitatively by the community; there is no dedicated Forge edgeguard curriculum of numbers. The study-room blueprint covers stage-space description instead.",
    practiceEnvironment: "Movement sandbox",
    practiceHint: "Follow the Edgeguard & stage return programme, then describe each offstage moment relative to the nearest edge.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Terminology (edgeguard)", url: "https://brawlhalla.wiki.gg/wiki/Terminology", checked: "2026-11-07" },
    tags: ["offstage", "recovery"],
  },
  {
    id: "tech-recovery-mixup",
    name: "Recovery route variety",
    category: "Offstage",
    summary: "Returning with varied routes makes timing harder to read. Forge's Stage Return and Wall Return challenges drill the movement part only — combat recovery options are out of scope.",
    practiceEnvironment: "Movement sandbox",
    practiceHint: "Alternate Stage Return and Wall Return with different physics profiles; log which route you defaulted to.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Movement", url: "https://brawlhalla.wiki.gg/wiki/Movement", checked: "2026-11-07" },
    tags: ["recovery", "offstage"],
  },
  {
    id: "tech-dodge-reading",
    name: "Dodge-pattern observation",
    category: "Defence",
    summary: "Input-only replays show dodge input flags, not confirmed evades. Treat dodge-pattern talk as a hypothesis to test in Training Mode, never as a replay fact.",
    practiceEnvironment: "Native training companion",
    practiceHint: "Set a Medium bot, run three reps, and count observed dodges manually on the Frame Step tool.",
    source: { kind: "Official patch notes", title: "Brawlhalla patch notes — Frame Step (Patch 4.04)", url: "https://www.brawlhalla.com/news/patch-4-04/", checked: "2026-11-07" },
    tags: ["dodge", "defence", "hypothesis"],
  },
  {
    id: "tech-scythe-strings",
    name: "Scythe grab-based strings (qualitative)",
    category: "Weapon play (qualitative)",
    summary: "The wiki describes Scythe as a trickster melee class famous for grab-based strings and offstage threat. No string inputs, damage or true-combo claims are recorded here.",
    practiceEnvironment: "Native training companion",
    practiceHint: "Load the Scythe moveset list in Training Mode with Show Force enabled and practise the grabs you want to recognise.",
    source: { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Scythe", url: "https://brawlhalla.wiki.gg/wiki/Scythe", checked: "2026-11-07" },
    tags: ["scythe", "strings"],
  },
  {
    id: "tech-signature-reading",
    name: "Signature recognition with Show Force",
    category: "Training tools",
    summary: "Show Force (renamed from Show Impulse in Patch 10.03) overlays attack visuals in Training Mode. Use it to learn what you are seeing, not to copy numbers.",
    practiceEnvironment: "Native training companion",
    practiceHint: "Enable Show Force in the Training Environment presets, run one bot rep per signature you keep mistiming.",
    source: { kind: "Official patch notes", title: "Brawlhalla patch notes — Show Force rename (Patch 10.03)", url: "https://www.brawlhalla.com/patch-notes/", checked: "2026-11-07" },
    tags: ["training mode", "signatures"],
  },
  {
    id: "tech-frame-step-review",
    name: "Frame Step review habit",
    category: "Training tools",
    summary: "Frame Step advances Training Mode one frame at a time — the game's own review tool for spacing questions. Pair it with a written observation so the session produces a note, not a vibe.",
    practiceEnvironment: "Native training companion",
    practiceHint: "Add the Frame Step preset to a practice cycle session and write one sentence per rep.",
    source: { kind: "Official patch notes", title: "Brawlhalla patch notes — Training room tools (Patch 4.04)", url: "https://www.brawlhalla.com/news/patch-4-04/", checked: "2026-11-07" },
    tags: ["training mode", "review"],
  },
  {
    id: "tech-bot-ladder",
    name: "Bot difficulty ladder",
    category: "Training tools",
    summary: "Training Mode offers Pushover through Chosen bot difficulties with distinct behaviours. Bot labels describe native Training AI only — they are never equated with Forge difficulty labels.",
    practiceEnvironment: "Native training companion",
    practiceHint: "Climb one difficulty per session only after the current one feels stable; note which behaviour the bot used.",
    source: { kind: "Official patch notes", title: "Brawlhalla patch notes — bot difficulty updates (Patch 8.03)", url: "https://www.brawlhalla.com/patch-notes/", checked: "2026-11-07" },
    tags: ["bots", "difficulty"],
  },
  {
    id: "tech-speed-stat-literacy",
    name: "Speed stat literacy",
    category: "Movement",
    summary: "Public references say Speed affects run speed, acceleration and friction, but the exact conversion into physics values is not published. Selecting a Legend in Forge never silently alters simulator physics.",
    practiceEnvironment: "Movement sandbox",
    practiceHint: "Use the calibration comparison flow: measure in game, then adjust your profile deliberately.",
    source: { kind: "Official Brawlhalla API", title: "Brawlhalla Developer API — static/legends", url: "https://dev.brawlhalla.com/", checked: "2026-11-07" },
    tags: ["stats", "calibration"],
  },
]);

function clampString(value, max) {
  return String(value ?? "").slice(0, max);
}

/** Fail-closed entry validation. User entries must stay qualitative and sourced or hypothesis-labelled. */
export function validateTechniqueEntry(input) {
  if (!input || typeof input !== "object") return { ok: false, errors: ["Entry must be an object."] };
  const errors = [];
  const name = clampString(input.name, 120).trim();
  const summary = clampString(input.summary, 700).trim();
  const category = TECHNIQUE_CATEGORIES.includes(input.category) ? input.category : null;
  const sourceKind = TECHNIQUE_SOURCE_KINDS.includes(input.source?.kind) ? input.source.kind : null;
  if (name.length < 2) errors.push("Name is required (2–120 characters).");
  if (summary.length < 20) errors.push("Summary must describe the technique (20–700 characters).");
  if (!category) errors.push("Pick one of the listed categories.");
  if (!sourceKind) errors.push("Pick a source kind (or mark the entry as your own hypothesis).");
  if (sourceKind && sourceKind !== "User-authored (hypothesis)") {
    if (!clampString(input.source?.title, 160).trim()) errors.push("Sourced entries need a source title.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.source?.checked ?? ""))) errors.push("Sourced entries need a checked date (YYYY-MM-DD).");
  }
  if (BANNED_CLAIM_PATTERN.test(summary)) errors.push("Entries must stay qualitative: no frame counts, damage numbers or combo-truth claims.");
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    entry: {
      id: clampString(input.id, 80) || `tech-user-${Date.now()}`,
      name,
      category,
      summary,
      practiceEnvironment: ["Native training companion", "Movement sandbox", "Scenario lab"].includes(input.practiceEnvironment)
        ? input.practiceEnvironment
        : "Native training companion",
      practiceHint: clampString(input.practiceHint, 300),
      source: {
        kind: sourceKind,
        title: clampString(input.source?.title, 160),
        url: clampString(input.source?.url, 300),
        checked: /^\d{4}-\d{2}-\d{2}$/.test(String(input.source?.checked ?? "")) ? input.source.checked : null,
      },
      tags: (Array.isArray(input.tags) ? input.tags : [])
        .map((tag) => clampString(tag, 30))
        .filter(Boolean)
        .slice(0, 6),
      addedAt: new Date().toISOString(),
      origin: input.origin === "seed" ? "seed" : "user",
    },
  };
}

export function searchTechniques(entries, query) {
  const needle = String(query ?? "").trim().toLowerCase();
  if (!needle) return [...entries];
  return entries.filter((entry) =>
    [entry.name, entry.summary, entry.category, ...(entry.tags ?? [])].join(" ").toLowerCase().includes(needle),
  );
}

export function filterTechniques(entries, { category = "All" } = {}) {
  if (!category || category === "All") return [...entries];
  return entries.filter((entry) => entry.category === category);
}

export function loadTechniqueEntries(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(TECHNIQUE_LIBRARY_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => validateTechniqueEntry(item))
      .filter((result) => result.ok)
      .map((result) => result.entry)
      .slice(-MAX_TECHNIQUE_ENTRIES);
  } catch {
    return [];
  }
}

export function saveTechniqueEntries(entries, storage = globalThis.localStorage) {
  if (!storage) return false;
  const clean = (Array.isArray(entries) ? entries : []).slice(-MAX_TECHNIQUE_ENTRIES);
  try {
    storage.setItem(TECHNIQUE_LIBRARY_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

/** Merge incoming entries, skipping duplicates by id, never overwriting existing ones. */
export function mergeTechniqueEntries(existingEntries, incomingEntries) {
  const byId = new Map((Array.isArray(existingEntries) ? existingEntries : []).map((entry) => [entry.id, entry]));
  const skipped = [];
  const added = [];
  for (const incoming of Array.isArray(incomingEntries) ? incomingEntries : []) {
    const result = validateTechniqueEntry(incoming);
    if (!result.ok || byId.has(result.entry.id)) {
      skipped.push(result.ok ? result.entry.id : "invalid");
      continue;
    }
    byId.set(result.entry.id, result.entry);
    added.push(result.entry);
  }
  return { entries: [...byId.values()].slice(-MAX_TECHNIQUE_ENTRIES), added, skipped };
}
