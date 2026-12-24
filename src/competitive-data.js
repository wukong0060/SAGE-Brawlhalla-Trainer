export const COMPETITIVE_STORAGE_KEY = "forge.competitive.v1";
export const BRAWLHALLA_API_BASE = "https://api.brawlhalla.com/v1";
export const BRAWLHALLA_API_DOCS = "https://dev.brawlhalla.com/";
export const BRAWLHALLA_API_LIMIT = Object.freeze({ requests: 2000, windowMs: 5 * 60 * 1000 });
export const APP_REQUEST_GUARD = Object.freeze({ requests: 80, windowMs: 5 * 60 * 1000 });

// Region codes are the upstream contract, live-verified 2026-11-24: the API
// rejects unknown regions with HTTP 400 and prints the accepted list
// (ALL,US-E,EU,SEA,BRZ,AUS,US-W,JPN,SA,ME). The previous "JPS" code was a
// typo that made the JPN selection fail with HTTP 400 every time.
const REGIONS = new Set(["ALL", "US-E", "EU", "SEA", "BRZ", "AUS", "US-W", "JPN", "SA", "ME"]);
const GAME_MODES = new Set(["1v1", "2v2", "3v3"]);
const ORDER_BY = new Set(["rating", "best_rating", "wl_ratio", "wins", "games"]);
const PLAYER_MODES = new Set(["all", "ranked_1v1", "ranked_3v3"]);
const ENDPOINT_TTLS = Object.freeze({
  "player/stats": 2 * 60 * 1000,
  "player/teams": 5 * 60 * 1000,
  "player/guild": 10 * 60 * 1000,
  "leaderboard/ranked": 90 * 1000,
  "static/legends": 24 * 60 * 60 * 1000,
  "search": 60 * 1000
});
export const BRAWLHALLA_API_KEY_ENV = "FORGE_BRAWLHALLA_API_KEY";
export const MAX_SEARCH_RESULTS = 25;
/**
 * Endpoints the Brawlhalla API serves WITHOUT a key, live-verified 2026-11-24
 * (HTTP 200 with real data, no api_key parameter):
 *   /v1/leaderboard/ranked  — ranked leaderboards incl. name search
 *   /v1/static/legends      — legend catalog
 * Player stats, search and clan still return HTTP 403 Forbidden keyless, so
 * they stay key-gated. The user-reported /rankings/{bracket}/{region}/{page}
 * shape is also 403 keyless; Forge uses the open /v1 shape instead.
 */
export const KEYLESS_ENDPOINTS = new Set(["leaderboard/ranked", "static/legends"]);

