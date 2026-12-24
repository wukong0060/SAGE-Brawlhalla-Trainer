/**
 * SAGE FORGE v14.0.0 — The Chosen Path: course content (pure data).
 *
 * The full training journey to the level of the game's highest named bot
 * setting, authored from the customer's Chosen Bot Mastery Course
 * Specification v2.0 (2026-11-25): five acts, sixteen chapters, eight skill
 * lanes, eight side quests, milestone awards and the Hard → Extreme → Chosen
 * gate sequence. This module is DATA ONLY — every behaviour lives in
 * src/chosen-journey.js so tests can pin the rules apart from the prose.
 *
 * Honesty envelope (carried from the spec §1.2 and the platform contract):
 *  - bot difficulty labels describe native Training AI only; Chosen is the
 *    highest named setting, never a player-rank equivalent;
 *  - every lesson is original prose from the spec's own teaching points — no
 *    transcripts, no wiki passages, no per-move frame data, no damage values;
 *  - a pass rule may only consume evidence the player actually recorded here
 *    (attempts, observation cards, reflections) — never inferred gameplay;
 *  - practice doses are clearly-labelled estimates, not optimal-dose claims.
 */

export const COURSE_ID = "forge-course-chosen-bot-mastery";
export const COURSE_REVISION = 2;
export const COURSE_TITLE = "The Chosen Path";

/** Source references recorded in course metadata (spec §13). */
export const COURSE_SOURCES = Object.freeze([
  { id: "spec", label: "Chosen Bot Mastery Course Specification v2.0 (customer-provided, 2026-11-25)", kind: "customer_spec" },
  { id: "transcript", label: "Customer coaching transcript (Hard → Extreme → Chosen clean-win challenge) — internal metadata only, not quoted in the UI", kind: "customer_source" },
  { id: "training-environment", label: "src/brawlhalla-training-environment.js — documented native bot labels and training modes", kind: "repo_module" },
  { id: "patch-baseline", label: "Brawlhalla patch baseline, checked 2026-11-25 — Patch 11.01 (2026-11-18) newest named patch; 11.00 latest balance-adjustment baseline", kind: "official_notes_check" }
]);

/** The five acts (spec §2). */
export const COURSE_ACTS = Object.freeze([
  { id: "prologue", index: 0, name: "Prologue — Enter the Dojo", chapters: ["ch0", "ch1"], milestone: "The Gate Opens" },
  { id: "act1", index: 1, name: "Act I — Learn to See", chapters: ["ch2", "ch3", "ch4"], milestone: "The Observation Hall" },
  { id: "act2", index: 2, name: "Act II — Control the Space", chapters: ["ch5", "ch6", "ch7"], milestone: "The Movement Path" },
  { id: "act3", index: 3, name: "Act III — Prove the Foundation", chapters: ["ch8", "ch9", "ch10"], milestone: "The First and Second Gates" },
  { id: "act4", index: 4, name: "Act IV — Face the Chosen", chapters: ["ch11", "ch12", "ch13", "ch14"], milestone: "The Chosen Trial" },
  { id: "act5", index: 5, name: "Act V — Return With Evidence", chapters: ["ch15"], milestone: "The Return Path" }
]);

/**
 * The eight skill lanes (spec §4). Statuses are qualitative bands — the
 * course never computes a pseudo-precision percentage from sparse
 * self-reported data.
 */
export const SKILL_LANES = Object.freeze([
  { id: "observation", name: "Observation", blurb: "Describe visible behaviour and separate facts from assumptions." },
  { id: "accuracy", name: "Accuracy", blurb: "Tell deliberate decisions from uncertain ones and review the outcome." },
  { id: "neutral", name: "Neutral", blurb: "Recognize changing approach/defence roles and threat responses." },
  { id: "spacing", name: "Spacing & Stage", blurb: "Track relative distance, centre/edge and the space you have left." },
  { id: "movement", name: "Movement Awareness", blurb: "Describe movement, landing, repositioning and recovery — only when seen." },
  { id: "patience", name: "Patience & Risk", blurb: "Notice overcommitment, forced actions and the moments to reassess." },
  { id: "adaptation", name: "Pattern Adaptation", blurb: "Test hypotheses over multiple attempts and keep counterexamples." },
  { id: "review", name: "Review & Transfer", blurb: "Turn each run into one experiment and check it in a later match." }
]);

export const LANE_STATUSES = Object.freeze([
  "Not assessed",
  "Exploring",
  "Developing",
  "Stable in bot practice",
  "Observed in another match",
  "Needs more evidence"
]);

/** The eight optional side quests (spec §4). Evidence-based, never gating. */
export const SIDE_QUESTS = Object.freeze([
  { id: "three-observation-chain", name: "Three-Observation Chain", blurb: "Record three visible behaviours without interpreting intent.", pass: "Three observation cards, each staying on what was visible." },
  { id: "one-variable-experiment", name: "One-Variable Experiment", blurb: "Change only one selected decision in a comparable attempt.", pass: "Two comparable attempts with one declared adjustment." },
  { id: "win-review", name: "Win Review", blurb: "Review a clean win and name what contributed — without pretending the whole match was perfect.", pass: "One review note on a won attempt." },
  { id: "loss-review", name: "Loss Review", blurb: "Isolate one specific exchange instead of blaming the entire match.", pass: "One review note naming a single exchange." },
  { id: "space-map", name: "Space Map", blurb: "Manually label centre/edge and relative distance from your own observation.", pass: "One spacing observation with a labelled stage zone." },
  { id: "pattern-counterpattern", name: "Pattern / Counterpattern", blurb: "Record one repeat and one counterexample of a suspected habit.", pass: "One pattern record with both a repeat and a counterexample." },
  { id: "calm-reset", name: "Calm Reset", blurb: "After a failed attempt, record one learning note, then pause or pick a shorter next block.", pass: "One learning note recorded after a failed attempt, with a break or a shorter block chosen." },
  { id: "human-match-transfer", name: "Human-Match Transfer", blurb: "Look for the same skill question in a match against a person.", pass: "One transfer record with supporting or counter evidence, or an honest not-enough-evidence." }
]);

