// SAGE FORGE — Skill Passport (v10.0.0).
// The FORGE Expansion Directive's "Skill Passport & Mastery" cluster, scoped
// honestly: a consolidated, dated snapshot of what your recorded evidence
// actually says across the three separate systems the platform maintains —
// the curriculum bands, the FORGE Practice League (Glicko-2, provisional
// until placements complete) and the evidence-gated AI Skill Assessment.
//
// Honesty envelope (enforced here, printed on every passport):
//  - The passport aggregates; it invents nothing. A domain band is the
//    curriculum's own weakest-assessed-subskill calculation, reprinted here.
//  - There is still NO single overall skill number — the passport's headline
//    is a coverage statement (how much of the catalogue has evidence), never
//    a rating. The three rating systems stay separate (v9.3.0 boundary 16).
//  - Snapshot history records what the evidence said on a date, so progress
//    is comparable over time — deltas name the method, never a promise.

import { CURRICULUM_FULL_PACK, computeDomainProgress, CURRICULUM_BANDS } from "./curriculum.js";
import { leagueStatus, ASSESSMENT_CATEGORIES, assessSkill } from "./practice-league.js";

export const PASSPORT_SCHEMA = "forge.skill-passport.v1";
export const PASSPORT_STORAGE_KEY = "forge.skill-passport.v1";
export const PASSPORT_HISTORY_CAP = 20;
export const PROVISIONAL_ATTEMPTS = 3;

export const PASSPORT_METHOD = "Domains: the curriculum's weakest-assessed-subskill band over your recorded results (method printed per domain). League: the FORGE Practice League's Glicko-2 status — provisional until the placement series completes, never official Brawlhalla Elo. Assessment: evidence-gated category bands with confidence; structurally no single overall number exists.";

