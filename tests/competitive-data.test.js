import test from "node:test";
import assert from "node:assert/strict";
import {
  APP_REQUEST_GUARD, BRAWLHALLA_API_BASE, buildCompetitiveProfile, createBrawlhallaApiClient,
  buildUpstreamUrl, endpointRequiresKey, fetchAllLegends, fetchPlayerBundle, fetchRankings, filterApiPayload, getActiveCompetitiveProfile,
  getObservedSnapshotDelta, getProfileSnapshots, loadCompetitiveState, saveCompetitiveState,
  sanitizeLegendCatalog, sanitizePlayerStats, sanitizeRankings, sanitizeTeams, sanitizeGuild,
  searchPlayers, upsertCompetitiveProfile, validateApiRequest, validateBrawlhallaId
} from "../src/competitive-data.js";

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem() { return value; },
    setItem(_key, next) { value = next; },
    raw() { return value; }
  };
}

const playerAll = {
  brawlhalla_id: 1234567, name: "Sample Player", games: 120, wins: 70, xp: 90000, level: 40,
  xp_percentage: 0.35, damage_dealt: 1000,
  legends: [{ legend_id: 3, games: 80, wins: 50, damage_dealt: 700, damage_taken: 650, kos: 80, falls: 76, suicides: 1, team_kos: 0, match_time: 3000, xp: 5000, level: 18, rating: 1550, peak_rating: 1600, tier: "Gold", damage_weapon_one: 500, damage_weapon_two: 200, ko_weapon_one: 10, time_held_weapon_one: 300 }],
  weapon_one: "should not persist", weapon_two: "should not persist", damage_weapon_one: 5000
};
const playerRanked = {
  brawlhalla_id: 1234567, name: "Sample Player", games: 40, wins: 23, rating: 1610,
  peak_rating: 1675, tier: "Gold 5", region: "ME", global_rank: 5000,
  legends: [{ legend_id: 3, games: 40, wins: 23, rating: 1610, peak_rating: 1675, tier: "Gold 5", damage_weapon_one: 1 }]
};

test("Brawlhalla ID and official endpoint request validation are strict", () => {
  assert.equal(validateBrawlhallaId("1234567"), "1234567");
  assert.throws(() => validateBrawlhallaId("abc123"), /numeric Brawlhalla ID/);
  assert.throws(() => validateBrawlhallaId("0"), /numeric Brawlhalla ID/);
  assert.throws(() => validateApiRequest("player/stats", { brawlhalla_id: "123", mode: "deprecated" }), /statistics mode/);
  assert.throws(() => validateApiRequest("unknown/endpoint", {}), /not enabled/);
  assert.deepEqual(validateApiRequest("leaderboard/ranked", { game_mode: "2v2", region: "ME", page: 2, max_results: 50, order_by: "rating", search: "Player" }), {
    game_mode: "2v2", region: "ME", page: "2", max_results: "50", order_by: "rating", search: "Player"
  });
  assert.throws(() => validateApiRequest("leaderboard/ranked", { game_mode: "2v2", region: "MOON" }), /supported leaderboard region/);
  // The upstream region contract is live-verified (2026-11-24): JPN is the
  // valid code; the old "JPS" typo was rejected with HTTP 400 upstream.
  assert.deepEqual(validateApiRequest("leaderboard/ranked", { game_mode: "1v1", region: "JPN", page: 1 }).region, "JPN");
  assert.throws(() => validateApiRequest("leaderboard/ranked", { game_mode: "1v1", region: "JPS", page: 1 }), /supported leaderboard region/);
  assert.equal(BRAWLHALLA_API_BASE, "https://api.brawlhalla.com/v1");
  assert.equal(APP_REQUEST_GUARD.requests, 80);
});

test("player stats sanitization keeps account and general Legend data only", () => {
  const clean = sanitizePlayerStats(playerAll);
  assert.equal(clean.brawlhalla_id, "1234567");
  assert.equal(clean.games, 120);
  assert.equal(clean.legends[0].legend_id, 3);
  assert.equal(clean.legends[0].damage_dealt, 700);
  const serialized = JSON.stringify(clean).toLowerCase();
  for (const blocked of ["weapon_one", "weapon_two", "damage_weapon", "ko_weapon", "time_held_weapon"]) {
    assert.equal(serialized.includes(blocked), false, `unexpected field ${blocked}`);
  }
});

