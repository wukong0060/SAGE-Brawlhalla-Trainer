// SAGE FORGE — R4 Competitive Prep: tournament ruleset registry, set-prep
// planner, and side-by-side replay comparison scaffolding.
//
// Honesty: the ruleset registry records official map-pool facts (patch-tagged,
// with the two patch-removed stages carried over from KNOWN_LIMITATIONS) and
// community-documented striking orders, each labelled. The set-prep planner
// stores USER-authored dossiers only. The dual-replay comparison is computed
// strictly from recorded input timelines (delta charts + honest boundary).

export const RULESET_REGISTRY_SCHEMA = "forge.rulesets.v1";
export const SET_PREP_SCHEMA = "forge.set-prep.v1";
export const SET_PREP_STORAGE_KEY = "forge.set-prep.v1";
export const RULESETS_VERSION = "1.2.0";

export const STRIKING_ORDERS = Object.freeze([
  { id: "1-2-1", label: "1-2-1 strike (3-stage pool)", sequence: [1, 2, 1], note: "Common smaller-pool order; verify against your tournament's published rules." },
  { id: "1-2-2-1", label: "1-2-2-1 strike/ban (5-stage pool)", sequence: [1, 2, 2, 1], note: "Widely used 5-stage order; verify against your tournament's published rules." },
  { id: "1-2-1-1-1", label: "1-2-1-1-1 ban order (7-stage pool)", sequence: [1, 2, 1, 1, 1], note: "Longer ban chains; verify against your tournament's published rules." },
]);

export const RULESET_REGISTRY = Object.freeze({
  schema: RULESET_REGISTRY_SCHEMA,
  version: RULESETS_VERSION,
  checkedDate: "2026-12-24",
  provenance: "Community-documented tournament conventions + the official Maps catalogue; every pool below is patch-tagged and the community pools rotate — treat the official catalogue as final. Patch 11.01 (2026-11-18) rotated the official in-game Tournament/Standard pools — recorded in the inGameTournaments entry from the official notes (checked 2026-11-25); the ranked/Strikeout community set is not listed as changed by that patch. Patch 11.02 (2026-12-08, official notes checked 2026-12-24) lists no pool rotation and moves In-Game Tournaments to Open Beta — recorded in the inGameTournaments.openBeta field.",
  ranked1v1: {
    label: "Ranked 1v1 stage pool (community-documented)",
    patchScope: "11.00",
    stages: Object.freeze([
      { id: "small-brawlhaven", name: "Small Brawlhaven", platformCount: 1, note: "" },
      { id: "small-fangwild", name: "Small Fangwild", platformCount: 0, note: "" },
      { id: "small-great-hall", name: "Small Great Hall", platformCount: 1, note: "" },
      { id: "mammoth-fortress-small", name: "Mammoth Fortress (Small)", platformCount: 2, note: "" },
      { id: "apocalypse", name: "Apocalypse", platformCount: 2, note: "" },
      { id: "brawlhaven-standard", name: "Brawlhaven (Standard)", platformCount: 2, note: "" },
      { id: "miami-dome", name: "Miami Dome (1001)", platformCount: 1, note: "" },
      { id: "demon-island", name: "Demon Island", platformCount: 1, note: "" },
      { id: "great-hall-standard", name: "The Great Hall (Standard)", platformCount: 2, note: "" },
      { id: "kings-court", name: "King's Court", platformCount: 2, note: "" },
      { id: "castle-crimsonkeep", name: "Crimsonkeep", platformCount: 2, note: "" },
      { id: "island-nobody", name: "Island Nobody Knows", platformCount: 1, note: "" },
      { id: "space-arena", name: "Space X", platformCount: 2, note: "" },
      { id: "castle-draculas-castle", name: "Dracula's Castle", platformCount: 2, note: "" },
      { id: "small-ranked-map-15", name: "Yomi Hollow", platformCount: 1, note: "" },
    ]),
    removedStages: Object.freeze([
      { name: "Inverted Dracula's Castle", removedBy: "Patch 8.15", note: "Removed from ranked per the official Maps catalogue." },
      { name: "Halo", removedBy: "Patch 10.04", note: "Removed from ranked per the official Maps catalogue." },
    ]),
    provenanceLabel: "community-documented pool · patch-tagged · rotates",
  },
  tournament1v1: {
    label: "Tournament 1v1 (5-stage striking pool, community convention)",
    patchScope: "11.00",
    stages: Object.freeze(["Small Brawlhaven", "Demon Island", "Apocalypse", "Miami Dome (1001)", "Small Fangwild"]),
    strikingOrder: "1-2-2-1",
    gadgets: "off (standard convention)",
    note: "Verify against the specific event's published ruleset.",
  },
  tournament2v2: {
    label: "Tournament 2v2 (community convention)",
    patchScope: "11.00",
    stages: Object.freeze(["Small Brawlhaven", "Demon Island", "Apocalypse", "Miami Dome (1001)", "Small Fangwild"]),
    strikingOrder: "1-2-2-1",
    friendlyFire: "on (standard convention)",
    note: "Verify against the specific event's published ruleset.",
  },
  inGameTournaments: {
    label: "Official in-game tournaments (Patch 11.01 closed beta phase 1 → Patch 11.02 Open Beta)",
    patchScope: "11.01",
    checkedDate: "2026-11-25",
    source: "Official patch notes — brawlhalla.com/news/patch-1101-morgwyn",
    structure: "Brackets of ~16 players split by region & Elo; double elimination; best-of-3 sets; registration opens 1 hour before start; scores, lobby settings and set progress tracked in-game; exclusive participant titles; sign-up in the Ranked tab. Open beta follows the closed phase.",
    poolChanges: Object.freeze([
      "Tournament 1v1 pool: Small World's End and Demon Island removed; Shrek's Swamp and Eternity's End added.",
      "Tournament 2v2 pool: Jikoku and Shiganshina District removed; Shrek's Swamp and Eternity's End added.",
      "Standard 1v1 pool: Starlight Falls, Temple Climb, Siege of Lions and Spirit Realm Showdown removed (the notes list removals only).",
      "Standard 2v2 pool: Thundergard Stadium, Temple Ruins, Starlight Falls, Temple Climb, Siege of Lions and Spirit Realm Showdown removed (the notes list removals only).",
    ]),
    note: "The ranked/Strikeout community set tracked above is NOT listed as changed by 11.01 — the official notes rotate the Tournament and Standard (casual) pools. Pools rotate; the official notes and catalogue are final.",
    openBeta: {
      label: "In-Game Tournaments — Open Beta (Patch 11.02)",
      patchScope: "11.02",
      checkedDate: "2026-12-24",
      source: "Official patch notes — brawlhalla.com/news/patch-1102-my-hero-academia",
      summary: "Open Beta: the next Tournaments open to all accounts 2 months or older. Seeding now uses peak Elo rather than current Elo; the loser of a match strikes maps first for the following match; tournament history and the result screen show the Valhallan rank icon; tournament hubs open to the first page. No pool rotation is listed in the 11.02 notes, so the 11.01 official pools above still stand.",
    },
  },
});

