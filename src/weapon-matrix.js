// SAGE FORGE — Weapon Interaction Matrix (v10.0.0).
// The FORGE Expansion Directive's "Weapon Interaction Matrix" cluster, scoped
// to honest capability: a 15x15 self-report matrix. The platform holds NO
// weapon-vs-weapon matchup truth (that data does not exist in any source Forge
// may legally and verifiably cite), so the matrix seeds EMPTY and fills only
// with your own dated encounter notes, aggregated by a method that is printed
// every time.
//
// Honesty envelope (enforced here, printed in UI):
//  - Notes are user-recorded: a note claims what YOU experienced, never what
//    the matchup "is". Aggregate verdicts are provisional below 3 notes.
//  - The matrix is symmetric: a note about "sword vs scythe" appears in both
//    cells with the pair normalised, so double-counting is impossible.
//  - No damage values, no frame data, no win-rate claims. A difficulty band
//    (favourable / even / tough) plus your own summary text is all a note holds.

import { WEAPON_IDS, WEAPONS_CATALOG } from "./weapons-catalog.js";
import { sha256Hex } from "./forge-hash.js";

export const MATRIX_NOTE_SCHEMA = "forge.weapon-matrix-note.v1";
export const MATRIX_STORE_FORMAT = "forge.weapon-matrix.v1";
export const MATRIX_STORAGE_KEY = "forge.weapon-matrix.v1";
export const MATRIX_NOTES_CAP = 400;
export const PROVISIONAL_SAMPLE = 3;
export const DIFFICULTY_BANDS = Object.freeze(["favourable", "even", "tough"]);
export const BAND_SCORES = Object.freeze({ favourable: 1, even: 0, tough: -1 });

export const MATRIX_METHOD = "Pair aggregate: mean of band scores (favourable +1, even 0, tough -1) over your dated notes for the pair, printed with the note count. Below 3 notes the verdict is PROVISIONAL — a single bad night is not a matchup truth. Notes are self-reports; the workspace never verifies them against real matches.";