/**
 * Awards are FORGE course milestones — never official Brawlhalla ranks
 * (spec §0.2). Each award names the milestone that earns it; the earning
 * rules are implemented in src/chosen-journey.js and pinned by tests.
 */
export const COURSE_AWARDS = Object.freeze([
  { id: "initiate", name: "Initiate", kind: "title", for: "Complete the Chapter 0 orientation and pick a first focus." },
  { id: "baseline-established", name: "Baseline Established", kind: "milestone", for: "Save a complete Chapter 1 baseline record — any honest result." },
  { id: "watchful", name: "Watchful", kind: "title", for: "Chapter 2: three observation cards across two attempts, plus one win note." },
  { id: "precise", name: "Precise", kind: "milestone", for: "Chapter 3: two comparable attempts, one declared adjustment, one retest note." },
  { id: "self-observer", name: "Self-Observer", kind: "badge", for: "Chapter 4: one evidence-supported habit record with a counterexample check." },
  { id: "neutral-reader", name: "Neutral Reader", kind: "badge", for: "Chapter 5: two neutral observation cards with sources, in your own words." },
  { id: "space-keeper", name: "Space Keeper", kind: "badge", for: "Chapter 6: two spacing-aware attempts plus a retest." },
  { id: "adaptive", name: "Adaptive", kind: "title", for: "Chapter 7: one pattern hypothesis tested over two attempts with a confidence label." },
  { id: "hard-clear", name: "Hard Clear", kind: "crest", for: "Chapter 8: one clean Hard win with provenance you can point at." },
  { id: "review-complete", name: "Review Complete", kind: "milestone", for: "Chapter 9: one failed-attempt debrief (or documented clean-run review) plus a later retest." },
  { id: "extreme-clear", name: "Extreme Clear", kind: "crest", for: "Chapter 10: one clean Extreme win and its debrief." },
  { id: "chosen-candidate", name: "Chosen Candidate", kind: "status", for: "Chapter 11: the readiness checklist confirmed, unavailable items acknowledged." },
  { id: "chosen-clear", name: "Chosen Clear", kind: "crest", for: "Chapter 12: one clean Chosen win — the capstone." },
  { id: "chosen-path-finisher", name: "Chosen Path Finisher", kind: "badge", for: "Chapter 13: the structured first-vs-final debrief with one lesson and one growth area." },
  { id: "chosen-consistency", name: "Chosen Consistency", kind: "crest", for: "Chapter 14: the configurable consistency target (default three clean wins in five Chosen attempts)." },
  { id: "transfer-confirmed", name: "Transfer Confirmed", kind: "crest", for: "Chapter 15: a transfer reflection whose evidence actually supports it." },
  { id: "transfer-review-complete", name: "Transfer Review Complete", kind: "milestone", for: "Chapter 15: the reflection is saved; the evidence is not yet enough to confirm transfer." }
]);

/**
 * The sixteen chapters (spec §3). Field notes:
 *  - `track`: "core" (required by the gate sequence) or "side" (recommended,
 *    never blocks a gate — spec §2.2);
 *  - `gate`: the ladder tier a chapter exits through the Attempt Desk, when
 *    it has one;
 *  - `passRule`: machine-checkable shape consumed by the engine — the rule
 *    id plus its parameters; every rule reads only records the player saved;
 *  - `practiceDose` is a labelled estimate, never an optimal-dose claim;
 *  - lessons are original prose expanding the spec's own teaching points.
 */