test("API payload filter is safe and idempotent for player, team and guild records", () => {
  const stats = filterApiPayload("player/stats", playerAll);
  assert.equal(stats.name, "Sample Player");
  assert.equal("weapon_one" in stats, false);
  const teams = filterApiPayload("player/teams", { brawlhalla_id: 1234567, teams: { ranked_2v2: [{ brawlhalla_id_two: 7654321, username_two: "Partner", rating: 1500, peak_rating: 1600, wins: 12, games: 20, region: "ME", damage_weapon_one: 20 }] } });
  assert.deepEqual(sanitizeTeams(teams), [{ partner_name: "Partner", partner_id: "7654321", rating: 1500, peak_rating: 1600, wins: 12, games: 20, region: "ME" }]);
  const guild = filterApiPayload("player/guild", { brawlhalla_id: 1234567, guild: { guild_id: 4, guild_name: "Study Group", personal_xp: 200, personal_xp_this_week: 20, personal_points: 9, join_date: 1700000000, rank: "Member", discord_invite_code: "not-retained" } });
  assert.equal(sanitizeGuild(guild).name, "Study Group");
  assert.equal(JSON.stringify(guild).includes("discord_invite_code"), false);
});

test("Legend static catalog returns general identity and four attributes without other fields", () => {
  const clean = sanitizeLegendCatalog({ total_pages: 2, legends: [{ legend_id: 3, bio_name: "Bödvar", bio_aka: "The Bear", strength: 6, dexterity: 5, defense: 6, speed: 5, bio_text: "long biography", weapon_one: "not-retained", weapon_two: "not-retained" }] });
  assert.deepEqual(clean.legends[0], { legend_id: 3, name: "Bödvar", also_known_as: "The Bear", strength: 6, dexterity: 5, defense: 6, speed: 5 });
  assert.equal(JSON.stringify(clean).includes("weapon"), false);
  const secondPass = sanitizeLegendCatalog(clean);
  assert.equal(secondPass.legends[0].name, "Bödvar");
});

test("leaderboard sanitizer handles null values and limits displayed player fields", () => {
  const clean = sanitizeRankings({ total_pages: 4, rankings: [{ players: [{ id: 123, username: "Alpha", secret: "discard" }], rank: 1, rating: null, best_rating: 2000, wins: 100, losses: 20, wl_ratio: 5, region: "ME", tier: "Diamond", notes: "discard" }] });
  assert.equal(clean.rankings[0].players[0].username, "Alpha");
  assert.equal(clean.rankings[0].rating, undefined);
  assert.equal(clean.rankings[0].rank, 1);
  assert.equal(clean.rankings[0].wl_ratio, 5);
  assert.equal(JSON.stringify(clean).includes("secret"), false);
});

test("API client caches responses and respects endpoint-specific validation", async () => {
  let calls = 0;
  let now = 1000;
  const fetchImpl = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ rankings: [], total_pages: 1 }) });
  const trackedFetch = async (...args) => { calls++; return fetchImpl(...args); };
  const client = createBrawlhallaApiClient({ fetchImpl: trackedFetch, now: () => now });
  await client.request("leaderboard/ranked", { game_mode: "1v1", region: "ALL" });
  await client.request("leaderboard/ranked", { game_mode: "1v1", region: "ALL" });
  assert.equal(calls, 1);
  now += 2 * 60 * 1000;
  await client.request("leaderboard/ranked", { game_mode: "1v1", region: "ALL" });
  assert.equal(calls, 2);
});

test("API client has a conservative local request guard", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ rankings: [], total_pages: 1 }) });
  const client = createBrawlhallaApiClient({ fetchImpl, maxRequests: 1, windowMs: 300000, now: () => 1000 });
  await client.request("leaderboard/ranked", { game_mode: "1v1", region: "ALL" });
  await assert.rejects(client.request("leaderboard/ranked", { game_mode: "2v2", region: "ALL" }), /local API safety limit/);
});

test("profile bundle collects all, ranked, team and guild data while allowing optional sections to fail", async () => {
  const calls = [];
  const client = { async request(endpoint, query) {
    calls.push([endpoint, query.mode || ""]);
    if (endpoint === "player/stats" && query.mode === "all") return playerAll;
    if (endpoint === "player/stats" && query.mode === "ranked_1v1") return playerRanked;
    if (endpoint === "player/stats" && query.mode === "ranked_3v3") return { ...playerRanked, rating: 1490, peak_rating: 1530 };
    if (endpoint === "player/teams") return { brawlhalla_id: 1234567, teams: { ranked_2v2: [] } };
    throw new Error("No current guild.");
  } };
  const bundle = await fetchPlayerBundle(client, "1234567");
  assert.equal(bundle.all.name, "Sample Player");
  assert.equal(bundle.ranked1v1.rating, 1610);
  assert.equal(bundle.ranked3v3.rating, 1490);
  assert.ok(bundle.teams);
  assert.equal(bundle.guild, null);
  assert.equal(bundle.warnings.length, 1);
  assert.equal(calls.length, 5);
  assert.ok(calls.some((call) => call[1] === "ranked_3v3"));
});

