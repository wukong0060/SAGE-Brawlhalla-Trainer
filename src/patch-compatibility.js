/**
 * SAGE FORGE v15.0.0 — Brawlhalla patch compatibility record
 * (customer directive "Native Chosen Bot Integration" §10).
 *
 * Tracks the official patch the workspace is validated against, keeps
 * current functionality separate from announced future features, and exposes
 * the adapter boundary for future official Training Mode changes.
 *
 * Honesty envelope:
 *  - unshipped features are recorded as unshipped — never as available;
 *  - the baseline is source-backed (official patch notes index, re-checked
 *    per the M-E knowledge-maintenance cadence);
 *  - attempts reference the patch they were played on, so progress stays
 *    comparable across balance changes.
 */

export const PATCH_COMPATIBILITY_SCHEMA = "forge.patch-compatibility.v1";

/** The current reference baseline (source-checked 2026-11-25; M-E armed). */
export const PATCH_BASELINE = Object.freeze({
  id: "patch-11-01",
  label: "Patch 11.01",
  releasedAt: "2026-11-18",
  balanceBaseline: "11.00",
  checkedAt: "2026-11-25",
  source: "official patch notes index (M-E re-check, recorded in PROJECT_STATE.md and the Atlas patch timeline)",
  note: "Newest named patch at authoring time. The Atlas snapshot body was re-validated against the 11.01 notes: no legend/weapon balance changes and no core-mechanics changes. The M-E trigger re-arms on the next balance-changing release (11.02+)."
});

/**
 * The Training Mode adapter boundary. The current adapter wraps the shipped
 * game surface; future OFFICIAL Training Mode features land as new adapters
 * after they actually ship — announced-but-unreleased features stay listed
 * as future, explicitly marked unavailable.
 */
export const TRAINING_MODE_ADAPTERS = Object.freeze([
  {
    id: "training-mode-current",
    status: "active",
    covers: [
      "Standard Training controls (bot behaviour, attack/dodge reactions, frame step, visual aids)",
      "Bot Match and Custom Bot Lobby difficulty settings",
      "Training Mode in Queue"
    ],
    module: "src/brawlhalla-training-environment.js"
  },
  {
    id: "training-mode-future-official-changes",
    status: "future",
    available: false,
    note: "Reserved adapter boundary for official Training Mode changes in later patches. Nothing here is claimed as available until Brawlhalla ships it and the M-E pass validates the surface."
  }
]);

export function currentPatchBaseline() {
  return { ...PATCH_BASELINE };
}

export function adapterStatus(adapterId) {
  const adapter = TRAINING_MODE_ADAPTERS.find((row) => row.id === adapterId);
  if (!adapter) throw new Error(`Unknown Training Mode adapter "${adapterId}".`);
  return {
    ...adapter,
    usable: adapter.status === "active",
    honestyNote: adapter.status === "future"
      ? "This adapter is a boundary, not a feature: it exists so a future official change has an honest place to land. It provides nothing today."
      : undefined
  };
}

/**
 * Tag an attempt with the patch it was played on. Attempts without a patch
 * tag stay honestly "unknown-patch" — never back-filled with the baseline.
 */
export function attemptPatchTag(attempt) {
  const patch = typeof attempt?.patchVersion === "string" && attempt.patchVersion.trim() ? attempt.patchVersion.trim().slice(0, 40) : null;
  return {
    patch,
    matchesBaseline: patch === PATCH_BASELINE.label || patch === PATCH_BASELINE.id,
    displayLabel: patch ?? "unknown patch",
    comparabilityNote: patch
      ? (patch === PATCH_BASELINE.label
        ? `played on the reference baseline (${PATCH_BASELINE.label})`
        : `played on ${patch} — compare across patches with care if balance changed`)
      : "no patch recorded on this attempt — set patchVersion when you begin attempts"
  };
}

/** Full record for Settings > Patch compatibility and the Attempt Desk footer. */
export function patchCompatibilityRecord() {
  return {
    schema: PATCH_COMPATIBILITY_SCHEMA,
    baseline: currentPatchBaseline(),
    adapters: TRAINING_MODE_ADAPTERS.map((adapter) => adapterStatus(adapter.id)),
    cadence: "Re-validated after every balance patch (M-E). The baseline binding actions live in AUDIT/PROMPT_COMPLIANCE_REVIEW.md and PROJECT_STATE.md."
  };
}