export const COURSE_CHAPTERS = Object.freeze([
  {
    id: "ch0", act: "prologue", track: "core", index: 0,
    title: "The Gate Opens — Course Orientation",
    objective: "Understand the challenge, the evidence rules, and the difference between game difficulty and FORGE progression.",
    purpose: "Explain what a clean attempt is, what Forge can and cannot know, and why a failed attempt is information rather than lost progress.",
    lesson: [
      "The Chosen Bot challenge is a self-verification exercise played in Brawlhalla's own offline modes: start at the Hard bot setting, try to win without being hit, and end the clean attempt the moment a hit lands. The course wraps that exercise in a learning arc — observation, deliberate decisions, spacing, patience, adaptation and review — so the difficulty ladder becomes practice with a method, not a grind.",
      "A clean attempt in this course means exactly what you record: a match you finished (or ended at first hit) with a hit count you actually know. If you are not sure whether a hit landed, the honest record is “unknown”, and an unknown hit count can never become a zero. Forge cannot watch your screen, read the game's memory, or count hits for you — every gate exit in this course is your own dated record, and that is what makes it worth keeping.",
      "Native game and Forge tools are different things. The game's bot settings (Pushover, Easy, Medium, Hard, Extreme, Chosen) describe the game's Training AI. Forge's Training Room dummy is a calibration for habit practice inside this workspace — its numbers are Forge's own estimates, printed as such. Clearing a bot tier says something about that bot tier; it is not an Elo estimate, not a rank prediction, and not proof about matches against people.",
      "A failed attempt is useful information. The moment a hit lands you have found the exact decision worth reviewing — that is the raw material of every later chapter. Nothing is lost by ending a clean attempt: the record stays, the debrief gets richer, and the next attempt starts from a better question."
    ],
    concepts: ["clean attempt", "hit-count provenance", "native Training AI vs Forge calibration", "player-confirmed evidence"],
    drills: [
      "Read the challenge rules card and mark each rule you agree to keep.",
      "Choose your primary Legend, preferred offline mode and current practice focus.",
      "Review the six native bot labels as currently documented, and note which one you will start at."
    ],
    playerActions: ["Choose primary Legend and offline mode", "Select a practice focus", "Read the challenge rules card", "Pick the standard setup checklist or record a custom setup"],
    reviewPrompts: ["Which focus did you choose, and what would progress on it look like?"],
    passRule: { rule: "orientation-complete", params: { minFocus: 1 } },
    recoveryPath: ["Return to this page any time; nothing in the orientation can be failed.", "Change the chosen focus later from the course home — the choice is a preference, not a gate."],
    coachContext: { intent: "explain-orientation", summary: "The challenge, evidence rules and the native-vs-Forge boundary." },
    practiceDose: { attemptsSuggested: 0, minutesEstimate: 10, isEstimate: true },
    reward: "initiate",
    lanes: ["observation"]
  },
  {
    id: "ch1", act: "prologue", track: "core", index: 1,
    title: "The Baseline — Your First Hard Run",
    objective: "Establish a comparable starting point with a complete attempt record at the Hard bot setting.",
    purpose: "A baseline is not a pass/fail exam. It is the first honest data point every later chapter compares against.",
    lesson: [
      "Set the game up deliberately before the first run: the offline mode you chose in Chapter 0, a 1v1 setup with two participants where the mode allows it, the Hard bot setting, one life or stock where supported, gadgets off where supported, and the same map and rules each time you intend to compare attempts. Record what you confirmed, what the mode does not offer (unavailable), and what you did not check (unknown) — the Attempt Desk keeps all three states honestly separate.",
      "Press Begin FORGE Record when you are ready to start playing. That button creates a record, not a game launch: you start the match in Brawlhalla yourself. When the match ends — or the moment the first hit lands your clean attempt — end the record and report the result, the hit count or unknown, and how sure you are. A clean Hard win is NOT required in this chapter; a complete, honest baseline record is.",
      "If the first hit arrives early, that is a successful data-gathering run: mark the clean objective as ended, finish the match for observation if you like, and write down what happened immediately before the hit. Chapter 9 will turn that note into your first experiment."
    ],
    concepts: ["setup checklist states", "begin/end record", "baseline comparability"],
    drills: [
      "Configure the native match from the setup checklist and record each item's state.",
      "Play one Hard bot match with the record running and log the honest result.",
      "Write one sentence about what happened immediately before the first hit you received."
    ],
    playerActions: ["Confirm the setup checklist", "Begin and end a FORGE record", "Report result, hit count (or unknown) and confidence"],
    reviewPrompts: ["What did the setup checklist leave unknown, and does that matter for comparing later attempts?"],
    passRule: { rule: "baseline-saved", params: { difficulty: "hard", minAttempts: 1 } },
    recoveryPath: ["The baseline can be re-run any time; later baselines coexist — comparison labels non-equivalent settings honestly.", "If the mode cannot provide one-life or no-gadgets, record those items as unavailable and continue — the record stays valid."],
    coachContext: { intent: "explain-baseline", summary: "Setting up the first Hard run and recording it honestly." },
    practiceDose: { attemptsSuggested: 1, minutesEstimate: 15, isEstimate: true },
    reward: "baseline-established",
    gate: "hard",
    lanes: ["review"]
  },
  {
    id: "ch2", act: "act1", track: "core", index: 2,
    title: "The Watcher — Observe Before Acting",
    objective: "Build the habit of noticing visible behaviour — yours and the bot's — before rushing to a conclusion.",
    purpose: "Observation and interpretation are different acts; this chapter trains describing what happened before deciding what it meant.",
    lesson: [
      "Observation is what a recording would show: the bot moved here, you dashed there, the swing connected or did not. Interpretation is the story attached to it: “it was baiting”, “I panicked”. Both matter, but this course keeps them in separate fields — the observation card asks what you saw first and what you think it meant second, so a later review can challenge the story without discarding the sight.",
      "You are the observer of both sides of the exchange. The bot's visible behaviour (its movement, its swings, its dodges) and your own choices (when you approached, when you waited) are equally observable. What no one can see — including you — is intent: the bot's internal logic is the game's, not yours to declare. Describing movement and engagement without inventing hidden data is the whole skill.",
      "Review wins as well as losses. A win can hide a repeated habit that a stronger opponent would punish; a loss contains at least one exchange worth a card. The chapter's pass rule asks for three observation cards across at least two attempts and one note about a win or a successful exchange, exactly because both directions teach."
    ],
    concepts: ["observation vs interpretation", "visible behaviour", "the player as observer"],
    drills: [
      "Run one short attempt whose only goal is to watch: log three visible behaviours, optimize nothing.",
      "After the next hit you receive, record what happened in the five seconds before it.",
      "After your next win, write one habit you repeated anyway."
    ],
    playerActions: ["Fill observation cards with the seven fields", "Mark each card's fact/interpretation split", "Attach cards to specific attempts"],
    reviewPrompts: ["Which of your three cards would you defend as pure observation, and which already contains a story?"],
    passRule: { rule: "observation-cards", params: { minCards: 3, minAttempts: 2, requireWinNote: true } },
    recoveryPath: ["Cards can be added to old attempts from the Attempt Desk — nothing here requires a new match.", "A card you consider wrong later can be kept and contradicted by a better one; deletion is not required."],
    coachContext: { intent: "explain-observation", summary: "Separating what you saw from what you inferred." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 15, isEstimate: true },
    reward: "watchful",
    lanes: ["observation"]
  },
  {
    id: "ch3", act: "act1", track: "core", index: 3,
    title: "The Measure — Accuracy and Risk Awareness",
    objective: "Practise deliberate decisions and notice avoidable risk, instead of simply acting more often.",
    purpose: "Accuracy here is decision quality: fewer rushed, repeated and uncertain commitments — not a demand to never act.",
    lesson: [
      "A deliberate action has a reason you could state beforehand: “I swing because the bot's recovery ends now.” An uncertain action is the same button pressed from habit or panic. The course does not assume one missed action means poor accuracy — every such label is a hypothesis from your own observation, checked against the next attempts, never a universal rule.",
      "Risk awareness is noticing the moments where waiting, repositioning or choosing a different option might have reduced danger. A missed swing followed by an immediate repeated swing is a classic review opportunity; so is committing to an edge pursuit with no recovery plan. Treat each as a hypothesis: the retest (a comparable attempt with one declared adjustment) is what turns a guess into a measured change.",
      "The pass rule asks for two comparable attempts — same bot tier, same rules where practical — with one explicit adjustment between them and a retest note. Changing one variable at a time is what makes the comparison legible; five simultaneous changes produce vibes, not evidence."
    ],
    concepts: ["deliberate vs uncertain action", "one-variable adjustment", "the retest"],
    drills: [
      "Run an attempt with one selected focus — for example, never repeat the same response immediately after a miss.",
      "Run a second comparable attempt and record whether the adjustment changed the outcome.",
      "Save one example where you chose not to commit immediately, and write why."
    ],
    playerActions: ["Declare the adjustment on the attempt record", "Mark the two attempts as comparable", "Write the retest note"],
    reviewPrompts: ["Did the declared adjustment change the outcome, the feel, or neither — and what would a third attempt test?"],
    passRule: { rule: "adjustment-retest", params: { minAttempts: 2, requireAdjustment: true, requireRetestNote: true } },
    recoveryPath: ["If the adjustment made things worse, keep both records and declare the opposite experiment next — a failed experiment is still a completed comparison.", "Comparability is judged by you: if settings drifted, label the pair non-comparable and re-run."],
    coachContext: { intent: "explain-accuracy", summary: "Deliberate decisions, one-variable adjustments and the retest loop." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 15, isEstimate: true },
    reward: "precise",
    lanes: ["accuracy", "patience"]
  },
  {
    id: "ch4", act: "act1", track: "side", index: 4,
    title: "The Mirror — Your Habits and Decision Journal",
    objective: "Identify one repeatable habit of your own, with evidence, without treating a single mistake as a permanent trait.",
    purpose: "Habits are hypotheses with supporting and contradicting examples — this chapter builds the journal discipline.",
    lesson: [
      "Candidate habits worth watching for (never pre-assumed): repeating the same dodge direction or timing; jumping automatically after a particular movement; approaching from the same distance or angle; committing immediately after a missed action; retreating until your stage space is gone; reacting too early to an apparent threat; continuing a pattern after the opponent stopped responding to it.",
      "Pick ONE as a hypothesis. Collect supporting examples and — more valuable — counterexamples: the times you did not do it. After two separate attempts, revisit the hypothesis: repeated, weakened, contradicted, or still unclear are all honest outcomes. Choose one controllable adjustment only when the evidence supports acting.",
      "One mistake is an event; a habit is a pattern. The journal exists so that a pattern claim in Chapter 7 or in a real-match review can cite its examples instead of memory's selective replay."
    ],
    concepts: ["habit as hypothesis", "counterexamples", "the decision journal"],
    drills: [
      "Select one habit hypothesis and record it in the journal.",
      "Over two attempts, log each supporting and contradicting example you notice.",
      "Declare one controllable adjustment — or record honestly that the evidence does not support one yet."
    ],
    playerActions: ["Create a habit record", "Attach evidence examples", "Revisit after two attempts with a status"],
    reviewPrompts: ["What would change your mind about this habit — and did those examples appear?"],
    passRule: { rule: "habit-record", params: { requireCounterexample: true } },
    recoveryPath: ["A habit that turns out rare is a completed inquiry, not a failed one — mark it contradicted and pick another.", "The journal never auto-concludes; statuses change only when you change them."],
    coachContext: { intent: "explain-habits", summary: "Habit hypotheses with supporting and contradicting evidence." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 10, isEstimate: true },
    reward: "self-observer",
    lanes: ["observation", "review"]
  },
  {
    id: "ch5", act: "act2", track: "side", index: 5,
    title: "The Neutral Field — Attacker, Defender, and Threats",
    objective: "Understand neutral as a changing interaction — who is taking initiative, and what the space threatens.",
    purpose: "Neutral is not a static waiting period; roles and threat zones move with position and available space.",
    lesson: [
      "Neutral is the period where neither side is committed — and it is always moving. At any moment one player is taking initiative (approaching, pressuring) and one is defending (spacing, waiting for a mistake). The roles swap quickly; labelling your role for a single exchange is the drill, not declaring a permanent style.",
      "Threat range is a qualitative idea: the distance from which an opponent's option can reach you. Respecting an available threat is a choice; challenging the approach is another — both are decisions worth an observation card. A movement sequence can communicate a possible threat before any attack is thrown: the walk-in, the dash-up that stops short, the jump that baited your anti-air.",
      "The opponent's response changes when stage position or available space changes. The same bot behaviour near centre can differ near an edge; comparing one exchange near centre with one near the edge — in your own words, without claiming it always works — is the chapter's written exercise."
    ],
    concepts: ["initiative roles", "threat zones (qualitative)", "stage-position dependence"],
    drills: [
      "Observe one approach and label your role for that exchange: attacker or defender.",
      "Record whether the bot moved away, challenged, or stayed inside the threat area — where visible.",
      "Compare one exchange near centre and one near an edge; write one adaptation you tried."
    ],
    playerActions: ["Two neutral observation cards with evidence sources", "One written explanation in your own words"],
    reviewPrompts: ["When you were the defender, what would have counted as taking initiative back?"],
    passRule: { rule: "neutral-cards", params: { minCards: 2, requireExplanation: true } },
    recoveryPath: ["Neutral cards can come from old attempts or new ones — the role labels matter more than fresh footage.", "If centre/edge comparison is impossible in your mode, record why; the explanation field carries it."],
    coachContext: { intent: "explain-neutral", summary: "Initiative roles, threat ranges and stage-dependent responses." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 15, isEstimate: true },
    reward: "neutral-reader",
    lanes: ["neutral", "spacing"]
  },
  {
    id: "ch6", act: "act2", track: "side", index: 6,
    title: "The Movement Path — Position, Spacing, and Recovery Awareness",
    objective: "Improve awareness of where you are, how much space remains, and which options are actually available.",
    purpose: "Space is a resource: this chapter trains noticing when a movement preserved options and when it spent them.",
    lesson: [
      "Use a consistent personal scale of relative distance — near, medium, far — and keep it consistent across attempts. The course never converts your labels into in-game units and never claims world coordinates; a simple stage-space map with approximate zones is the honest tool.",
      "Centre versus edge changes everything about which options exist. A movement choice that preserved space (staying near centre with escape routes) versus one that reduced options (drifting to the edge with nothing behind you) can be compared in words — grounded or aerial situations included where actually visible, and landing/repositioning awareness included when you actually noticed them.",
      "Recovery vocabulary belongs here: returning to stage after being launched, and the difference between a controlled return and an avoidable self-destruct. The Training Room's recovery drill and the in-game preset for movement observation both serve this chapter; optional, never required."
    ],
    concepts: ["relative distance scale", "centre vs edge", "space as a resource", "recovery vocabulary"],
    drills: [
      "Mark three visible moments (from a video if you have one, from memory honestly labelled if not) where space decided your options.",
      "Compare a movement choice that preserved space with one that reduced options.",
      "Optionally run a verified native Training Mode preset for movement observation."
    ],
    playerActions: ["Two attempts with a specific position/spacing observation each", "One retest note"],
    reviewPrompts: ["Which single habit spends the most space — and what would preserving it have changed?"],
    passRule: { rule: "spacing-retest", params: { minAttempts: 2, requireRetestNote: true } },
    recoveryPath: ["If a replay/video is unavailable, self-reported sequences are valid — labelled as such on the card.", "The space map side quest deepens this chapter optionally; it never gates."],
    coachContext: { intent: "explain-spacing", summary: "Relative distance, centre/edge awareness and space-preserving movement." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 15, isEstimate: true },
    reward: "space-keeper",
    lanes: ["spacing", "movement"]
  },
  {
    id: "ch7", act: "act2", track: "side", index: 7,
    title: "The Adaptation Hall — Patience and Pattern Testing",
    objective: "Recognize repeated behaviour — yours and the bot's — without assuming one observation is a permanent rule.",
    purpose: "A pattern is a testable hypothesis: this chapter runs it over multiple attempts with an explicit confidence label.",
    lesson: [
      "State the suspected pattern as a question, not a verdict: “does the bot roll away from my approach every time?” — then test it in two separate attempts under similar conditions. Repetition is evidence; coincidence is also possible; the record keeps which you saw.",
      "The honest outcomes are: repeated, changed, contradicted, or inconclusive. All four are useful. The value of not forcing a response when evidence is weak is a patience skill in itself — and changing one variable at a time (Chapter 3's rule) is what keeps the test readable.",
      "Adaptation runs both directions: you adapt to the bot's pattern, and the bot may change what it does. When your counter works and the behaviour stops, record that too — it is the strongest kind of evidence the course collects."
    ],
    concepts: ["pattern as question", "repetition vs coincidence", "counterexamples as strong evidence"],
    drills: [
      "Write one pattern question and test it across two comparable attempts.",
      "Record the outcome: repeated, changed, contradicted or inconclusive.",
      "Choose exactly one next experiment rather than stacking five new behaviours."
    ],
    playerActions: ["Create a pattern record", "Attach two attempt references", "Label the confidence honestly"],
    reviewPrompts: ["What is the next single experiment this pattern suggests?"],
    passRule: { rule: "pattern-tested", params: { minAttempts: 2, requireConfidence: true } },
    recoveryPath: ["An inconclusive pattern is a valid chapter completion — the confidence label is the honesty, not a score.", "The pattern/counterpattern side quest deepens this chapter optionally."],
    coachContext: { intent: "explain-adaptation", summary: "Testing one pattern hypothesis across two attempts." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 15, isEstimate: true },
    reward: "adaptive",
    lanes: ["adaptation", "patience"]
  },
  {
    id: "ch8", act: "act3", track: "core", index: 8,
    title: "The Hard Gate — Clean-Run Qualification",
    objective: "Complete the first clean-win challenge: win a Hard bot match without receiving a hit.",
    purpose: "The source challenge's starting gate — now backed by everything Acts I and II taught.",
    lesson: [
      "The rules of the gate are strict and simple. The native bot difficulty is Hard — the Attempt Desk verifies the tier you log against the documented labels. The clean objective is a win without receiving a hit. If you get hit, the clean objective for that attempt ends: preserve the record, review it in Chapter 9, and start a new attempt. A clean win requires a win result AND a known zero-hit count from a source that actually knows it — your confirmation, or video you actually reviewed. Unknown can never become zero.",
      "Use the saved setup from Chapter 1 so the comparison to your baseline means something; explain any changed conditions on the record. The optional consistency extension — three clean wins in five Hard attempts — is a FORGE mastery recommendation, not an official game rule, and it never blocks unlocking Extreme.",
      "If the gate takes several sessions, that is the intended shape of the challenge. The Attempt Desk keeps every failed clean run as reviewable evidence; nothing is lost between sessions."
    ],
    concepts: ["clean-win definition", "provenance-gated passes", "the optional 3/5 consistency extension"],
    drills: [
      "Re-confirm the Chapter 1 setup and declare the attempt.",
      "Run clean attempts until one ends with a confirmed zero-hit win — or until the session block ends and you review first.",
      "Optionally pursue the 3-of-5 Hard consistency record."
    ],
    playerActions: ["Record attempts through the Attempt Desk", "Report hit counts with their true source", "Write the debrief on any failed clean run"],
    reviewPrompts: ["Which chapter's lesson mattered most on the run that finally cleared the gate?"],
    passRule: { rule: "clean-win", params: { difficulty: "hard" } },
    recoveryPath: ["A failed clean run is retained automatically — take the debrief to Chapter 9 and return with one adjustment.", "If Hard is unavailable in your mode, the chapter records blocked_by_game_availability and the verified alternative setup instead of faking a pass."],
    coachContext: { intent: "explain-hard-gate", summary: "The first required clean-win gate and its provenance rules." },
    practiceDose: { attemptsSuggested: 3, minutesEstimate: 25, isEstimate: true },
    reward: "hard-clear",
    gate: "hard",
    lanes: ["review", "patience"]
  },
  {
    id: "ch9", act: "act3", track: "core", index: 9,
    title: "The Hard Review Room — Failed Attempt Archaeology",
    objective: "Turn a failed clean run into one concrete, testable next experiment.",
    purpose: "The debrief structure: what happened, what I decided, what I could not know, and what to try next.",
    lesson: [
      "Every failed attempt supports a short debrief with the same seven questions: What happened immediately before the hit? What did I observe? What did I decide? What did I not know at the time? Was the decision early, late, repeated, uncertain, or deliberate? What is one plausible adjustment? What evidence would show whether it helped?",
      "The course does not label every hit as your fault. External and uncertain context — input inconsistency, frame drops, controller issues, incomplete view — is recordable as such, and Device Intelligence is referenced only when an actual measurement exists. Honest attribution is what makes the adjustment worth testing.",
      "The pass rule needs one debrief plus a later retest record. If you cleared the Hard gate without a single failed attempt, a documented clean-run review (what contributed, what nearly failed) satisfies the same skill — the review habit is the point, not the failure."
    ],
    concepts: ["the seven-question debrief", "honest attribution", "retest as closure"],
    drills: [
      "Open your most recent failed clean attempt and complete the seven-question debrief.",
      "Declare the one adjustment and the evidence that would show whether it helped.",
      "Run the retest attempt and link it back to the debrief."
    ],
    playerActions: ["Complete a debrief on a failed attempt", "Declare the adjustment and its evidence question", "Record the retest"],
    reviewPrompts: ["Was the decision before the hit early, late, repeated, uncertain or deliberate — and how do you know?"],
    passRule: { rule: "debrief-retest", params: { requireDebrief: true, requireRetest: true, allowCleanRunReview: true } },
    recoveryPath: ["No failed attempt yet? Document a clean-run review instead — the form offers both routes explicitly.", "A debrief can be revisited and corrected; corrections append to an audit note rather than erasing the original."],
    coachContext: { intent: "explain-debrief", summary: "The seven-question failed-attempt debrief and the retest loop." },
    practiceDose: { attemptsSuggested: 2, minutesEstimate: 15, isEstimate: true },
    reward: "review-complete",
    lanes: ["review"]
  },
  {
    id: "ch10", act: "act3", track: "core", index: 10,
    title: "The Extreme Gate — Transfer Under Pressure",
    objective: "Apply the same method at the Extreme bot setting without changing everything at once.",
    purpose: "The second required gate: the method transfers, the pressure rises.",
    lesson: [
      "Carry the setup forward: same Legend, same rules, same map approach, one-stock setting where practical. Extreme is confirmed available in your selected mode before the attempt — if the mode does not offer it, the course records the block honestly rather than substituting a Forge simulation (a Forge dummy is practice, never the gate).",
      "Re-read only the key lesson related to your most recent evidence: the debrief from Chapter 9 names the adjustment worth carrying. Do not invent a direct difficulty-to-skill conversion — Extreme is a different bot setting, and what it stresses is something you observe and record, not a formula.",
      "If progression stalls, the honest response is a targeted side-path lesson or an observation block — not an endless retry cycle. The wellbeing rules apply at every gate: short blocks, breaks between them, no punishment for failed attempts."
    ],
    concepts: ["method transfer", "carrying the setup forward", "stalling as a signal, not a shame"],
    drills: [
      "Confirm Extreme availability and carry the setup forward unchanged where practical.",
      "Run clean attempts with the Chapter 9 adjustment in mind until one ends in a confirmed zero-hit win.",
      "Write the debrief — what transferred from Hard, what Extreme changed."
    ],
    playerActions: ["Record Extreme attempts through the Attempt Desk", "Debrief the clearing run", "Optionally pursue the 3-of-5 Extreme consistency record"],
    reviewPrompts: ["What did Extreme punish that Hard forgave?"],
    passRule: { rule: "clean-win", params: { difficulty: "extreme" } },
    recoveryPath: ["Stalled? Take a side-path chapter or a shorter block — the gate waits without penalty.", "If Extreme is unavailable in your mode, the chapter records the block and the verified alternative instead of lowering the gate silently."],
    coachContext: { intent: "explain-extreme-gate", summary: "The second gate: same method, higher pressure, debrief required." },
    practiceDose: { attemptsSuggested: 3, minutesEstimate: 25, isEstimate: true },
    reward: "extreme-clear",
    gate: "extreme",
    lanes: ["adaptation", "review"]
  },
  {
    id: "ch11", act: "act4", track: "core", index: 11,
    title: "The Final Preparation — Chosen Readiness Check",
    objective: "Verify setup, availability and mindset before the final tier.",
    purpose: "The capstone begins with a checklist, not a button: every item confirmed or explicitly acknowledged.",
    lesson: [
      "The readiness checklist: current game version/patch and selected mode recorded; Chosen availability confirmed in that mode and platform; Legend and loadout noted; match rules and gadget setting reviewed; one-stock/life setting confirmed if available; your current focus and the Hard/Extreme learning notes visible; an optional warm-up that never counts as an attempt; and the standing understanding that bot difficulty is not a rank and the no-hit challenge is a learning tool.",
      "If Chosen is unavailable in your mode, the course does not substitute anything. The chapter records blocked_by_game_availability, shows the verified alternative setup if one exists, and leaves the non-capstone lessons open — the truth first, always.",
      "Readiness is also mental: the previous gates' notes are surfaced on purpose, because the capstone run is where the course's habits pay off. A short warm-up is welcome; it is practice, and the Attempt Desk keeps it out of the capstone's evidence."
    ],
    concepts: ["readiness checklist", "availability honesty", "warm-up vs attempt"],
    drills: [
      "Complete every checklist item; mark unavailable items explicitly.",
      "Re-read your Hard and Extreme gate notes.",
      "Optionally warm up — recorded as practice, never as the attempt."
    ],
    playerActions: ["Confirm or acknowledge each readiness item", "Record game version/patch where known"],
    reviewPrompts: ["Which of the two cleared gates' lessons will you carry into the trial?"],
    passRule: { rule: "readiness-complete", params: { requireAvailabilityCheck: true } },
    recoveryPath: ["Unavailable Chosen? The block state is honest and reversible when the mode changes — nothing else is lost.", "Checklist items can be re-confirmed after a game update; the record keeps the verification date."],
    coachContext: { intent: "explain-readiness", summary: "The readiness checklist and availability honesty before the capstone." },
    practiceDose: { attemptsSuggested: 0, minutesEstimate: 10, isEstimate: true },
    reward: "chosen-candidate",
    lanes: ["review"]
  },
  {
    id: "ch12", act: "act4", track: "core", index: 12,
    title: "The Chosen Trial — The No-Hit Capstone",
    objective: "Complete the source challenge against the native Chosen bot: one clean, player-confirmed win.",
    purpose: "The summit of the course — and still a learning exercise, not a rank ceremony.",
    lesson: [
      "The flow: open the supported native mode yourself and choose Chosen; start a FORGE attempt record; play the match; on the first received hit, mark the clean attempt as ended (finish the match for observation or restart); on completion, record the result and the hit count with its true provenance. A win plus a confirmed zero-hit count — from your own confirmation or video you actually reviewed — awards the Chosen Clear. A tap that says “I won” cannot turn an unknown hit count into zero; the Attempt Desk enforces it structurally.",
      "A loss, an abandonment, or a hit on an otherwise-winning run is retained evidence, not erased progress: the Review Chamber carries it into a debrief, and the next attempt starts from one question, not from shame.",
      "Chosen certifies the course's own ladder. It never claims ranked equivalence, human-opponent readiness, or a tournament result — the boundary printed on every record stays true at the top tier."
    ],
    concepts: ["the capstone flow", "structural honesty (unknown ≠ zero)", "the boundary at the top"],
    drills: [
      "Run the full flow: record, play, end at first hit or finish, report with provenance.",
      "On a failed run: debrief, one adjustment, retest.",
      "On the clean win: write what held from every earlier gate."
    ],
    playerActions: ["Begin/end the capstone attempt through the Attempt Desk", "Report result, hit count and source", "Complete the clearing debrief"],
    reviewPrompts: ["What held from each earlier gate on the clean win — and what still slipped?"],
    passRule: { rule: "clean-win", params: { difficulty: "chosen", capstone: true } },
    recoveryPath: ["Failed runs feed Chapter 9's debrief loop exactly as before — the capstone is repeatable without penalty.", "Chosen unavailable? The block state from Chapter 11 stands; the side lessons remain open."],
    coachContext: { intent: "explain-chosen-trial", summary: "The capstone flow and its structural honesty rules." },
    practiceDose: { attemptsSuggested: 3, minutesEstimate: 30, isEstimate: true },
    reward: "chosen-clear",
    gate: "chosen",
    lanes: ["patience", "review"]
  },
  {
    id: "ch13", act: "act4", track: "core", index: 13,
    title: "The Debrief Chamber — Compare the First and Final Attempts",
    objective: "Make the improvement legible with counts, statuses and direct comparisons — never a fake percentage.",
    purpose: "The structured reflection that closes the capstone.",
    lesson: [
      "Compare: your initial Hard baseline against your latest Hard/Extreme/Chosen attempt; the focuses you selected and the lessons you completed; attempt counts and outcome provenance; the hit counts you actually entered; the quality and completion of your observation cards; the adjustments you declared and their later retests; your self-rated confidence — kept visibly separate from evidence.",
      "The course never generates a fake improvement percentage from a handful of self-entered attempts. Where conditions differ between the compared attempts, the comparison is labelled non-equivalent — that label protects the meaning of every other number on the page.",
      "The pass rule: one structured reflection with one retained lesson and one unresolved growth area. Naming what is still weak is a completion condition, not a flaw — the next programme starts from it."
    ],
    concepts: ["count-based comparison", "non-equivalent labelling", "confidence vs evidence"],
    drills: [
      "Complete the structured first-vs-final reflection form.",
      "Name one retained lesson and one unresolved growth area.",
      "Review the attempt history with its provenance labels once, end to end."
    ],
    playerActions: ["Complete the reflection form", "Select the retained lesson and growth area"],
    reviewPrompts: ["Which piece of recorded evidence shows the clearest change from baseline to capstone?"],
    passRule: { rule: "structured-reflection", params: { requireLesson: true, requireGrowthArea: true } },
    recoveryPath: ["The reflection can be revised until saved; after saving it is part of the course record with its date.", "A missing baseline (skipped Chapter 1) makes the comparison incomplete — the form says so instead of inventing one."],
    coachContext: { intent: "explain-debrief-chamber", summary: "The first-vs-final structured reflection." },
    practiceDose: { attemptsSuggested: 0, minutesEstimate: 15, isEstimate: true },
    reward: "chosen-path-finisher",
    lanes: ["review"]
  },
  {
    id: "ch14", act: "act4", track: "side", index: 14,
    title: "Chosen Consistency — Repeatability Trial",
    objective: "Test whether the capstone result repeats — without turning the course into an endless grind.",
    purpose: "An advanced mastery endorsement, never a barrier to completion.",
    lesson: [
      "The default course standard: three player-confirmed clean wins within five recorded Chosen attempts under comparable settings. You can choose a custom target instead — the threshold is yours to set, and the label always shows which standard you are running.",
      "A single Chosen clear already completes the core arc. Consistency is the advanced endorsement for players who want the repeatability evidence; it is configured in one place and never blocks anything.",
      "Short sessions and breaks are part of the method. After a failed attempt, the course suggests a review or a pause — never an automatic retry — and Hattori recommends stopping when you report frustration or fatigue."
    ],
    concepts: ["repeatability evidence", "configurable thresholds", "session wellbeing"],
    drills: [
      "Run Chosen attempts toward the target — three of five by default, or your custom goal.",
      "Record every attempt with full provenance; comparable settings or an honest non-comparable label.",
      "Take the breaks: the block counter suggests review or rest after each configured block."
    ],
    playerActions: ["Set or keep the consistency target", "Record attempts toward it", "Adjust the target only with the change dated"],
    reviewPrompts: ["What differs between the runs that cleared and the ones that did not?"],
    passRule: { rule: "consistency", params: { defaultWins: 3, windowAttempts: 5 } },
    recoveryPath: ["The target is adjustable any time — the adjustment history stays in the record.", "Stopping the endorsement never removes the Chosen Clear it extended."],
    coachContext: { intent: "explain-consistency", summary: "The optional repeatability endorsement and its wellbeing rules." },
    practiceDose: { attemptsSuggested: 5, minutesEstimate: 40, isEstimate: true },
    reward: "chosen-consistency",
    gate: "chosen",
    lanes: ["patience", "adaptation"]
  },
  {
    id: "ch15", act: "act5", track: "core", index: 15,
    title: "The Return Path — Transfer to Real Matches",
    objective: "Check what, if anything, transferred from bot practice to matches against people.",
    purpose: "The bot is not a human opponent; this chapter checks your own observations in a new context instead of claiming equivalence.",
    lesson: [
      "Select a later human-match replay or video — or record a match reflection manually when no media exists. Choose one skill lane from the arc: observation, accuracy, neutral, spacing, movement, patience, pattern adaptation, or review. Then look for the same learning goal in the new context.",
      "Record a supporting example, a counterexample, or an honest “not enough evidence”. All three are valid outcomes; only evidence that genuinely supports transfer earns the Transfer Confirmed award — otherwise the chapter completes as Transfer Review Complete, which is the honest form of the same milestone.",
      "Close the loop: create the next Training Dojo objective from what the review showed. Optional friendly/practice formats (such as Bubble Tag sessions with friends) can be suggested as separate activities when available; they are never prerequisites and never presented as bot-course stages. No specific rank or win rate is required here — the course's last lesson is that evidence, not badges, is what carries forward."
    ],
    concepts: ["transfer review", "supporting vs counter evidence", "the next objective"],
    drills: [
      "Pick one lane and one human match (replay, video, or a written reflection).",
      "Record the supporting example, the counterexample, or not-enough-evidence.",
      "Create the next Training Dojo objective."
    ],
    playerActions: ["Complete a transfer record", "Choose the evidence outcome honestly", "Set the next objective"],
    reviewPrompts: ["Which bot-practice habit showed up against a human — stronger, weaker, or absent?"],
    passRule: { rule: "transfer-review", params: { requireLane: true, requireOutcome: true, requireNextObjective: true } },
    recoveryPath: ["Not enough evidence today? The chapter completes honestly and the review can be repeated on a later match.", "Transfer Confirmed can still be earned later — the award appears when a record's evidence supports it."],
    coachContext: { intent: "explain-transfer", summary: "The transfer review and the honest outcome labels." },
    practiceDose: { attemptsSuggested: 0, minutesEstimate: 20, isEstimate: true },
    reward: "transfer-review-complete",
    lanes: ["review", "observation"]
  }
]);