export function endpointRequiresKey(endpoint) {
  return !KEYLESS_ENDPOINTS.has(endpoint);
}
const ALLOWED_ENDPOINTS = new Set(Object.keys(ENDPOINT_TTLS));
const MAX_PROFILES = 10;
const MAX_SNAPSHOTS = 365;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function finite(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function safeText(value, max = 80) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}
function safeOptionalNumber(value, min = 0) {
  return finite(value) && value >= min ? value : null;
}
function safeId(value) {
  const text = String(value ?? "").trim();
  if (!/^\d{1,16}$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(number) && number > 0 ? String(number) : null;
}

export function validateBrawlhallaId(value) {
  const id = safeId(value);
  if (!id) throw new Error("Enter a valid numeric Brawlhalla ID.");
  return id;
}

export function validateApiRequest(endpoint, query = {}) {
  if (!ALLOWED_ENDPOINTS.has(endpoint)) throw new Error("This Brawlhalla API endpoint is not enabled in Forge.");
  if (!isRecord(query)) throw new Error("Invalid API request parameters.");
  const clean = {};
  const addId = () => {
    const id = validateBrawlhallaId(query.brawlhalla_id);
    clean.brawlhalla_id = id;
  };

  if (endpoint === "player/stats") {
    addId();
    const mode = query.mode ?? "all";
    if (!PLAYER_MODES.has(mode)) throw new Error("Unsupported player statistics mode.");
    clean.mode = mode;
  } else if (endpoint === "player/teams" || endpoint === "player/guild") {
    addId();
  } else if (endpoint === "leaderboard/ranked") {
    const gameMode = query.game_mode;
    const region = query.region;
    if (!GAME_MODES.has(gameMode)) throw new Error("Choose 1v1, 2v2 or 3v3 for the leaderboard.");
    if (!REGIONS.has(region)) throw new Error("Choose a supported leaderboard region.");
    clean.game_mode = gameMode;
    clean.region = region;
    const page = Number(query.page ?? 1);
    const maxResults = Number(query.max_results ?? 50);
    if (!Number.isInteger(page) || page < 1 || page > 1000) throw new Error("Leaderboard page must be between 1 and 1000.");
    if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > 50) throw new Error("Leaderboard page size must be between 1 and 50.");
    clean.page = String(page);
    clean.max_results = String(maxResults);
    const orderBy = query.order_by ?? "rating";
    if (!ORDER_BY.has(orderBy)) throw new Error("Unsupported leaderboard sort order.");
    clean.order_by = orderBy;
    const search = safeText(query.search, 80);
    if (search) clean.search = search;
  } else if (endpoint === "search") {
    const rawName = typeof query.player_name === "string" ? query.player_name : "";
    if (!rawName.trim() || rawName.length > 32) throw new Error("Enter a player name of at most 32 characters to search for.");
    clean.player_name = safeText(rawName, 32);
  } else if (endpoint === "static/legends") {
    const page = Number(query.page ?? 1);
    const maxResults = Number(query.max_results ?? 100);
    if (!Number.isInteger(page) || page < 1 || page > 20) throw new Error("Legend catalog page is outside the allowed range.");
    if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > 100) throw new Error("Legend catalog page size must be between 1 and 100.");
    clean.page = String(page);
    clean.max_results = String(maxResults);
    if (query.filter_by_id !== undefined && query.filter_by_id !== "") {
      const id = Number(query.filter_by_id);
      if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid Legend ID.");
      clean.filter_by_id = String(id);
    }
    if (query.filter_by_name !== undefined && query.filter_by_name !== "") {
      const name = safeText(query.filter_by_name, 64);
      if (!name) throw new Error("Invalid Legend name filter.");
      clean.filter_by_name = name;
    }
    if (clean.filter_by_id && clean.filter_by_name) throw new Error("Use only one Legend filter at a time.");
  }
  return clean;
}

function makeCacheKey(endpoint, query) {
  return `${endpoint}?${Object.keys(query).sort().map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`).join("&")}`;
}

export function createBrawlhallaApiClient({ fetchImpl = globalThis.fetch, invoke = null, now = () => Date.now(), maxRequests = APP_REQUEST_GUARD.requests, windowMs = APP_REQUEST_GUARD.windowMs } = {}) {
  const cache = new Map();
  const requestTimes = [];
  const nativeInvoke = invoke ?? (() => {
    try { return globalThis.window?.__TAURI__?.core?.invoke ?? null; } catch { return null; }
  })();

  async function request(endpoint, query = {}, { force = false } = {}) {
    const cleanQuery = validateApiRequest(endpoint, query);
    const key = makeCacheKey(endpoint, cleanQuery);
    const ttl = ENDPOINT_TTLS[endpoint];
    const cached = cache.get(key);
    const currentTime = now();
    if (!force && cached && cached.expiresAt > currentTime) return structuredClone(cached.value);

    while (requestTimes.length && requestTimes[0] <= currentTime - windowMs) requestTimes.shift();
    if (requestTimes.length >= maxRequests) {
      const retryIn = Math.max(1, Math.ceil((requestTimes[0] + windowMs - currentTime) / 1000));
      throw new Error(`Forge's local API safety limit has been reached. Try again in about ${retryIn} seconds.`);
    }
    requestTimes.push(currentTime);

    let payload;
    let responseStatus = 200;
    const invokeFn = typeof nativeInvoke === "function" ? nativeInvoke : nativeInvoke;
    if (typeof invokeFn === "function") {
      payload = await invokeFn("brawlhalla_api_request", { endpoint, query: cleanQuery });
    } else {
      if (typeof fetchImpl !== "function") throw new Error("No supported Brawlhalla API transport is available.");
      const params = new URLSearchParams(cleanQuery);
      const url = `/api/brawlhalla/${endpoint}?${params.toString()}`;
      const response = await fetchImpl(url, { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" });
      responseStatus = response.status;
      let text;
      try { text = await response.text(); } catch { throw new Error("The Brawlhalla API proxy returned an unreadable response."); }
      try { payload = text ? JSON.parse(text) : {}; }
      catch { throw new Error(`The Brawlhalla API proxy returned invalid JSON (HTTP ${responseStatus}).`); }
      if (!response.ok) {
        const upstreamMessage = safeText(payload?.error ?? payload?.message ?? payload?.detail, 180);
        const retry = response.headers?.get?.("Retry-After");
        if (response.status === 429) throw new Error(`Brawlhalla API rate limit reached${retry ? `; retry after ${retry} seconds` : "; try again later"}.`);
        throw new Error(upstreamMessage || `Brawlhalla API request failed (HTTP ${responseStatus}).`);
      }
    }

    if (!isRecord(payload) && !Array.isArray(payload)) throw new Error("The Brawlhalla API response had an unexpected structure.");
    cache.set(key, { value: structuredClone(payload), expiresAt: currentTime + ttl });
    return structuredClone(payload);
  }

  return Object.freeze({ request, clearCache: () => cache.clear(), getRecentRequestCount: () => requestTimes.length });
}

