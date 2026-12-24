// SAGE FORGE — Legend Atlas reference data (non-legend record families).
// Every record states where it came from and how well it is verified, per
// docs/COMBAT_MECHANICS_DATABASE_SPEC.md. Community-sourced gameplay claims are
// admitted ONLY as `community-referenced` + `low` confidence with an explicit
// "verify in Training Mode" note. Nothing here is presented as in-app truth.
// Checked on 2026-11-13 against the sources listed per record family.

export const ATLAS_REFERENCE_CHECKED_ON = "2026-11-13";

const officialWiki = "Official Brawlhalla source (brawlhalla.wiki.gg)";
const communityWiki = "Community-maintained wiki / community guides";
const officialSite = "Official Brawlhalla site / esports pages";

const rec = (id, kind, title, summary, facts, opts = {}) => ({
  id, kind, title, summary, facts,
  verification: opts.verification ?? "community-referenced",
  confidence: opts.confidence ?? "low",
  sourceKind: opts.sourceKind ?? communityWiki,
  sourceTitle: opts.sourceTitle ?? "Community reference",
  sourceUrl: opts.sourceUrl ?? "",
  patchScope: opts.patchScope ?? null,
  tags: opts.tags ?? [],
  relatedView: opts.relatedView ?? "codex",
  awaitingValidation: opts.awaitingValidation ?? false
});

/* ---------------------------------------------------------------- maps.
   Ranked 1v1 map set from the community Map Set documentation (fandom),
   cross-checked against the official Maps catalogue (brawlhalla.wiki.gg).
   Two listed stages were removed by patches (official wiki): the entries keep
   the patch scope and a removal note rather than being silently dropped.
   Map POOLS re-checked 2026-11-25 against the official Patch 11.01 notes:
   the Tournament 1v1/2v2 and Standard pools rotated; the community-documented
   ranked/Strikeout set below is not listed as changed (see patch-11-01).
   Re-checked again 2026-12-24 against the official Patch 11.02 notes: no
   pool rotation is listed there (see patch-11-02), so the ranked set stands. */
export const RANKED_1V1_MAPS = [
  "Small Brawlhaven", "Twilight Grove", "Small Kings Pass", "Small Thundergard Stadium",
  "Small Blackguard Keep", "Small Enigma", "Small Mammoth Fortress", "Small Great Hall",
  "Shipwreck Falls", "Miami Dome", "Small Fangwild", "Plains of Passage", "Apocalypse",
  "Demon Island", "Crystal Temple", "Small Galvan Prime", "Spirit Realm",
  "Small Turtles' Lair", "Small Fortress of Lions", "Suzaku Castle", "Small Fabled City",
  "Florence Rooftop", "Inverted Dracula's Castle", "Halo", "Western Air Temple",
  "Shorwind Fishing Port", "Mishima Dojo", "Small Terminus", "Small World's End",
  "Bikini Bottom", "Crumbling Chasm"
];
const REMOVED_MAP_NOTES = {
  "Inverted Dracula's Castle": "Dracula's Castle was removed from the game in Patch 8.15 (2024-10-16) per the official Maps catalogue; the inverted ranked variant is listed by the community map-set page. Treat its presence in the current pool as unconfirmed.",
  "Halo": "Halo was removed in Patch 10.04 (2026-03-18) per the official Maps catalogue; the community map-set list still shows it. Treat its presence in the current pool as unconfirmed."
};

const STANDARD_MAPS = [
  "Brawlhaven", "Grumpy Temple", "Twilight Grove", "Kings Pass", "Thundergard Stadium",
  "Titan's End", "Blackguard Keep", "The Enigma", "Mammoth Fortress", "The Great Hall",
  "Shipwreck Falls", "Lost Labyrinth", "Miami Dome", "The Fangwild", "Plains of Passage",
  "Apocalypse", "Tree Fort", "Demon Island", "Crystal Temple", "Temple Ruins",
  "Galvan Prime", "Sun Drive City", "Spirit Realm", "World's End", "Fortress of the Lions"
];

