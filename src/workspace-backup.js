/**
 * SAGE FORGE — Whole-workspace backup engine (REC-049).
 *
 * v11.1.0 extracts the backup/restore logic out of the R4 System Hub page into
 * this plain, Node-testable engine. The store registry is the authoritative
 * list of every localStorage key the platform writes; tests/workspace-backup
 * .test.js scans the source tree and fails if any storage constant or inline
 * setItem literal is missing from this registry, so new engines cannot ship
 * without backup coverage.
 *
 * Fail-closed rules:
 *  - the archive schema string is exact (`forge.workspace-backup.v1`);
 *  - restore accepts only keys matching the Forge key pattern (older archives
 *    that carry keys outside the current registry still restore — user data
 *    is user data — as long as they match the pattern and size bounds);
 *  - bounded payload: 256 stores, 4 MiB per store, 16 MiB total;
 *  - nothing is applied automatically: the UI shows a preview (adds/conflicts/
 *    integrity) and the user must click Apply;
 *  - SHA-256 integrity is verified when the archive carries a hash; a mismatch
 *    is reported loudly and restore only proceeds on the user's explicit
 *    action (the shell prints the warning next to the applied result).
 */

export const BACKUP_SCHEMA = "forge.workspace-backup.v1";
export const BACKUP_MANIFEST_KEY = "forge.export-manifest.v1";

export const BACKUP_LIMITS = Object.freeze({
  maxStores: 256,
  maxStoreBytes: 4 * 1024 * 1024,
  maxTotalBytes: 16 * 1024 * 1024
});

const FORGE_KEY_PATTERN = /^forge\.[a-z0-9][A-Za-z0-9.-]*$/;

/**
 * The authoritative backup registry: every localStorage key the platform
 * actually writes (setItem sites across src/, constants resolved globally),
 * grouped by store family — 48 keys as of v11.1.0. The v9.0.0 hand-written
 * registry listed 35 keys, missed 20 real stores AND carried 9–11 phantom
 * keys that no code ever wrote (kebab-case guesses like
 * `forge.replay-library.v1` beside the real camelCase
 * `forge.replayLibrary.v1`); this registry is now machine-verified against
 * the source tree by tests/workspace-backup.test.js, so it cannot drift.
 * Restore deliberately stays broader than export: any archive key matching
 * the Forge pattern is applied, so data from older releases still restores.
 */
export const STORE_FAMILIES = Object.freeze({
  "Player model & focus": [
    "forge.player-model.v1",
    "forge.adaptive-coach.v1",
    "forge.practice-cycles.v1",
    "forge.training-director.v1",
    "forge.curriculum-results.v1",
    "forge.gamification.v1",
    "forge.player-development.v1",
    "forge.training-progress.v2",
    "forge.competitive-academy.v1"
  ],
  "Replays & studio": [
    "forge.replayLibrary.v1",
    "forge.replayAnnotations.v1",
    "forge.replayClips.v1",
    "forge.movement-challenges.v1",
    "forge.movement-programmes.v1",
    "forge.movement-simulator.v1",
    "forge.movement-simulator.profiles.v1",
    "forge.movement-simulator.comparisons.v1",
    "forge.scenario-attempts.v1",
    "forge.brawlhalla-training-environment.v1",
    "forge.training-room.v1",
    "forge.training-room.summary.v1",
    "forge.study.workspace.v1"
  ],
  "Competitive & study": [
    "forge.stage-notes.v1",
    "forge.team-synergy.v1",
    "forge.set-prep.v1",
    "forge.vod-library.v1",
    "forge.rank-tracker.v1",
    "forge.competitive.v1",
    "forge.match-notebook.v1",
    "forge.match-intelligence.v1",
    "forge.ghost-library.v1",
    "forge.benchmark-history.v1",
    "forge.frame-quiz-records.v1"
  ],
  "Knowledge & labs": [
    "forge.workouts.v1",
    "forge.live-companion.v1",
    "forge.live-companion-captures.v1",
    "forge.live-capture.v1",
    "forge.technique-library.v1",
    "forge.combo-routes.v1",
    "forge.weapon-matrix.v1",
    "forge.skill-passport.v1",
    "forge.file-hub-imports.v1",
    "forge.codex-change-queue.v1",
    "forge.knowledge.custom.v1",
    "forge.knowledge.review.v1",
    "forge.pro-profiles.v1"
  ],
  "Preferences": [
    "forge.preferences.v1",
    "forge.feature-flags.v1",
    "forge.onboarding.v1",
    "forge.atlas-art-mode.v1",
    "forge.dashboard.placements.v1",
    "forge.sidebar.pillars.v1",
    "forge.taskbar.v1",
    "forge.notifications.dismissed.v1"
  ],
  "Hattori Companion": [
    "forge.companion.memory.v1",
    "forge.companion.reminders.v1",
    "forge.companion.state.v1"
  ],
  "ForgeScript": [
    "forge.scripts.v1"
  ],
  "Road to Chosen": [
    "forge.chosen-journey.v1",
    "forge.chosen-placement.v1",
    "forge.brawlhalla-runtime-bridge.v1",
    "forge.evidence-provider.v1"
  ]
});

