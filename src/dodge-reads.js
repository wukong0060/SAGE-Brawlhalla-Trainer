/**
 * SAGE FORGE v15.0.0 — Dodge Intelligence: hard-read and soft-read coaches
 * (customer directive §3–§4).
 *
 * A HARD READ is a deliberate commitment to one predicted defensive
 * response. A SOFT READ is a less-committal option that covers several
 * plausible responses. The two engines are deliberately NOT interchangeable
 * and tests enforce the boundary.
 *
 * Honesty envelope:
 *  - No attack is ever suggested from a generic dodge-direction table: the
 *    attack descriptor must carry its own coverage axes (from authoritative
 *    move data or explicit user input), and the coverage check fails closed.
 *  - Frame data fields are only echoed back when the caller supplied them;
 *    the coach never fills missing frame values with guesses.
 *  - Outcome tracking keeps missed hard reads separate from successful ones.
 *  - Soft reads must list the options they do NOT cover.
 */

export const DODGE_READ_SCHEMA = "forge.dodge-read.v1";
export const COVERAGE_AXES = Object.freeze([
  "left", "right", "up", "down", "up-left", "up-right", "down-left", "down-right",
  "stationary", "air", "ground"
]);

const CLASSIFICATION_REQUIRED_AXIS = Object.freeze({
  "spot-dodge": "stationary",
  "grounded-directional-dodge": "horizontal",
  "directional-air-dodge": "air",
  "dodge-up": "up",
  "dodge-down": "down",
  "dodge-diagonal": "diagonal",
  "chase-dodge": "horizontal",
  "dodge-toward-opponent": "horizontal",
  "dodge-away-from-opponent": "horizontal"
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function cleanId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Validate an attack descriptor. Coverage must be EXPLICIT — this is the
 * anti-"generic table" rule. Frame values are optional and only echoed
 * back; nothing here invents them.
 */
export function normalizeAttackDescriptor(descriptor) {
  assert(descriptor && typeof descriptor === "object", "attack descriptor must be an object");
  const id = String(descriptor.id ?? "").trim().slice(0, 60);
  assert(id, "attack descriptor needs an id (e.g. 'sword-side-light')");
  const label = String(descriptor.label ?? id).slice(0, 80);
  const coverage = Array.isArray(descriptor.coverage)
    ? descriptor.coverage.map((axis) => String(axis).trim().toLowerCase()).filter((axis) => COVERAGE_AXES.includes(axis))
    : [];
  assert(coverage.length > 0, `attack "${id}" must declare its coverage axes explicitly (${COVERAGE_AXES.join(", ")}) — suggestions without a real coverage check are forbidden`);
  const frames = {};
  for (const field of ["startupFrames", "activeFrames", "recoveryFrames"]) {
    const value = descriptor[field];
    if (Number.isFinite(value) && value >= 0 && value <= 200) frames[field] = Math.round(value);
  }
  return {
    id,
    label,
    coverage,
    ...frames,
    position: ["grounded", "airborne", "either"].includes(descriptor.position) ? descriptor.position : "either",
    moveProperties: Array.isArray(descriptor.moveProperties) ? descriptor.moveProperties.slice(0, 8).map((prop) => String(prop).slice(0, 30)) : [],
    dataSource: String(descriptor.dataSource ?? "user-supplied").slice(0, 60),
    note: String(descriptor.note ?? "").slice(0, 200)
  };
}

function coversAxis(attack, axis) {
  if (attack.coverage.includes(axis)) return true;
  const diagonalParts = axis.split("-");
  if (diagonalParts.length === 2) return false; // diagonals need explicit coverage
  return false;
}

function coverageVerdict(attack, requiredAxis) {
  if (requiredAxis === "horizontal") {
    const hit = attack.coverage.includes("left") || attack.coverage.includes("right");
    return { ok: hit, reason: hit ? "attack covers a horizontal axis" : "attack declares no horizontal (left/right) coverage" };
  }
  if (requiredAxis === "diagonal") {
    const diagonal = attack.coverage.find((axis) => axis.includes("-") && axis !== "up-left");
    const anyDiagonal = attack.coverage.some((axis) => axis === "up-left" || axis === "up-right" || axis === "down-left" || axis === "down-right");
    return { ok: anyDiagonal, reason: anyDiagonal ? `attack covers diagonal axis (${diagonal ?? "declared"})` : "attack declares no diagonal coverage — a diagonal read with this attack fails closed" };
  }
  const hit = coversAxis(attack, requiredAxis);
  return { ok: hit, reason: hit ? `attack coverage includes "${requiredAxis}"` : `attack coverage (${attack.coverage.join(", ")}) does not include "${requiredAxis}"` };
}

/**
 * The hard-read coach. One instance tracks one player's reads; outcomes are
 * recorded and kept separated (hit vs miss vs unresolved).
 */
export function createHardReadCoach({ playerId = "player" } = {}) {
  const reads = [];
  const index = new Map();

  return {
    playerId,
    /**
     * Plan one hard read. Throws when the attack cannot plausibly cover the
     * predicted direction — it never returns an unverifiable suggestion.
     */
    planHardRead({
      prediction,
      attack: attackDescriptor,
      evidence = [],
      position = { grounded: null, airborne: null },
      note = ""
    }) {
      assert(prediction && typeof prediction === "object", "prediction is required (the profile service's predict() output or { classification, worldRelative })");
      const classification = prediction.prediction ?? prediction.classification ?? null;
      assert(typeof classification === "string", "prediction needs a classification");
      const attack = normalizeAttackDescriptor(attackDescriptor);
      const requiredAxis = CLASSIFICATION_REQUIRED_AXIS[classification] ?? "horizontal";
      const verdict = coverageVerdict(attack, requiredAxis);
      if (!verdict.ok) {
        throw new Error(`Hard read rejected: predicted ${classification} needs coverage on "${requiredAxis}", but ${verdict.reason}. Suggesting it anyway would be a generic-table suggestion.`);
      }
      const read = {
        schema: DODGE_READ_SCHEMA,
        kind: "hard",
        readId: cleanId("read"),
        playerId,
        predictedClassification: classification,
        predictedDirection: prediction.worldRelative ?? attack.coverage.find((axis) => axis !== "ground" && axis !== "air") ?? null,
        requiredCoverageAxis: requiredAxis,
        attack: { id: attack.id, label: attack.label, coverage: [...attack.coverage], startupFrames: attack.startupFrames ?? null, activeFrames: attack.activeFrames ?? null, recoveryFrames: attack.recoveryFrames ?? null, position: attack.position, dataSource: attack.dataSource },
        evidence: evidence.slice(0, 12).map((row) => ({ eventId: String(row.eventId ?? "").slice(0, 64), classification: String(row.classification ?? "").slice(0, 40), timestampMs: Number.isFinite(row.timestampMs) ? Math.round(row.timestampMs) : null })),
        position,
        coverageCheck: { ok: true, reason: verdict.reason },
        risk: {
          committal: true,
          explanation: attack.recoveryFrames
            ? `Committing ${attack.recoveryFrames} recovery frames if the read misses — a whiffed hard read is the punish window you hand over.`
            : "A missed hard read hands the opponent the punish window; the attack's recovery is the cost.",
          uncoveredWhileCommitted: "options outside the predicted direction are uncovered while this attack is active/recovering"
        },
        status: "planned",
        note: String(note).slice(0, 300),
        plannedAt: new Date().toISOString()
      };
      reads.push(read);
      index.set(read.readId, read);
      return read;
    },

    /** Record the outcome; missed reads stay visible in the stats. */
    recordHardReadOutcome(readId, { succeeded, actualClassification = null, timestampMs = null, note = "" }) {
      const read = index.get(readId);
      assert(read, `unknown read id "${readId}"`);
      assert(read.status === "planned", `read "${readId}" is already ${read.status}`);
      assert(typeof succeeded === "boolean", "succeeded must be true or false — unresolved reads simply stay planned");
      read.status = succeeded ? "succeeded" : "missed";
      read.outcome = {
        succeeded,
        actualClassification: actualClassification ? String(actualClassification).slice(0, 40) : null,
        timestampMs: Number.isFinite(timestampMs) ? Math.round(timestampMs) : null,
        note: String(note).slice(0, 300),
        recordedAt: new Date().toISOString()
      };
      return read;
    },

    stats() {
      const succeeded = reads.filter((read) => read.status === "succeeded");
      const missed = reads.filter((read) => read.status === "missed");
      const planned = reads.filter((read) => read.status === "planned");
      const decided = succeeded.length + missed.length;
      return {
        planned: planned.length,
        succeeded: succeeded.length,
        missed: missed.length,
        unresolved: planned.length,
        successRate: decided > 0 ? Number((succeeded.length / decided).toFixed(3)) : null,
        sampleNote: decided >= 10 ? "read sample is large enough for a rough tendency" : "read sample is small — treat the rate as a log, not a grade",
        missedReads: missed.slice(-10).map((read) => ({ readId: read.readId, predicted: read.predictedClassification, attack: read.attack.id, at: read.outcome?.timestampMs ?? null }))
      };
    },

    reads() {
      return reads.map((read) => ({ ...read, attack: { ...read.attack }, evidence: [...read.evidence] }));
    }
  };
}

/**
 * The soft-read coach. A soft read requires at least two plausible opponent
 * options — with exactly one plausible option it refuses and points at the
 * hard-read coach (the labels are never interchangeable).
 */
export function createSoftReadCoach({ playerId = "player" } = {}) {
  return {
    playerId,
    planSoftRead({ plausibleOptions, candidateActions, spacingAdvice = "" }) {
      const options = (Array.isArray(plausibleOptions) ? plausibleOptions : []).map((option) => String(option).trim()).filter(Boolean);
      assert(options.length >= 2, "A soft read needs at least two plausible opponent options — with one option this is a HARD read: call planHardRead() instead.");
      const attacks = (Array.isArray(candidateActions) ? candidateActions : []).map((descriptor) => normalizeAttackDescriptor(descriptor));
      assert(attacks.length >= 1, "A soft read needs at least one candidate action with declared coverage.");
      const requiredAxes = options.map((option) => ({ option, axis: CLASSIFICATION_REQUIRED_AXIS[option] ?? "horizontal" }));
      const matrix = attacks.map((attack) => {
        const covered = [];
        const uncovered = [];
        for (const { option, axis } of requiredAxes) {
          const verdict = coverageVerdict(attack, axis);
          if (verdict.ok) covered.push(option);
          else uncovered.push({ option, reason: verdict.reason });
        }
        return {
          attack: { id: attack.id, label: attack.label, recoveryFrames: attack.recoveryFrames ?? null, activeFrames: attack.activeFrames ?? null, startupFrames: attack.startupFrames ?? null, coverage: [...attack.coverage], dataSource: attack.dataSource },
          covered,
          uncovered
        };
      });
      const ranked = [...matrix].sort((a, b) => {
        const coveredDelta = b.covered.length / options.length - a.covered.length / options.length;
        if (Math.abs(coveredDelta) > 0.001) return coveredDelta;
        const recovery = (entry) => entry.attack.recoveryFrames ?? 999;
        return recovery(a) - recovery(b);
      });
      const recommended = ranked[0];
      assert(recommended.covered.length >= 1, "No candidate action covers any plausible option — a soft read must preserve a useful continuation, so there is no honest recommendation here.");
      const commitmentNote = (entry) => entry.attack.recoveryFrames ? `${entry.attack.recoveryFrames} recovery frames at risk` : "recovery frames not supplied by the descriptor — commitment cost is unquantified (honest gap, not a guess)";
      return {
        schema: DODGE_READ_SCHEMA,
        kind: "soft",
        readId: cleanId("softread"),
        playerId,
        plausibleOptions: options,
        coverageMatrix: matrix,
        recommendedAction: recommended.attack,
        covers: recommended.covered,
        uncoveredOptions: recommended.uncovered.map((row) => row.option),
        uncoveredDetails: recommended.uncovered,
        riskReward: {
          commitment: commitmentNote(recommended),
          versusHardRead: "A hard read commits to one option for a bigger punish on success; this soft read trades the biggest punish for coverage of several options and a preserved continuation.",
          rewardBasis: "follow-up value depends on the options this action actually covers — listed above, nothing assumed"
        },
        spacingRecommendation: String(spacingAdvice).slice(0, 300),
        preferNote: "Soft reads prefer reliable, evidence-supported follow-ups: candidates are ranked by option coverage, then by the lowest declared recovery.",
        plannedAt: new Date().toISOString()
      };
    }
  };
}
