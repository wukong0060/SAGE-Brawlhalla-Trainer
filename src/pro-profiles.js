/**
 * SAGE FORGE v14.0.0 — Named-pro sourced profiles.
 *
 * The engine behind "named-pro sourced profiles" — the backlog row that was
 * SPECIFIED_ONLY because the *data* (sourced footage per named pro) requires
 * inputs only the owner can supply. This module ships that missing layer as
 * real machinery with the provenance discipline the project already runs:
 *
 *  - The ten named pros documented in the Atlas esports records
 *    (src/atlas-reference-data.js) are the profile targets — seeded empty,
 *    never prefilled with invented observations.
 *  - Every source the player adds requires an http(s) URL (a VOD, article,
 *    ranking page or clip) — Forge stores the link and the player's notes;
 *    it does not download, scrape or verify external media.
 *  - Every observation carries an evidence class from the standing
 *    vocabulary. The classes that claim an outside fact — VIDEO_OBSERVATION
 *    and OFFICIAL_REFERENCE — REQUIRE a source URL on the observation, or
 *    the engine rejects the record. Nothing auto-classifies upward.
 *
 * The boundary stays honest: a profile built here is a personal, sourced
 * study dossier. It is never presented as Forge-verified truth about the
 * player, and Forge never fills it from its own assumptions.
 */

export const PRO_PROFILES_STORAGE_KEY = "forge.pro-profiles.v1";
export const PRO_PROFILES_SCHEMA_VERSION = 1;

/** The documented esports evidence vocabulary (redesign pack, unchanged). */
export const PROFILE_EVIDENCE_CLASSES = Object.freeze([
  "RECORDED_FACT", "VIDEO_OBSERVATION", "USER_REPORTED", "DERIVED_STATISTIC",
  "OFFICIAL_REFERENCE", "INFERENCE", "HYPOTHESIS", "UNKNOWN"
]);
/** Classes that assert something about the outside world → source required. */
const EXTERNAL_CLASSES = Object.freeze(new Set(["VIDEO_OBSERVATION", "OFFICIAL_REFERENCE", "RECORDED_FACT"]));

const SOURCE_KINDS = Object.freeze(["vod", "article", "ranking-page", "stream-clip", "tournament-page", "other"]);

/**
 * The ten named study targets, mirroring the Atlas esports player records
 * (ids line up with the atlas record ids minus the `esport-` prefix).
 * Seeded EMPTY — a target is a placeholder to source, not a profile.
 */
export const PRO_PROFILE_TARGETS = Object.freeze([
  { id: "sandstorm", displayName: "Sandstorm", atlasRecordId: "esport-sandstorm" },
  { id: "boomie", displayName: "Boomie", atlasRecordId: "esport-boomie" },
  { id: "remmy", displayName: "Remmy", atlasRecordId: "esport-remmy" },
  { id: "pavelski", displayName: "Pavelski", atlasRecordId: "esport-pavelski" },
  { id: "addymestic", displayName: "Addymestic", atlasRecordId: "esport-addymestic" },
  { id: "cake", displayName: "Cake", atlasRecordId: "esport-cake" },
  { id: "diakou", displayName: "Diakou", atlasRecordId: "esport-diakou" },
  { id: "simple", displayName: "Simple", atlasRecordId: "esport-simple" },
  { id: "noel-blood-diamond", displayName: "NoeL / Blood Diamond", atlasRecordId: "esport-noel-blood-diamond" },
  { id: "eramm-pugsy", displayName: "Eramm / Pugsy", atlasRecordId: "esport-eramm-pugsy" }
]);

const TARGET_IDS = new Set(PRO_PROFILE_TARGETS.map((target) => target.id));
const NOTE_CAP = 600;
const STATEMENT_CAP = 400;
const LABEL_CAP = 120;
const MAX_SOURCES = 24;
const MAX_OBSERVATIONS = 60;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clean(value, cap) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, cap) : "";
}

function validUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Validate one source row. Throws with the exact reason on any failure. */
export function validateProfileSource({ url, label = "", kind = "other" } = {}) {
  if (!validUrl(url)) throw new Error("A source needs a real http(s) URL — Forge stores links, it does not invent them.");
  const cleanLabel = clean(label, LABEL_CAP) || clean(new URL(url).hostname, LABEL_CAP);
  if (!SOURCE_KINDS.includes(kind)) throw new Error("Unknown source kind — use vod, article, ranking-page, stream-clip, tournament-page or other.");
  return { url: String(url), label: cleanLabel, kind, addedAt: null };
}

/** Validate one observation row. Provenance is enforced, not suggested. */
export function validateProfileObservation({ statement, evidenceClass = "USER_REPORTED", sourceUrl = "", timestamp = "", note = "" } = {}) {
  const cleanStatement = clean(statement, STATEMENT_CAP);
  if (cleanStatement.length < 10) throw new Error("Write the observation as a real sentence (at least 10 characters).");
  const klass = PROFILE_EVIDENCE_CLASSES.includes(evidenceClass) ? evidenceClass : null;
  if (!klass) throw new Error("Unknown evidence class — use the documented vocabulary.");
  const cleanSource = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
  if (EXTERNAL_CLASSES.has(klass) && !validUrl(cleanSource)) {
    throw new Error(`${klass} claims something about the outside world — attach the source URL that carries it.`);
  }
  if (cleanSource && !validUrl(cleanSource)) throw new Error("The observation's source URL is not a valid http(s) link.");
  return {
    statement: cleanStatement,
    evidenceClass: klass,
    sourceUrl: cleanSource,
    timestamp: clean(timestamp, 40),
    note: clean(note, NOTE_CAP)
  };
}

export function defaultProProfilesState() {
  return { schemaVersion: PRO_PROFILES_SCHEMA_VERSION, profiles: [] };
}

export function normalizeProProfilesState(value = {}) {
  const input = isRecord(value) ? value : {};
  const state = defaultProProfilesState();
  const profiles = Array.isArray(input.profiles) ? input.profiles : [];
  for (const entry of profiles.slice(0, TARGET_IDS.size)) {
    if (!isRecord(entry) || !TARGET_IDS.has(entry.playerId)) continue;
    const sources = (Array.isArray(entry.sources) ? entry.sources : [])
      .slice(0, MAX_SOURCES)
      .filter(isRecord)
      .filter((row) => validUrl(row.url))
      .map((row) => ({
        ...validateProfileSource(row),
        addedAt: typeof row.addedAt === "string" ? row.addedAt.slice(0, 40) : null
      }));
    const observations = [];
    for (const row of (Array.isArray(entry.observations) ? entry.observations : []).slice(0, MAX_OBSERVATIONS)) {
      if (!isRecord(row)) continue;
      try {
        observations.push({
          ...validateProfileObservation(row),
          addedAt: typeof row.addedAt === "string" ? row.addedAt.slice(0, 40) : null
        });
      } catch { /* a stored row that no longer passes provenance is dropped, not silently kept */ }
    }
    state.profiles.push({
      playerId: entry.playerId,
      weapons: (Array.isArray(entry.weapons) ? entry.weapons : []).filter((w) => typeof w === "string").map((w) => clean(w, 40)).slice(0, 4),
      createdAt: typeof entry.createdAt === "string" ? entry.createdAt.slice(0, 40) : null,
      updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt.slice(0, 40) : null,
      sources,
      observations
    });
  }
  return state;
}

export function loadProProfiles(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(PRO_PROFILES_STORAGE_KEY);
    return raw ? normalizeProProfilesState(JSON.parse(raw)) : normalizeProProfilesState(defaultProProfilesState());
  } catch {
    return normalizeProProfilesState(defaultProProfilesState());
  }
}