/** Flat registry (sorted) — used by the coverage regression test. */
export const ALL_BACKUP_KEYS = Object.freeze(
  Object.values(STORE_FAMILIES).flat().slice().sort()
);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function storageLike(storage) {
  assert(storage && typeof storage.getItem === "function" && typeof storage.setItem === "function",
    "A localStorage-like storage (getItem/setItem) is required.");
  return storage;
}

/**
 * Build the archive body from the given storage. Only registered keys that
 * actually hold a value are exported; the manifest travels at body level
 * (older releases also embedded a copy inside stores — describeBackup accepts
 * those archives but applyRestore skips the meta keys).
 */
export function buildBackup(storage = globalThis.localStorage, options = {}) {
  const store = storageLike(storage);
  const version = options.version ?? globalThis.ForgeBridge?.version ?? "unknown";
  const stores = {};
  for (const key of ALL_BACKUP_KEYS) {
    const value = store.getItem(key);
    if (value !== null) stores[key] = value;
  }
  const body = JSON.stringify({
    schema: BACKUP_SCHEMA,
    exportedAt: new Date().toISOString(),
    version,
    stores
  });
  return { body, storeCount: Object.keys(stores).length };
}

function byteLength(value) {
  return typeof value === "string" ? value.length * 2 : 0; // UTF-16 worst case, matching the shell's own storage estimate
}

function parseArchive(payload) {
  const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
  assert(parsed && typeof parsed === "object" && !Array.isArray(parsed), "Backup payload must be a JSON object.");
  assert(parsed.schema === BACKUP_SCHEMA, `Backup schema must be ${BACKUP_SCHEMA}`);
  const stores = parsed.stores;
  assert(stores && typeof stores === "object" && !Array.isArray(stores), "Backup stores must be a JSON object.");
  const keys = Object.keys(stores);
  assert(keys.length <= BACKUP_LIMITS.maxStores, `Backup carries ${keys.length} stores — over the ${BACKUP_LIMITS.maxStores} limit.`);
  let total = 0;
  for (const key of keys) {
    assert(FORGE_KEY_PATTERN.test(key), `Backup contains a key outside the Forge key pattern: ${String(key).slice(0, 80)}`);
    const value = stores[key];
    assert(typeof value === "string", `Backup store ${key} must hold a string value.`);
    const size = byteLength(value);
    assert(size <= BACKUP_LIMITS.maxStoreBytes, `Backup store ${key} exceeds the per-store limit.`);
    total += size;
    assert(total <= BACKUP_LIMITS.maxTotalBytes, "Backup exceeds the 16 MiB total payload limit.");
  }
  return { parsed, keys };
}

/**
 * Preview an archive against the given storage without writing anything.
 * Returns counts the UI prints verbatim. `integrity` is computed by the
 * caller when the archive carries a SHA-256 (the engine stays sync-free).
 */
export function describeBackup(payload, storage = globalThis.localStorage) {
  const store = storageLike(storage);
  const { parsed, keys } = parseArchive(payload);
  const conflicts = [];
  let adds = 0;
  for (const key of keys) {
    const existing = store.getItem(key);
    if (existing === null) adds += 1;
    else if (existing !== parsed.stores[key]) conflicts.push(key);
  }
  return { storeCount: keys.length, adds, conflicts, parsed };
}

/**
 * Apply a previewed archive. Only keys matching the Forge pattern are written
 * (already enforced by parseArchive); meta keys that old releases embedded in
 * stores (export-manifest) are skipped so a stale manifest never overwrites
 * the fresh one a future export would produce. Returns the applied count and
 * the skipped keys for honest reporting.
 */
export function applyRestore(parsed, storage = globalThis.localStorage) {
  const store = storageLike(storage);
  assert(parsed && parsed.schema === BACKUP_SCHEMA, "applyRestore expects a validated backup object.");
  const stores = parsed.stores ?? {};
  let applied = 0;
  const skipped = [];
  for (const [key, value] of Object.entries(stores)) {
    if (key === BACKUP_MANIFEST_KEY) { skipped.push(key); continue; }
    try {
      store.setItem(key, value);
      applied += 1;
    } catch {
      skipped.push(key);
    }
  }
  return { applied, skipped };
}