function sanitizeLegendStats(value) {
  if (!isRecord(value)) return null;
  const result = {};
  for (const key of ["legend_id", "games", "wins", "damage_dealt", "damage_taken", "kos", "falls", "suicides", "team_kos", "match_time", "xp", "level", "xp_percentage", "rating", "peak_rating"]) {
    const n = safeOptionalNumber(value[key]);
    if (n !== null) result[key] = n;
  }
  const tier = safeText(value.tier, 32);
  if (tier) result.tier = tier;
  return result.legend_id ? result : null;
}

export function sanitizePlayerStats(value) {
  if (!isRecord(value)) throw new Error("Player statistics response is not an object.");
  const id = safeId(value.brawlhalla_id);
  if (!id) throw new Error("Player statistics did not include a valid Brawlhalla ID.");
  const result = { brawlhalla_id: id };
  const name = safeText(value.name, 64);
  if (name) result.name = name;
  for (const key of ["games", "wins", "xp", "level", "xp_percentage", "rating", "peak_rating", "global_rank"]) {
    const n = safeOptionalNumber(value[key]);
    if (n !== null) result[key] = n;
  }
  for (const key of ["tier", "region"]) {
    const text = safeText(value[key], 32);
    if (text) result[key] = text;
  }
  if (Array.isArray(value.region_ranks)) {
    result.region_ranks = value.region_ranks.slice(0, 16).filter(isRecord).map((entry) => ({
      region: safeText(entry.region, 16), rank: safeOptionalNumber(entry.rank)
    })).filter((entry) => entry.region && entry.rank !== null);
  }
  if (Array.isArray(value.legends)) {
    result.legends = value.legends.slice(0, 100).map(sanitizeLegendStats).filter(Boolean);
  }
  return result;
}

export function sanitizeTeams(value) {
  if (!isRecord(value)) return [];
  const records = Array.isArray(value) ? value : (Array.isArray(value.teams?.ranked_2v2) ? value.teams.ranked_2v2 : []);
  return records.slice(0, 100).filter(isRecord).map((team) => {
    const record = {};
    const partnerName = safeText(team.username_two ?? team.partner_name, 64);
    const partnerId = safeId(team.brawlhalla_id_two ?? team.partner_id);
    if (partnerName) record.partner_name = partnerName;
    if (partnerId) record.partner_id = partnerId;
    for (const key of ["rating", "peak_rating", "wins", "games", "global_rank"]) {
      const n = safeOptionalNumber(team[key]);
      if (n !== null) record[key] = n;
    }
    for (const key of ["tier", "region"]) {
      const text = safeText(team[key], 32);
      if (text) record[key] = text;
    }
    return record;
  }).filter((record) => Object.keys(record).length > 0);
}