export const ATLAS_MAP_RECORDS = [
  ...RANKED_1V1_MAPS.map((name, index) => rec(`map-ranked-1v1-${index + 1}`, "map", name,
    `Listed in the community-documented Ranked 1v1 / Strikeout map set as a stage from the ranked pool.`,
    [
      `The community map-set documentation lists "${name}" in the 1v1 map set used by Ranked 1v1 and Strikeout.`,
      REMOVED_MAP_NOTES[name] ?? "The official Maps catalogue is the final reference for whether a stage is currently available.",
      "Stage-specific win rates are personal data; Forge computes them only from matches you record locally."
    ],
    { confidence: "medium", sourceTitle: "Brawlhalla Wiki — Map Set (community) + Maps catalogue (official)",
      sourceUrl: "https://brawlhalla.fandom.com/wiki/Map_Set", tags: ["ranked-pool", "stage"], patchScope: REMOVED_MAP_NOTES[name] ? { note: REMOVED_MAP_NOTES[name] } : null })),
  ...STANDARD_MAPS.map((name, index) => rec(`map-standard-${index + 1}`, "map", name,
    `Stage in the official Maps catalogue (regular map list).`,
    [
      `"${name}" appears in the official wiki Maps catalogue under regular maps.`,
      "Maps vary in size (small / standard / big) and platform layout; the catalogue is the authoritative list.",
      "Custom lobbies can restrict the pool through the map-set selector."
    ],
    { confidence: "high", sourceTitle: "Brawlhalla Wiki (official) — Maps", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Maps", tags: ["stage"] })),
  rec("map-removed-draculas-castle", "map", "Dracula's Castle (removed)",
    "Former crossover stage, removed from rotation by Patch 8.15.",
    ["Removed in Patch 8.15 on 2024-10-16 according to the official Maps catalogue.",
     "Historical entry kept so old notes and stage statistics stay interpretable."],
    { confidence: "high", sourceTitle: "Brawlhalla Wiki (official) — Maps, removed maps", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Maps", tags: ["removed"], patchScope: { since: "≤8.14", until: "8.15" } }),
  rec("map-removed-arashikage-dojo", "map", "Arashikage Dojo (removed)",
    "Former crossover stage, removed from rotation by Patch 10.03.",
    ["Removed in Patch 10.03 on 2026-02-18 according to the official Maps catalogue.",
     "Historical entry kept for context on older replays and notes."],
    { confidence: "high", sourceTitle: "Brawlhalla Wiki (official) — Maps, removed maps", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Maps", tags: ["removed"], patchScope: { since: "≤10.02", until: "10.03" } }),
  rec("map-removed-halo", "map", "Halo (removed)",
    "Former crossover stage, removed from rotation by Patch 10.04.",
    ["Removed in Patch 10.04 on 2026-03-18 according to the official Maps catalogue.",
     "Historical entry kept for context on older replays and notes."],
    { confidence: "high", sourceTitle: "Brawlhalla Wiki (official) — Maps, removed maps", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Maps", tags: ["removed"], patchScope: { since: "≤10.03", until: "10.04" } })
];

/* ------------------------------------------------------- ranked tiers.
   Elo thresholds from the official wiki Ranked page (checked 2026-11-13). */
const TIERS = [
  ["tin", "Tin", "200–909", "5 divisions; Tin 0 spans 200–719. Legend Elo starts at 750 (Tin 1)."],
  ["bronze", "Bronze", "910–1129", "5 divisions of ~44 Elo each (Bronze 1 = 910–953 … Bronze 5 = 1086–1129)."],
  ["silver", "Silver", "1130–1389", "Starting overall Elo is 1200, which places new players at Silver 2."],
  ["gold", "Gold", "1390–1679", "5 divisions of ~58 Elo each (Gold 1 = 1390–1447 … Gold 5 = 1622–1679)."],
  ["platinum", "Platinum", "1680–1999", "5 divisions of ~64 Elo each (Platinum 1 = 1680–1743 … Platinum 5 = 1936–1999)."],
  ["diamond", "Diamond", "2000+", "No de-rank out of Diamond within a season; opponents above 2000 Elo grant +50% Elo."],
  ["valhallan", "Valhallan", "Regional top list", "Requires 100+ season wins, Diamond rank, and a top regional position (e.g. top 150 US-E/EU, top 50 SE Asia/US-W, top 15 South Africa)."],
  ["fallen-valhallan", "Fallen Valhallan", "Dropped from regional top list", "Losing the regional position at the daily 09:00 UTC reset converts Valhallan into Fallen Valhallan."]
];

export const ATLAS_TIER_RECORDS = [
  ...TIERS.map(([id, name, range, detail]) => rec(`ranked-tier-${id}`, "ranked-tier", `${name} (${range})`,
    `Ranked tier with its published Elo range and placement rules.`,
    [
      `Elo range per the official Ranked reference: ${range}.`,
      detail + ".",
      "Each season runs about 13 weeks and ends with a soft reset; the first 10 matches of a season are placements with tripled Elo impact and hidden rating."
    ],
    { confidence: "high", verification: "officially-documented", sourceTitle: "Brawlhalla Wiki (official) — Ranked", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Ranked", tags: ["ranked", "elo"] })),
  rec("ranked-placements", "ranked-tier", "Placement matches",
    "The first ten ranked matches of each season use amplified Elo swings and hide your rating.",
    ["Overall Elo starts at 1200 (Silver 2) and per-legend Elo starts at 750 (Tin 1).",
     "Placement matches grant roughly triple Elo gain/loss and the rating stays hidden until all ten are played.",
     "2v2 placements affect both personal and team Elo."],
    { confidence: "high", verification: "officially-documented", sourceTitle: "Brawlhalla Wiki (official) — Ranked", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Ranked", tags: ["ranked"] })
];

/* ------------------------------------------------------------ stances + stats.
   Stance rules from the official Stances page; per-legend takeaways come from
   each legend infobox (see atlas-legends-data.js). */
export const ATLAS_STANCE_RECORDS = [
  rec("stance-base", "stance", "Base stance",
    "A legend's published stat line with no redistribution applied.",
    ["Base stats are the four infobox values (Strength / Dexterity / Defense / Speed) summing to 22 points for every one of the 70 legends in this snapshot.",
     "Base is a legitimate competitive choice; community stance guides list several legends whose base line is preferred."],
    { confidence: "high", sourceTitle: "Brawlhalla Wiki (official) — Stances + legend infoboxes", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Stances", tags: ["stance"] }),
  rec("stance-normal", "stance", "Normal stances (+1 / −1)",
    "A normal stance raises one stat by 1 and lowers a different stat by 1.",
    ["The official Stances reference: normal stances increase one stat by 1 and decrease a different stat by 1.",
     "Which stat loses the point is fixed per legend and per stance; Forge reads those takeaways from each legend's official infobox and shows them in the stance calculator.",
     "Stances are selected in the legend details screen in game and can be changed freely between matches."],
    { confidence: "high", verification: "officially-documented", sourceTitle: "Brawlhalla Wiki (official) — Stances", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Stances", tags: ["stance"] }),
  rec("stance-super", "stance", "Super stances (+2 / −1 / −1)",
    "Super stances raise one stat by 2 while lowering two other stats by 1 each.",
    ["The official Stances reference documents super stances as +2 to one stat and −1 to two different stats.",
     "Super stances require unlocking through the legend's mastery track in game; availability per legend is not stored in Forge.",
     "Because super stances trade two stats away, the stance calculator keeps its presets to normal stances and shows super stances as an in-game step."],
    { confidence: "high", verification: "officially-documented", sourceTitle: "Brawlhalla Wiki (official) — Stances", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Stances", tags: ["stance"] }),
  rec("stance-strategy", "stance", "Choosing a stance deliberately",
    "Stance choice is a matchup decision, not a permanent upgrade.",
    ["Community stance guides (2026) frame stances as per-matchup tools — e.g. a Defense stance into burst-damage opponents, a Speed stance when you need mobility.",
     "Forge computes stance stat lines from official numbers; which stance is best for you must be tested in your own matches.",
     "Record the stance you used in Match Intelligence notes so win-rate context accumulates."],
    { confidence: "medium", sourceTitle: "Esports Tales — Best stances by legend (2026)", sourceUrl: "https://www.esportstales.com/brawlhalla/best-stances-by-legend", tags: ["stance", "matchup"] })
];

export const ATLAS_STAT_RECORDS = [
  ["strength", "Strength (ATK)", "Raises knockback / throw force.", ["Strength is described by community references as increasing knockback and throw distance.", "Higher strength shortens the damage percentage needed for a KO, but the exact per-move force values are not stored in Forge.", "Official per-stat mechanics tables live in the game and on the official wiki."]],
  ["dexterity", "Dexterity (DEX)", "Speeds up attack recovery and heavy charge time.", ["Community references describe dexterity as reducing attack recovery time and heavy-attack charge time.", "Faster recoveries tighten consecutive-attack pressure; Forge makes no frame claims about how much faster."]],
  ["defense", "Defense (DEF)", "Reduces damage taken and knockback received.", ["Community references describe defense as reducing damage taken and how far you are knocked back.", "Survivability percentages per matchup are not computed by Forge; validate them in game."]],
  ["speed", "Speed (SPD)", "Raises ground movement speed.", ["Community references describe speed as increasing running movement speed.", "Movement tech (dash spacing, approach speed) is trained in the Movement simulator with Forge's own physics model, not game telemetry."]]
].map(([id, title, summary, facts]) => rec(`stat-${id}`, "stat", title, summary, facts.map((f) => f.replace("Community references describe", "Community references describe")), { confidence: "medium", sourceTitle: "Esports Tales stats overview + community references", sourceUrl: "https://www.esportstales.com/brawlhalla/best-stances-by-legend", tags: ["stats"] }));

export const ATLAS_STAT_TOTAL_RECORD = rec("stat-total-22", "stat", "Stat budget: 22 points",
  "Every legend's four stats sum to 22 points in this wiki snapshot.",
  [
    "Cross-checked in-app across all 70 legend infoboxes fetched 2026-11-13: each legend's Strength + Dexterity + Defense + Speed totals exactly 22.",
    "No published stat in this snapshot is below 3 or above 9.",
    "This budget is why a +1 stance always costs a −1 somewhere else."
  ],
  { verification: "in-app-derived", confidence: "high", sourceTitle: "In-app cross-check of 70 official infoboxes", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Legends", tags: ["stats"] });

/* ---------------------------------------------------------- weapons + attacks. */
export const ATLAS_WEAPON_DESCRIPTIONS = {
  "Grapple Hammer": "A bulky brute-force weapon with a few grappling properties.",
  "Sword": "A short-ranged melee with an arsenal of rapid, small attacks with decent knockback.",
  "Blasters": "A dual-wielded gun-like weapon with long-range attacks that can be strung together.",
  "Rocket Lance": "A rather invasive weapon with a lot of power. Very useful in aerial situations.",
  "Spear": "A quick weapon with a relatively far range that can easily knock opponents around.",
  "Katars": "A fast, close-range, dual knife-like weapon, with attacks that have little knockback but can be easily strung together.",
  "Axe": "A big, relatively slow, heavy-hitting weapon with large knockback.",
  "Bow": "A ranged weapon with a projectile that shoots out surprisingly fast.",
  "Gauntlets": "A fast, close-range, low damage weapon with light attacks that easily connect with other attacks that physically move your opponent.",
  "Scythe": "A weapon that features 'Active Input' on a number of its attacks, most possessing grappling effects, for unpredictable combos.",
  "Cannon": "A heavy-hitting weapon with surprisingly nimble blows and a wide range of attack.",
  "Orb": "An unconventional magic-based weapon that's easy to control with quick attacks.",
  "Greatsword": "A large, two-handed sword with a unique moveset that allows for powerful light attacks and many string possibilities.",
  "Battle Boots": "A set of two heavy boots with intricate kick combos and active input attacks.",
  "Chakram": "A circular throwing weapon that can switch between two different movesets: 'fused' and 'split'."
};

export const WEAPON_RELEASE_NOTES = {
  "Battle Boots": { version: "7.02", note: "Introduced in Patch 7.02 per the official weapon catalogue." },
  "Chakram": { version: "9.03", note: "Introduced in Patch 9.03 (alongside legend Priya) per the official weapon catalogue — the newest weapon in this snapshot." }
};

const WEAPON_ORDER = ["Grapple Hammer", "Sword", "Blasters", "Rocket Lance", "Spear", "Katars", "Axe", "Bow", "Gauntlets", "Scythe", "Cannon", "Orb", "Greatsword", "Battle Boots", "Chakram"];

const ATTACK_SLOTS = [
  ["nl", "Neutral light (NL)", "ground-light", "Grounded light attack triggered with no direction held; the documented first slot of every weapon's ground-light trio."],
  ["sl", "Side light (SL)", "ground-light", "Grounded light attack triggered holding left/right; commonly used for approach and spacing in community play."],
  ["dl", "Down light (DL)", "ground-light", "Grounded light attack triggered holding down; community play frequently uses it as a string starter."],
  ["na", "Neutral air (NA)", "aerial-light", "Aerial light attack with no direction held; documented second trio slot (aerial lights)."],
  ["sa", "Side air (SA)", "aerial-light", "Aerial light attack holding left/right; often cited for horizontal coverage."],
  ["da", "Down air (DA)", "aerial-light", "Aerial light attack holding down; often cited for spike-style knockback direction."],
  ["ns", "Neutral signature (NSig)", "ground-heavy", "Legend-specific grounded heavy attack with no direction held; every legend's signatures are unique."],
  ["ss", "Side signature (SSig)", "ground-heavy", "Legend-specific grounded heavy attack holding left/right; heavy attacks cannot be strung into in the way lights can."],
  ["ds", "Down signature (DSig)", "ground-heavy", "Legend-specific grounded heavy attack holding down; heavy attacks cannot be strung into in the way lights can."],
  ["rh", "Recovery (aerial heavy)", "aerial-heavy", "The neutral aerial heavy attack, commonly used to return to stage in community play."],
  ["gp", "Ground pound (aerial heavy)", "aerial-heavy", "The downward aerial heavy attack; commits you downwards until it finishes or you land."]
];

export const ATLAS_WEAPON_RECORDS = WEAPON_ORDER.map((name, index) => {
  const release = WEAPON_RELEASE_NOTES[name];
  return rec(`weapon-${index + 1}`, "weapon", name,
    release ? `${ATLAS_WEAPON_DESCRIPTIONS[name]} ${release.note}` : ATLAS_WEAPON_DESCRIPTIONS[name],
    [
      `Official weapon description: "${ATLAS_WEAPON_DESCRIPTIONS[name]}"`,
      "Each weapon's moveset is documented as 3 ground lights, 3 aerial lights, 3 ground heavies (the legend's signatures) and 2 aerial heavies.",
      "Light attacks are shared in structure across legends; signatures are unique per legend."
    ],
    { confidence: "high", verification: "officially-documented", sourceTitle: "Brawlhalla Wiki (official) — Weapons", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Weapons", tags: ["weapon"], patchScope: release ? { since: release.version, until: null } : null });
});

export const ATLAS_ATTACK_RECORDS = WEAPON_ORDER.flatMap((weapon, wIndex) =>
  ATTACK_SLOTS.map(([slot, title, family, role]) => rec(`attack-${wIndex + 1}-${slot}`, "weapon-attack",
    `${weapon} — ${title}`,
    `Attack-slot taxonomy row for the ${weapon} moveset.`,
    [
      role,
      `Slot belongs to the documented ${family.replace("-", " ")} group of the ${weapon} moveset.`,
      "Forge stores no frame data, damage or force values for any attack; those classes of records require the evidence bar in docs/COMBAT_MECHANICS_DATABASE_SPEC.md."
    ],
    { confidence: "high", sourceTitle: "Brawlhalla Wiki (official) — Weapons moveset structure", sourceUrl: "https://brawlhalla.wiki.gg/wiki/Weapons", tags: ["weapon", family] }))
);

/* ------------------------------------------------------------- glossary. */
const GLOSSARY = [
  ["slight", "SLight (side light)", "Community shorthand for a side directional light attack."],
  ["dlight", "DLight (down light)", "Community shorthand for a down directional light attack, commonly cited as a string starter."],
  ["nair", "NAir (neutral air)", "Community shorthand for the neutral aerial light attack."],
  ["sair", "SAir (side air)", "Community shorthand for the side aerial light attack."],
  ["dair", "DAir (down air)", "Community shorthand for the down aerial light attack."],
  ["nsig", "NSig (neutral signature)", "Community shorthand for a neutral directional signature (grounded heavy)."],
  ["ssig", "SSig (side signature)", "Community shorthand for a side directional signature (grounded heavy)."],
  ["dsig", "DSig (down signature)", "Community shorthand for a down directional signature (grounded heavy)."],
  ["recovery", "Recovery (move)", "The neutral aerial heavy attack, commonly used to return to stage."],
  ["ground-pound", "Ground pound", "The downward aerial heavy attack; commits you until it ends or you land."],
  ["gravity-cancel", "Gravity cancel (GC)", "A dodge performed on the ground shortly before using a grounded heavy attack, letting it be used in the air — a community technique; practice it in the Movement simulator."],
  ["chase-dodge", "Chase dodge", "A dodge triggered toward a target you just hit; community play uses it to continue pressure."],
  ["dash-jump", "Dash jump", "Jumping out of a dash to cover ground quickly."],
  ["fast-fall", "Fast fall", "Holding down during descent to fall faster than neutral drift."],
  ["djff", "DJFF (dash-jump fast fall)", "Dash, jump, then fast fall — a movement-tech chain trained in the Movement simulator."],
  ["x-pivot", "X-pivot", "Reversing facing mid-advance with tight input alternation; a Movement-simulator drill in this workspace."],
  ["string", "String", "A sequence of attacks where later hits connect only if the opponent fails to escape."],
  ["true-combo", "True combo", "A sequence where the opponent cannot act between hits if it starts — community claims of 'true' status require the Training-Mode dodge test."],
  ["dodge-window", "Dodge window", "The gap in a string during which an opponent's dodge would escape; Forge cannot measure it from replay input data alone."],
  ["hitstun", "Hitstun", "The period after being hit during which a character cannot act; its exact length per move is not stored in Forge."],
  ["blast-zone", "Blast zone", "The boundary beyond which a character is KO'd."],
  ["soft-platform", "Soft platform", "A platform you can drop through by holding down."],
  ["hard-platform", "Hard platform", "A platform that cannot be dropped through."],
  ["drop-through", "Drop-through", "Passing down through a soft platform."],
  ["ledge", "Ledge", "The edge of the main stage; grabbing it grants a recovery state."],
  ["edgeguard", "Edgeguard", "Pressuring an opponent who is off stage."],
  ["gimp", "Gimp", "KO'ing an opponent early, usually off stage, at low damage."],
  ["offstage", "Off stage", "Outside the main stage footprint, above the void."],
  ["onstage", "On stage", "Within the main stage footprint."],
  ["neutral-game", "Neutral game", "The phase where neither player is committed — positioning, spacing and baits."],
  ["spacing", "Spacing", "Choosing distances where your moves connect and theirs do not."],
  ["bait", "Bait", "Provoking a predictable action, then punishing it."],
  ["punish", "Punish", "Converting an opponent's committed or missed action into damage."],
  ["whiff", "Whiff", "An attack that connects with nothing."],
  ["whiff-punish", "Whiff punish", "Attacking during an opponent's recovery after their whiff."],
  ["frame-trap", "Frame trap", "A spacing pattern that invites an escape action into a follow-up hit."],
  ["pressure", "Pressure", "Sustained safe attacks that restrict the opponent's options."],
  ["mixup", "Mixup", "Varying options so the opponent cannot time a single answer."],
  ["read", "Read", "Predicting the opponent's next option and pre-empting it."],
  ["dodge-read", "Dodge read", "Predicting dodge direction after a hit and covering it — the core of Scythe-style active-input play."],
  ["spot-dodge", "Spot dodge", "A neutral (no-direction) dodge in place."],
  ["dodge-in", "Dodge in", "A dodge toward the opponent."],
  ["dodge-out", "Dodge out", "A dodge away from the opponent."],
  ["stage-control", "Stage control", "Owning the central, safest space of the stage."],
  ["weapon-throw", "Weapon throw", "Throwing your weapon as a projectile; leaves you unarmed until you pick a weapon up."],
  ["weapon-pickup", "Weapon pickup", "Taking a spawned or thrown weapon back up."],
  ["stock", "Stock", "A life; ranked 1v1 is documented as 3-stock."],
  ["damage-ramp", "Damage ramp", "Knockback grows with accumulated damage; the exact per-move force scaling is not stored in Forge."],
  ["spawn", "Spawn", "The point and state where a character enters play."],
  ["gadget", "Gadget", "Items some maps spawn (bombs, mines, spike balls) that interact with the fight."],
  ["bomb", "Bomb (gadget)", "An explosive gadget; its effect is map/game-defined."],
  ["mine", "Mine (gadget)", "A planted explosive gadget triggered on contact."],
  ["spike-ball", "Spike ball (gadget)", "A throwable gadget that damages on contact."],
  ["unarmed", "Unarmed", "The fallback kit when no weapon is held."],
  ["dodge-invulnerability", "Dodge invulnerability", "Dodges grant a short period of invulnerability; its exact length per dodge type is not stored in Forge — verify in Training Mode."],
  ["dodge-cooldown", "Dodge cooldown", "Dodge availability recharges after use; exact timing is not stored in Forge."],
  ["wall-slide", "Wall slide", "Sliding along a wall while descending; combined with jumps for recovery routes."],
  ["kill-confirm", "Kill confirm", "A known starting hit that reliably leads to a KO at a given damage range; community claims need the Training-Mode test."],
  ["ledge-trap", "Ledge trap", "Covering the opponent's ledge options while they hang or return."],
  ["active-input", "Active input (Scythe/Chakram/Boots)", "Attacks whose follow-up changes based on a direction held during the move — documented for Scythe, Battle Boots and the Chakram's modes."]
];

export const ATLAS_GLOSSARY_RECORDS = GLOSSARY.map(([id, title, summary]) => rec(`glossary-${id}`, "glossary", title, summary,
  [
    `${title} is part of the shared community vocabulary for Brawlhalla play and review.`,
    "Definitions here are purpose-level descriptions, not mechanical measurements.",
    "Use the Movement simulator and Training Mode checklists to build the underlying skills."
  ],
  { confidence: "medium", tags: ["glossary"] }));

/* -------------------------------------------------- community combo library.
   Admitted strictly per COMBAT_MECHANICS_DATABASE_SPEC.md §2: community-only
   claims enter as `community-referenced` + `low` confidence, flagged
   awaiting in-game validation, never `verified`. */
const COMBOS = [
  ["sword-1", "Sword", "DLight → DAir", "Grounded down light into down air."],
  ["sword-2", "Sword", "DLight → NAir", "Grounded down light into neutral air."],
  ["sword-3", "Sword", "SL → NAir", "Side light into neutral air."],
  ["blasters-1", "Blasters", "SL → SL", "Repeated side lights at close range."],
  ["blasters-2", "Blasters", "DLight → DAir", "Down light into down air."],
  ["blasters-3", "Blasters", "DAir → Recovery", "Down air into aerial recovery."],
  ["lance-1", "Rocket Lance", "SL → NAir", "Side light into neutral air."],
  ["lance-2", "Rocket Lance", "DLight → Recovery", "Down light into aerial recovery."],
  ["spear-1", "Spear", "SL → NAir", "Side light into neutral air."],
  ["spear-2", "Spear", "DLight → DAir", "Down light into down air."],
  ["katars-1", "Katars", "SL → NAir", "Side light into neutral air."],
  ["katars-2", "Katars", "DLight → SAir", "Down light into side air."],
  ["axe-1", "Axe", "SL → DAir", "Side light into down air."],
  ["axe-2", "Axe", "DLight → Recovery", "Down light into aerial recovery."],
  ["bow-1", "Bow", "DLight → DAir", "Down light into down air."],
  ["bow-2", "Bow", "SL → NAir", "Side light into neutral air."],
  ["gauntlets-1", "Gauntlets", "DLight → NAir", "The classic gauntlets down light into neutral air."],
  ["gauntlets-2", "Gauntlets", "DLight → SAir", "Down light into side air."],
  ["gauntlets-3", "Gauntlets", "SL → DAir", "Side light into down air."],
  ["scythe-1", "Scythe", "SL → (active-input read) NAir", "Side light with an active-input read into neutral air."],
  ["scythe-2", "Scythe", "SL → (active-input read) DAir", "Side light with an active-input read into down air."],
  ["scythe-3", "Scythe", "DLight → (active-input read) SAir", "Down light with an active-input read into side air."],
  ["cannon-1", "Cannon", "SL → NAir", "Side light into neutral air."],
  ["cannon-2", "Cannon", "DLight → DAir", "Down light into down air."],
  ["orb-1", "Orb", "DLight → NAir", "Down light into neutral air."],
  ["orb-2", "Orb", "SL → DAir", "Side light into down air."],
  ["greatsword-1", "Greatsword", "Charged SL → follow-up light", "Charged side light into a light follow-up; the moveset supports multi-hit light strings."],
  ["boots-1", "Battle Boots", "DLight → DAir", "Down light into down air; active-input attacks can alter the route."],
  ["chakram-1", "Chakram", "Fused SL → Split follow-up", "Side light in fused mode transitioning into split-mode follow-ups; mode switching defines its strings."],
  ["unarmed-1", "Unarmed", "DLight → NAir", "Down light into neutral air."],
  ["throw-1", "Any weapon", "Weapon throw → pickup → re-throw", "Recycling a thrown weapon from the ground."],
  ["gc-1", "Any weapon", "GC NSig as aerial punish", "Gravity-cancelled neutral signature as an aerial punish; a community technique requiring practice."]
];

export const ATLAS_COMBO_RECORDS = COMBOS.map(([id, weapon, name, note]) => rec(`combo-${id}`, "combo", `${weapon}: ${name}`,
  `Community-cited candidate string. Unverified by Forge — run the Training-Mode dodge test before relying on it.`,
  [
    `Community guides commonly cite "${name}" for ${weapon}: ${note}`,
    "Verification procedure (spec §2): enter Training Mode, set a dodge dummy, and check whether the follow-up still connects when the dummy dodges in each direction.",
    "Record the patch you tested on; strings can change with any balance patch, so re-test after updates."
  ],
  { confidence: "low", awaitingValidation: true, tags: ["combo", weapon.toLowerCase()], patchScope: { since: "11.00", until: null } }));

/* --------------------------------------------------------------- esports. */
export const ATLAS_ESPORT_RECORDS = [
  ["sandstorm", "Sandstorm", "Widely considered the greatest Brawlhalla player of all time; Liquipedia lists 13 major regional and international trophies since 2018, including a BCX 2021 North America title.", ["Liquipedia: 13 major trophies since 2018.", "BCX 2021 North America title listed among them.", "Steam-era match VODs are the reference for study; Forge does not host or verify VOD content."]],
  ["boomie", "Boomie", "BCX 2017 2v2 world champion (with Remmy) and a fixture of later world-championship top cuts.", ["Official BCX17 results news post lists Boomie / Remmy in 1st (2v2).", "Community championship histories also credit Boomie with a 1v1 world title in the BCX 2017 era; treat the exact split as community-referenced."]],
  ["remmy", "Remmy", "BCX 2017 2v2 world champion (with Boomie).", ["Official BCX17 results news post lists Boomie / Remmy in 1st (2v2)."]],
  ["pavelski", "Pavelski", "Top European contender across the 2019–2021 world-championship era; reached the Brawlhalla World Championship 2020 EU 1v1 winner's final.", ["Official Brawlhalla VOD: Winner's Final, BWC 2020 1v1 EU — Simple vs Pavelski.", "The 2020 championship was run regionally; region titles are documented per event, not by a single grand final."]],
  ["addymestic", "Addymestic", "BCX 2017 2v2 runner-up (with Cake).", ["Official BCX17 results news post lists Addymestic / Cake in 2nd (2v2)."]],
  ["cake", "Cake", "BCX 2017 2v2 runner-up (with Addymestic).", ["Official BCX17 results news post lists Addymestic / Cake in 2nd (2v2)."]],
  ["diakou", "Diakou", "BCX 2017 2v2 top-5 (with Ephi); a consistent early-era championship name.", ["Official BCX17 results news post lists Diakou / Ephi tied 5th (2v2)."]],
  ["simple", "Simple", "Reached the Brawlhalla World Championship 2020 EU 1v1 winner's final against Pavelski.", ["Official Brawlhalla VOD: Winner's Final, BWC 2020 1v1 EU — Simple vs Pavelski."]],
  ["noel-blood-diamond", "NoeL / Blood Diamond", "BCX 2017 2v2 third-place duo.", ["Official BCX17 results news post lists NoeL / Blood Diamond in 3rd (2v2)."]],
  ["eramm-pugsy", "Eramm / Pugsy", "BCX 2017 2v2 fourth-place duo.", ["Official BCX17 results news post lists Eramm / Pugsy in 4th (2v2)."]],
  ["mini-goosey", "M for Mini / Goosey", "BCX 2017 2v2 tied-5th duo.", ["Official BCX17 results news post lists M for Mini / Goosey tied 5th (2v2)."]],
  ["ephi", "Ephi", "BCX 2017 2v2 tied-5th (with Diakou).", ["Official BCX17 results news post lists Diakou / Ephi tied 5th (2v2)."]],
  ["event-bcx-2017", "BCX 2017", "The first Brawlhalla World Championship Expo era event with published official results.", ["Official results post covers 1v1 and 2v2 brackets (2v2: Boomie/Remmy 1st).", "BCX events ran alongside Brawlhalla's esports seasons."]],
  ["event-bwc-2020", "Brawlhalla World Championship 2020 (regional)", "The 2020 world championship was structured by region; official VODs document the EU 1v1 bracket (winner's final: Simple vs Pavelski).", ["Regional structure confirmed by official VOD titles.", "The community debates the era's single-champion question; Forge records only the documented brackets."]],
  ["event-bcx-2021", "BCX 2021", "The 2021 championship circuit; Liquipedia credits Sandstorm with a BCX 2021 North America title.", ["Liquipedia player page: BCX 2021 North America trophy listed.", "EU/NA splits apply; check Liquipedia for bracket detail."]],
  ["event-wc-expo-2025", "Brawlhalla World Championship Expo 2025 — 1v1", "Open 1v1 double-elimination tournament (512 slots) played 2025-11-22, ticketed via brawlhalla.com registration.", ["Challonge/ChallengerMode listing: 512 slots, double elimination, 2025-11-22.", "Entrants register through the official BCX registration flow."]]
].map(([id, title, summary, facts]) => rec(`esport-${id}`, "esport-player", title, summary, facts,
  { confidence: "high", sourceTitle: "Official Brawlhalla esports posts / Liquipedia", sourceUrl: "https://brawlhalla.com/news/bcx2017results", tags: ["esports"] }));

/* -------------------------------------------------------- patch timeline. */
const PATCHES = [
  ["11-02", "Patch 11.02", "2026-12-08",
    "Brawlhalla x My Hero Academia crossover event (three Mythic Crossovers and the U.S.J. Facility event map, which has a ceiling over the main platform) and Brawlhallidays 2026; balances Axe, Battle Boots, Blasters, Bow, Cannon, Gauntlets, Hammer, Katars, Rocket Lance, Scythe, Spear and Unarmed (qualitative directions only here; no Sword, Orb, Chakram or Greatsword lines); graduates the weapon-spawn update into all queues and adds a weapon-spawn viewer to Training Mode and replays; moves In-Game Tournaments to Open Beta (peak-Elo seeding, match loser strikes maps first); no map-pool rotation listed.",
    "Official Brawlhalla patch notes (brawlhalla.com/news/patch-1102-my-hero-academia)", "https://www.brawlhalla.com/news/patch-1102-my-hero-academia/"],
  ["11-01", "Patch 11.01", "2026-11-18",
    "Adds the 71st legend Morgwyn the Dreadknight; starts the In-Game Tournaments closed beta (phase 1); rotates the official Tournament 1v1/2v2 pools (Small World's End + Demon Island / Jikoku + Shiganshina District out; Shrek's Swamp + Eternity's End in) and removes stages from the Standard pools; no legend/weapon balance changes.",
    "Official Brawlhalla patch notes (brawlhalla.com/news/patch-1101-morgwyn)", "https://www.brawlhalla.com/news/patch-1101-morgwyn"],
  ["11-00", "Patch 11.00", "2026-10-13", "Ascended Teros & the 11th Anniversary event.", "Official Brawlhalla news listing (brawlhalla.com/news/patch-notes)"],
  ["10-10", "Patch 10.10", "2026-08-19", "Adds legend Qinghua & Baobao (70th legend in this snapshot).", "Brawlhalla Wiki (official) — Legends release table"],
  ["10-08", "Patch 10.08", "2026-06-17", "Adds legend Aurus.", "Brawlhalla Wiki (official) — Legends release table"],
  ["10-04", "Patch 10.04", "2026-03-18", "Removes the Halo stage from rotation.", "Brawlhalla Wiki (official) — Maps, removed maps"],
  ["10-03", "Patch 10.03", "2026-02-18", "Removes the Arashikage Dojo stage from rotation.", "Brawlhalla Wiki (official) — Maps, removed maps"],
  ["10-02", "Patch 10.02", "2026-01-21", "Adds legend Rupture.", "Brawlhalla Wiki (official) — Legends release table"],
  ["10-00", "Patch 10.00", "2025-11-05", "Adds legend Lady Vera.", "Brawlhalla Wiki (official) — Legends release table"],
  ["9-09", "Patch 9.09", "2025-06-25", "Adds legend Ransom.", "Brawlhalla Wiki (official) — Legends release table"],
  ["9-03", "Patch 9.03", "2025-02-05", "Adds legend Priya and the Chakram weapon (fused/split modes).", "Brawlhalla Wiki (official) — Legends + Weapons"],
  ["8-15", "Patch 8.15", "2024-10-16", "Adds legend King Zuva; removes the Dracula's Castle stage.", "Brawlhalla Wiki (official) — Legends + Maps"],
  ["8-11", "Patch 8.11", "2024-07-17", "Adds legend Imugi.", "Brawlhalla Wiki (official) — Legends release table"],
  ["7-02", "Patch 7.02", null, "Introduces the Battle Boots weapon.", "Brawlhalla Wiki (official) — Weapons"]
];

export const ATLAS_PATCH_RECORDS = PATCHES.map(([id, title, date, summary, source, sourceUrl]) => rec(`patch-${id}`, "patch-timeline", title,
  date ? `${summary} (${date}.)` : summary,
  [date ? `Dated ${date} per ${source}.` : `Version ${title.replace("Patch ", "")} per ${source}.`,
   "Balance-affected claims (combos, frame data) in the Atlas carry this patch scope and surface a staleness warning after newer patches."],
  { confidence: "high", verification: "officially-documented", sourceTitle: source, sourceUrl: sourceUrl ?? "https://brawlhalla.wiki.gg/wiki/Patches", tags: ["patch"], patchScope: { since: id.replace("-", "."), until: null } }));

/* ----------------------------------------------------------- damage bands.
   Visual tokens for Forge's damage-colored UI, not gameplay measurements. */
export const ATLAS_DAMAGE_RECORDS = [
  ["0", "White band (0%)", "Low-damage zone; knockback is minimal.", "b0-white"],
  ["50", "Yellow band (~50%)", "Mid-damage zone; community UI references mark ~50% as yellow.", "b1-yellow"],
  ["100", "Orange band (~100%)", "High-damage zone; orange around 100%.", "b2-orange"],
  ["150", "Red band (~150%)", "KO-risk zone; red around 150%.", "b3-red"],
  ["200", "Deep crimson band (200%+)", "Extreme zone; deep crimson at 200% and beyond.", "b4-crimson"]
].map(([pct, title, summary, token]) => rec(`damage-band-${pct}`, "damage-band", title, summary,
  [
    "The damage-percentage color ramp is a community-observed visual language that Forge adopts purely as UI styling.",
    "Forge replays contain no damage values, so no band is ever asserted about your recorded matches.",
    "Use the ramp in review notes to communicate approximate damage zones in your own words."
  ],
  { confidence: "medium", tags: ["visual-token", token] }));

/* ---------------------------------------------------------- training links. */
export const ATLAS_TRAINING_RECORDS = [
  ["curriculum-a", "Curriculum domain A — Inputs", "Sourced lessons and drills for the six input foundations (FND-001..006).", "curriculum", "Open Curriculum"],
  ["curriculum-b", "Curriculum domain B — Movement", "Movement foundations (FND-007..012) with simulator-linked practice.", "curriculum", "Open Curriculum"],
  ["curriculum-i", "Curriculum domain I — Replay & evidence literacy", "Replay-literacy subskills (FND-050..054) tied to the Replay Studio.", "curriculum", "Open Curriculum"],
  ["programme-anti-passive", "Movement programme — Anti-passive initiative", "Programme over the simulator's initiative challenges; sessions complete only when checkpoints are confirmed.", "simulator", "Open Movement simulator"],
  ["programme-edgeguard", "Movement programme — Edgeguard & stage return", "Edgeguard and recovery-route programme built on simulator challenges.", "simulator", "Open Movement simulator"],
  ["technique-library", "Technique library", "Sourced qualitative technique notes plus your own hypothesis-labelled entries.", "pro", "Open Foundations"],
  ["scenario-engine", "Scenario engine", "Recorded scenario attempts with step-through replay review.", "scenario", "Open Scenario engine"],
  ["director-focus", "Training Director — one focus", "Rule-based single-focus selection from your local evidence.", "pro", "Open Session studio"],
  ["match-notebook", "Match Intelligence — Match vault", "Match notes, scouting targets and pattern analysis over your recorded sessions.", "notebook", "Open Match vault"],
  ["replay-annotations", "Replay Studio — annotations & clips", "Timestamped user observations and review bookmarks on the replay clock.", "watch", "Open Replay data player"]
].map(([id, title, summary, relatedView, relatedLabel]) => rec(`training-${id}`, "training-link", title, summary,
  [
    `${relatedLabel} — this Atlas row deep-links to a live Forge workspace.`,
    "Training claims in Forge are drawn from its own sourced curriculum packs and your local evidence, never from community hype."
  ],
  { confidence: "high", verification: "in-app-derived", sourceTitle: "Forge workspaces (live)", sourceUrl: "", tags: ["training"], relatedView, relatedLabel }));

/* --------------------------------------------------------- input glyphs. */
export const ATLAS_INPUT_RECORDS = [
  ["move", "Move (left / right)", "Ground movement and air drift.", "moveLeft / moveRight"],
  ["jump", "Jump", "Jump input; also triggers wall jumps near walls.", "jump"],
  ["dodge", "Dodge / dash", "Dodge, dash and dash-jump source input.", "dodgeDash"],
  ["light", "Light attack", "Light attacks with direction shaping.", "lightAttack"],
  ["heavy", "Heavy attack", "Signatures (grounded) and recovery / ground pound (aerial).", "heavyAttack"],
  ["pickup-throw", "Pickup / throw", "Picks up items and weapons; throws the held weapon.", "pickupThrow"],
  ["drop", "Drop", "Drop through soft platforms; also part of fast-fall.", "drop"],
  ["aim-up", "Aim up", "Direction modifier used for up-aimed actions.", "aimUp"]
].map(([id, title, summary, mapping]) => rec(`input-${id}`, "input-glyph", title, summary,
  [`Maps to the Forge replay input flag \`${mapping}\` in the recorded input-state stream.`,
   "Replay flags record input states only — never positions, hitboxes or confirmed hits."],
  { verification: "in-app-derived", confidence: "high", sourceTitle: "Forge replay-binary decoder (live)", sourceUrl: "", tags: ["replay"] }));