export function saveProProfiles(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(PRO_PROFILES_STORAGE_KEY, JSON.stringify(normalizeProProfilesState(state)));
    return true;
  } catch {
    return false;
  }
}

function upsertProfile(state, playerId, mutate) {
  if (!TARGET_IDS.has(playerId)) throw new Error("Unknown profile target — the ten documented study players only.");
  const normalized = normalizeProProfilesState(state);
  const now = new Date().toISOString();
  const index = normalized.profiles.findIndex((profile) => profile.playerId === playerId);
  const base = index >= 0
    ? normalized.profiles[index]
    : { playerId, weapons: [], createdAt: now, updatedAt: now, sources: [], observations: [] };
  const mutated = mutate(structuredClone(base)) ?? base;
  const record = {
    ...base,
    ...mutated,
    playerId,
    updatedAt: now,
    createdAt: base.createdAt ?? now
  };
  const profiles = index >= 0
    ? normalized.profiles.map((profile) => (profile.playerId === playerId ? record : profile))
    : [...normalized.profiles, record];
  const next = normalizeProProfilesState({ schemaVersion: PRO_PROFILES_SCHEMA_VERSION, profiles });
  return next;
}

export function addProfileSource(state, playerId, source, { now = new Date() } = {}) {
  const validated = validateProfileSource(source);
  return upsertProfile(state, playerId, (profile) => {
    if (profile.sources.length >= MAX_SOURCES) throw new Error(`A profile holds at most ${MAX_SOURCES} sources.`);
    if (profile.sources.some((row) => row.url === validated.url)) throw new Error("That URL is already on this profile.");
    profile.sources = [...profile.sources, { ...validated, addedAt: now.toISOString() }];
    return profile;
  });
}

export function addProfileObservation(state, playerId, observation, { now = new Date() } = {}) {
  const validated = validateProfileObservation(observation);
  return upsertProfile(state, playerId, (profile) => {
    if (profile.observations.length >= MAX_OBSERVATIONS) throw new Error(`A profile holds at most ${MAX_OBSERVATIONS} observations.`);
    profile.observations = [...profile.observations, { ...validated, addedAt: now.toISOString() }];
    return profile;
  });
}

export function setProfileWeapons(state, playerId, weapons) {
  const list = (Array.isArray(weapons) ? weapons : []).filter((w) => typeof w === "string").map((w) => clean(w, 40)).filter(Boolean).slice(0, 4);
  return upsertProfile(state, playerId, (profile) => {
    profile.weapons = list;
    return profile;
  });
}

export function deleteProfile(state, playerId) {
  const normalized = normalizeProProfilesState(state);
  return { ...normalized, profiles: normalized.profiles.filter((profile) => profile.playerId !== playerId) };
}

/** Coverage snapshot for the panel: targets, filled/empty, evidence mix. */
export function proProfilesSummary(state) {
  const normalized = normalizeProProfilesState(state);
  const byId = new Map(normalized.profiles.map((profile) => [profile.playerId, profile]));
  const rows = PRO_PROFILE_TARGETS.map((target) => {
    const profile = byId.get(target.id) ?? null;
    return {
      ...target,
      started: Boolean(profile),
      sources: profile?.sources.length ?? 0,
      observations: profile?.observations.length ?? 0
    };
  });
  const externalCount = normalized.profiles.reduce((sum, profile) => (
    sum + profile.observations.filter((row) => EXTERNAL_CLASSES.has(row.evidenceClass)).length
  ), 0);
  return {
    targets: rows,
    startedCount: rows.filter((row) => row.started).length,
    totalTargets: rows.length,
    sourceCount: normalized.profiles.reduce((sum, profile) => sum + profile.sources.length, 0),
    observationCount: normalized.profiles.reduce((sum, profile) => sum + profile.observations.length, 0),
    externalEvidenceCount: externalCount,
    boundary: "A sourced profile is your personal study dossier: Forge stores your links and notes, never verifies the media, and never fills a profile by assumption."
  };
}