export function sanitizeGuild(value) {
  if (!isRecord(value) || !isRecord(value.guild)) return null;
  const guild = value.guild;
  const result = {};
  const id = safeOptionalNumber(guild.guild_id, 1);
  if (id !== null) result.guild_id = id;
  const name = safeText(guild.guild_name ?? guild.name, 80);
  if (name) result.name = name;
  for (const key of ["personal_xp", "personal_xp_this_week", "personal_points", "join_date"]) {
    const n = safeOptionalNumber(guild[key]);
    if (n !== null) result[key] = n;
  }
  const rank = safeText(guild.rank, 32);
  if (rank) result.rank = rank;
  return Object.keys(result).length ? result : null;
}

export function sanitizeLegendCatalog(value) {
  if (!isRecord(value) || !Array.isArray(value.legends)) throw new Error("Legend catalog response is not in the expected format.");
  const legends = value.legends.slice(0, 100).filter(isRecord).map((legend) => {
    const id = safeOptionalNumber(legend.legend_id, 1);
    const name = safeText(legend.bio_name ?? legend.name, 64);
    if (id === null || !name) return null;
    const record = { legend_id: id, name };
    const aka = safeText(legend.bio_aka ?? legend.also_known_as, 100);
    if (aka) record.also_known_as = aka;
    for (const key of ["strength", "dexterity", "defense", "speed"]) {
      const n = safeOptionalNumber(legend[key], 1);
      if (n !== null) record[key] = Math.min(10, n);
    }
    return record;
  }).filter(Boolean);
  return { legends, total_pages: Math.max(1, Math.min(20, Math.floor(value.total_pages || 1))) };
}

export function sanitizePlayerSearch(value) {
  const records = Array.isArray(value) ? value : (Array.isArray(value?.results) ? value.results : null);
  if (!records) throw new Error("Player search response is not in the expected format.");
  return records.slice(0, MAX_SEARCH_RESULTS).filter(isRecord).map((entry) => {
    const id = safeId(entry.brawlhalla_id ?? entry.id);
    const name = safeText(entry.name ?? entry.username, 64);
    if (!id || !name) return null;
    const record = { brawlhalla_id: id, name };
    const region = safeText(entry.region, 16);
    if (region) record.region = region;
    const tier = safeText(entry.tier, 32);
    if (tier) record.tier = tier;
    const rating = safeOptionalNumber(entry.rating);
    if (rating !== null) record.rating = rating;
    return record;
  }).filter(Boolean);
}

export function sanitizeRankings(value) {
  if (!isRecord(value) || !Array.isArray(value.rankings)) throw new Error("Leaderboard response is not in the expected format.");
  const rankings = value.rankings.slice(0, 50).filter(isRecord).map((entry) => {
    const players = Array.isArray(entry.players) ? entry.players.slice(0, 3).filter(isRecord).map((player) => ({
      id: safeId(player.id), username: safeText(player.username, 64)
    })).filter((player) => player.id || player.username) : [];
    const item = { players };
    for (const key of ["best_rating", "rank", "rating", "wins", "losses", "wl_ratio"]) {
      const n = safeOptionalNumber(entry[key]);
      if (n !== null) item[key] = n;
    }
    for (const key of ["region", "tier"]) {
      const text = safeText(entry[key], 32);
      if (text) item[key] = text;
    }
    return item;
  });
  return { rankings, total_pages: Math.max(1, Math.min(1000, Math.floor(value.total_pages || 1))) };
}