export const PASSPORT_BOUNDARIES = Object.freeze({
  headline: "The passport headline is evidence coverage (assessed subskills / catalogue size), not a skill rating. No overall number is computed, by design.",
  systems: "Curriculum bands, Practice League rating and Skill Assessment bands are three separate systems and are never merged into one score.",
  selfReport: "Everything in the passport comes from results you recorded in this workspace. It is not a verified statement about your official rank.",
  history: "Snapshots are point-in-time records of the evidence; comparing two snapshots prints the per-domain band change and nothing more."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const BAND_ORDER = Object.freeze(["not-started", ...CURRICULUM_BANDS]);

function bandRank(band) {
  const index = BAND_ORDER.indexOf(band);
  return index === -1 ? 0 : index;
}

/**
 * Build the passport snapshot from injected live data (fail-closed on shape).
 *  - results: validated curriculum results (forge.curriculum-result.v1)
 *  - league:  the practice-league store (or null — then the league row says so)
 *  - assessments: AI Skill Assessment evidence inputs (or [])
 */
export function buildSkillPassport({ results = [], league = null, assessments = [], playerId = "you", now = new Date() } = {}) {
  if (!Array.isArray(results)) throw new Error("passport needs an array of curriculum results");
  if (!Array.isArray(assessments)) throw new Error("passport needs an array of assessment inputs");
  const pack = CURRICULUM_FULL_PACK;
  const domains = pack.domains.map((domain) => {
    const progress = computeDomainProgress(pack, results, domain.id);
    const attempts = progress.sampleCoverage.attempts;
    return {
      id: domain.id,
      letter: domain.letter,
      title: domain.title,
      band: progress.band,
      attempts,
      assessed: progress.sampleCoverage.assessed,
      subskills: progress.sampleCoverage.subskills,
      transferReady: progress.transferReady,
      provisional: progress.band !== "not-started" && attempts < PROVISIONAL_ATTEMPTS,
      method: progress.calculation
    };
  });
  const assessedSubskills = domains.reduce((sum, domain) => sum + domain.assessed, 0);
  const totalSubskills = domains.reduce((sum, domain) => sum + domain.subskills, 0);
  const totalAttempts = domains.reduce((sum, domain) => sum + domain.attempts, 0);
  const strongest = [...domains].sort((a, b) => bandRank(b.band) - bandRank(a.band) || a.title.localeCompare(b.title))[0];
  const frontier = [...domains]
    .filter((domain) => domain.band !== "not-started")
    .sort((a, b) => bandRank(a.band) - bandRank(b.band) || a.title.localeCompare(b.title))[0] ?? null;

  let leagueRow;
  if (league && isRecord(league)) {
    const status = leagueStatus(league, playerId);
    leagueRow = status.exists
      ? {
          exists: true,
          division: status.division,
          publishedRating: status.publishedRating,
          provisional: status.provisional,
          confidence: status.confidence,
          matchesPlayed: status.matchesPlayed,
          record: status.record,
          note: status.note
        }
      : { exists: false, note: status.note };
  } else {
    leagueRow = { exists: false, note: "No practice league store yet — record practice matches in the Competitive Hub league desk to populate this row." };
  }

  const assessmentResult = assessments.length ? assessSkill(assessments) : null;
  const assessmentRow = {
    recorded: assessmentResult ? assessmentResult.categories.length : 0,
    categories: assessmentResult ? assessmentResult.categories : [],
    note: assessmentResult
      ? assessmentResult.note
      : "No skill assessment recorded yet — supply evidence references in the Competitive Hub assessment desk."
  };

  const coverage = totalSubskills ? Math.round((assessedSubskills / totalSubskills) * 100) : 0;
  const snapshot = {
    schema: PASSPORT_SCHEMA,
    generatedAt: now instanceof Date ? now.toISOString() : new Date().toISOString(),
    headline: {
      statement: `Evidence covers ${assessedSubskills} of ${totalSubskills} catalogue subskills (${coverage}%).`,
      coveragePercent: coverage,
      attempts: totalAttempts,
      strongestDomain: strongest && strongest.band !== "not-started" ? { id: strongest.id, title: strongest.title, band: strongest.band } : null,
      currentFrontier: frontier ? { id: frontier.id, title: frontier.title, band: frontier.band } : null
    },
    domains,
    league: leagueRow,
    assessment: assessmentRow,
    method: PASSPORT_METHOD,
    boundaries: PASSPORT_BOUNDARIES
  };
  return Object.freeze(snapshot);
}

/** Compare two snapshots: per-domain band movement with the method printed. */
export function passportDelta(previous, current) {
  if (!isRecord(previous) || previous.schema !== PASSPORT_SCHEMA) throw new Error("passportDelta needs a previous passport snapshot");
  if (!isRecord(current) || current.schema !== PASSPORT_SCHEMA) throw new Error("passportDelta needs a current passport snapshot");
  const previousById = new Map(previous.domains.map((domain) => [domain.id, domain]));
  const rows = current.domains.map((domain) => {
    const before = previousById.get(domain.id);
    const beforeBand = before?.band ?? "not-started";
    const delta = bandRank(domain.band) - bandRank(beforeBand);
    return {
      id: domain.id,
      title: domain.title,
      before: beforeBand,
      after: domain.band,
      delta,
      note: delta === 0 ? "No band change since the previous snapshot." : delta > 0 ? `Band moved up ${delta} step${delta === 1 ? "" : "s"} on new recorded results.` : "Band moved down — a retest landed lower; the weakest-assessed rule applied."
    };
  });
  return {
    schema: "forge.skill-passport-delta.v1",
    from: previous.generatedAt,
    to: current.generatedAt,
    rows,
    method: "Band movement only: the ordinal difference between snapshot bands per domain. Deltas are not skill promises and never estimate future progress."
  };
}

export function savePassportHistory(history, storage = globalThis.localStorage) {
  if (!Array.isArray(history)) throw new Error("passport history must be an array");
  const capped = history.slice(-PASSPORT_HISTORY_CAP);
  const payload = { format: PASSPORT_SCHEMA, savedAt: new Date().toISOString(), snapshots: capped };
  storage?.setItem?.(PASSPORT_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function loadPassportHistory(storage = globalThis.localStorage) {
  let raw = null;
  try {
    raw = storage?.getItem?.(PASSPORT_STORAGE_KEY) ?? null;
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isRecord(parsed) || parsed.format !== PASSPORT_SCHEMA || !Array.isArray(parsed.snapshots)) return [];
  return parsed.snapshots.filter((snapshot) => isRecord(snapshot) && snapshot.schema === PASSPORT_SCHEMA);
}

/** Record today's snapshot; keeps the newest PASSPORT_HISTORY_CAP entries. */
export function recordPassportSnapshot(history, snapshot, storage = globalThis.localStorage) {
  if (!isRecord(snapshot) || snapshot.schema !== PASSPORT_SCHEMA) throw new Error("recordPassportSnapshot needs a built passport snapshot");
  const next = [...(Array.isArray(history) ? history : []), snapshot].slice(-PASSPORT_HISTORY_CAP);
  savePassportHistory(next, storage);
  return next;
}
