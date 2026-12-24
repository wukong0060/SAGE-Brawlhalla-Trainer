/**
 * Hattori Companion — knowledge library (v12.1.0).
 *
 * A curated, offline, provenance-tagged library the companion answers from.
 * Every entry carries a provenance tier and every answer cites the entries it
 * used. Four tiers, mirroring the Research Hub's honesty ladder:
 *
 *   official-notes        — official Brawlhalla patch notes / catalogue facts already recorded in this repo
 *   community-referenced  — community-documented mechanics (wiki and similar), no invented numbers
 *   public-science        — established, citable learning-science / health knowledge outside the game
 *   forge-doctrine        — Forge's own coaching method, explicitly labelled as our doctrine
 *
 * HARD RULES (test-enforced):
 *   - zero frame-data numbers, zero damage values, zero invented win rates or
 *     player/organisation claims (platform hard boundaries 3 and 5);
 *   - every id is unique and prefixed by domain code;
 *   - every entry has checkedOn as a strict YYYY-MM-DD date.
 */

import { ATLAS_LEGENDS, ATLAS_LEGEND_COUNT } from "../atlas-legends-data.js";

export const COMPANION_KNOWLEDGE_SCHEMA = "forge.companion-knowledge.v1";
export const COMPANION_KNOWLEDGE_VERSION = "Hattori library snapshot 2026-12-24 · legend gameplans + matchup theory + Morgwyn sync + patch 11.02 sync";
export const COMPANION_KNOWLEDGE_CHECKED_ON = "2026-12-24";

export const KNOWLEDGE_TIERS = Object.freeze({
  "official-notes": { label: "OFFICIAL NOTES", weight: 1.0 },
  "community-referenced": { label: "COMMUNITY-REFERENCED", weight: 0.8 },
  "public-science": { label: "PUBLIC SCIENCE", weight: 0.9 },
  "forge-doctrine": { label: "FORGE DOCTRINE", weight: 0.7 }
});

export const KNOWLEDGE_DOMAINS = Object.freeze([
  { id: "gaming-fundamentals", code: "GF", label: "Gaming fundamentals" },
  { id: "brawlhalla-systems", code: "BH", label: "Brawlhalla systems" },
  { id: "legend-gameplans", code: "LG", label: "Per-legend gameplans" },
  { id: "matchup-theory", code: "MU", label: "Matchup theory" },
  { id: "ranked-and-competition", code: "RC", label: "Ranked & competition" },
  { id: "training-science", code: "TS", label: "Training science" },
  { id: "pro-and-esports", code: "PE", label: "Pro play & esports" },
  { id: "mindset-and-health", code: "MH", label: "Mindset & health" },
  { id: "forge-platform", code: "FP", label: "Using Forge" }
]);

const STRICT_DATE = /^\d{4}-\d{2}-\d{2}$/;

const ENTRIES = [];
function entry(id, domain, topic, summary, keyPoints, tier, source, related = [], tags = []) {
  if (!STRICT_DATE.test(COMPANION_KNOWLEDGE_CHECKED_ON)) throw new Error("companion knowledge checkedOn must be YYYY-MM-DD");
  const record = {
    id, domain, topic, summary,
    keyPoints: Object.freeze([...keyPoints]),
    provenance: Object.freeze({ tier, source, checkedOn: COMPANION_KNOWLEDGE_CHECKED_ON }),
    related: Object.freeze([...related]),
    tags: Object.freeze([...tags])
  };
  ENTRIES.push(record);
  return record;
}

/* ---------------------------------------------------------------- gaming fundamentals */
entry("GF-001", "gaming-fundamentals", "Reaction time is a floor, not a ceiling",
  "Human simple reaction time is typically a couple hundred milliseconds, and it barely moves with practice. What separates players is not raw reaction speed but anticipation: reading patterns so the answer is prepared before the stimulus arrives.",
  ["Drill reading, not reflexes: name the option your opponent shows most and pre-commit the counter.", "Treat 'I was too slow' as 'I read it too late' first.", "Fatigue and tilt measurably slow responses — sleep and breaks are training tools."],
  "public-science", "established cognitive-science literature (simple/choice reaction time)", ["GF-002", "MH-007"], ["reaction", "anticipation", "reflex"]);
entry("GF-002", "gaming-fundamentals", "Anticipation beats reaction",
  "Choice reaction time grows with the number of possible options; cutting options is faster than moving faster. Pattern recognition converts a five-option read into a one-option reaction.",
  ["Track the opponent's habit, not their current move.", "Condition responses in Training Mode until the counter is automatic.", "Say the read out loud in review: 'they dodge-in when cornered' beats 'they're unpredictable'."],
  "public-science", "Hick's law (choice reaction time scales with option count)", ["GF-001", "BH-004"], ["anticipation", "reads", "decision-making"]);
entry("GF-003", "gaming-fundamentals", "Muscle memory needs stable conditions",
  "Motor programs consolidate when the input conditions stay consistent — same bindings, same hand position, same posture. Constantly changing setups silently restarts the learning curve.",
  ["Fix keybinds and stick to them for weeks, not days.", "Keep peripherals, grip and seating consistent.", "Re-learn deliberately after any hardware change instead of grinding ranked through it."],
  "public-science", "motor-learning literature (consistency and consolidation)", ["GF-004", "TS-001"], ["muscle-memory", "consistency"]);
entry("GF-004", "gaming-fundamentals", "Deliberate practice is specific, effortful and fed back",
  "Generic grinding plateaus quickly. Improvement comes from practice with a specific target, immediate honest feedback, and difficulty at the edge of current ability.",
  ["Define one measurable target per session before you queue.", "Use Forge's Training Lab review step as the feedback loop.", "If the drill feels comfortable, it is maintenance, not training."],
  "public-science", "deliberate-practice framework (Ericsson et al.)", ["TS-001", "TS-002"], ["deliberate-practice", "method"]);
entry("GF-005", "gaming-fundamentals", "Spaced repetition beats cramming",
  "Skills and knowledge consolidate better when revisits are spaced across days than when massed in one marathon. Short daily contact outperforms a weekly binge.",
  ["Revisit yesterday's focus for five minutes today, then move on.", "Schedule the same skill again after two or three days.", "Forge's practice cycles build the spacing for you."],
  "public-science", "spacing effect (distributed practice literature)", ["TS-014", "FP-004"], ["spacing", "retention"]);
entry("GF-006", "gaming-fundamentals", "Blocked practice acquires, interleaved practice transfers",
  "Repeating one drill in a block builds the motion fast but fades fast; mixing related situations under match-like conditions transfers to real games.",
  ["Block it first to acquire, then interleave it into free play.", "End every drill block with five minutes of live use.", "Test transfer: can you land it against a moving opponent, not a bag?"],
  "public-science", "motor-learning literature (contextual interference)", ["TS-003", "TS-016"], ["transfer", "interleaving"]);
entry("GF-007", "gaming-fundamentals", "The mental stack is limited — externalize decisions",
  "Working memory holds only a handful of active items. Players who consciously track mechanics, position, timer and opponent at once execute none of them well.",
  ["Automate mechanics first so attention is free for decisions.", "Prioritize: one attacking read, one defensive anchor thought.", "Write your two priorities on paper before a session."],
  "public-science", "working-memory capacity research", ["GF-002", "MH-008"], ["mental-stack", "attention"]);
entry("GF-008", "gaming-fundamentals", "Tilt narrows attention",
  "Frustration measurably narrows perception and biases decisions toward aggression. The skill is noticing tilt early and resetting, not pretending to be immune.",
  ["Name it: a silent 'I'm tilted' interrupts the spiral.", "Use a fixed reset ritual: breathe, sit back, one deep exhale.", "Use the stop rule after consecutive losses (see MH-001)."],
  "public-science", "affect and attention literature", ["MH-001", "MH-002"], ["tilt", "emotion"]);
entry("GF-009", "gaming-fundamentals", "Warm-ups ramp readiness",
  "Cold first matches are the classic losing-streak starter. A short progressive warm-up — slow to full speed, ending before play — measurably sharpens early execution.",
  ["Ten minutes: easy movement, then drill, then live pace.", "Warm up the mind too: review yesterday's focus note.", "Stop warming once you feel crisp — over-warming spends focus."],
  "public-science", "warm-up and readiness literature", ["TS-006", "MH-005"], ["warm-up"]);
entry("GF-010", "gaming-fundamentals", "Plateaus are consolidation, not verdicts",
  "Progress is not linear; long flat stretches while skills integrate are normal. The response is to vary practice conditions, not to panic-grind the same input.",
  ["Change one variable: stage, opponent style, drill format.", "Re-test with a recorded baseline so the plateau is visible, not imagined.", "Break the plateau with interleaved match play, not more reps of the same drill."],
  "public-science", "skill-acquisition literature (learning curves)", ["GF-006", "TS-010"], ["plateau", "progression"]);
entry("GF-011", "gaming-fundamentals", "Tight, honest feedback is the accelerator",
  "The gap between action and feedback is the strongest lever on learning speed. Vague feelings ('felt off') teach little; specific observations ('dodge-outpunished twice at ledge') teach a lot.",
  ["Record one concrete observation per session, not a mood report.", "Use the Replay Studio's annotations to bind feedback to timestamps.", "Reject feedback you cannot point to in a replay or note."],
  "public-science", "feedback (knowledge of results) literature", ["FP-002", "TS-009"], ["feedback"]);
entry("GF-012", "gaming-fundamentals", "Process goals outrank outcome goals",
  "'Reach Gold' is not directly actionable; 'land the dodge-read punish in 5 matches this week' is. Outcome goals set direction, process goals steer the day.",
  ["Convert every outcome goal into two process behaviours.", "Review process goals weekly; let the rank follow.", "Forge's one-focus doctrine is a process-goal machine."],
  "public-science", "goal-setting literature", ["FP-001", "TS-008"], ["goals"]);
entry("GF-013", "gaming-fundamentals", "Sleep consolidates motor learning",
  "Motor skills consolidate during sleep; late-night grind can erase the gains it produces. Consistent sleep is a performance investment, not lost practice time.",
  ["Protect a consistent sleep window, especially before competition.", "Practice earlier when a session matters.", "Treat tired queue as negative practice — it trains sloppy habits."],
  "public-science", "sleep and motor-consolidation literature", ["MH-004", "TS-014"], ["sleep", "recovery"]);
entry("GF-014", "gaming-fundamentals", "Hand health is a career skill",
  "Repetitive strain builds silently. Breaks, neutral wrist posture and stretching protect the instrument every input depends on; pain is a stop sign, not a badge.",
  ["Take a 5-minute break every hour of play.", "Keep wrists neutral, not bent, and shoulders relaxed.", "Persistent pain means stop and, if it lasts, see a professional."],
  "public-science", "ergonomics guidance (RSI prevention)", ["MH-006", "GF-015"], ["ergonomics", "injury-prevention"]);
entry("GF-015", "gaming-fundamentals", "Eyes follow the 20-20-20 rule",
  "Every 20 minutes, look at something 20 feet away for 20 seconds. Long unbroken screen focus degrades visual tracking — the exact skill aim-based play needs.",
  ["Set the Companion reminder timer for screen breaks.", "Blink deliberately during load screens.", "Dim the room glow, not the screen, to reduce strain."],
  "public-science", "20-20-20 eye-strain guidance", ["GF-014"], ["eyes", "breaks"]);
entry("GF-016", "gaming-fundamentals", "Stable frames beat peak frames",
  "Consistent frame pacing and a stable input chain matter more to execution than maximum FPS. Stutter costs reads; a steady input path costs nothing.",
  ["Cap or tune settings for stable frametimes, then leave them.", "Test input latency once with Device Intelligence's honest report and keep the setup fixed.", "Change hardware rarely and deliberately."],
  "forge-doctrine", "Forge guidance consistent with Device Intelligence boundaries", ["FP-001"], ["hardware", "latency"]);
entry("GF-017", "gaming-fundamentals", "Notes are external memory",
  "Written notes survive; recollections blur within days. A one-line session note builds a longitudinal record no replay statistic can replace.",
  ["One line per session: what you trained, what you saw.", "Review the week's notes before planning the next focus.", "Forge stores notes locally — keep them concrete and dated."],
  "forge-doctrine", "Forge coaching doctrine, aligned with journaling research", ["FP-001", "TS-017"], ["notes", "journaling"]);
entry("GF-018", "gaming-fundamentals", "Watch VODs with a question",
  "Passive watching feels productive and teaches little. Decide the question first — 'when do I dodge at ledge?' — and the footage becomes evidence instead of entertainment.",
  ["One question per viewing pass.", "Mark timestamps; Forge annotations bind notes to the playhead.", "Write the answer as a testable claim, then check it next session."],
  "forge-doctrine", "Forge doctrine aligned with structured video-review methods", ["FP-002", "TS-009"], ["vod", "review"]);

/* ---------------------------------------------------------------- brawlhalla systems */
entry("BH-001", "brawlhalla-systems", "Damage raises knockback; the ramp is a language",
  "Accumulated damage increases the knockback you take, which is why the same hit kills late and not early. Forge's white→yellow→orange→red→dark-red colour ramp is UI language for that idea — Forge replays carry no damage values, so no band is ever asserted from data.",
  ["Early stock: take space and play the percentages; late stock: respect every hit.", "Never claim exact damage numbers from replay data — the platform cannot see them.", "Use the ramp as vocabulary in notes: 'I died from orange onward'."],
  "forge-doctrine", "Forge UI doctrine; knockback-with-damage is community-documented", ["BH-002"], ["damage", "knockback"]);