export const MATRIX_BOUNDARIES = Object.freeze({
  seed: "The matrix ships EMPTY. Any pre-filled matchup opinion would be an invented fact, so there are none.",
  selfReport: "Every note is stamped self-report and dated by the user. The workspace does not validate encounters against replay data (boundary 1: replays carry no positions or hits).",
  symmetry: "A note for A-vs-B normalises to the unordered pair {A,B}; the matrix renders one shared cell to prevent direction double-counting.",
  scope: "Bands and summaries are study aids for preparation, not statistical claims. No damage values and no frame data exist anywhere in the matrix."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Unordered pair key so the matrix is symmetric by construction. */
export function normalisePair(weaponA, weaponB) {
  if (!WEAPON_IDS.includes(weaponA)) throw new Error(`unknown weapon "${weaponA}"`);
  if (!WEAPON_IDS.includes(weaponB)) throw new Error(`unknown weapon "${weaponB}"`);
  if (weaponA === weaponB) throw new Error("a weapon is never played against itself — pick two different weapons");
  const pair = [weaponA, weaponB].sort();
  return { pair, key: `${pair[0]}|${pair[1]}` };
}

/** Validate one encounter note. Provenance is always user-recorded. */
export function validateMatrixNote(input) {
  if (!isRecord(input)) throw new Error("matrix note must be an object");
  const { pair, key } = normalisePair(input.weaponA, input.weaponB);
  if (!DIFFICULTY_BANDS.includes(input.difficulty)) throw new Error(`difficulty must be one of ${DIFFICULTY_BANDS.join(", ")}`);
  if (typeof input.summary !== "string" || input.summary.trim().length < 8 || input.summary.trim().length > 280) {
    throw new Error("summary must be a string of 8-280 characters describing what you experienced");
  }
  const patchScope = typeof input.patchScope === "string" && input.patchScope.trim() ? input.patchScope.trim().slice(0, 24) : "unrecorded";
  const recordedAt = typeof input.recordedAt === "string" && !Number.isNaN(Date.parse(input.recordedAt)) ? input.recordedAt : new Date().toISOString();
  const note = {
    schema: MATRIX_NOTE_SCHEMA,
    id: typeof input.id === "string" && input.id.trim() ? input.id.trim().slice(0, 60) : `wmn-${sha256Hex(`${key}|${input.summary}|${recordedAt}`).slice(0, 12)}`,
    pairKey: key,
    weapons: pair,
    difficulty: input.difficulty,
    summary: input.summary.trim(),
    patchScope,
    recordedAt,
    provenance: "user-recorded"
  };
  return Object.freeze(note);
}

/** Aggregate every note of one pair with the printed method. */
export function aggregatePair(notes, pairKey) {
  const rows = (Array.isArray(notes) ? notes : []).filter((note) => isRecord(note) && note.pairKey === pairKey);
  if (!rows.length) {
    return { pairKey, count: 0, score: null, verdict: "no-notes", distribution: { favourable: 0, even: 0, tough: 0 }, provisional: true, method: MATRIX_METHOD };
  }
  const distribution = { favourable: 0, even: 0, tough: 0 };
  for (const note of rows) distribution[note.difficulty] += 1;
  const score = rows.reduce((sum, note) => sum + BAND_SCORES[note.difficulty], 0) / rows.length;
  return {
    pairKey,
    count: rows.length,
    score: Math.round(score * 100) / 100,
    verdict: score > 0.34 ? "leans-favourable" : score < -0.34 ? "leans-tough" : "even-so-far",
    distribution,
    provisional: rows.length < PROVISIONAL_SAMPLE,
    method: MATRIX_METHOD
  };
}

/** Build the full 15x15 matrix payload (cell per unordered pair). */
export function buildMatrix(notes = []) {
  const cells = [];
  for (let i = 0; i < WEAPON_IDS.length; i += 1) {
    for (let j = i + 1; j < WEAPON_IDS.length; j += 1) {
      const { key, pair } = normalisePair(WEAPON_IDS[i], WEAPON_IDS[j]);
      cells.push({ ...aggregatePair(notes, key), pair });
    }
  }
  const covered = cells.filter((cell) => cell.count > 0);
  return {
    schema: MATRIX_STORE_FORMAT,
    generatedAt: new Date().toISOString(),
    weapons: [...WEAPON_IDS],
    cells,
    stats: {
      notes: (Array.isArray(notes) ? notes : []).length,
      pairsCovered: covered.length,
      pairsTotal: cells.length,
      provisionalPairs: covered.filter((cell) => cell.provisional).length
    },
    boundaries: MATRIX_BOUNDARIES,
    note: "Empty cells are unknown — not zero and not neutral. The matrix is honest about what you have not recorded yet."
  };
}

/** Top pairs by |score| with at least the provisional sample size. */
export function matrixHighlights(matrix, limit = 4) {
  if (!isRecord(matrix) || matrix.schema !== MATRIX_STORE_FORMAT) throw new Error("matrixHighlights needs a built matrix");
  return matrix.cells
    .filter((cell) => cell.count >= PROVISIONAL_SAMPLE)
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score) || b.count - a.count)
    .slice(0, limit);
}

export function saveMatrixNotes(notes, storage = globalThis.localStorage) {
  if (!Array.isArray(notes)) throw new Error("matrix notes must be an array");
  if (notes.length > MATRIX_NOTES_CAP) throw new Error(`matrix store exceeds its ${MATRIX_NOTES_CAP}-note cap`);
  const payload = { format: MATRIX_STORE_FORMAT, savedAt: new Date().toISOString(), notes };
  storage?.setItem?.(MATRIX_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function loadMatrixNotes(storage = globalThis.localStorage) {
  let raw = null;
  try {
    raw = storage?.getItem?.(MATRIX_STORAGE_KEY) ?? null;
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
  if (!isRecord(parsed) || parsed.format !== MATRIX_STORE_FORMAT || !Array.isArray(parsed.notes)) return [];
  return parsed.notes.filter((note) => isRecord(note) && note.schema === MATRIX_NOTE_SCHEMA);
}

export function deleteMatrixNote(notes, id) {
  if (!Array.isArray(notes)) throw new Error("matrix notes must be an array");
  return notes.filter((note) => note?.id !== id);
}

export function weaponName(weaponId) {
  return WEAPONS_CATALOG.find((weapon) => weapon.id === weaponId)?.name ?? weaponId;
}