export function loadCompetitiveState(storage) {
  const fallback = { version: 1, activeProfileId: null, profiles: [], snapshots: [], legends: [], legendsUpdatedAt: null };
  if (!storage) return fallback;
  try {
    const parsed = JSON.parse(storage.getItem(COMPETITIVE_STORAGE_KEY) || "null");
    if (!isRecord(parsed) || parsed.version !== 1) return fallback;
    const profiles = Array.isArray(parsed.profiles) ? parsed.profiles.slice(0, MAX_PROFILES).filter(isRecord).map((profile) => {
      const id = safeId(profile.brawlhallaId);
      if (!id) return null;
      return {
        brawlhallaId: id,
        name: safeText(profile.name, 64) || `Player ${id}`,
        syncedAt: safeText(profile.syncedAt, 40) || null,
        all: isRecord(profile.all) ? sanitizePlayerStats(profile.all) : null,
        ranked1v1: isRecord(profile.ranked1v1) ? sanitizePlayerStats(profile.ranked1v1) : null,
        ranked3v3: isRecord(profile.ranked3v3) ? sanitizePlayerStats(profile.ranked3v3) : null,
        teams: Array.isArray(profile.teams) ? sanitizeTeams({ teams: { ranked_2v2: profile.teams } }) : [],
        guild: profile.guild ? sanitizeGuild({ guild: profile.guild }) : null
      };
    }).filter(Boolean) : [];
    const snapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots.slice(-MAX_SNAPSHOTS).filter(isRecord).map((item) => {
      const id = safeId(item.brawlhallaId);
      if (!id || !safeText(item.capturedAt, 40)) return null;
      const result = { brawlhallaId: id, capturedAt: safeText(item.capturedAt, 40), queue: item.queue === "2v2" ? "2v2" : item.queue === "3v3" ? "3v3" : "1v1" };
      for (const key of ["rating", "peakRating", "wins", "games", "rank"]) {
        const n = safeOptionalNumber(item[key]);
        if (n !== null) result[key] = n;
      }
      const tier = safeText(item.tier, 32);
      const region = safeText(item.region, 16);
      if (tier) result.tier = tier;
      if (region) result.region = region;
      const partnerName = safeText(item.partnerName, 64);
      const partnerId = safeId(item.partnerId);
      if (partnerName) result.partnerName = partnerName;
      if (partnerId) result.partnerId = partnerId;
      return result;
    }).filter(Boolean) : [];
    const legends = Array.isArray(parsed.legends) ? parsed.legends.slice(0, 100).filter(isRecord).map((legend) => {
      const id = safeOptionalNumber(legend.legend_id, 1);
      const name = safeText(legend.name, 64);
      if (id === null || !name) return null;
      const entry = { legend_id: id, name };
      const aka = safeText(legend.also_known_as, 100);
      if (aka) entry.also_known_as = aka;
      for (const key of ["strength", "dexterity", "defense", "speed"]) {
        const n = safeOptionalNumber(legend[key], 1);
        if (n !== null) entry[key] = Math.min(10, n);
      }
      return entry;
    }).filter(Boolean) : [];
    const activeProfileId = safeId(parsed.activeProfileId);
    return {
      version: 1,
      activeProfileId: profiles.some((profile) => profile.brawlhallaId === activeProfileId) ? activeProfileId : profiles[0]?.brawlhallaId ?? null,
      profiles,
      snapshots,
      legends,
      legendsUpdatedAt: safeText(parsed.legendsUpdatedAt, 40) || null
    };
  } catch {
    return fallback;
  }
}