entry("BH-002", "brawlhalla-systems", "KOs happen at the blastzones",
  "You lose a stock when knockback carries you past the stage boundary, not when a health bar empties. Everything defensive — dodges, jumps, recovery — buys distance back toward the stage.",
  ["Learn each stage's blastzone feel: some stages kill earlier than they look.", "Track your resource budget offstage (jumps, dodge, recovery) — the Edgeguard Lab models it.", "When cornered, spend resources to return, not to trade."],
  "community-referenced", "community-documented core knockout mechanic", ["BH-010", "BH-011"], ["stocks", "ko"]);
entry("BH-003", "brawlhalla-systems", "Dodges have windows, costs and a weakened second dodge",
  "A dodge grants brief invulnerability, then a recovery you can be punished in. The community wiki describes air dodges as shorter than ground dodges (exact frames are not published), and dodging twice within a short window weakens the second one.",
  ["Never panic-dodge twice in a row in the same spot — the read is free for the opponent.", "Punish recovery, not the dodge itself: act after the window closes.", "The Research Hub keeps the exact wiki wording with its source and date."],
  "community-referenced", "Brawlhalla Wiki — Dodge (in-repo record T3-dodge-frames)", ["BH-004", "BH-006"], ["dodge", "defense"]);
entry("BH-004", "brawlhalla-systems", "Four dodge directions, four standard reads",
  "Spot, in, up and out dodges each move differently, and each has a standard punish pattern catalogued per weapon in Forge's weapons catalog — spot ends where it began, in crosses through you, out creates space, up rises.",
  ["Drill one direction's punish per session, not all four.", "Watch for an opponent's favourite direction at low damage before trusting the read.", "The Combo Route Builder inherits provenance for every step it composes."],
  "forge-doctrine", "Forge weapons-catalog dodge-read entries (community-referenced)", ["BH-003", "FP-009"], ["dodge-read", "punish"]);
entry("BH-005", "brawlhalla-systems", "The weapon-throw rhythm is documented",
  "Weapon throws travel at 1.0× ground / 0.85× air / 1.10× descending speed, bounce at most twice, can be self-picked-up after ~11 frames and fade out after ~10 frames once down. The ~15f follow-up target is the documented rhythm drill.",
  ["Throw → run → pickup is a rhythm, not a reaction — drill it to a count.", "Descending throws are fastest; use them to catch landings.", "The Weapon-Throw Lab renders all three speeds and prints its 90-day review horizon."],
  "community-referenced", "Brawlhalla Wiki — thrown weapons (in-repo Weapon-Throw Lab provenance)", ["BH-010"], ["throws", "tempo"]);
entry("BH-006", "brawlhalla-systems", "Gravity cancel buys a different angle",
  "Dodging on the ground just before starting an air attack — the gravity cancel — changes your trajectory and timing enough to surprise reads. It costs the dodge and is expensive if it whiffs.",
  ["Use GC sparingly; predictable GCs get baited.", "Pair it with the catalogued anti-air bait entries (e.g. GC NSig).", "Verify any GC route in Training Mode before trusting it in ranked."],
  "community-referenced", "community-documented movement technique", ["BH-003", "BH-008"], ["gc", "movement"]);
entry("BH-007", "brawlhalla-systems", "Chase dodge and dash jumping are the movement spine",
  "Dashing immediately after a light attack (chase dodge) and dash-jumping convert offensive momentum into pursuit. Movement quality decides who controls the neutral before weapons matter.",
  ["Drill chase dodge strings in the Movement Simulator's calibration grid.", "Practice dash-jump spacing against a moving target, not a static bag.", "The movement sandbox is a study model — carry the feel to Training Mode."],
  "forge-doctrine", "Forge Movement Lab doctrine over community-documented techniques", ["FP-004", "BH-024"], ["movement", "dash"]);
entry("BH-008", "brawlhalla-systems", "Signatures are investments, not defaults",
  "Signature attacks hit harder and reach further but carry long recoveries that are punishable on whiff. The catalogued kill-confirm entries exist precisely because sigs are finishers, not openers.",
  ["Open neutral with lights; let sigs close stocks.", "Bait first: a whiffed sig against a ready opponent is a free punish.", "Track your own sig-whiff rate in notes rather than feelings."],
  "forge-doctrine", "Forge weapons-catalog kill-confirm doctrine", ["BH-004", "BH-015"], ["signatures", "punish"]);
entry("BH-009", "brawlhalla-systems", "Rising attacks and fast-falls change timing",
  "Attacking while rising and fast-falling alter the timing windows opponents must respect. These are movement-context tools, not separate moves.",
  ["Mix rising and falling aerials so your timing is not uniform.", "Fast-fall to force the opponent's anti-air to commit early.", "Practice both variants of each aerial in the simulator before match use."],
  "community-referenced", "community-documented aerial timing techniques", ["BH-007"], ["aerials", "timing"]);
entry("BH-010", "brawlhalla-systems", "Edgeguarding is a risk ledger",
  "Going offstage trades your safety for pressure. The Edgeguard Lab's four documented ledge states and two-role gauntlet model the decision, and its resource budget lives in the simulator — never claimed as replay-derived tracking.",
  ["Before leaving the stage, count your return resources.", "Disjoint, safe pokes beat deep commits against recovery-heavy opponents.", "Recovery-heavy foes: hold stage and throw instead of diving."],
  "forge-doctrine", "Forge Edgeguard Lab doctrine (Blueprint D)", ["BH-002", "BH-011"], ["edgeguard", "offstage"]);
entry("BH-011", "brawlhalla-systems", "Ledge states decide the interaction",
  "Forge's Edgeguard Lab documents four ledge states (hanging, standing at ledge, rising from hang, offstage below ledge) — the opponent's state, not a position number, decides your option set.",
  ["Name the state before acting: hanging ≠ rising.", "Wall-slip is modelled qualitatively — the wiki publishes no exact counter and none is invented here.", "Drill one state-transition punish per session in the gauntlet."],
  "forge-doctrine", "Forge Edgeguard Lab ledge-state model (community-informed)", ["BH-010"], ["ledge", "edgeguard"]);
entry("BH-012", "brawlhalla-systems", "Wall-slip punishes over-greedy wall play",
  "Repeated wall touches advance a warning sequence before jump and dodge privileges are revoked. The community wiki describes the stages qualitatively — Forge prints the same qualitative model with no invented counter.",
  ["Treat walls as resources: fewer, deliberate touches.", "Against wall-hugging edgeguards, wait out the slip sequence instead of racing it.", "The Edgeguard Lab's countdown is a study aid, not game telemetry."],
  "community-referenced", "Brawlhalla Wiki — Movement (in-repo record T3-wall-slip)", ["BH-011"], ["wall-slip", "recovery"]);
entry("BH-013", "brawlhalla-systems", "Fifteen catalogued weapons, one unarmed set",
  "Forge's catalog holds the 15 weapons plus the universal unarmed moveset available when your weapon is gone. Archetypes trade reach against speed — greatsword and rocket lance cover space, katars and gauntlets buy speed.",
  ["Learn two weapons deeply before adding a third.", "Unarmed is a real fallback: know its light string at least.", "The Weapon Interaction Matrix ships empty — it holds your self-reports, not matchup truth."],
  "forge-doctrine", "Forge weapons-catalog (15 weapons, validated)", ["FP-008", "BH-022"], ["weapons", "archetypes"]);
entry("BH-014", "brawlhalla-systems", "Reach buys neutral, speed buys punish",
  "Long-reach weapons claim space and force approaches; fast weapons turn opponent mistakes into damage. Know which side of the trade your loadout sits on and play that side.",
  ["With reach: deny approaches, throw, poke.", "With speed: bait commitment, then punish recovery.", "The catalog's positioning notes encode this per move."],
  "forge-doctrine", "Forge weapons-catalog doctrine", ["BH-013"], ["neutral", "archetypes"]);
entry("BH-015", "brawlhalla-systems", "Strings are tested, not assumed",
  "A true combo means the opponent cannot act between hits; most reported 'combos' are strings with escape windows. Forge's catalogued combo entries carry community-referenced, awaitingValidation provenance with the Training-Mode verification procedure printed on every row.",
  ["Verify in Training Mode before trusting any string in ranked.", "A balance patch invalidates patch-scoped rows until re-validated.", "Record which of your go-to strings actually held this patch."],
  "community-referenced", "Forge combo-catalog honesty class (awaitingValidation)", ["FP-009"], ["combos", "verification"]);
entry("BH-016", "brawlhalla-systems", "The ranked map pool rotates",
  "The community-documented Ranked 1v1 set runs 31 stages with rotation; two stages (Inverted Dracula's Castle, Halo) were removed by patches and are tracked as removedStages in Competitive Prep. Patch 11.01 (2026-11-18, official notes) rotated the Tournament and Standard pools and changed no legend/weapon balance; the ranked set above is not listed as changed — pools re-checked 2026-11-25. Patch 11.02 (2026-12-08, official notes re-checked 2026-12-24) lists no pool rotation, so the ranked set stands. The official catalogue is final.",
  ["Re-check striking preferences each season — the pool moves.", "Platform-heavy vs flat stages need different neutral plans.", "The Striking Simulator runs your local stage notes, never invented win rates."],
  "community-referenced", "community-documented ranked map set (in-repo Competitive Prep tracking; 11.01 rotation and 11.02 re-check from the official notes)", ["FP-006", "RC-004"], ["maps", "rotation"]);
entry("BH-017", "brawlhalla-systems", "Stances shift the stat spread",
  "Each legend spreads points across Strength, Dexterity, Defense and Speed, and stance cards redistribute that spread. The Legend Atlas holds the official infobox takeaways and its Stance & Stat Calculator computes what a stance changes from those official takeaways.",
  ["Pick stances to fix a felt weakness, not to chase a number.", "Strength affects damage, not movement — the simulator maps Dexterity/Speed/Defense only.", "Atlas rows are provenance-gated; zero frame-data or damage values are stored anywhere."],
  "official-notes", "Legend Atlas grounded in the official wiki snapshot 2026-11-13", ["FP-005", "BH-013"], ["stances", "stats"]);
entry("BH-018", "brawlhalla-systems", "2v2 is a stock economy",
  "Doubles rewards coordinated stock pressure over individual outplays: who takes the fight, who covers, when you trade stocks. Forge's Synergy Tracker aggregates your self-reported sessions and prints its method every time.",
  ["Agree the anchor/pressure split before queueing.", "Friendly-fire mistakes and conversion rate are the two numbers the tracker watches.", "Replays carry no team-damage events — the tracker runs on honest self-reports."],
  "forge-doctrine", "Forge 2v2 Synergy Tracker method", ["FP-007", "RC-014"], ["2v2", "synergy"]);
entry("BH-019", "brawlhalla-systems", "Respawn protection exists — respect it",
  "After a KO there is a brief invulnerable respawn window. Attacking the spawn is wasted pressure; positioning for the post-invulnerability moment is not.",
  ["Reset stage position during their spawn invulnerability.", "Time your approach to land as protection ends.", "Never read spawn invulnerability as a dodge read — different mechanic."],
  "community-referenced", "community-documented respawn behaviour", ["BH-003"], ["respawn", "defense"]);
entry("BH-020", "brawlhalla-systems", "Unarmed is a real moveset",
  "Losing your weapon does not leave you helpless: the unarmed kit has its own lights and throws, and a throw pickup returns your weapon. Know the unarmed string and the pickup rhythm.",
  ["Drill unarmed light strings so weapon loss is inconvenient, not fatal.", "The throw trio timings make weapon regain a rhythm drill.", "Practice the regain under pressure: it is the whole point."],
  "forge-doctrine", "Forge Weapon-Throw Lab doctrine over community-documented unarmed play", ["BH-005", "BH-013"], ["unarmed", "throws"]);
entry("BH-021", "brawlhalla-systems", "Hitstun creates the windows you punish",
  "Hits lock the opponent briefly (hitstun); long enough hitstun on early-damage hits is what makes strings possible. As damage rises, knockback grows and strings stop linking — that is the same mechanic as BH-001 viewed from the attacker.",
  ["Fresh-stock opponents hold longer strings; damaged opponents need reads instead.", "Do not repeat a string that stopped linking — switch to the dodge read.", "Frame-exact numbers stay out of Forge by design (hard boundary 3)."],
  "forge-doctrine", "Forge doctrine over community-documented hitstun behaviour", ["BH-001", "BH-015"], ["hitstun", "strings"]);
entry("BH-022", "brawlhalla-systems", "Depth beats breadth in your mains",
  "Two weapons and one or two legends trained to depth outperform a wide, shallow pool in ranked. Breadth is for learning concepts; depth is for climbing.",
  ["Pick mains that cover different reach/speed trades (BH-014).", "The Skill Passport's three systems show where your depth actually is.", "Switching mains resets the passport — decide deliberately."],
  "forge-doctrine", "Forge Skill Passport doctrine", ["FP-009"], ["mains", "specialization"]);
entry("BH-023", "brawlhalla-systems", "Cover one lane in 2v2",
  "Most team damage comes from both teammates covering the same threat and nobody covering the other. Assign lanes: one presses, one anchors throws and catches jumps.",
  ["Call the split in the first seconds of the match.", "If your partner chases, take stage and throws instead of chasing too.", "The Synergy Tracker's conversion metric reflects lane discipline over time."],
  "forge-doctrine", "Forge 2v2 Synergy Tracker doctrine", ["BH-018"], ["2v2", "roles"]);