/** The wellbeing rules (spec §5), as data the UI prints and the engine enforces. */
export const WELLBEING_RULES = Object.freeze({
  sessionMinutesSuggestion: [15, 25],
  attemptBlockDefault: 4,
  attemptBlockRange: [3, 5],
  autoStartNextAttempt: false,
  punishFailedAttempts: false,
  bodyMetrics: false,
  resumeSupported: true,
  breakPolicy: "After each attempt block, the course suggests reviewing notes or taking a break — never an automatic next attempt."
});

/** Quick structural lookups consumed by the engine and the UI. */
export const CHAPTER_INDEX = Object.freeze(
  Object.fromEntries(COURSE_CHAPTERS.map((chapter) => [chapter.id, chapter]))
);

export const CORE_CHAPTER_IDS = Object.freeze(
  COURSE_CHAPTERS.filter((chapter) => chapter.track === "core").map((chapter) => chapter.id)
);

export const CHAPTERS_BY_ACT = Object.freeze(
  Object.fromEntries(COURSE_ACTS.map((act) => [act.id, COURSE_CHAPTERS.filter((chapter) => act.chapters.includes(chapter.id))]))
);

export const AWARD_INDEX = Object.freeze(
  Object.fromEntries(COURSE_AWARDS.map((award) => [award.id, award]))
);