export function saveCompetitiveState(storage, state) {
  if (!storage) return false;
  try {
    const safe = loadCompetitiveState({ getItem: () => JSON.stringify(state) });
    storage.setItem(COMPETITIVE_STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

export function buildCompetitiveProfile(bundle, capturedAt = new Date().toISOString()) {
  const all = sanitizePlayerStats(bundle.all);
  const ranked1v1 = bundle.ranked1v1 ? sanitizePlayerStats(bundle.ranked1v1) : null;
  const ranked3v3 = bundle.ranked3v3 ? sanitizePlayerStats(bundle.ranked3v3) : null;
  if (all.brawlhalla_id !== (ranked1v1?.brawlhalla_id ?? all.brawlhalla_id) || all.brawlhalla_id !== (ranked3v3?.brawlhalla_id ?? all.brawlhalla_id)) throw new Error("The player IDs in the API responses do not match.");
  const teams = bundle.teams ? sanitizeTeams(bundle.teams) : [];
  const guild = bundle.guild ? sanitizeGuild(bundle.guild) : null;
  const id = all.brawlhalla_id;
  const name = all.name || ranked1v1?.name || ranked3v3?.name || `Player ${id}`;
  const profile = { brawlhallaId: id, name, syncedAt: capturedAt, all, ranked1v1, ranked3v3, teams, guild };
  const snapshots = [];
  if (ranked1v1 && finite(ranked1v1.rating)) snapshots.push({
    brawlhallaId: id, capturedAt, queue: "1v1", rating: ranked1v1.rating,
    peakRating: ranked1v1.peak_rating ?? null, wins: ranked1v1.wins ?? null,
    games: ranked1v1.games ?? null, tier: ranked1v1.tier ?? "", region: ranked1v1.region ?? ""
  });
  if (ranked3v3 && finite(ranked3v3.rating)) snapshots.push({
    brawlhallaId: id, capturedAt, queue: "3v3", rating: ranked3v3.rating,
    peakRating: ranked3v3.peak_rating ?? null, wins: ranked3v3.wins ?? null,
    games: ranked3v3.games ?? null, tier: ranked3v3.tier ?? "", region: ranked3v3.region ?? ""
  });
  for (const team of teams) if (finite(team.rating)) snapshots.push({
    brawlhallaId: id, capturedAt, queue: "2v2", rating: team.rating,
    peakRating: team.peak_rating ?? null, wins: team.wins ?? null, games: team.games ?? null,
    tier: team.tier ?? "", region: team.region ?? "", partnerName: team.partner_name ?? "", partnerId: team.partner_id ?? ""
  });
  return { profile, snapshots };
}

export function upsertCompetitiveProfile(state, built) {
  const profiles = Array.isArray(state.profiles) ? [...state.profiles] : [];
  const index = profiles.findIndex((item) => item.brawlhallaId === built.profile.brawlhallaId);
  if (index >= 0) profiles[index] = built.profile;
  else profiles.unshift(built.profile);
  const boundedProfiles = profiles.slice(0, MAX_PROFILES);
  const droppedIds = new Set(profiles.slice(MAX_PROFILES).map((item) => item.brawlhallaId));
  const retained = [...(state.snapshots ?? []).filter((item) => !droppedIds.has(item.brawlhallaId)), ...(built.snapshots ?? [])]
    .sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)))
    .slice(-MAX_SNAPSHOTS);
  return { ...state, version: 1, activeProfileId: built.profile.brawlhallaId, profiles: boundedProfiles, snapshots: retained };
}

export function getActiveCompetitiveProfile(state) {
  return state.profiles?.find((profile) => profile.brawlhallaId === state.activeProfileId) ?? state.profiles?.[0] ?? null;
}

export function getProfileSnapshots(state, brawlhallaId, queue = "1v1") {
  const id = safeId(brawlhallaId);
  return (state.snapshots ?? []).filter((item) => item.brawlhallaId === id && item.queue === queue).sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)));
}

export function getObservedSnapshotDelta(snapshots) {
  if (!Array.isArray(snapshots) || snapshots.length < 2) return null;
  const previous = snapshots[snapshots.length - 2];
  const current = snapshots[snapshots.length - 1];
  return {
    rating: finite(previous.rating) && finite(current.rating) ? current.rating - previous.rating : null,
    wins: finite(previous.wins) && finite(current.wins) ? current.wins - previous.wins : null,
    games: finite(previous.games) && finite(current.games) ? current.games - previous.games : null,
    previousAt: previous.capturedAt,
    currentAt: current.capturedAt,
    note: "Observed API snapshot difference only. Season resets, corrections and API refresh timing can affect totals; this is not a match-by-match history."
  };
}