entry("BH-024", "brawlhalla-systems", "Platforms change the neutral, not just the jumps",
  "Soft platforms alter approach angles, dodge destinations and anti-air values. The same weapon plays differently on platform-heavy vs flat stages.",
  ["On platform stages, drill the up-dodge punish — it is the standard answer there.", "Below a platform, claim ground; above, claim the drop timing.", "Re-check stage comfort notes when the pool rotates (BH-016)."],
  "forge-doctrine", "Forge stage doctrine consistent with the dodge-read catalog", ["BH-004", "BH-016"], ["platforms", "neutral"]);
entry("BH-025", "brawlhalla-systems", "Passive and pressure styles both cost something",
  "Pure passivity cedes tempo and map control; constant pressure feeds dodge reads to a ready opponent. The winning style alternates by the opponent's habits, not by mood.",
  ["Against trigger-happy foes, slow down and let them whiff.", "Against passive foes, claim space with throws and pokes.", "Match-intelligence reports describe input-state tendencies — they do not grade style quality."],
  "forge-doctrine", "Forge Match Intelligence doctrine", ["FP-002"], ["tempo", "style"]);
entry("BH-026", "brawlhalla-systems", "Patch 11.00/11.01/11.02 facts on record",
  "The official notes on record in this repo: Patch 11.00 (2026-10-13) shipped the Ascended Teros event; Patch 11.01 (2026-11-18) added the 71st legend Morgwyn the Dreadknight (Greatsword & Gauntlets, 5/8/3/6 — synced into the Legend Atlas from her official infobox) and started the In-Game Tournaments closed beta phase 1; Patch 11.02 (2026-12-08) brings the Brawlhalla x My Hero Academia crossover event and lists balance adjustments for Axe, Battle Boots, Blasters, Bow, Cannon, Gauntlets, Hammer, Katars, Rocket Lance, Scythe, Spear and Unarmed (no Sword, Orb, Chakram or Greatsword lines), graduates the weapon-spawn update into all queues with a Training Mode/replay spawn viewer, and moves In-Game Tournaments to Open Beta. Multiplayer Training-Mode plans remain announced for 2027. Balance specifics beyond the notes await in-game validation and are not invented here.",
  ["Treat unverified balance claims as noise until you test them in Training Mode.", "The Research Hub's official-notes records carry the source and date for each patch.", "Re-validate patch-scoped weapon and combo rows after 11.02 before trusting them."],
  "official-notes", "official Patch 11.00/11.01/11.02 notes (in-repo research records + brawlhalla.com/news/patch-1101-morgwyn and patch-1102-my-hero-academia)", ["BH-015", "FP-010"], ["patch", "morgwyn", "tournament-beta", "crossover", "open-beta"]);

/* ---------------------------------------------------------------- ranked & competition */
entry("RC-001", "ranked-and-competition", "Ranked seasons reset the climb",
  "Ranked play runs in seasons with resets and rewards between them. A reset resets the ladder, not your skill — treat early-season ladders as calibration, not verdicts.",
  ["Early season: calibrate, experiment, expect mixed lobbies.", "Late season: the ladder is denser — better measurement.", "Forge's rank tracking stays separate from official rank by design."],
  "community-referenced", "community-documented ranked season structure", ["RC-002"], ["ranked", "seasons"]);
entry("RC-002", "ranked-and-competition", "The ladder tiers: Bronze to Diamond",
  "The community-documented ranked ladder runs Bronze, Silver, Gold, Platinum and Diamond tiers, each with divisions. Tier tells you the room you are in; your notes tell you why you are in it.",
  ["Use tier as context for match difficulty, not identity.", "The Official Rank Mirror is a read-only view — Forge never writes to official rank.", "Practice League ratings (Glicko-2) are a separate system and stay provisional until placement."],
  "community-referenced", "community-documented rank tier names", ["RC-013", "FP-006"], ["ranks", "tiers"]);
entry("RC-003", "ranked-and-competition", "The stop rule protects your ladder",
  "Consecutive losses compound tilt into worse decisions and lower rank. A fixed stop rule — for example three losses in a row ends the session or forces a drill break — converts a spiral into a pause.",
  ["Set the rule before queueing, not during the tilt.", "Use the Companion timer to enforce the cooldown.", "After stopping, write one line: what repeated across the losses?"],
  "forge-doctrine", "Forge coaching doctrine (tilt management)", ["MH-001", "GF-008"], ["tilt", "stop-rule"]);
entry("RC-004", "ranked-and-competition", "Striking is a data-driven ritual",
  "Best-of-three striking follows a 1–2–1 ban pattern; the Striking Simulator renders it deterministically — same seed, same bans, test-pinned. Your strike calls should come from your own stage notes, never from invented win rates.",
  ["Keep per-stage notes; the board runs on them.", "The bundled sample profile is permanently labelled SAMPLE.", "Re-strike after pool rotations — old preferences go stale (BH-016)."],
  "forge-doctrine", "Forge Stage Striking Simulator method", ["FP-006", "BH-016"], ["striking", "stages"]);
entry("RC-005", "ranked-and-competition", "Counterpicks are plans, not vibes",
  "A counterpick combines stage choice and loadout choice made before the game starts. Decide both between games, in one sentence each, instead of reacting emotionally.",
  ["Write your two counterpick sentences during the load screen.", "Change one variable per counterpick so you can read the effect.", "The set-prep planner stores the plan where the next set can find it."],
  "forge-doctrine", "Forge Competitive Prep doctrine", ["FP-006"], ["counterpick", "prep"]);
entry("RC-006", "ranked-and-competition", "Know the eight tournament formats",
  "Forge's Tournament Simulation Centre runs single elimination, double elimination, round robin, Swiss, group stage, league season, invitational and custom — all as user-run records, never official results.",
  ["Double elimination: lose once and you continue in the losers bracket.", "Swiss: win counts pair you with similar records each round.", "Group stage + cross-paired knockout is the common big-event shape."],
  "forge-doctrine", "Forge Tournament Simulation Centre (8 formats)", ["RC-007", "RC-008"], ["tournament", "formats"]);
entry("RC-007", "ranked-and-competition", "Bracket reset is the standard rule",
  "In double elimination, if the losers-bracket finalist beats the winners-bracket finalist in the grand final, a bracket reset is played because both now have one loss. Forge pins the convention in test-enforced construction.",
  ["Expect the reset; pace your grand-final stamina for it.", "As the winners side, take the free scout game seriously.", "The bracket builder follows the alternating losers convention."],
  "forge-doctrine", "Forge Tournament Centre (standard alternating convention, test-pinned)", ["RC-006"], ["double-elim", "bracket-reset"]);
entry("RC-008", "ranked-and-competition", "Swiss rounds pair by record",
  "Swiss pairings match players with similar win counts each round, so every round stays meaningful without eliminations. Deterministic tiebreakers decide standings at the end.",
  ["Every round matters equally — there is no 'easy' Swiss round.", "Track your own tiebreak-relevant results honestly.", "Practice the format in the Tournament Centre before entering one."],
  "forge-doctrine", "Forge Tournament Centre (deterministic Swiss)", ["RC-006"], ["swiss"]);
entry("RC-009", "ranked-and-competition", "Seeding shapes the whole bracket",
  "Seeds distribute strong entrants so they meet late. Understand your seed before the event: it predicts your early opponents and your hardest path.",
  ["Snake-seeded groups feed cross-paired knockouts in the group format.", "Lower seed means you plan harder early rounds — prep accordingly.", "No entrant tendencies or win probabilities are invented anywhere in the bracket."],
  "forge-doctrine", "Forge Tournament Centre seeding", ["RC-006"], ["seeding"]);
entry("RC-010", "ranked-and-competition", "Event prep is a checklist, not nerves",
  "Before competing: read the exact ruleset (game settings, stage list, Bo-length), plan your striking notes, sleep, and rehearse the first 60 seconds of a set.",
  ["Ruleset surprises are the most avoidable losses.", "The Competitive Prep registry holds rulesets and the two removed stages.", "Prepare a one-line goal per set, not a rank outcome."],
  "forge-doctrine", "Forge Competitive Prep doctrine", ["RC-004", "FP-006"], ["prep", "ruleset"]);
entry("RC-011", "ranked-and-competition", "Structured partner practice beats random queue",
  "Scheduled matches with a partner who knows your focus produce more learning per hour than anonymous queue — the partner can repeat the exact situation you are training.",
  ["Ask partners for one specific repetition, not 'just games'.", "Alternate roles: they train their read against your habit too.", "Log each structured set in the Match Notebook while it is fresh."],
  "forge-doctrine", "Forge coaching doctrine", ["GF-006", "RC-018"], ["practice-partners"]);
entry("RC-012", "ranked-and-competition", "Ghost study needs real sources",
  "Studying a rival works on recordings and dated, user-supplied notes — Ghost Studio stores habits as self-reports and never invents tendencies. No live-ghost interface exists in the game; a replay or VOD is the material.",
  ["One habit per rival entry, with the timestamp you saw it on.", "Past-self ghosts (your older replays) are the cheapest, most honest rivals.", "Ghost overlay alignment is experimental and reports its own spread."],
  "forge-doctrine", "Forge Ghost Studio boundaries", ["FP-002"], ["ghosts", "rivals"]);
entry("RC-013", "ranked-and-competition", "Practice League ratings are honest and separate",
  "The FORGE Practice League runs real Glicko-2 over recorded practice matches — verified against Glickman's worked example. Ratings stay provisional until the placement series completes and are never presented as official Brawlhalla Elo.",
  ["Record every practice match, not just wins — the math needs the truth.", "Promotion/demotion are eligibility flags a human confirms.", "Skill Assessment reports per-category bands only; it refuses one overall number."],
  "forge-doctrine", "Forge Practice League (Glicko-2 verified)", ["RC-002"], ["glicko", "league"]);
entry("RC-014", "ranked-and-competition", "Duo teams need named roles",
  "The strongest duos run named roles — anchor (holds stage, throws, makes reads) and pressure (takes space, opens stocks). Roles flex per matchup but stay decided.",
  ["Pick roles by temperament as much as by weapon (BH-014).", "Review sets with the Synergy Tracker's printed method, not blame.", "Switching roles mid-set is a last resort, agreed out loud."],
  "forge-doctrine", "Forge 2v2 doctrine", ["BH-018", "BH-023"], ["2v2", "roles"]);
entry("RC-015", "ranked-and-competition", "Meta-reading is habit sampling",
  "A 'meta' is what opponents currently do often. You do not need tier lists — you need a note of the three habits you faced most this week and prepared answers for them.",
  ["Sample 10 matches, note the top three habits, drill two counters.", "Patch notes (BH-026) shift the sample — resample after each patch.", "Your Match Intelligence tendency reports describe your own inputs, not the meta."],
  "forge-doctrine", "Forge coaching doctrine", ["BH-026", "FP-002"], ["meta", "adaptation"]);
entry("RC-016", "ranked-and-competition", "Set structure: Bo3 and Bo5",
  "Tournament sets are usually best-of-three or best-of-five with striking between games. Bo3 rewards focused prep; Bo5 rewards depth and stamina.",
  ["Bo3: bank your one read early — there is less room to experiment.", "Bo5: plan energy; the longer set favours the fitter player.", "The in-game tournament beta preset is structure-only documentation here."],
  "community-referenced", "community-documented set-length conventions", ["RC-004"], ["bo3", "bo5"]);
entry("RC-017", "ranked-and-competition", "Between games, review one thing",
  "The 30–60 seconds between games in a set is review time: name the single habit that cost you the most and the one counter you will use. One thing — not a list.",
  ["Say it out loud: 'they dodge-out when cornered → dash punish'.", "Change one variable (RC-005), not your whole plan.", "Losses with a named cause end the spiral before it starts."],
  "forge-doctrine", "Forge coaching doctrine", ["MH-002"], ["review", "between-games"]);
entry("RC-018", "ranked-and-competition", "Report your own results honestly",
  "Brackets, leagues and notes are only as good as the honesty of the records in them. A win is a win, a loss is a loss, and practice matches count for the league math.",
  ["Record losses with one cause line — they train better than wins.", "The league's Glicko-2 math assumes honest inputs.", "Forge brackets are user-run competition records, never official results."],
  "forge-doctrine", "Forge Practice League + Tournament Centre doctrine", ["RC-013", "RC-006"], ["honesty", "records"]);
entry("RC-019", "ranked-and-competition", "Calibrate expectations to the ladder room",
  "Match difficulty tracks the tier you are in (RC-002). Strategies that free-win in one tier get punished in the next — re-read your habits every few tiers.",
  ["When a ranked wall appears, ask what the higher tier punishes in you.", "Your own tendency reports (input-state, honestly labelled) are the mirror.", "Expect to rebuild reads each tier — it is normal, not regression."],
  "forge-doctrine", "Forge coaching doctrine", ["RC-002", "GF-010"], ["ladder", "expectations"]);
entry("RC-020", "ranked-and-competition", "DQ and forfeit rules are ruleset facts",
  "Disqualification and forfeit conditions (lateness, pauses, no-shows) live in each event's ruleset, not in folklore. Read them once; they decide real sets.",
  ["Check pause rules before the set — accidental pauses can cost games.", "Late = DQ in most rulesets: arrive with buffer.", "The Competitive Prep registry stores the rulesets you play under."],
  "forge-doctrine", "Forge Competitive Prep doctrine", ["RC-010"], ["rules", "dq"]);