/* ------------------------- striking board ------------------------- */

/**
 * Simulate one striking sequence against an AI opponent whose stage
 * preferences come from the supplied profile (seeded sample, fully
 * disclosed — a thinking tool, not real opponents).
 */
export function simulateStrikingSequence(pool, order, myBans, opponentBans) {
  const remaining = [...pool];
  const taken = [];
  const sequence = Array.isArray(order?.sequence) ? order.sequence : STRIKING_ORDERS[1].sequence;
  let turn = 0;
  for (const count of sequence) {
    const actor = turn % 2 === 0 ? "you" : "opponent";
    for (let index = 0; index < count && remaining.length > 1; index++) {
      const chosenList = actor === "you" ? myBans : opponentBans;
      const preferred = chosenList?.[taken.length] ?? remaining[remaining.length - 1];
      const stage = remaining.includes(preferred) ? preferred : remaining[remaining.length - 1];
      remaining.splice(remaining.indexOf(stage), 1);
      taken.push({ actor, stage, action: "struck" });
    }
    turn += 1;
  }
  const finalStage = remaining[0] ?? pool[0];
  taken.push({ actor: "system", stage: finalStage, action: "remaining" });
  return { schema: "forge.striking-sim.v1", order: order?.id ?? "custom", taken, finalStage, note: "Simulated striking on the registered pool. Your tournament's rules override this convention." };
}

/* ------------------------- set-prep planner ------------------------- */