test("profile snapshots are local, bounded and explicitly labelled as observations", () => {
  const built = buildCompetitiveProfile({ all: playerAll, ranked1v1: playerRanked, teams: { teams: { ranked_2v2: [{ brawlhalla_id_two: 7654321, username_two: "Partner", rating: 1400, peak_rating: 1450, wins: 8, games: 16, region: "ME" }] } }, guild: { brawlhalla_id: 1234567, guild: { guild_id: 2, guild_name: "Group", personal_xp: 90, rank: "Member" } } }, "2026-11-04T12:00:00.000Z");
  assert.equal(built.profile.brawlhallaId, "1234567");
  assert.equal(built.snapshots.length, 2);
  assert.equal(built.snapshots.find((item) => item.queue === "2v2")?.partnerId, "7654321");
  const state1 = upsertCompetitiveProfile({ version: 1, profiles: [], snapshots: [], activeProfileId: null }, built);
  const state2 = upsertCompetitiveProfile(state1, { ...built, snapshots: [{ ...built.snapshots[0], rating: 1620, capturedAt: "2026-11-05T12:00:00.000Z" }] });
  const snapshots = getProfileSnapshots(state2, "1234567", "1v1");
  const delta = getObservedSnapshotDelta(snapshots);
  assert.equal(delta.rating, 10);
  assert.match(delta.note, /not a match-by-match history/i);
  assert.equal(getActiveCompetitiveProfile(state2).name, "Sample Player");
});

test("3v3 ranked data is stored and snapshotted separately from 1v1 and team 2v2", () => {
  const ranked3v3 = { ...playerRanked, rating: 1420, peak_rating: 1490, tier: "Gold 2" };
  const built = buildCompetitiveProfile({ all: playerAll, ranked1v1: playerRanked, ranked3v3 }, "2026-11-04T12:00:00.000Z");
  assert.equal(built.profile.ranked3v3.rating, 1420);
  const state = upsertCompetitiveProfile({ version: 1, activeProfileId: null, profiles: [], snapshots: [], legends: [] }, built);
  assert.equal(getProfileSnapshots(state, "1234567", "1v1")[0].rating, 1610);
  assert.equal(getProfileSnapshots(state, "1234567", "3v3")[0].rating, 1420);
  assert.equal(getProfileSnapshots(state, "1234567", "2v2").length, 0);
});

test("competitive state storage round-trips only whitelisted profile and Legend fields", () => {
  const built = buildCompetitiveProfile({ all: playerAll, ranked1v1: playerRanked, ranked3v3: { ...playerRanked, rating: 1420, peak_rating: 1490 } }, "2026-11-04T12:00:00.000Z");
  const state = upsertCompetitiveProfile({ version: 1, activeProfileId: null, profiles: [], snapshots: [], legends: [] }, built);
  state.legends = sanitizeLegendCatalog({ legends: [{ legend_id: 3, bio_name: "Bödvar", strength: 6, dexterity: 5, defense: 6, speed: 5, weapon_one: "discard" }] }).legends;
  const storage = memoryStorage();
  assert.equal(saveCompetitiveState(storage, state), true);
  const loaded = loadCompetitiveState(storage);
  assert.equal(getActiveCompetitiveProfile(loaded).all.legends[0].legend_id, 3);
  assert.equal(getActiveCompetitiveProfile(loaded).ranked3v3.rating, 1420);
  assert.equal(getProfileSnapshots(loaded, "1234567", "3v3")[0].rating, 1420);
  assert.equal(loaded.legends[0].name, "Bödvar");
  const raw = storage.raw().toLowerCase();
  assert.equal(raw.includes("damage_weapon"), false);
  assert.equal(raw.includes("weapon_one"), false);
});

test("all Legend pages are merged without duplicates", async () => {
  const calls = [];
  const client = { async request(_endpoint, query) {
    calls.push(query.page);
    if (query.page === 1) return { total_pages: 2, legends: [{ legend_id: 1, bio_name: "Ada", strength: 5, dexterity: 5, defense: 5, speed: 5 }] };
    return { total_pages: 2, legends: [{ legend_id: 1, bio_name: "Ada", strength: 5, dexterity: 5, defense: 5, speed: 5 }, { legend_id: 2, bio_name: "Bryn", strength: 4, dexterity: 6, defense: 5, speed: 5 }] };
  } };
  const legends = await fetchAllLegends(client);
  assert.deepEqual(calls, [1, 2]);
  assert.deepEqual(legends.map((legend) => legend.name), ["Ada", "Bryn"]);
});