/* ---------------------------------------------------------------- training science */
entry("TS-001", "training-science", "Deliberate practice, defined",
  "Deliberate practice is purposeful, specific practice at the edge of ability with immediate feedback and room for repetition — not hours logged. Quality of the loop, not raw time, drives the curve.",
  ["One specific target per session (GF-004).", "Feedback within the session, not next week.", "Difficulty that fails sometimes: too easy teaches nothing, too hard teaches chaos."],
  "public-science", "Ericsson deliberate-practice framework", ["GF-004", "TS-002"], ["deliberate-practice"]);
entry("TS-002", "training-science", "Train at the learning edge",
  "Skills grow fastest when success sits around a moderate band — hard enough to fail sometimes, achievable enough to stay motivated. Pure wins and pure losses both teach less.",
  ["Pick drill difficulty where you succeed most but not all attempts.", "Escalate the drill the moment it becomes automatic.", "Forge's honest single-sample band caps exist to stop over-reading easy wins."],
  "public-science", "desirable-difficulty literature", ["TS-001", "TS-004"], ["difficulty", "edge"]);
entry("TS-003", "training-science", "Specificity: practice resembles performance",
  "The body and mind adapt to what is actually rehearsed. Static bag drills teach the bag; match-shaped practice — moving opponent, real spacing — teaches the match.",
  ["End every isolated drill with a live, match-shaped rep.", "Use the Scenario Lab for decision training, not just execution.", "Transfer problems are usually specificity problems."],
  "public-science", "training-specificity principle", ["GF-006", "TS-016"], ["specificity", "transfer"]);
entry("TS-004", "training-science", "Errors with feedback beat errorless drills",
  "Making mistakes and correcting them with fast feedback produces more durable learning than avoiding mistakes. The condition is that the error is surfaced, named and retried.",
  ["Let the attempt fail, name the failure, retry once — that is the loop.", "Replay annotations are the fastest error-surfacing tool in Forge.", "Hide-the-ball drills (no feedback) have their place — but only after feedback loops."],
  "public-science", "error-based learning literature", ["GF-011", "TS-002"], ["errors", "feedback"]);
entry("TS-005", "training-science", "Periodize the week",
  "Alternating heavier and lighter training days prevents plateaus and burnout the same way it does in physical sport. Every day maximal is a slow way to stall.",
  ["Two hard days, two medium, one light, one review, one rest — a template to bend.", "Hard days: ranked and gauntlet drills. Light days: movement and notes.", "The Workout Builder stores drillpacks so light days stay structured."],
  "public-science", "periodization principles adapted to practice load", ["TS-011", "TS-014"], ["periodization"]);
entry("TS-006", "training-science", "The session skeleton: warm → focus → free → review",
  "A repeatable session shape beats improvisation: short warm-up, one focused drill block, free play to integrate, and a written review line. The shape is the same at 30 minutes or 3 hours.",
  ["Warm 10 → focus 30–40 → free 20 → review 5 as a default split.", "The focus block has one success criterion written first (TS-008).", "The Companion's timers map naturally onto the four blocks."],
  "forge-doctrine", "Forge coaching doctrine over session-structure research", ["GF-009", "TS-008"], ["session-structure"]);
entry("TS-007", "training-science", "One focus per session — the Forge doctrine",
  "Spreading attention across five skills produces five partial improvements and no felt progress. One focus, one criterion, one review line is the compounding unit.",
  ["The Training Director's focus ledger enforces one focus at a time.", "Resist the urge to 'fix everything' after one bad loss.", "Next session's focus may repeat — repetition of a focus is normal, not failure."],
  "forge-doctrine", "Forge Training Director doctrine", ["FP-001", "TS-006"], ["focus"]);
entry("TS-008", "training-science", "Success criteria are written before practice",
  "'Get better at edgeguarding' is a wish. 'In the gauntlet, take stage position instead of diving against recovery-heavy foes in 6 of 8 rounds' is a criterion you can honestly grade.",
  ["Write criterion, measure, grade honestly, then stop.", "Bands are single-sample capped in Forge — they say so when one session cannot prove a trend.", "Criteria make reviews boring in the best way: checkable."],
  "forge-doctrine", "Forge curriculum band doctrine", ["TS-007", "FP-004"], ["criteria", "measurement"]);
entry("TS-009", "training-science", "Self-confrontation review works",
  "Watching your own recorded play with a specific question is one of the best-evidenced review techniques in sport psychology. Watching passively is not.",
  ["One question per pass (GF-018).", "Mark the three timestamps that answer it, then stop watching.", "Forge's Replay Studio binds your notes to the playhead — use it."],
  "public-science", "self-confrontation video feedback literature", ["GF-018", "FP-002"], ["video-review"]);
entry("TS-010", "training-science", "Mental reps complement physical reps",
  "Vividly rehearsing a decision or motion activates overlapping neural machinery with physical practice. It supplements reps for decisions and routines; it does not replace execution practice.",
  ["Rehearse the anti-tilt ritual and the first-60-seconds plan mentally.", "Visualize the dodge-read pattern, then land it live.", "Use it during rest windows and travel — it costs nothing."],
  "public-science", "mental-practice / imagery literature", ["TS-014"], ["visualization"]);
entry("TS-011", "training-science", "Burnout has early signs",
  "Dread before sessions, irritability during them, flat results after them — the triad precedes real burnout. The fix is a scheduled downshift, not more willpower.",
  ["Cut volume for a week before cutting passion.", "Light days (TS-005) are medicine, not slacking.", "If dread persists across weeks, take structured time off entirely."],
  "public-science", "burnout research in sport/esport contexts", ["TS-005", "MH-012"], ["burnout"]);
entry("TS-012", "training-science", "Systems beat streaks",
  "Streak-based motivation collapses at the first missed day and teaches all-or-nothing thinking. A system — fixed session skeleton, weekly review — absorbs bad days.",
  ["Plan the week, not the streak.", "A 10-minute session on a bad day keeps the system alive.", "Review weekly; adjust the system, not your identity."],
  "public-science", "habit-formation literature", ["TS-013", "GF-017"], ["habits", "systems"]);
entry("TS-013", "training-science", "Habit-stack the start",
  "Attaching practice to an existing anchor — 'after dinner I run my warm-up' — survives where raw willpower does not. The anchor does the remembering.",
  ["Pick a stable daily anchor and bolt the warm-up to it.", "Prepare the space in advance to lower the start cost.", "The Companion's daily reminders are anchor reinforcements, not substitutes."],
  "public-science", "habit-stacking research", ["TS-012"], ["habits"]);
entry("TS-014", "training-science", "Rest is part of the rep",
  "Consolidation between hard efforts is where gains are banked — in sleep (GF-013) and in breaks between blocks. Grinding through fatigue rehearses sloppy movement.",
  ["Short break every hour (GF-014, GF-015).", "Alternate hard and light days (TS-005).", "End sessions on a clean, successful rep when possible."],
  "public-science", "consolidation and distributed-practice literature", ["GF-013", "TS-005"], ["rest", "consolidation"]);
entry("TS-015", "training-science", "Rubrics beat vibes",
  "Scored rubrics with named levels convert 'felt okay' into checkable judgments. Forge's curriculum bands are rubric-backed, honestly single-sample capped, and print their method.",
  ["Grade with the rubric, then say why in one line.", "Rubric scores feed the recommendation loop only after honest grading.", "A rubric you disagree with is a rubric to revise — in the open."],
  "forge-doctrine", "Forge curriculum band doctrine", ["FP-004", "TS-008"], ["rubrics"]);
entry("TS-016", "training-science", "Transfer needs varied contexts",
  "A skill learned in one context stays in it. Varying stage, opponent style and drill format during practice is what makes skills available in matches.",
  ["Train each focus on at least two stage types.", "Vary opponent behaviour in the gauntlet, not just the drill.", "The Scenario Lab exists to vary the decision, not the execution."],
  "public-science", "transfer-of-learning literature", ["TS-003", "GF-006"], ["transfer", "variability"]);
entry("TS-017", "training-science", "Evidence journals build real confidence",
  "Confidence built on recorded evidence survives losses; confidence built on mood does not. The journal of criteria met and readings confirmed is the proof you show yourself.",
  ["One line per session (GF-017): criterion, result, next check.", "Re-read the journal before competition — it is your proof of work.", "Skill Passport snapshots make the trend visible over weeks."],
  "forge-doctrine", "Forge doctrine over self-efficacy research", ["GF-017", "FP-009"], ["confidence", "journaling"]);
entry("TS-018", "training-science", "External eyes catch blind spots",
  "Every player has habits they cannot see. A coach, partner or structured community review — with specific questions — surfaces them faster than solo grinding.",
  ["Ask reviewers one question, not 'any tips?'.", "Pair their observation with your replay evidence before acting.", "AI analyst output is labelled interpretation and is validated against your evidence registry — it never auto-writes."],
  "forge-doctrine", "Forge doctrine; AI boundary per platform hard rule 6", ["FP-013", "GF-011"], ["coaching", "feedback"]);

/* ---------------------------------------------------------------- pro play & esports */
entry("PE-001", "pro-and-esports", "The path to pro play is visible and long",
  "Competitive Brawlhalla runs community and official circuits that funnel toward the annual world championship event (BCX). Every stage of that path is public: open ladders, qualifiers, online brackets, live events.",
  ["Start with local/online weekly brackets before dreaming of finals.", "Read the current season's circuit structure from official sources, not memory.", "The in-game tournament beta (phase 1, 2026-11-18) is documented structure-only in Forge."],
  "community-referenced", "public tournament-structure knowledge; official notes in-repo for the beta", ["RC-006", "PE-008"], ["esports", "path"]);
entry("PE-002", "pro-and-esports", "Study one pro per weapon, actively",
  "Pick one strong player per weapon on your main list and study their neutral habits — when they approach, when they throw, when they reset. Copy principles, not inputs.",
  ["One player, one weapon, one question per pass (GF-018).", "Count tendencies across a set: 'approached after throw 6 times' beats 'they're aggressive'.", "Store findings as Ghost Studio entries with timestamps (RC-012)."],
  "forge-doctrine", "Forge doctrine over public VOD-review practice", ["GF-018", "RC-012"], ["pro-study"]);
entry("PE-003", "pro-and-esports", "Pro VODs teach decision quality, not combos",
  "What separates top players is rarely execution — it is decision quality: when to pressure, when to reset, when to take stage. Watch for the decisions, catalogued by situation.",
  ["Catalog by situation: 'cornered, low damage → they reset stage'.", "Note their dodge habits like you would a rival's (BH-004).", "Imitation of inputs without situations creates habits you cannot deploy."],
  "forge-doctrine", "Forge coaching doctrine", ["PE-002", "GF-002"], ["decision-making"]);
entry("PE-004", "pro-and-esports", "Patch adaptation speed is a pro skill",
  "After each patch the meta re-forms for everyone. Players who test changed mechanics early in Training Mode and update their reads first bank wins during the adaptation window.",
  ["Test your mains' key strings after every patch (BH-015 re-validation).", "Resample the habit meta for two weeks post-patch (RC-015).", "Re-read patch notes from official sources — the Research Hub keeps the record."],
  "forge-doctrine", "Forge doctrine", ["BH-026", "RC-015"], ["patches", "adaptation"]);
entry("PE-005", "pro-and-esports", "Scrim culture: scheduled, focused, reviewed",
  "Teams that improve run scheduled practice blocks with a focus each block and a short review after — the same session skeleton (TS-006) at team scale.",
  ["Set the block focus before the first game.", "Fifteen minutes of review closes the block; skip it and the block halves in value.", "Rotate who leads review — shared eyes find shared blind spots."],
  "forge-doctrine", "Forge doctrine over team-practice convention", ["TS-006", "RC-011"], ["scrims", "teams"]);
entry("PE-006", "pro-and-esports", "Duo coordination is drilled, not hoped for",
  "Synergy comes from rehearsed sequences: agreed openings, throw coverage, stock-trade decisions. The Synergy Tracker's metrics (conversion, friendly fire, stock share) describe what the drills should move.",
  ["Drill one coordinated opening per session with your partner.", "Review the printed method together, not vibes.", "Agree the reset phrase that ends a losing spiral mid-set (RC-003)."],
  "forge-doctrine", "Forge 2v2 Synergy Tracker doctrine", ["BH-018", "RC-014"], ["2v2", "drills"]);
entry("PE-007", "pro-and-esports", "Event day is a stamina event",
  "Long brackets punish unprepared energy management: sleep, food, movement between sets, and emotional pacing decide late-bracket performance as much as execution.",
  ["Plan food and movement like you plan warm-up.", "Between sets: short review (RC-017), not full replays.", "Guard the sleep window the week of the event (GF-013)."],
  "forge-doctrine", "Forge doctrine over esports-stamina convention", ["GF-013", "RC-017"], ["stamina", "events"]);
entry("PE-008", "pro-and-esports", "Org paths vary — verify everything",
  "Teams, academies and contracts differ by region and era; specifics change fast and Forge makes no claims about any organisation. Follow official announcements and treat every offer as a document to read carefully.",
  ["Never pay to try out — treat pay-to-play as a red flag.", "Ask for terms in writing before committing time.", "Build the record (results, notes) that any org would ask for."],
  "forge-doctrine", "Forge doctrine — no organisation claims are made", ["PE-001"], ["career"]);