/** Content integrity check — run by the course tests at import time. */
export function validateCourseContent() {
  const errors = [];
  const ids = new Set();
  for (const chapter of COURSE_CHAPTERS) {
    if (ids.has(chapter.id)) errors.push(`duplicate chapter id ${chapter.id}`);
    ids.add(chapter.id);
    for (const field of ["title", "objective", "purpose"]) {
      if (typeof chapter[field] !== "string" || chapter[field].length < 10) errors.push(`chapter ${chapter.id} missing ${field}`);
    }
    if (!Array.isArray(chapter.lesson) || chapter.lesson.length < 2) errors.push(`chapter ${chapter.id} needs lesson paragraphs`);
    if (!Array.isArray(chapter.drills) || chapter.drills.length < 2) errors.push(`chapter ${chapter.id} needs drills`);
    if (!Array.isArray(chapter.reviewPrompts) || chapter.reviewPrompts.length < 1) errors.push(`chapter ${chapter.id} needs a review prompt`);
    if (!chapter.passRule?.rule) errors.push(`chapter ${chapter.id} missing passRule`);
    if (!Array.isArray(chapter.recoveryPath) || chapter.recoveryPath.length < 1) errors.push(`chapter ${chapter.id} needs a recovery path`);
    if (!chapter.coachContext?.intent) errors.push(`chapter ${chapter.id} missing coachContext`);
    if (chapter.practiceDose?.isEstimate !== true) errors.push(`chapter ${chapter.id} dose must be labelled an estimate`);
    if (!AWARD_INDEX[chapter.reward]) errors.push(`chapter ${chapter.id} reward ${chapter.reward} is not a known award`);
    if (!COURSE_ACTS.some((act) => act.id === chapter.act)) errors.push(`chapter ${chapter.id} references unknown act ${chapter.act}`);
    for (const lane of chapter.lanes ?? []) {
      if (!SKILL_LANES.some((item) => item.id === lane)) errors.push(`chapter ${chapter.id} references unknown lane ${lane}`);
    }
  }
  if (COURSE_CHAPTERS.length !== 16) errors.push(`expected 16 chapters, found ${COURSE_CHAPTERS.length}`);
  const chapterIds = COURSE_ACTS.flatMap((act) => act.chapters);
  if (chapterIds.length !== COURSE_CHAPTERS.length || new Set(chapterIds).size !== COURSE_CHAPTERS.length) {
    errors.push("acts must partition the sixteen chapters exactly once");
  }
  const gateChapters = COURSE_CHAPTERS.filter((chapter) => chapter.gate);
  for (const required of ["hard", "extreme", "chosen"]) {
    if (!gateChapters.some((chapter) => chapter.gate === required)) errors.push(`no chapter maps the required ${required} gate`);
  }
  return { ok: errors.length === 0, errors };
}
