export const KNOWLEDGE_REVIEWED_ON = "2026-11-04";
export const KNOWLEDGE_VERSION = "Knowledge snapshot 2026-11-04";

const community = "Community-maintained wiki";
const official = "Official Brawlhalla source";
const wiki = (slug) => `https://brawlhalla.wiki.gg/wiki/${slug}`;

function record(id, category, title, summary, facts, sourceTitle, sourceUrl, options = {}) {
  return {
    id, category, title, summary, facts,
    sourceTitle, sourceUrl,
    sourceKind: options.sourceKind ?? community,
    checkedOn: KNOWLEDGE_REVIEWED_ON,
    reviewDays: options.reviewDays ?? 90,
    version: options.version ?? "General reference · recheck after major updates",
    relatedView: options.relatedView ?? "knowledge",
    relatedLabel: options.relatedLabel ?? "Back to knowledge base",
    tags: options.tags ?? [],
    status: options.status ?? "Curated summary",
    confidence: options.confidence ?? "Community reference"
  };
}

// Original short summaries only. This is not a mirrored copy of wiki articles.
// Story-only Legend entries deliberately omit combat loadouts and move descriptions.
export const KNOWLEDGE_ENTRIES = [
  record("game-overview", "Game basics & settings", "Brawlhalla at a glance",
    "A quick orientation to the main ways the game can be played.", [
      "The main menu groups play into Casual Matchmaking, Ranked, Custom Online, Brawl of the Week and Offline Play.",
      "Each area can expose different match formats and lobby options.",
      "Mode availability and menu layout can change; use the current game menu as the final reference."
    ], "Brawlhalla Wiki — Modes", wiki("Modes"), { reviewDays: 45, tags: ["menu", "game basics", "queues"] }),

  record("training-mode", "Practice & replay", "Training mode overview",
    "Understand where offline practice fits alongside the game's other ways to play.", [
      "Training is listed under Offline Play and can be used without joining an online match.",
      "It sits alongside Couch Party, Tournament, Tutorial and Challenges in the documented offline menu.",
      "Training options and menu labels should be checked in the installed game version."
    ], "Brawlhalla Wiki — Offline Play", wiki("Offline_Play"), { reviewDays: 60, relatedView: "pro", relatedLabel: "Open Training Studio", tags: ["offline", "practice", "training"] }),

  record("game-settings", "Game basics & settings", "Settings checklist",
    "A practical checklist for making the game comfortable and readable.", [
      "The settings reference documents sound, music, display mode and language options.",
      "Preferences include how player names are displayed and whether certain lobby or match information is shown.",
      "Settings vary by platform; confirm the choices available in the current client before changing them."
    ], "Brawlhalla Wiki — Settings", wiki("Settings"), { reviewDays: 60, relatedView: "settings", relatedLabel: "Open privacy & setup", tags: ["display", "audio", "preferences"] }),

  record("maps", "Modes & maps", "Maps and map sets",
    "Understand the map catalogue and the way stage size and mode availability are organized.", [
      "The wiki groups maps into small, standard and big sizes.",
      "Some stages are available only in particular game modes or map sets.",
      "Custom lobbies provide map-selection options that differ from ordinary matchmaking."
    ], "Brawlhalla Wiki — Maps", wiki("Maps"), { reviewDays: 45, relatedView: "scenario", relatedLabel: "Open Scenario Lab", tags: ["stages", "map pool", "arena"] }),

  record("ranked", "Ranked & competitive", "Ranked structure",
    "A reference for ranked formats, placements and season-based progression.", [
      "The wiki documents Ranked 1v1, 2v2 and 3v3 formats.",
      "Its ranked reference describes placement matches at the start of a season.",
      "Rating, season rules and map sets can change; treat this entry as a dated snapshot."
    ], "Brawlhalla Wiki — Ranked 1v1", wiki("Ranked_1v1"), { reviewDays: 7, version: "Season-sensitive · confirm current season in-game", relatedView: "progress", relatedLabel: "Open Progress", tags: ["elo", "rank", "season"] }),

  record("leveling", "Progression", "Account and character progression",
    "Track account levels and individual character experience as separate records.", [
      "The wiki describes both account XP and individual Legend XP.",
      "Level progression can unlock cosmetic rewards and titles.",
      "Forge does not read account data automatically; enter progress manually unless a supported import is added."
    ], "Brawlhalla Wiki — Leveling", wiki("Leveling"), { reviewDays: 90, relatedView: "progress", relatedLabel: "Open Progress", tags: ["xp", "levels", "rewards"] }),

  record("lore", "Legends & lore", "Lore and setting",
    "Explore the fictional setting and the stories that connect the game's characters.", [
      "The wiki describes lore as background for why characters are gathered in Valhalla.",
      "Its lore index connects character biographies, locations and organizations.",
      "Forge keeps this section focused on story and world-building rather than combat guides."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 120, relatedView: "knowledge", tags: ["story", "world", "fiction"] }),

  record("guilds", "Platforms & community", "Guilds and group play",
    "A reference for social organization and shared community activities.", [
      "The wiki documents Guilds as a way for players to assemble and organize.",
      "Guild features include member visibility, joining lobbies and shared group activities.",
      "Forge can organize personal practice notes, but it does not connect to or message a Guild."
    ], "Brawlhalla Wiki — Guilds", wiki("Guilds"), { reviewDays: 45, relatedView: "pro", relatedLabel: "Open Training Studio", tags: ["social", "friends", "team"] }),

  record("account-linking", "Platforms & community", "Account linking and cross-progression",
    "Understand account linking at a high level before changing account settings.", [
      "The wiki describes account linking as a way to connect Brawlhalla accounts across platforms.",
      "Its documented features include cross-progression and cross-inventory options.",
      "Linking requires a Ubisoft account; review the official account flow and platform terms before making changes."
    ], "Brawlhalla Wiki — Account Linking", wiki("Account_Linking"), { reviewDays: 90, relatedView: "settings", relatedLabel: "Open privacy & setup", tags: ["cross progression", "cross inventory", "ubisoft"] }),

  record("platform-history", "Platforms & community", "Platform availability",
    "A high-level guide to the supported device families and storefronts.", [
      "The official Brawlhalla site lists desktop, console and mobile availability.",
      "The listed desktop stores include Steam, Ubisoft Connect and Epic Games Store; console and mobile storefronts are listed separately.",
      "Availability, regional access and release timing can differ by platform; check the relevant store listing."
    ], "Official Brawlhalla — Play for Free", "https://www.brawlhalla.com/", { sourceKind: official, reviewDays: 60, confidence: "Official product page", relatedView: "settings", relatedLabel: "Open privacy & setup", tags: ["pc", "console", "mobile", "stores"] }),

  record("tournament-mode", "Modes & maps", "Offline Tournament mode",
    "A high-level overview of the offline tournament-style mode.", [
      "Tournament is documented as an Offline Play mode.",
      "The mode uses successive rounds, with the highest-placing participants advancing.",
      "Scoring and mode availability are specific to this offline format; use the in-game mode description for current details."
    ], "Brawlhalla Wiki — Tournament", wiki("Tournament"), { reviewDays: 90, relatedView: "pro", relatedLabel: "Open Training Studio", tags: ["offline", "tournament", "rounds"] }),

  record("tournament-titles", "Ranked & competitive", "Competitive milestones",
    "A non-combat reference for titles and milestones associated with competitive play.", [
      "The wiki documents titles and historical milestones associated with competitive events.",
      "Names and award criteria can vary by event, year and competition format.",
      "Forge does not infer tournament results; this entry is an encyclopedia note only."
    ], "Brawlhalla Wiki — Titles", wiki("Titles"), { reviewDays: 120, relatedView: "progress", relatedLabel: "Open Progress", tags: ["titles", "tournament", "rewards"] }),

  record("offline-play-areas", "Modes & maps", "Offline Play: five destinations",
    "A focused directory of the documented offline play options.", [
      "The wiki lists Couch Party, Training, Tournament, Tutorial and Challenges under Offline Play.",
      "These destinations serve different purposes: local multiplayer, practice, tournament-style play and guided learning.",
      "The installed game is the authoritative source for current menu availability."
    ], "Brawlhalla Wiki — Offline Play", wiki("Offline_Play"), { reviewDays: 60, relatedView: "pro", relatedLabel: "Open Training Studio", tags: ["offline", "couch party", "tutorial", "challenges"] }),

  record("custom-online", "Modes & maps", "Custom Online and lobby setup",
    "A guide to private and public lobbies for casual sessions and organized play.", [
      "Custom Online supports configurable lobbies and a browser for public rooms.",
      "Lobby information can include region, player count, selected mode and owner-provided description.",
      "Lobby settings determine who can join and which rule or map options are available."
    ], "Brawlhalla Wiki — Custom Online", wiki("Custom_Online"), { reviewDays: 45, relatedView: "pro", relatedLabel: "Open Training Studio", tags: ["lobby", "private match", "custom game"] }),

  record("map-catalog", "Modes & maps", "Map catalogue sampler",
    "A browsable sample of familiar regular stages and special map variants.", [
      "Regular map examples listed by the wiki include Brawlhaven, Twilight Grove, Blackguard Keep, Mammoth Fortress and The Great Hall.",
      "Other documented regular-stage names include The Fangwild, Plains of Passage, Tree Fort, Sun Drive City and World's End.",
      "The wiki separates regular maps from mode-specific, challenge, removed and test maps; availability is version-dependent."
    ], "Brawlhalla Wiki — Maps", wiki("Maps"), { reviewDays: 45, version: "Map names and availability can change", relatedView: "scenario", relatedLabel: "Open Scenario Lab", tags: ["brawlhaven", "twilight grove", "the fangwild", "world's end"] }),

  record("map-sets", "Modes & maps", "Map sets and selection",
    "Understand how a lobby's available stage pool is defined.", [
      "The Map Set is the pool of stages that can be selected in Custom Online and Couch Party lobbies.",
      "The wiki documents an Auto option that selects a pool based on lobby size, plus an All option for broader selection.",
      "Tournament map selection is a separate rule set; confirm the selected lobby preset before a match."
    ], "Brawlhalla Wiki — Map Set", wiki("Map_Set"), { reviewDays: 60, version: "Lobby options may change with updates", relatedView: "pro", relatedLabel: "Open Training Studio", tags: ["map pool", "auto", "all", "lobby"] }),

  record("bödvar-profile", "Legends & lore", "Lore spotlight: Bödvar",
    "A story-only profile of the Viking known as the Unconquered Bear.", [
      "The lore describes Bödvar as the child of a Viking mother and a bear father.",
      "His story says he entered Valhalla himself after deciding that he would never be defeated in battle.",
      "This profile is a biography-only reference focused on backstory and world context."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["bödvar", "valhalla", "viking", "biography"] }),

  record("brynn-profile", "Legends & lore", "Lore spotlight: Brynn",
    "A story-only profile connecting Brynn to the world of Valhalla.", [
      "The lore index identifies Brynn as having been born in Valhalla.",
      "Her biography connects her to the Valkyrie Hypernia and the wider Asgardian setting.",
      "This profile is a biography-only reference focused on backstory and world context."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["brynn", "hypernia", "valhalla", "biography"] }),

  record("orion-profile", "Legends & lore", "Lore spotlight: Orion",
    "A story-only profile for the mysterious visitor associated with Asgard.", [
      "The lore index describes Orion as having mysteriously fallen from the Asgardian sky.",
      "His identity is left as a mystery within the game's fictional setting.",
      "This profile is a biography-only reference focused on backstory and world context."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["orion", "asgard", "mystery", "biography"] }),

  record("ulgrim-profile", "Legends & lore", "Lore spotlight: Ulgrim",
    "A story-only profile about Asgard's legendary craft tradition.", [
      "The lore index identifies Ulgrim as one of the Sons of Ivaldi and a long-time resident of Asgard.",
      "His story is connected to the Great Forges and the history of skilled makers in the setting.",
      "This profile is a biography-only reference focused on backstory and world context."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["ulgrim", "sons of ivaldi", "asgard", "biography"] }),

  record("kor-profile", "Legends & lore", "Lore spotlight: Kor",
    "A story-only profile about a sentient golem and his place in Valhalla.", [
      "The lore index says Kor was built by Elven sorcerers as part of a golem army.",
      "It describes the golems as sentient and notes Kor's unusual day job moving a platform in Valhalla.",
      "This profile is a biography-only reference focused on backstory and world context."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["kor", "golem", "elves", "valhalla", "biography"] }),

  record("sir-roland-profile", "Legends & lore", "Lore spotlight: Sir Roland",
    "A story-only profile about the knight known as the Scarlet Lion.", [
      "The lore index connects Sir Roland's story to the Valkyrie Hypernia.",
      "His biography describes a long life of quests and public renown before his arrival in Valhalla.",
      "This profile is a biography-only reference focused on backstory and world context."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["sir roland", "hypernia", "valhalla", "biography"] }),

  record("lore-locations", "Legends & lore", "Lore atlas: Asgard, Valhalla and Terminus",
    "A compact guide to three named places in the game's fictional world.", [
      "The wiki describes Asgard as an afterlife realm from which the Valhalla setting is connected.",
      "Valhalla is the central gathering place for many of the game's Legends.",
      "Terminus is described as a realm that became a prison after its origins as a mine."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["asgard", "valhalla", "terminus", "atlas"] }),

  record("lore-organizations", "Legends & lore", "Lore index: groups and organizations",
    "A directory of named fictional groups that appear in character stories.", [
      "The wiki lore index references the Sons of Ivaldi and the Electric Fight Orchestra.",
      "It also documents the Valhallan Ladies' Book Club and the Order of the Exalted Lion.",
      "Group membership and story details belong to the fictional lore layer, not to real-world organizations."
    ], "Brawlhalla Wiki — Lore", wiki("Lore"), { reviewDays: 180, relatedView: "knowledge", tags: ["sons of ivaldi", "electric fight orchestra", "order of the exalted lion"] }),

  record("event-center", "Events & customization", "Events and the Event Center",
    "Understand how limited-time celebrations and event objectives are presented.", [
      "The wiki describes events as limited-time occurrences tied to special occasions.",
      "The Event Center can surface available event cosmetics, missions and progress information.",
      "Event dates and rewards are temporary; verify the current in-game event panel before planning around them."
    ], "Brawlhalla Wiki — Events", wiki("Events"), { reviewDays: 14, version: "Time-limited content · verify in-game", relatedView: "progress", relatedLabel: "Open Progress", tags: ["event center", "missions", "limited time"] }),

  record("cross-platform-play", "Platforms & community", "Cross-platform play overview",
    "A high-level view of Brawlhalla's multi-platform community.", [
      "The official site describes Brawlhalla as cross-platform and lists desktop, console and mobile platforms.",
      "Platform support does not necessarily mean identical storefront features, controls or release timing.",
      "Use the official platform/store pages to confirm local availability and system requirements."
    ], "Official Brawlhalla — Play for Free", "https://www.brawlhalla.com/", { sourceKind: official, reviewDays: 60, confidence: "Official product page", relatedView: "settings", relatedLabel: "Open privacy & setup", tags: ["crossplay", "desktop", "console", "mobile"] }),

  record("replay-version-awareness", "Practice & replay", "Replay retention and version awareness",
    "A reminder that older replay files can have version-dependent playback support.", [
      "The wiki's Settings reference documents an Outdated Replays preference on PC.",
      "The described preference controls whether replays from previous game versions are kept or removed when the Replays tab is opened.",
      "Forge validates only the replay formats listed in its own compatibility notes; unknown layouts should fail safely."
    ], "Brawlhalla Wiki — Settings", wiki("Settings"), { reviewDays: 60, version: "Replay compatibility is version-dependent", relatedView: "replays", relatedLabel: "Open Replay Review", tags: ["replay", "version", "compatibility", "pc"] }),


];