entry("PE-009", "pro-and-esports", "Content creation doubles as review",
  "Publishing your matches (clips, breakdowns) forces the articulation that solidifies learning — explaining a decision out loud is the strongest self-review there is.",
  ["One clip + one sentence of why per session is enough.", "Explain losses too: the audience you are teaching is you.", "Replay clips export exists for exactly this."],
  "forge-doctrine", "Forge doctrine over learning-by-teaching research", ["FP-002", "GF-017"], ["content", "review"]);
entry("PE-010", "pro-and-esports", "Integrity is non-negotiable",
  "Ranked integrity — no automation, no cheating, no exploits — is both a rule and a performance stance: every crutch removes a skill you will need later. Forge's own boundary is the same: no automation, no input injection.",
  ["Play clean; report what you find instead of using it.", "Anti-cheat context matters for overlay/companion tooling — Forge's live companion is designed EAC-safe and label-honest.", "Your results are only worth what their honesty is worth."],
  "forge-doctrine", "Forge platform hard boundary 4", [], ["integrity"]);
entry("PE-011", "pro-and-esports", "Regions run different scenes",
  "Tournament density, metas and online cultures differ by region. Follow your region's circuit first — travel and latency realities decide what is practical.",
  ["Find your region's weekly bracket and make it a habit.", "Cross-region VOD study is free; cross-region grinding usually is not.", "Track the stage pool per event — striking notes are event-scoped (RC-004)."],
  "forge-doctrine", "Forge doctrine", ["RC-004"], ["regions"]);
entry("PE-012", "pro-and-esports", "Rival files are living documents",
  "A rival study file (Ghost Studio) grows every time you meet them: one habit, one timestamp, one planned answer. Three sets against the same rival should visibly shrink their habit list.",
  ["Update after every encounter while memory is fresh.", "Retire habits you have confirmed are fixed answers.", "Self-report stamps keep the file honest (RC-012)."],
  "forge-doctrine", "Forge Ghost Studio doctrine", ["RC-012"], ["rivals"]);
entry("PE-013", "pro-and-esports", "The post-loss protocol",
  "Pros process losses fast: one-line cause, one fix, next task. Long rumination teaches the emotion, not the lesson.",
  ["Write the one-line cause while the set is fresh.", "Book the fix as the next session's focus (TS-007).", "Then stop — the stop rule applies to analysis too (RC-003)."],
  "forge-doctrine", "Forge coaching doctrine", ["RC-003", "TS-007"], ["losses"]);
entry("PE-014", "pro-and-esports", "Off-seasons are training investments",
  "Sustained top performance includes deliberate down-periods: recovery, broad learning, and returning to fundamentals. Year-round peak is a burnout recipe (TS-011).",
  ["Schedule a light week monthly and a real off-week seasonally.", "Use off-weeks for VOD study and variety play, not ranked grind.", "Return blocks start with fundamentals, not ranked calibration."],
  "forge-doctrine", "Forge doctrine over periodization practice", ["TS-005", "TS-011"], ["off-season"]);
entry("PE-015", "pro-and-esports", "The ceiling is decisions",
  "Past a competence threshold, nearly every measurable gap between good and great players is decision quality under pressure — which is trainable through scenario work, review and reps at the edge (TS-002).",
  ["When stuck, ask 'what decision was wrong?', not 'what input was missing?'.", "Decision drills: Scenario Lab, dodge reads, neutral reset rules.", "Execution problems that persist are usually decision problems wearing a disguise."],
  "forge-doctrine", "Forge coaching doctrine", ["GF-002", "TS-003"], ["decisions", "ceiling"]);
entry("PE-016", "pro-and-esports", "Fundamentals compound; techs decorate",
  "Movement quality, spacing discipline, dodge-punish habits and stage control decide far more sets than any single technique. Techs are worth adding only on top of fundamentals.",
  ["Audit fundamentals each month before learning a new tech.", "One new tech per week maximum while it integrates.", "The Movement Simulator and Scenario Lab exist because fundamentals are trainable."],
  "forge-doctrine", "Forge coaching doctrine", ["BH-007", "TS-003"], ["fundamentals"]);

/* ---------------------------------------------------------------- mindset & health */
entry("MH-001", "mindset-and-health", "The tilt protocol",
  "Name the emotion out loud, breathe slow (longer exhale), sit back from the screen, and apply the stop rule (RC-003) if it recurs. Tilt is physiological; the counters are physiological too.",
  ["Four counts in, six counts out, three cycles.", "Say the name: 'tilted' interrupts the loop.", "A drill block is a better pause than another ranked game."],
  "public-science", "emotion-regulation literature (labelling, breathing)", ["RC-003", "GF-008"], ["tilt"]);
entry("MH-002", "mindset-and-health", "Judge decisions, not outcomes",
  "A correct play that lost the exchange is still correct; a bad habit that won is still a bad habit. Outcome bias is how losing streaks teach wrong lessons.",
  ["Grade by process: was the read justified by observed habit?", "Write decisions, not results, in the notebook.", "Variance exists — sample size before verdicts (your own reports are single-sample capped)."],
  "public-science", "outcome-bias literature", ["RC-017", "GF-011"], ["variance"]);
entry("MH-003", "mindset-and-health", "Compare to yesterday's you",
  "Rank comparison and pro comparison are directionally useful and personally corrosive when habitual. The only stable baseline is your own recorded trend.",
  ["Skill Passport snapshots and session notes are the trend.", "A bad week inside an improving month is still progress.", "Use others as study material (PE-002), not as judgment."],
  "forge-doctrine", "Forge doctrine over self-referenced evaluation", ["FP-009", "GF-017"], ["comparison"]);
entry("MH-004", "mindset-and-health", "Sleep hygiene for gamers",
  "Consistent bed/wake times, a dark cool room, and no screens in the last half hour before bed. For a competitive player, sleep is the highest-leverage free performance upgrade.",
  ["Fix wake time first; bed time follows.", "Late ranked sessions cost double: sloppy practice tonight, weak consolidation tonight.", "Before events, prioritize sleep over extra queue every time."],
  "public-science", "sleep-hygiene guidance", ["GF-013"], ["sleep"]);
entry("MH-005", "mindset-and-health", "Between sets: move, drink, look far",
  "Short physical resets — stand, water, look out a window — restore attention measurably between matches. Five minutes of nothing beats five minutes of doomscroll.",
  ["Stand and walk for the whole between-set break.", "Water within reach at every session.", "20-20-20 during queue times (GF-015)."],
  "public-science", "attention-restoration guidance", ["GF-015", "MH-006"], ["breaks"]);
entry("MH-006", "mindset-and-health", "Wrist care protocol",
  "Neutral wrist position, relaxed shoulders, hourly breaks and gentle stretches before sessions. Any persistent tingling or pain: stop and get it checked — early care prevents months off.",
  ["Stretch gently warm hands, never into pain.", "Elbows supported; wrists straight through the input chain.", "Pain that outlasts the session is a medical question, not a toughness question."],
  "public-science", "RSI-prevention ergonomics guidance", ["GF-014"], ["wrists", "ergonomics"]);
entry("MH-007", "mindset-and-health", "Box breathing for pre-match nerves",
  "Four counts in, four hold, four out, four hold — a few cycles measurably settles arousal before a set. Use the same number every time; the ritual matters as much as the breath.",
  ["Run it in queue and between games.", "Pair with the reset ritual (MH-001).", "Nerves are fuel; the protocol decides their direction."],
  "public-science", "paced-breathing research", ["MH-001", "MH-008"], ["breathing", "nerves"]);
entry("MH-008", "mindset-and-health", "A pre-match ritual you own",
  "The same short sequence every time — posture check, breath cycle, one-line goal — makes the first game of every set start from the same baseline. Rituals automate the mental stack's setup (GF-007).",
  ["Keep it under sixty seconds and identical every time.", "The one-line goal is process, not outcome (GF-012).", "Change the ritual only deliberately, never mid-event."],
  "forge-doctrine", "Forge doctrine over pre-performance-routine research", ["GF-007", "MH-007"], ["ritual"]);
entry("MH-009", "mindset-and-health", "Mute early, play your game",
  "Hostile chat costs attention and invites tilt. Muting is not sensitivity; it is stack hygiene (GF-007). Your performance is the reply.",
  ["Mute at the first hostile line — no negotiation.", "In 2v2, agree comms etiquette with your partner instead (BH-023).", "Post-match report actual abuse; ignore bait."],
  "forge-doctrine", "Forge doctrine", ["GF-007"], ["comms"]);
entry("MH-010", "mindset-and-health", "Evidence-based confidence",
  "Confidence statements need citations: criteria met, reps landed, reads confirmed. This is the same honesty rule as the platform's evidence registry, applied to yourself.",
  ["Before an event, re-read your journal (TS-017) — not your rank.", "Doubt is answered with data, not affirmations.", "Arrogance is confidence without citations — keep the citations."],
  "forge-doctrine", "Forge doctrine", ["TS-017", "GF-012"], ["confidence"]);
entry("MH-011", "mindset-and-health", "Consistent reps over perfect reps",
  "Chasing the flawless execution every rep slows the loop and feeds perfectionism. Consistent, honest, repeated reps — including ugly ones — build the durable version.",
  ["Let ugly reps count when the decision was right (MH-002).", "Fix one flaw at a time; perfectionism fixes none.", "The band system caps single-session over-reading for the same reason."],
  "public-science", "skill-acquisition literature", ["TS-002", "MH-002"], ["perfectionism"]);
entry("MH-012", "mindset-and-health", "Shrink the next step when motivation dips",
  "Motivation follows action more than it precedes it. On flat days, shrink the session to its smallest honest unit — one drill block, ten minutes — and start.",
  ["Ten minutes counts; the system stays alive (TS-012).", "Note the dip in the journal; patterns in dips are data.", "If flat days cluster, run the burnout triad check (TS-011)."],
  "public-science", "behavioural-activation research", ["TS-011", "TS-012"], ["motivation"]);
entry("MH-013", "mindset-and-health", "Celebrate process wins out loud",
  "Marking criteria met — not just rank gained — trains the brain to value the controllable. The Companion's celebrating state exists because marking wins is training, not decoration.",
  ["Say the win line when a criterion lands.", "Log it: one line in the journal (TS-017).", "Uncelebrated progress is the fastest route to 'nothing is working'."],
  "forge-doctrine", "Forge doctrine over reinforcement research", ["TS-017", "GF-012"], ["reinforcement"]);
entry("MH-014", "mindset-and-health", "End every session with one line",
  "The last action of a session is writing one line: what you trained, what you saw, the next check. It closes the loop, feeds next session's focus, and takes thirty seconds.",
  ["Write it before closing the game, not after.", "The Companion and Training Director read these lines forward.", "No line = the session did not fully happen, from a learning view."],
  "forge-doctrine", "Forge coaching doctrine", ["GF-017", "TS-007"], ["review", "journaling"]);

/* ---------------------------------------------------------------- forge platform */
entry("FP-001", "forge-platform", "The one-focus loop is the engine",
  "Forge's core loop: the Training Director holds ONE focus, you practice it, you review it, the ledger records it. Recommendation → practice → review is the whole product in one sentence.",
  ["Check the focus ledger before every session.", "Review honestly; the loop only works on truthful input.", "Everything else in Forge feeds this loop."],
  "forge-doctrine", "Forge Training Director doctrine", ["TS-007", "FP-004"], ["focus", "loop"]);
entry("FP-002", "forge-platform", "Replay Studio workflow",
  "Import → diagnostics (format/checksum verified) → stage input-lanes → annotations at playhead timestamps → clips → exported report. The viewer plays recorded input states; it is not game footage and says so everywhere.",
  ["Import the replay, read the diagnostics first.", "Annotate at timestamps while watching — binding is the point.", "Export the Markdown report for any review you share."],
  "forge-doctrine", "Forge Replay Studio documentation", ["GF-018", "TS-009"], ["replays"]);
entry("FP-003", "forge-platform", "What a .replay can and cannot show",
  "Brawlhalla .replay files carry timestamped input-state snapshots and events — no positions, hitboxes, damage, reaction times or confirmed hits. Every Forge tool respects this; the AI is instructed to say 'recorded input flags', never 'attacks landed'.",
  ["Five analytics concepts stay BLOCKED by design until a real positional source exists.", "Cinema render = input-state visualization with an honesty watermark, not footage.", "Anyone promising positions from replays is selling something."],
  "forge-doctrine", "Forge platform hard boundary 1", ["FP-002"], ["honesty", "boundaries"]);
entry("FP-004", "forge-platform", "The curriculum: 12 domains, 46 subskills",
  "The authored curriculum covers inputs, movement, replay literacy and domains C–L (spacing, conversions, dodge reading, disadvantage, edgeguarding, signature discipline, adaptation, tournament prep, mindset, reflection). Lessons carry sources; practice is real-workspace; assessments are rubric-backed.",
  ["Foundation rows still unauthored stay SPECIFIED_ONLY — nothing is faked.", "Bands are honest and single-sample capped.", "Progression links are enforced: no skipping the gate."],
  "forge-doctrine", "Forge curriculum pack v1.1.0", ["TS-015", "FP-001"], ["curriculum"]);