test("rankings request helper returns a sanitised leaderboard page", async () => {
  const client = { async request(endpoint, query) {
    assert.equal(endpoint, "leaderboard/ranked");
    assert.equal(query.game_mode, "2v2");
    assert.equal(query.region, "ME");
    return { total_pages: 1, rankings: [{ players: [{ id: 1, username: "A" }, { id: 2, username: "B" }], rank: 1, rating: 2000, best_rating: 2100, wins: 15, losses: 5, region: "ME", tier: "Diamond" }] };
  } };
  const result = await fetchRankings(client, { gameMode: "2v2", region: "ME" });
  assert.equal(result.rankings[0].players.length, 2);
  assert.equal(result.rankings[0].rating, 2000);
});

test("v7 player search endpoint is validated, sanitised and fail-closed", () => {
  assert.deepEqual(validateApiRequest("search", { player_name: "  G1izzy " }), { player_name: "G1izzy" });
  assert.throws(() => validateApiRequest("search", {}), /player name/i);
  assert.throws(() => validateApiRequest("search", { player_name: "x".repeat(33) }), /player name/i);
  const results = filterApiPayload("search", [
    { brawlhalla_id: 1234567, name: "G1izzy", region: "EU", tier: "Diamond", rating: 2100 },
    { name: "no-id" },
    { brawlhalla_id: 0, name: "zero" },
    "junk"
  ]);
  assert.deepEqual(results, [{ brawlhalla_id: "1234567", name: "G1izzy", region: "EU", tier: "Diamond", rating: 2100 }]);
  assert.throws(() => filterApiPayload("search", { unexpected: true }), /expected format/);
});

test("v7 searchPlayers helper sanitises through the client cache path", async () => {
  const client = { async request(endpoint, query) {
    assert.equal(endpoint, "search");
    assert.equal(query.player_name, "nerfed wukong");
    return [{ brawlhalla_id: 7654321, name: "nerfed wukong" }];
  } };
  const found = await searchPlayers(client, "  nerfed wukong ");
  assert.deepEqual(found, [{ brawlhalla_id: "7654321", name: "nerfed wukong" }]);
});

test("v7 upstream URL builder attaches the key server-side and never leaks it in errors", () => {
  const target = buildUpstreamUrl("player/stats", { brawlhalla_id: "123" }, "secret-key");
  assert.equal(target.origin + target.pathname, `${BRAWLHALLA_API_BASE}/player/stats`);
  assert.equal(target.searchParams.get("brawlhalla_id"), "123");
  assert.equal(target.searchParams.get("api_key"), "secret-key");
  assert.throws(() => buildUpstreamUrl("player/stats", { brawlhalla_id: "123" }, ""), /needs a key/);
  assert.throws(() => buildUpstreamUrl("unknown", {}, "k"), /not enabled/);
});

test("v12.4 keyless endpoints build upstream URLs without an api_key parameter (live-verified policy)", () => {
  // Ranked leaderboards + legend catalog are served keyless by the upstream
  // API (HTTP 200 live-verified 2026-11-24); they must never require a key.
  const board = buildUpstreamUrl("leaderboard/ranked", { game_mode: "1v1", region: "US-E", page: 1, max_results: 50, order_by: "rating" }, "");
  assert.equal(board.origin + board.pathname, `${BRAWLHALLA_API_BASE}/leaderboard/ranked`);
  assert.equal(board.searchParams.get("api_key"), null);
  const catalog = buildUpstreamUrl("static/legends", { page: 1, max_results: 100 }, null);
  assert.equal(catalog.searchParams.get("api_key"), null);
  // With a key configured the key is still attached server-side (harmless and
  // useful for higher rate limits).
  const keyed = buildUpstreamUrl("leaderboard/ranked", { game_mode: "1v1", region: "US-E", page: 1, max_results: 50, order_by: "rating" }, "secret-key");
  assert.equal(keyed.searchParams.get("api_key"), "secret-key");
});

test("v12.4 per-endpoint key policy separates keyless boards from keyed player data", () => {
  assert.equal(endpointRequiresKey("leaderboard/ranked"), false);
  assert.equal(endpointRequiresKey("static/legends"), false);
  assert.equal(endpointRequiresKey("player/stats"), true);
  assert.equal(endpointRequiresKey("search"), true);
  assert.equal(endpointRequiresKey("player/guild"), true);
});