export function validateSetPrepDossier(dossier) {
  if (!dossier || typeof dossier !== "object") return { ok: false, errors: ["dossier must be an object"] };
  const errors = [];
  const id = String(dossier.id ?? "").trim().slice(0, 80);
  if (!id) errors.push("dossier.id is required");
  const opponent = String(dossier.opponent ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  if (!opponent) errors.push("dossier.opponent is required (a pseudonymous label is fine — no doxxing)");
  const mainLegend = String(dossier.mainLegend ?? "").trim().slice(0, 60);
  if (!mainLegend) errors.push("dossier.mainLegend is required");
  const banPriorities = Array.isArray(dossier.banPriorities) ? dossier.banPriorities.slice(0, 7) : null;
  if (!banPriorities) errors.push("dossier.banPriorities must be an array of stage names");
  const adaptation = Array.isArray(dossier.midSetAdaptation) ? dossier.midSetAdaptation.map((item) => String(item).slice(0, 240)).slice(0, 8) : [];
  const gameplan = String(dossier.gameplan ?? "").slice(0, 2000);
  return errors.length ? { ok: false, errors } : {
    ok: true,
    value: {
      schema: SET_PREP_SCHEMA,
      id,
      opponent,
      mainLegend,
      pocketLegend: String(dossier.pocketLegend ?? "").trim().slice(0, 60) || null,
      stanceNote: String(dossier.stanceNote ?? "").slice(0, 200),
      banPriorities,
      adaptationChecklist: adaptation,
      gameplan,
      updatedAt: new Date().toISOString(),
      provenance: "User-authored dossier · your notes, your responsibility",
    },
    errors,
  };
}

export function loadSetPrepDossiers(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SET_PREP_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((dossier) => validateSetPrepDossier(dossier).ok).slice(0, 100) : [];
  } catch {
    return [];
  }
}

export function saveSetPrepDossiers(dossiers, storage = globalThis.localStorage) {
  const valid = [];
  for (const dossier of dossiers.slice(0, 100)) {
    const result = validateSetPrepDossier(dossier);
    if (result.ok) valid.push(result.value);
  }
  try {
    storage?.setItem(SET_PREP_STORAGE_KEY, JSON.stringify(valid));
    return true;
  } catch {
    return false;
  }
}

/* ------------------------- side-by-side replay comparison (RPLY-017) ---
   Computed strictly from recorded input timelines: input-rate deltas,
   dodge-tempo deltas, KO-timing deltas. No positions, no damage. */

export function compareReplays(replayA, replayB, entityIdA, entityIdB) {
  const summarize = (replay, entityId) => {
    const inputs = (replay?.inputs?.[String(entityId)] ?? []);
    if (!inputs.length) return null;
    const dodges = inputs.filter((record) => (record.inputState & 0x0100) !== 0).length;
    const jumps = inputs.filter((record) => (record.inputState & 0x0010) !== 0).length;
    const attacks = inputs.filter((record) => (record.inputState & 0x00c0) !== 0).length;
    const durationMs = replay?.metadata?.lengthMs ?? inputs[inputs.length - 1].timestampMs;
    const minutes = Math.max(durationMs / 60_000, 0.01);
    const kos = (replay?.deaths ?? []).filter((death) => death.entityId === entityId).map((death) => death.timestampMs);
    return {
      inputCount: inputs.length,
      inputsPerMinute: Number((inputs.length / minutes).toFixed(2)),
      dodgesPerMinute: Number((dodges / minutes).toFixed(2)),
      jumpsPerMinute: Number((jumps / minutes).toFixed(2)),
      attacksPerMinute: Number((attacks / minutes).toFixed(2)),
      koTimestamps: kos,
      durationMs,
    };
  };
  const a = summarize(replayA, entityIdA);
  const b = summarize(replayB, entityIdB);
  if (!a || !b) return { schema: "forge.replay-compare.v1", comparable: false, reason: "One of the two participants has no recorded input samples." };
  const delta = (x, y) => Number((x - y).toFixed(3));
  return {
    schema: "forge.replay-compare.v1",
    comparable: true,
    boundary: "Deltas come from recorded input flags and KO timestamps only — no positions, damage or hit claims.",
    a: { ref: replayA?.source?.filename ?? "A", ...a },
    b: { ref: replayB?.source?.filename ?? "B", ...b },
    deltas: {
      inputsPerMinute: delta(a.inputsPerMinute, b.inputsPerMinute),
      dodgesPerMinute: delta(a.dodgesPerMinute, b.dodgesPerMinute),
      jumpsPerMinute: delta(a.jumpsPerMinute, b.jumpsPerMinute),
      attacksPerMinute: delta(a.attacksPerMinute, b.attacksPerMinute),
      firstKoDeltaMs: a.koTimestamps[0] !== undefined && b.koTimestamps[0] !== undefined ? delta(a.koTimestamps[0], b.koTimestamps[0]) : null,
    },
    interpretation: "What changed between the two timelines is a recorded-input statement, not a quality judgement.",
  };
}