entry("FP-005", "forge-platform", "Legend Atlas & the Stance Calculator",
  "615 provenance-gated records grounded in the official wiki snapshot 2026-11-13, re-checked 2026-11-24 to sync the 71st legend (Morgwyn, Patch 11.01), 2026-11-25 to record the official 11.01 patch facts (tournament beta, pool rotations, no balance changes) and 2026-12-24 to record Patch 11.02 (balance adjustments across twelve weapon/unarmed entries, weapon-spawn viewer, In-Game Tournaments Open Beta): legends, weapons, and the Stance & Stat Calculator computed from official infobox takeaways. Zero frame-data, damage or force values are stored anywhere — test-enforced.",
  ["Use the calculator before picking a stance (BH-017).", "Combo rows are community-referenced, low confidence, awaitingValidation — with the verification procedure on every row.", "Local vector art mode runs the Atlas with zero third-party artwork."],
  "official-notes", "Legend Atlas dataset (official wiki snapshot 2026-11-13)", ["BH-017", "BH-015"], ["atlas", "stances"]);
entry("FP-006", "forge-platform", "Striking board & Competitive Prep",
  "The Stage Striking Simulator runs the community-documented 31-stage pool with your own per-stage notes, deterministic 1–2–1 / Bo5 patterns and a labelled sample profile. Competitive Prep holds rulesets, striking and set-prep planners, tracks the two patch-removed stages, records the official 11.01 in-game tournament pools + closed-beta details (patch-tagged, checked 2026-11-25), and the 11.02 Open Beta facts in inGameTournaments.openBeta (peak-Elo seeding, loser strikes maps first; patch-tagged, checked 2026-12-24).",
  ["Feed it notes; it prints its method with every rating.", "The sample profile is permanently labelled SAMPLE.", "Removed stages are tracked as removedStages (BH-016); the 11.01 official pool rotation sits in the registry's inGameTournaments entry and the 11.02 Open Beta facts in its openBeta field."],
  "forge-doctrine", "Forge Stage Striking Simulator documentation", ["RC-004", "RC-010"], ["striking", "prep"]);
entry("FP-007", "forge-platform", "2v2 Synergy Tracker",
  "Aggregates self-reported doubles sessions into conversion rate, friendly-fire rate, stock share and a Sync Rating band — with the method printed on every view. Replays carry no team-damage events, so honesty is the input format.",
  ["Report sessions right after playing them.", "The sample profile's numbers (78.5% conversion, 1.8 friendly fire, 52/48 stock share) are labelled sample — yours will differ.", "The rating is a thinking tool over your data, not a leaderboard."],
  "forge-doctrine", "Forge Synergy Tracker documentation", ["BH-018", "RC-014"], ["2v2", "synergy"]);
entry("FP-008", "forge-platform", "Weapon Interaction Matrix",
  "A 15×15 self-report matrix of what YOU experienced per matchup. Ships empty (zero pre-filled opinions), pairs normalise to unordered keys, aggregates print their method, and any pair below three notes is PROVISIONAL. Empty cells are unknown — never zero.",
  ["One dated note per matchup after real sets.", "Patch-scoped: re-note after patches (BH-026).", "This is a memory aid, not a matchup-truth database."],
  "forge-doctrine", "Forge Weapon Matrix documentation", ["BH-013", "FP-009"], ["matchups"]);
entry("FP-009", "forge-platform", "Combo Route Builder & Skill Passport",
  "The Route Builder composes only catalogued entries — free-text moves are structurally impossible, so unverified combos cannot be smuggled in; every step inherits provenance and prints its verification procedure. The Skill Passport tracks coverage across three separate systems with snapshot history.",
  ["Build routes from catalogued, verified entries only.", "Passport systems stay separate: verified ≠ self-reported ≠ assessed.", "Route damage bands are styling labels — no damage values exist."],
  "forge-doctrine", "Forge Builder Suite documentation", ["BH-015", "TS-017"], ["routes", "passport"]);
entry("FP-010", "forge-platform", "Backups cover everything",
  "The backup engine's store registry (51 keys as of v12.0.0, including the three Hattori Companion stores) is machine-verified against the source tree both ways — no misses, no phantoms. Export → SHA-256 preview → conflict-aware apply; restore accepts older archives' forge.* keys.",
  ["Export a backup before major workspace changes.", "The preview shows adds and conflicts before anything applies.", "Archives exported before v11.1.0 stay valid."],
  "forge-doctrine", "Forge workspace-backup engine (REC-049)", ["FP-011"], ["backup"]);
entry("FP-011", "forge-platform", "Running Forge: launchers and ports",
  "START-FORGE.cmd / start-forge.sh gate Node 20+, install and build on first run, and start the local server on 4173 — a second instance scans forward (4174) and prints why. The local server hosts the fail-closed AI and Brawlhalla API bridge.",
  ["One server per workspace; the launcher handles the rest.", "The Brawlhalla API bridge stays fail-closed 503 until you set FORGE_BRAWLHALLA_API_KEY — by design.", "AI surfaces degrade honestly without a provider; the deterministic coach never needed one."],
  "forge-doctrine", "Forge launcher suite + server documentation", ["FP-013"], ["launcher", "server"]);
entry("FP-012", "forge-platform", "The Hattori Companion (this panel)",
  "The Companion is a deterministic, offline coach: it answers from the knowledge library, sets reminders and timers, remembers what you tell it, keeps a trust meter, and shows up for check-ins. It needs no AI provider and never contacts anything.",
  ["Ask it game/training questions — it cites its sources.", "Say 'remind me at 7pm to drill throws' or 'set a timer for 10 minutes'.", "Tell it 'remember that my main is Hattori' — memory is local and wipeable."],
  "forge-doctrine", "Forge Companion engine v1", ["FP-013"], ["companion"]);
entry("FP-013", "forge-platform", "The AI layer is optional and fail-closed",
  "The LLM analyst/debrief/chat run server-side with keys you configure; output must pass the evidence contract or is visibly discarded; replies are labelled interpretation and never auto-written to evidence stores. Without a provider, everything degrades honestly and the deterministic tools keep working.",
  ["The Companion (FP-012) is the always-available layer; the LLM dock is the optional layer.", "Credentials never touch the browser.", "Rejections are shown as rejections — nothing is silently dropped."],
  "forge-doctrine", "Forge platform hard boundary 6", ["FP-012"], ["ai", "boundaries"]);
entry("FP-014", "forge-platform", "Global search finds your workspace",
  "The command palette (and global search) indexes Codex records, techniques, reports, replays, knowledge and drills with scored ranking and deep links. Escape closes the palette.",
  ["Ctrl/Cmd+K is faster than navigating.", "Search reaches every destination's content.", "Deep links open the exact record — use them in notes."],
  "forge-doctrine", "Forge global-search documentation", [], ["search"]);

/* ---------------------------------------------------------------- per-legend gameplans (v12.1.0)
 *
 * Domain "legend-gameplans" (LG). Two layers, both doctrine-tier and honest
 * about their provenance:
 *
 *   1. LG-001..LG-010 — hand-written methodology: what a gameplan is, how the
 *      recorded stat spread shapes it, how it is tested and adapted.
 *   2. LG-101+ — one composed gameplan per legend in the Legend Atlas
 *      (official wiki snapshot 2026-11-13, count-derived — 71 legends since
 *      the Morgwyn sync on 2026-11-24). The composition uses
 *      ONLY recorded data (weapons + stat spread) plus the hand-written
 *      per-weapon doctrine table below. No frame data, no damage values, no
 *      win rates — the same hard boundaries as every other entry.
 */

const WEAPON_ALIASES = Object.freeze({
  "sword": "Sword", "spear": "Spear", "hammer": "Hammer", "bow": "Bow",
  "blasters": "Blasters", "rocket lance": "Rocket Lance", "lance": "Rocket Lance",
  "scythe": "Scythe", "gauntlets": "Gauntlets", "axe": "Axe", "orb": "Orb",
  "greatsword": "Greatsword", "katars": "Katars", "cannon": "Cannon",
  "chakram": "Chakram", "battle boots": "Battle Boots"
});

function canonicalWeapon(raw) {
  const key = String(raw ?? "").trim().toLowerCase();
  const canonical = WEAPON_ALIASES[key];
  if (!canonical) throw new Error(`unknown weapon in the legend atlas: ${raw}`);
  return canonical;
}

/**
 * Per-weapon doctrine: how the weapon wants its neutral played and how it
 * prefers to close a stock. Hand-written Forge doctrine over community-
 * documented archetype traits — deliberately qualitative, no numbers.
 */
export const LEGEND_GAMEPLAN_WEAPON_DOCTRINE = Object.freeze({
  "Sword": {
    neutral: "win the neutral with short, safe light strings and quick chase-dodge pursuit; the sword rewards clean fundamentals over risk",
    kill: "close stocks with read-based signature finishes once the opponent's dodge habit shows — the sword's strings feed those reads"
  },
  "Spear": {
    neutral: "claim space with the spear's long reach: poke from the edge of their range and deny approaches before they start",
    kill: "use the spear's launch angles for ceiling and offstage finishes; a cornered opponent has nowhere to escape its arcs"
  },
  "Hammer": {
    neutral: "threaten space with the hammer's wide swings and punish every dodge commitment the opponent makes inside your range",
    kill: "convert dodge reads into knock-out signatures and offstage swings; the hammer makes one good read count for a whole stock"
  },
  "Bow": {
    neutral: "zone with angled shots and repositioning strings that keep the opponent answering the bow instead of closing distance",
    kill: "stack pressure until the opponent's options shrink, then finish with a read-based heavy rather than a hope"
  },
  "Blasters": {
    neutral: "hold midrange with beam pressure and retreat strings; make the opponent travel through your pressure to reach you",
    kill: "finish with read-based signatures once the opponent respects the pressure — the blasters punish hesitation in that pocket"
  },
  "Rocket Lance": {
    neutral: "cover distance in committed bursts that force the opponent to respect the line; reset spacing after each burst",
    kill: "take found reads offstage and into the wall — the lance turns a small read into an early knock-out better than most"
  },
  "Scythe": {
    neutral: "fish for dodge reads with sweeping arc control and strings that end in active catches; the scythe feeds on habits",
    kill: "convert each caught dodge into an offstage or ceiling finish; a scythe read near the edge is usually the stock"
  },
  "Gauntlets": {
    neutral: "get inside the opponent's weapon arc and stay there with tight, linking pressure they cannot comfortably answer",
    kill: "carry the opponent to the wall or ceiling with fast pressure and finish when their dodge options run out"
  },
  "Axe": {
    neutral: "control space with wide arcs and accept even trades inside your range; the axe's coverage wins the exchange war",
    kill: "look for side and ceiling finishes once the opponent is cornered — the axe's arcs cover the exits they have left"
  },
  "Orb": {
    neutral: "mix angles and movement so the opponent cannot line up a clean answer; the orb plays the lines others forget",
    kill: "turn angle confusion into offstage and top-corner finishes; catch landings and recoveries with the same angles"
  },
  "Greatsword": {
    neutral: "bully ranges with staggered timing and long reach; make the opponent guess which part of the greatsword's rhythm they face",
    kill: "use the timing mix to land heavy finishes the opponent cannot comfortably time — patience is the greatsword's kill condition"
  },
  "Katars": {
    neutral: "overwhelm with the fastest strings in the catalog and constant chase pressure; deny the opponent a reset moment",
    kill: "convert string pressure into wall carries and dodge-read finishes; katars thrive once the opponent is scrambling"
  },
  "Cannon": {
    neutral: "hold midrange with heavy arcs and pushes that reset spacing; the cannon decides where the exchange happens",
    kill: "finish with read-based heavies once the opponent is pushed toward the edge — the cannon's arcs cover the corner"
  },
  "Chakram": {
    neutral: "attack from returning angles the opponent does not cover; the chakram's trajectories create unusual lines of pressure",
    kill: "catch recoveries and landings with the returning arc; patience with the angles converts into offstage finishes"
  },
  "Battle Boots": {
    neutral: "apply precise kick pressure with clean spacing traps; the boots punish overextension at exact ranges",
    kill: "finish with well-shaped read-based heavies; the boots' precision makes late-stock reads land where aimed"
  }
});

/**
 * Stat-spread doctrine. The archetype comes from the recorded four-stat
 * spread (ties break toward the earlier of speed > strength > defense >
 * dexterity — deterministic and documented).
 */
export const LEGEND_GAMEPLAN_STAT_PRIORITY = Object.freeze(["speed", "strength", "defense", "dexterity"]);
export const LEGEND_GAMEPLAN_STAT_DOCTRINE = Object.freeze({
  speed: {
    archetype: "tempo skirmisher",
    spreadLine: "a recorded spread that leans speed",
    plan: "play the tempo game: force whiffs with movement and punish them; never take even trades"
  },
  strength: {
    archetype: "heavy finisher",
    spreadLine: "a recorded spread that leans strength",
    plan: "take fewer, heavier commitments and make one good read carry an entire stock"
  },
  defense: {
    archetype: "durable anchor",
    spreadLine: "a recorded spread that leans defense",
    plan: "accept even trades happily and convert the survival advantage into stage control and throws"
  },
  dexterity: {
    archetype: "technical rusher",
    spreadLine: "a recorded spread that leans dexterity",
    plan: "invest in string routes and precise landings; the edge is precision, not burst or reach"
  }
});