export function getKnowledgeCategories(entries = KNOWLEDGE_ENTRIES) { return [...new Set(entries.map((entry) => entry.category))].sort((a, b) => a.localeCompare(b)); }
export const KNOWLEDGE_CATEGORIES = getKnowledgeCategories();
export const KNOWLEDGE_STATS = Object.freeze({
  entries: KNOWLEDGE_ENTRIES.length,
  categories: KNOWLEDGE_CATEGORIES.length,
  reviewedOn: KNOWLEDGE_REVIEWED_ON,
  snapshotVersion: KNOWLEDGE_VERSION
});

export function searchKnowledge(query = "", category = "All", entries = KNOWLEDGE_ENTRIES) {
  const needle = String(query).trim().toLowerCase();
  return entries.filter((entry) => {
    const categoryMatches = category === "All" || entry.category === category;
    if (!categoryMatches) return false;
    if (!needle) return true;
    const haystack = [entry.title, entry.category, entry.summary, entry.version,
      entry.sourceTitle, entry.sourceKind, entry.status, ...entry.tags, ...entry.facts].join(" ").toLowerCase();
    return haystack.includes(needle);
  }).map((entry) => ({ ...entry, facts: [...entry.facts], tags: [...entry.tags] }));
}

export function getKnowledgeFreshness(entry, today = new Date()) {
  const checked = new Date(`${entry.checkedOn}T00:00:00Z`);
  const current = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const ageDays = Math.max(0, Math.floor((current - checked) / 86400000));
  const reviewDue = ageDays > entry.reviewDays;
  return {
    ageDays,
    reviewDue,
    label: reviewDue ? "Review due" : "Reviewed",
    tone: reviewDue ? "stale" : "current"
  };
}

export function getKnowledgeEntry(id, entries = KNOWLEDGE_ENTRIES) {
  const entry = entries.find((item) => item.id === id);
  return entry ? { ...entry, facts: [...entry.facts], tags: [...entry.tags] } : null;
}