export async function fetchPlayerBundle(client, brawlhallaId, { force = false } = {}) {
  const id = validateBrawlhallaId(brawlhallaId);
  const endpoints = [
    ["all", "player/stats", { brawlhalla_id: id, mode: "all" }],
    ["ranked1v1", "player/stats", { brawlhalla_id: id, mode: "ranked_1v1" }],
    ["ranked3v3", "player/stats", { brawlhalla_id: id, mode: "ranked_3v3" }],
    ["teams", "player/teams", { brawlhalla_id: id }],
    ["guild", "player/guild", { brawlhalla_id: id }]
  ];
  const settled = await Promise.all(endpoints.map(async ([key, endpoint, query]) => {
    try { return { key, value: await client.request(endpoint, query, { force }) }; }
    catch (error) { return { key, error: error instanceof Error ? error.message : "Request failed." }; }
  }));
  const result = { warnings: [] };
  for (const entry of settled) {
    if (entry.error) result.warnings.push(`${entry.key}: ${entry.error}`);
    else result[entry.key] = entry.value;
  }
  if (!result.all) throw new Error(`Could not retrieve the player's basic statistics. ${result.warnings.join(" ")}`.trim());
  return { all: result.all, ranked1v1: result.ranked1v1 ?? null, ranked3v3: result.ranked3v3 ?? null, teams: result.teams ?? null, guild: result.guild ?? null, warnings: result.warnings };
}

export async function fetchAllLegends(client, { force = false } = {}) {
  const first = await client.request("static/legends", { page: 1, max_results: 100 }, { force });
  const initial = sanitizeLegendCatalog(first);
  const records = [...initial.legends];
  for (let page = 2; page <= initial.total_pages && page <= 10; page++) {
    const next = await client.request("static/legends", { page, max_results: 100 }, { force });
    records.push(...sanitizeLegendCatalog(next).legends);
  }
  const unique = [...new Map(records.map((legend) => [legend.legend_id, legend])).values()];
  return unique.sort((a, b) => a.name.localeCompare(b.name));
}

export async function searchPlayers(client, playerName, { force = false } = {}) {
  const payload = await client.request("search", { player_name: String(playerName ?? "").trim() }, { force });
  return sanitizePlayerSearch(payload);
}

export async function fetchRankings(client, { gameMode, region = "ALL", page = 1, maxResults = 50, search = "", orderBy = "rating" }, { force = false } = {}) {
  const payload = await client.request("leaderboard/ranked", {
    game_mode: gameMode,
    region,
    page,
    max_results: maxResults,
    search,
    order_by: orderBy
  }, { force });
  return sanitizeRankings(payload);
}

/**
 * Build the upstream Brawlhalla API URL. The API key is attached here —
 * server-side only — and must never appear in errors, logs or payloads.
 */
export function buildUpstreamUrl(endpoint, query, apiKey) {
  const cleanQuery = validateApiRequest(endpoint, query);
  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  if (endpointRequiresKey(endpoint) && !key) {
    throw new Error("This Brawlhalla API endpoint needs a key. Set FORGE_BRAWLHALLA_API_KEY when starting the Forge server (ranked leaderboards and the legend catalog work without one).");
  }
  const target = new URL(`${BRAWLHALLA_API_BASE}/${endpoint}`);
  for (const [key2, value] of Object.entries(cleanQuery)) target.searchParams.set(key2, value);
  if (key) target.searchParams.set("api_key", key);
  return target;
}

export function filterApiPayload(endpoint, payload) {
  if (endpoint === "player/stats") return sanitizePlayerStats(payload);
  if (endpoint === "player/teams") {
    const id = isRecord(payload) ? safeId(payload.brawlhalla_id) : null;
    return { brawlhalla_id: id, teams: { ranked_2v2: sanitizeTeams(payload) } };
  }
  if (endpoint === "player/guild") {
    const id = isRecord(payload) ? safeId(payload.brawlhalla_id) : null;
    return { brawlhalla_id: id, guild: sanitizeGuild(payload) };
  }
  if (endpoint === "leaderboard/ranked") return sanitizeRankings(payload);
  if (endpoint === "search") return sanitizePlayerSearch(payload);
  if (endpoint === "static/legends") return sanitizeLegendCatalog(payload);
  throw new Error("This Brawlhalla API endpoint is not enabled in Forge.");
}