function statArchetype(stats) {
  let best = LEGEND_GAMEPLAN_STAT_PRIORITY[0];
  for (const key of LEGEND_GAMEPLAN_STAT_PRIORITY) {
    if ((stats?.[key] ?? 0) > (stats?.[best] ?? 0)) best = key;
  }
  return best;
}

const GAMEPLAN_RELATED = Object.freeze(["LG-001", "LG-002", "LG-006", "LG-009", "MU-001", "BH-017", "FP-005"]);
const GAMEPLAN_SOURCE = "Forge doctrine composed from the Legend Atlas official wiki snapshot 2026-11-13 (recorded weapons and stat spreads only; no frame or damage data)";

entry("LG-001", "legend-gameplans", "A gameplan is a default plan, not a script",
  "A legend gameplan is the plan you walk into a match with: what your weapons want the neutral to look like and how they prefer to close a stock. It bends to the opponent, the stage and the evidence of the set — a plan you never adjust is a habit wearing a costume.",
  ["Read the plan before queueing, then let the opponent's habits rewrite it.",
   "If a plan keeps failing against one archetype, tag it and check the matchup-theory domain.",
   "Forge composes each plan from recorded catalogue data only — verify the feel in Training Mode."],
  "forge-doctrine", "Forge Legend Atlas doctrine (gameplan method)", ["LG-002", "LG-004", "LG-009"], ["gameplan", "method"]);
entry("LG-002", "legend-gameplans", "Read the spread before the plan",
  "Each legend spreads its recorded points across Strength, Dexterity, Defense and Speed, and the shape of that spread suggests a role: speed spreads want tempo, strength spreads want heavy commitments, defense spreads want trades, dexterity spreads want technical routes. The role is a starting bias, not a verdict.",
  ["Pick the plan that leans into the spread instead of fighting it.",
   "Speed spreads trade badly — win by being somewhere else when the hit comes.",
   "Stances reshape the spread mid-prep; recompute the plan after a stance swap (BH-017)."],
  "forge-doctrine", "Forge doctrine over the Atlas' recorded stat spreads", ["LG-008", "BH-017", "FP-005"], ["stats", "role"]);
entry("LG-003", "legend-gameplans", "Two weapons, one gameplan per game",
  "Every legend carries two weapons and the plan names a job for each. Between games you may swap which weapon leads — that single swap is a clean counterpick variable because everything else about your plan stays intact.",
  ["Name the leading weapon per game in one sentence (RC-005).",
   "Change the leading weapon or the stage plan — rarely both at once.",
   "If both weapons feel wrong, that is a matchup note, not a plan failure."],
  "forge-doctrine", "Forge Competitive Prep doctrine", ["LG-009", "RC-005", "MU-014"], ["weapons", "counterpick"]);
entry("LG-004", "legend-gameplans", "Gameplans are hypotheses — test them",
  "A gameplan is a claim about what works, and Forge treats claims the way the combo catalog does: verify in Training Mode before trusting them in ranked, and re-verify after balance patches. The doctrine text carries no frame or damage numbers precisely so it survives patches.",
  ["Test the plan's neutral claim against a moving opponent, not a bag.",
   "Re-test after patches; the plan's language stays stable but the game moves.",
   "Log which part of the plan actually held — that line goes in the journal."],
  "forge-doctrine", "Forge doctrine aligned with the combo-catalog honesty class", ["BH-015", "LG-010"], ["verification", "patches"]);
entry("LG-005", "legend-gameplans", "Convert a gameplan into a one-focus session",
  "A plan only trains when it collapses into a single focus: the leading weapon's neutral claim becomes today's drill, and the closing claim becomes the retest. Forge's one-focus doctrine applies to legends exactly as it does to habits.",
  ["Turn the plan's neutral line into one drill for the session.",
   "Use the closing line as the success criterion for the retest.",
   "The Training Director stores the focus so the companion can check in on it."],
  "forge-doctrine", "Forge one-focus coaching doctrine", ["FP-001", "GF-012", "LG-004"], ["focus", "drills"]);
entry("LG-006", "legend-gameplans", "Every plan ends in a read",
  "Strings open stocks; reads close them. The catalogued kill doctrine per weapon is deliberately read-shaped — signature finishes, offstage catches, corner coverage — because the platform will never pretend a string is a knock-out guarantee.",
  ["Plan the close before the open: know which read your weapons cash in.",
   "Track the opponent's dodge direction early; the read needs a target (BH-004).",
   "A whiffed closing signature is free stock damage for the opponent — bait first (BH-008)."],
  "forge-doctrine", "Forge weapons-catalog kill-confirm doctrine", ["BH-008", "BH-004", "LG-004"], ["kill-condition", "reads"]);
entry("LG-007", "legend-gameplans", "Depth first: your mains before the roster",
  "The composed library carries a plan for every legend in the Atlas, but ranked rewards depth: two legends whose plans you have drilled beat seventeen you have skimmed. Use the wide library to study concepts and counterpick; use the narrow mains for climbing.",
  ["Drill your mains' plans to depth before sampling the roster (BH-022).",
   "Sample other legends' plans to learn the archetype, not to switch mains.",
   "The Skill Passport shows where your depth actually is."],
  "forge-doctrine", "Forge Skill Passport doctrine", ["BH-022", "FP-009", "LG-005"], ["mains", "depth"]);
entry("LG-008", "legend-gameplans", "Stances reshape the plan",
  "A stance card moves points between the four stats, and a spread that leaned speed can lean dexterity after one swap. The role bias in the composed plans is computed from the base spread — after a stance change, re-read the spread and re-pick the plan.",
  ["Recompute the role after any stance swap; do not keep the old plan on momentum.",
   "Pick stances to fix a felt weakness, not to chase the biggest number (BH-017).",
   "The Atlas' Stance & Stat Calculator prints what a stance changes from official takeaways."],
  "forge-doctrine", "Forge doctrine over the Atlas stance system", ["BH-017", "FP-005", "LG-002"], ["stances", "adaptation"]);
entry("LG-009", "legend-gameplans", "When the plan fails: label, adjust, retest",
  "A losing game with a named cause is data; a losing game with a mood is noise. Name which line of the plan failed — the neutral claim, the closing read, or the stat role — adjust that one line, and retest next set.",
  ["Label the failure: neutral, closing, or role — then change only that line.",
   "Between games, review the one line that cost the most (RC-017).",
   "Persistent failure against one archetype belongs in the matchup matrix (FP-008)."],
  "forge-doctrine", "Forge coaching doctrine", ["RC-017", "FP-008", "MU-014"], ["adjustment", "retest"]);
entry("LG-010", "legend-gameplans", "What the composed plans cite — and refuse to claim",
  "Every composed plan is built from exactly two recorded inputs: the legend's weapons and its stat spread, both from the official wiki snapshot in the Legend Atlas. The doctrine lines are Forge's own and stay qualitative on purpose: no frame data, no damage values, no win rates — the platform's hard boundaries outrank the convenience of specifics.",
  ["Treat the plans as doctrine with provenance, not as game data.",
   "Frame or damage specifics are never invented to make a plan feel precise.",
   "The Atlas rows carry their own verification status and review dates."],
  "forge-doctrine", "Forge platform hard boundaries 3 and 5", ["FP-005", "BH-026", "LG-004"], ["provenance", "boundaries"]);

/* ---------------------------------------------------------------- matchup theory (v12.1.0) */

entry("MU-001", "matchup-theory", "Matchups are conflicting win conditions",
  "A matchup is two plans fighting for the same stage space with different win conditions: one plan wants fast strings inside, the other wants slow pressure outside. Name both win conditions first — yours and theirs — and the correct target for your play becomes obvious.",
  ["Write the opponent's win condition in one line before adjusting yours.",
   "Your plan wins when it forces their win condition to wait, not when it copies their tempo.",
   "The Weapon Interaction Matrix stores how these conflicts went for you (FP-008)."],
  "forge-doctrine", "Forge matchup-doctrine method", ["MU-002", "LG-001", "FP-008"], ["win-conditions", "method"]);
entry("MU-002", "matchup-theory", "Reach versus speed is the master axis",
  "Most matchups reduce to a reach-versus-speed trade: the longer weapon wants the exchange at its own edge of range, the faster weapon wants to slip past the first touch. Each side's neutral is a fight over the range where the fight happens.",
  ["With reach: start pressure at max range and retreat after each poke (BH-014).",
   "With speed: enter on their recovery, not their ready stance.",
   "The weapon you lead with decides which side of the axis you are on (LG-003)."],
  "forge-doctrine", "Forge weapons-catalog doctrine", ["BH-014", "MU-006", "LG-003"], ["range", "neutral"]);
entry("MU-003", "matchup-theory", "Disjoint reach versus inside pressure",
  "Weapons that hit without committing their body (bow, blasters, long spears) beat inside-game weapons at the edge but lose the moment the pressure is genuinely inside. The inside weapon's whole plan is surviving the outer layer and never leaving.",
  ["Against disjoint reach: enter once, then stay inside — reset means replaying their game.",
   "With disjoint reach: win by reset — poke, retreat, repeat; never brawl at their range.",
   "Platform stages change the entry angles — see the stage entries (MU-010)."],
  "forge-doctrine", "Forge archetype doctrine", ["MU-006", "MU-010", "BH-013"], ["disjoint", "inside-game"]);
entry("MU-004", "matchup-theory", "Heavy versus light: the trade economy",
  "Heavy, strength-leaning plans profit from trades and want the game to be a sequence of fair exchanges; speed-leaning plans bleed in fair exchanges and must make the game unfair — whiff punishes and dodge reads instead of trades.",
  ["As the heavy plan: accept the first trade happily and bank the advantage.",
   "As the speed plan: the first clean trade you avoid is worth more than one you win.",
   "Defense-leaning spreads bend this economy in their favour — respect durable opponents (LG-002)."],
  "forge-doctrine", "Forge archetype doctrine", ["LG-002", "MU-002", "BH-014"], ["trades", "economy"]);
entry("MU-005", "matchup-theory", "Read weapons punish dodge dependence",
  "Scythe-style and catch-heavy kits convert a dodge into a stock; against them, the fix is not better dodges but fewer, later, less predictable ones. Against players who dodge on schedule, the read weapon's plan is simply waiting.",
  ["Against read weapons: vary dodge timing and direction early, before it is punished.",
   "With a read weapon: build the habit file first — one observed dodge pattern is enough to start.",
   "The dodge-read catalog maps the standard punish per direction (BH-004)."],
  "forge-doctrine", "Forge doctrine over dodge-read play", ["BH-004", "MU-001", "RC-012"], ["dodge-reads", "habits"]);
entry("MU-006", "matchup-theory", "Zoning versus approach is a patient war",
  "Zoning kits (bow, blasters, cannon) win long games; approach kits (katars, gauntlets, sword) win short ones. The approach plan's job is shortening the game — one committed entry that ends in pressure — while the zoning plan keeps resetting the distance.",
  ["As the approach kit: commit to entries fully; half-entries are zoning wins.",
   "As the zoning kit: prize the reset above extra damage — distance is your stock lead.",
   "Stages with platforms shorten approach routes; re-read the stage entry (MU-010)."],
  "forge-doctrine", "Forge archetype doctrine", ["MU-003", "MU-010", "BH-024"], ["zoning", "approach"]);
entry("MU-007", "matchup-theory", "Linear bursts versus lateral movement",
  "Burst weapons (rocket lance, cannon pushes) kill plans that stand still. Lateral movement — dash dancing, delayed re-approaches — turns a burst into a whiff, and a whiffed burst is the biggest punish window in the game.",
  ["Against bursts: move laterally first, vertically second; bursts own straight lines.",
   "With bursts: bait the dodge with a half-step, then take the line they gave you.",
   "A whiffed burst at the wall is a closing opportunity — plan for it (MU-011)."],
  "forge-doctrine", "Forge movement doctrine", ["BH-007", "MU-011", "BH-009"], ["bursts", "movement"]);
entry("MU-008", "matchup-theory", "Timing-warp weapons versus rhythm players",
  "The greatsword's staggered rhythm and charge mix attack the opponent's sense of timing rather than their range. Rhythm players — string-led katars and gauntlets plans especially — lose their entry timing when the beat keeps shifting.",
  ["Against timing-warp kits: enter on your own count, never on theirs; accept a slower game.",
   "With timing-warp kits: vary the mix deliberately; the plan dies once the opponent finds one reliable answer.",
   "Fast-falls and rising attacks shift your own timing fingerprint (BH-009)."],
  "forge-doctrine", "Forge archetype doctrine", ["BH-009", "MU-002", "LG-004"], ["timing", "rhythm"]);
entry("MU-009", "matchup-theory", "Offstage matchups are recovery ledgers",
  "Edgeguard decisions are a resource count: your returns against their recovery options. Disjoint pokes edgeguard safely; read weapons edgeguard by prediction; burst weapons gimp on contact. The ledger flips entirely against recovery-heavy opponents — hold stage and throw instead.",
  ["Count both ledgers before leaving the stage (BH-010).",
   "Against strong recoveries: hold ledge, throw, and take the stage-position win instead.",
   "Ledge states decide the option set — name the state first (BH-011)."],
  "forge-doctrine", "Forge Edgeguard Lab doctrine", ["BH-010", "BH-011", "MU-011"], ["edgeguard", "recovery"]);
entry("MU-010", "matchup-theory", "Platform stages reward vertical control",
  "Soft platforms change approach angles, dodge destinations and anti-air value; up-dodge answers and platform drop timing become first-class options. Approach kits get new entry lines; zoning kits get new hiding spots — the same stage helps both, differently.",
  ["Drill the up-dodge punish before playing a platform-heavy pool (BH-024).",
   "Re-check your per-stage notes when the pool rotates (BH-016).",
   "Zoning plans: pre-aim the platform exits — the drop is on a schedule."],
  "forge-doctrine", "Forge stage doctrine", ["BH-024", "BH-016", "MU-006"], ["platforms", "stages"]);
entry("MU-011", "matchup-theory", "Flat stages reward corner pressure",
  "Flat stages remove the vertical escape routes and make corner pressure real: bursts, wide arcs and read weapons all close more reliably when the wall does part of the work. Win-condition conflicts resolve faster here — first clean read often decides.",
  ["On flat stages, value the corner over early damage.",
   "Burst and read plans get a rating bump in your own stage notes — write it down (RC-004).",
   "Counterpicks may change stage and leading weapon together — plan both sentences (RC-005)."],
  "forge-doctrine", "Forge stage doctrine", ["RC-004", "RC-005", "MU-007"], ["flat-stage", "corner"]);
entry("MU-012", "matchup-theory", "Mirrors are habit differentials",
  "In a mirror, both plans are identical, so the set is decided by execution differences that are actually habit differences: who dodges more predictably, who takes the corner, who resets first. The first player to break their own pattern at a key moment takes the set.",
  ["Study your own habits before the opponent's — you are scouting yourself (RC-012).",
   "Break one personal habit per mirror game; mirrors reward the odd choice.",
   "Between-game review matters double in mirrors — the gap is small and specific (RC-017)."],
  "forge-doctrine", "Forge coaching doctrine", ["RC-012", "RC-017", "MU-001"], ["mirrors", "habits"]);
entry("MU-013", "matchup-theory", "The Weapon Matrix is matchup memory, not truth",
  "Forge's Weapon Interaction Matrix stores what you experienced per matchup with dated self-reports; pairs under three notes stay PROVISIONAL and empty cells stay unknown. Use it to recall your history and plan drills — never as a public tier list.",
  ["One dated note per real set, written while fresh (FP-008).",
   "Patch-scoped: re-note the same matchup after balance changes (BH-026).",
   "Below three notes, treat your own read as provisional too."],
  "forge-doctrine", "Forge Weapon Matrix doctrine", ["FP-008", "BH-026", "MU-001"], ["self-report", "memory"]);
entry("MU-014", "matchup-theory", "Adapt between games, one variable at a time",
  "A set is an experiment series: between games, name the single habit or plan line that cost the most and change exactly one variable — stage, leading weapon, or the one focus. Changing everything mid-set destroys your ability to read what worked.",
  ["One change per game; say the change out loud before loading in (RC-017).",
   "If two things went wrong, fix the one that loses stocks, not the one that feels bigger.",
   "Keep the plan's skeleton intact — adaptation edits lines, not the whole plan (LG-009)."],
  "forge-doctrine", "Forge Competitive Prep doctrine", ["RC-005", "RC-017", "LG-009"], ["adaptation", "sets"]);
entry("MU-015", "matchup-theory", "2v2 matchups are lane problems",
  "Team matchups add a lane layer: your pair's roles against their pair's roles. Anchor-versus-pressure mismatches decide who is free to double-team, and double-teaming is usually the real win condition in doubles — not the individual weapon matchup.",
  ["Assign lanes in the first seconds and re-assign out loud when the plan changes (BH-023).",
   "Against a strong anchor, pressure the weaker lane until their roles break.",
   "Review with the Synergy Tracker's printed method, not blame (BH-018)."],
  "forge-doctrine", "Forge 2v2 doctrine", ["BH-018", "BH-023", "RC-014"], ["2v2", "lanes"]);
entry("MU-016", "matchup-theory", "Name your bad matchups and pre-drill them",
  "Everyone owns three or four matchups that consistently go badly. Left vague they stay cursed; named and drilled they become ordinary. Keep the list short, drill the entry route or the reset habit each needs, and record what actually improved.",
  ["Keep a named list of your worst three matchups in the notebook.",
   "One drill per bad matchup per week — no mass re-education projects.",
   "Re-rate the list each month with matrix notes, not memory (FP-008)."],
  "forge-doctrine", "Forge coaching doctrine", ["FP-008", "LG-005", "MU-013"], ["bad-matchups", "drills"]);

/* Composed per-legend gameplans: one per Atlas legend, deterministic. */
if (ATLAS_LEGEND_COUNT !== ATLAS_LEGENDS.length) {
  throw new Error("legend atlas count mismatch between ATLAS_LEGEND_COUNT and ATLAS_LEGENDS");
}
const GAMEPLAN_ID_BASE = 100;
export const LEGEND_GAMEPLAN_ENTRIES = Object.freeze(ATLAS_LEGENDS.map((legend, index) => {
  const weapons = legend.weapons.map(canonicalWeapon);
  if (weapons.length !== 2) throw new Error(`legend ${legend.id} does not record exactly two weapons`);
  const [weaponA, weaponB] = weapons;
  const doctrineA = LEGEND_GAMEPLAN_WEAPON_DOCTRINE[weaponA];
  const doctrineB = LEGEND_GAMEPLAN_WEAPON_DOCTRINE[weaponB];
  const statKey = statArchetype(legend.stats);
  const statDoctrine = LEGEND_GAMEPLAN_STAT_DOCTRINE[statKey];
  const epithet = String(legend.epithet ?? "").split(",")[0].trim() || legend.name;
  return entry(
    `LG-${GAMEPLAN_ID_BASE + 1 + index}`,
    "legend-gameplans",
    `Gameplan — ${legend.name} (${weaponA} & ${weaponB})`,
    `${legend.name}, ${epithet}, runs ${weaponA} & ${weaponB} on ${statDoctrine.spreadLine}, so Forge's default role is ${statDoctrine.archetype}. Opening plan: with ${weaponA}, ${doctrineA.neutral}; switch to ${weaponB} to ${doctrineB.neutral}. Closing plan: ${doctrineA.kill}; and with ${weaponB}, ${doctrineB.kill}.`,
    [
      `${weaponA} opening: ${doctrineA.neutral}.`,
      `${weaponA} closing: ${doctrineA.kill}.`,
      `${weaponB} opening: ${doctrineB.neutral}.`,
      `${weaponB} closing: ${doctrineB.kill}.`,
      `Role from the recorded spread (${statKey}-leaning): ${statDoctrine.plan}.`,
      "Adapt the plan to the opponent, the stage and the set — gameplans are hypotheses, not scripts."
    ],
    "forge-doctrine",
    GAMEPLAN_SOURCE,
    [...GAMEPLAN_RELATED],
    ["legend-gameplan", legend.id, weaponA.toLowerCase(), weaponB.toLowerCase(), statDoctrine.archetype]
  );
}));

/**
 * Structured per-legend gameplan (v12.2.0, M-A): the same doctrine lines the
 * composed LG-1xx entries render, exposed as data so the Training Director
 * can accept a legend's neutral/kill lines as today's one focus — without
 * parsing prose. Resolves by legend id ("hattori"), legend name ("Hattori")
 * or LG entry id ("LG-107"). Deterministic; returns null for unknown refs.
 */
export function getLegendGameplan(ref) {
  const key = String(ref ?? "").trim().toLowerCase();
  if (!key) return null;
  const legend = ATLAS_LEGENDS.find((item) =>
    item.id.toLowerCase() === key || item.name.toLowerCase() === key)
    ?? (() => {
      const entryById = LEGEND_GAMEPLAN_ENTRIES.find((item) => item.id.toLowerCase() === key);
      if (!entryById) return null;
      const tag = entryById.tags.find((tag) => ATLAS_LEGENDS.some((item) => item.id === tag));
      return tag ? ATLAS_LEGENDS.find((item) => item.id === tag) : null;
    })();
  if (!legend) return null;
  const index = ATLAS_LEGENDS.indexOf(legend);
  const composed = LEGEND_GAMEPLAN_ENTRIES[index] ?? null;
  if (!composed) return null;
  const weapons = legend.weapons.map(canonicalWeapon).map((weapon) => ({
    weapon,
    neutral: LEGEND_GAMEPLAN_WEAPON_DOCTRINE[weapon].neutral,
    kill: LEGEND_GAMEPLAN_WEAPON_DOCTRINE[weapon].kill,
  }));
  if (weapons.length !== 2) return null;
  const statKey = statArchetype(legend.stats);
  const statDoctrine = LEGEND_GAMEPLAN_STAT_DOCTRINE[statKey];
  // Verbatim doctrine lines (never truncated), kept out of the compact
  // one-focus statement so the dashboard hero stays readable and the
  // recommendation contract's 400-char statement limit is never hit.
  const lines = [
    { weapon: weapons[0].weapon, phase: "opening", line: weapons[0].neutral },
    { weapon: weapons[0].weapon, phase: "closing", line: weapons[0].kill },
    { weapon: weapons[1].weapon, phase: "opening", line: weapons[1].neutral },
    { weapon: weapons[1].weapon, phase: "closing", line: weapons[1].kill },
  ];
  const statement = `Today's one focus: run ${legend.name}'s doctrine gameplan (${composed.id}) — ${weapons[0].weapon} opening line, ${weapons[1].weapon} closing line; adapt to the opponent, the stage and the set. Full doctrine in the companion library.`;
  return {
    entryId: composed.id,
    legendId: legend.id,
    legendName: legend.name,
    epithet: legend.epithet ?? "",
    archetype: statDoctrine.archetype,
    statKey,
    topic: composed.topic,
    weapons,
    lines,
    statement: statement.slice(0, 400),
    doctrine: [...composed.keyPoints],
    provenance: { ...composed.provenance },
  };
}

/** UI list source: one row per legend gameplan, deterministic Atlas order. */
export function legendGameplanOptions() {
  return LEGEND_GAMEPLAN_ENTRIES.map((item, index) => ({
    entryId: item.id,
    legendId: ATLAS_LEGENDS[index]?.id ?? null,
    legendName: ATLAS_LEGENDS[index]?.name ?? item.topic,
  }));
}

/* ---------------------------------------------------------------- exports */

export const COMPANION_KNOWLEDGE_ENTRIES = Object.freeze(ENTRIES);

export function getCompanionKnowledgeEntry(id, entries = COMPANION_KNOWLEDGE_ENTRIES) {
  return entries.find((item) => item.id === id) ?? null;
}

export function knowledgeDomainCode(domainId, domains = KNOWLEDGE_DOMAINS) {
  const found = domains.find((d) => d.id === domainId);
  return found ? found.code : null;
}

export function knowledgeStats(entries = COMPANION_KNOWLEDGE_ENTRIES) {
  const byTier = {};
  const byDomain = {};
  for (const item of entries) {
    byTier[item.provenance.tier] = (byTier[item.provenance.tier] ?? 0) + 1;
    byDomain[item.domain] = (byDomain[item.domain] ?? 0) + 1;
  }
  return Object.freeze({
    total: entries.length,
    byTier: Object.freeze(byTier),
    byDomain: Object.freeze(byDomain),
    domains: KNOWLEDGE_DOMAINS.length,
    version: COMPANION_KNOWLEDGE_VERSION
  });
}

const STOP_WORDS = new Set(["the", "a", "an", "of", "to", "and", "in", "on", "for", "is", "are", "with", "what", "how", "why", "does", "do", "i", "my", "me", "you", "it", "that", "this", "can", "should", "about", "when", "at", "be", "if", "so", "not", "before", "after", "then", "also", "will", "your", "there", "their"]);

function tokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

/**
 * Keyword-scored retrieval over the library. Weights topic hits highest, then
 * tags, keyPoints, summary. Tier weight nudges ties. Deterministic.
 */
export function searchCompanionKnowledge(query, { domain = null, limit = 3, entries = COMPANION_KNOWLEDGE_ENTRIES } = {}) {
  const tokens = tokenize(query);
  if (!tokens.length) return [];
  const scored = [];
  for (const item of entries) {
    if (domain && item.domain !== domain) continue;
    const topicLower = item.topic.toLowerCase();
    const summaryLower = item.summary.toLowerCase();
    const tagsLower = item.tags.join(" ").toLowerCase();
    const keysLower = item.keyPoints.join(" ").toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (topicLower.includes(token)) score += 6;
      if (tagsLower.includes(token)) score += 4;
      if (keysLower.includes(token)) score += 3;
      if (summaryLower.includes(token)) score += 2;
    }
    if (score <= 0) continue;
    score *= KNOWLEDGE_TIERS[item.provenance.tier].weight;
    scored.push({ entry: item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));
  return scored.slice(0, Math.max(1, limit)).map((hit) => ({ entry: hit.entry, score: hit.score }));
}

/** Deterministic pseudo-random pick (seeded) for tips and check-ins. */
export function pickKnowledgeTip(seed, { domain = null, entries = COMPANION_KNOWLEDGE_ENTRIES } = {}) {
  const pool = domain ? entries.filter((item) => item.domain === domain) : entries;
  if (!pool.length) return null;
  const numeric = Number.isFinite(seed)
    ? Math.abs(Math.trunc(seed))
    : Math.abs(String(seed ?? "tip").split("").reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7));
  const item = pool[numeric % pool.length];
  return { entry: item, keyPoint: item.keyPoints[numeric % item.keyPoints.length] };
}
