// SAGE FORGE — Authored curriculum Domains C–L (R3 remainder, R4 delivery).
//
// Same fail-closed schema as the v7.1.0 pack (src/curriculum.js): sourced
// lessons, real-workspace practice items, rubric-backed assessments, honest
// bands. Frame-data-free and damage-free by validator law — the tactical
// lessons speak in documented boundaries and user-authored hypotheses.
//
// Register rows consumed:
//   C → FND-013..015 (F03 spacing)      J → FND-019..021 (F04 match sense)
//   D → FND-073..075 (F01 execution*)   K → FND-055..057 (F10 series prep)
//   E → FND-031..033 (F06 observation)  L → FND-061..063 (F11 mindset)
//   F → FND-076..078 (F02 movement*)    G → FND-037..039 (F07 stage)
//   H → FND-079..081 (F08 knowledge*)   (* = rows authored for R4, added
//        to the concept register with the same evidence bar)
//
// Sources: only the already-cited public references (Brawlhalla Wiki
// Controls/Movement/Training, official patch notes) plus clearly labelled
// "User-authored (hypothesis)" lessons for tactical judgement — no new
// unverifiable claims.

export const CURRICULUM_PACKS_CL_SCHEMA = "forge.curriculum.v1"; // same pack schema
export const CURRICULUM_PACKS_CL_VERSION = "1.0.0";

const WIKI_MOVEMENT = Object.freeze({ kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Movement", url: "https://brawlhalla.wiki.gg/wiki/Movement", checked: "2026-11-07" });
const WIKI_CONTROLS = Object.freeze({ kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Controls", url: "https://brawlhalla.wiki.gg/wiki/Controls", checked: "2026-11-07" });
const WIKI_TRAINING = Object.freeze({ kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Training", url: "https://brawlhalla.wiki.gg/wiki/Training", checked: "2026-11-07" });
const PATCH_1100 = Object.freeze({ kind: "Official patch notes", title: "Brawlhalla official patch notes — Patch 11.00 (13 Oct 2026)", url: "https://www.brawlhalla.com/news/patch-1100", checked: "2026-11-07" });
const HYPOTHESIS = (title) => Object.freeze({ kind: "User-authored (hypothesis)", title, url: "", checked: "2026-11-13" });

const BOUNDARIES = Object.freeze([
  "Replay work reads input-state records only: timestamps, input flags and events. Positions, hitboxes, damage and confirmed hits do not exist in that data.",
  "Simulator practice produces Forge approximation results with a model signature — useful for repetition, never game telemetry.",
  "No lesson or rubric records frame data, damage or combo truth. Those facts wait for the evidence bar in docs/COMBAT_MECHANICS_DATABASE_SPEC.md.",
]);

export const CURRICULUM_PACKS_CL = Object.freeze({
  schema: CURRICULUM_PACKS_CL_SCHEMA,
  version: CURRICULUM_PACKS_CL_VERSION,
  generated: "2026-11-13",
  boundaries: BOUNDARIES,
  domains: Object.freeze([
    {
      id: "dom-spacing",
      letter: "C",
      title: "Spacing, threat ranges and neutral control",
      foundationId: "F03",
      registerRange: "FND-013..FND-015",
      subskills: Object.freeze([
        {
          id: "sub-distance-awareness",
          registerId: "FND-013",
          foundationId: "F03",
          title: "Distance awareness",
          objectives: [{ id: "obj-da-1", text: "Call out, during three neutral exchanges, whether each attack you threw was inside, outside or at the edge of your weapon's comfortable range — then check the replay input log for the same exchanges." }],
          lessons: [{
            id: "lesson-da-1", title: "Ranges are learned by naming them", minutes: 6,
            body: "Every weapon has a range where it is comfortable and a range where it is wishful. The Training Mode reference documents hitbox display and frame step: use Show Hitboxes on your own attacks once, then stop watching boxes and start watching the GAP between you and the dummy. In replay review you can relabel those exchanges from the input log — the flags show when you pressed, and pressing while outside your range is the habit to catch. Say inside / edge / outside out loud; vague spacing produces vague habits.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-da-sim", kind: "simulator-challenge", refId: "dash-jump-landing", title: "Dash-Jump Landing with spacing commentary", detail: "Run the sandbox challenge and, between attempts, say whether each jump started inside or outside a comfortable approach distance. The sandbox trains the route; the commentary trains the judgement.", view: "simulator", dose: "3 attempts" },
            { id: "prac-da-log", kind: "replay-review", title: "Label three exchanges from the input log", detail: "In the Replay Data Player, find three attack presses and label each as inside / edge / outside range by your own judgement. Mark the labels as hypotheses — the log shows when you pressed, not where you stood.", view: "watch", dose: "3 labels" },
          ],
          assessment: {
            id: "assess-distance", type: "replay-review", title: "Distance-labelling review",
            passRule: "A structured review note with three labelled exchanges and explicit hypothesis labels.",
            boundaryNote: "Replays are input-state records: labels describe recorded controls and your judgement, never measured positions.",
            rubric: [
              { id: "rub-da-labels", criterion: "Three exchanges labelled inside / edge / outside", weight: 0.6 },
              { id: "rub-da-honest", criterion: "Labels marked as hypotheses, not measurements", weight: 0.4 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-route-selection",
          registerId: "FND-014",
          foundationId: "F03",
          title: "Route selection",
          objectives: [{ id: "obj-rs-1", text: "For one approach habit, name a second route (different jump/dash geometry) and practise both in the sandbox before choosing." }],
          lessons: [{
            id: "lesson-rs-1", title: "Two routes beat one reflex", minutes: 5,
            body: "A single committed approach route is a schedule your opponent can download. The movement reference documents dash, dash-jump and fast drop as separate tools; routes are combinations of them. Pick the approach you overuse, build one alternative that starts differently (dash-jump versus raw dash, high versus low), and drill both until either feels available. The sandbox's platform circuit is the practice venue; Forge records the attempts honestly with its model signature.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-rs-circuit", kind: "simulator-challenge", refId: "platform-circuit", title: "Platform Circuit as route practice", detail: "Run the circuit using your default route twice, then a deliberate alternative twice, and note which felt available under pressure.", view: "simulator", dose: "4 attempts" },
            { id: "prac-rs-checklist", kind: "training-checklist", title: "Two-route audit in the real game", detail: "In native Training Mode, perform each named route once and tick the checklist only after both exist in your hands.", view: "library", dose: "one pass" },
          ],
          assessment: {
            id: "assess-routes", type: "training-checklist", title: "Route audit checklist",
            passRule: "All steps confirmed honestly after doing them in the real game.",
            rubric: [
              { id: "rub-rs-default", criterion: "Default route named honestly", weight: 0.5 },
              { id: "rub-rs-alt", criterion: "Alternative route practised and noted", weight: 0.5 },
            ],
            checklist: [
              { id: "step-rs-1", step: "Name the approach route you overuse" },
              { id: "step-rs-2", step: "Perform the alternative route in Training Mode" },
              { id: "step-rs-3", step: "Note which situation each route fits" },
            ],
          },
          requires: ["sub-distance-awareness"],
        },
        {
          id: "sub-repositioning",
          registerId: "FND-015",
          foundationId: "F03",
          title: "Repositioning",
          objectives: [{ id: "obj-rp-1", text: "After each lost neutral exchange in one replay, describe (from the input log) how quickly you re-engaged and whether a reset pause would have been available." }],
          lessons: [{
            id: "lesson-rp-1", title: "Reset is a move", minutes: 5,
            body: "After a lost exchange the temptation is to re-engage instantly; the input log makes the pattern visible — consecutive attack presses with no neutral gap. The Training Mode reference documents bot reset controls, which make a clean re-positioning drill possible against a standing dummy: attack, deliberately re-position, attack again. Forge's replay timeline shows the recorded gap between your exchanges; widening that gap on purpose is the habit.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-rp-timeline", kind: "replay-review", title: "Measure your exchange gaps", detail: "Pick five attack presses in one replay and note the recorded time gap between them. Flag gaps that were shorter than a deliberate reset would take.", view: "watch", dose: "5 gaps" },
            { id: "prac-rp-sim", kind: "simulator-challenge", refId: "precision-landing", title: "Precision Landing as reset discipline", detail: "Treat each landing as a reset: land, pause one breath, then continue the route.", view: "simulator", dose: "3 attempts" },
          ],
          assessment: {
            id: "assess-repositioning", type: "replay-review", title: "Exchange-gap review",
            passRule: "A structured note with five recorded gaps and one deliberate-reset conclusion.",
            boundaryNote: "Gaps are computed from the input-state record timestamps only.",
            rubric: [
              { id: "rub-rp-gaps", criterion: "Five recorded gaps measured honestly", weight: 0.6 },
              { id: "rub-rp-conclusion", criterion: "One reset-habit conclusion stated", weight: 0.4 },
            ],
          },
          requires: ["sub-route-selection"],
        },
      ]),
    },
    {
      id: "dom-conversions",
      letter: "D",
      title: "Light attack conversions and string discipline",
      foundationId: "F01",
      registerRange: "FND-073..FND-075",
      subskills: Object.freeze([
        {
          id: "sub-conversion-recognition",
          registerId: "FND-073",
          foundationId: "F01",
          title: "Conversion recognition",
          objectives: [{ id: "obj-cr-1", text: "In Training Mode with a standing dummy, attempt three candidate light-attack follow-ups for your main weapon and record honestly which connected against a dodge dummy in each direction." }],
          lessons: [{
            id: "lesson-cr-1", title: "Community routes are hypotheses until you test them", minutes: 6,
            body: "The Weapon Lab lists community-referenced conversion routes with their provenance printed: they are hypotheses with a verification procedure, not facts. The honest workflow is the wiki's Training Mode guidance plus the Lab's per-entry procedure — set the dodge dummy, run the route against each dodge direction, and record what connected. Anything that fails a direction becomes a dodge read instead. This discipline is what separates a practiced player from a guide collector.",
            source: HYPOTHESIS("Forge tactical hypothesis — testing community combo routes"),
          }],
          practice: [
            { id: "prac-cr-lab", kind: "training-checklist", title: "Weapon Lab verification pass", detail: "Open the Weapon Lab, pick one true combo entry for your main weapon, and perform its printed Training-Mode verification procedure against every dodge direction.", view: "weapon-lab", dose: "one route" },
            { id: "prac-cr-native", kind: "native-training", title: "Native Training Mode test", detail: "Repeat the same route in the real game with the dodge dummy reactions set in turn; tick the checklist only after the pass.", view: "library", dose: "one pass" },
          ],
          assessment: {
            id: "assess-conversions", type: "training-checklist", title: "Conversion verification checklist",
            passRule: "All steps confirmed after performing the verification in the real game.",
            rubric: [
              { id: "rub-cr-proc", criterion: "Printed verification procedure followed exactly", weight: 0.6 },
              { id: "rub-cr-record", criterion: "Results recorded per dodge direction", weight: 0.4 },
            ],
            checklist: [
              { id: "step-cr-1", step: "Route chosen from the Weapon Lab" },
              { id: "step-cr-2", step: "Tested against each dodge direction" },
              { id: "step-cr-3", step: "Patch recorded with the result" },
            ],
          },
          requires: [],
        },
        {
          id: "sub-string-discipline",
          registerId: "FND-074",
          foundationId: "F01",
          title: "String discipline",
          objectives: [{ id: "obj-sd-1", text: "Complete ten repetitions of one weapon string in the Weapon Lab timing trainer and hold the timing bar in its target band for most reps before increasing speed." }],
          lessons: [{
            id: "lesson-sd-1", title: "Rhythm before speed", minutes: 5,
            body: "Strings fail at the link between hits, not at the hits. The timing trainer measures your cadence against a target window with Early / Perfect / Late feedback; chasing speed before the rhythm is stable trains flailing. Set a threshold you can hold, complete the reps, and only then step the difficulty up. The trainer logs consistency to your Progress Centre — the honest number is the point.",
            source: HYPOTHESIS("Forge tactical hypothesis — rhythm-first string practice"),
          }],
          practice: [
            { id: "prac-sd-timing", kind: "training-checklist", title: "Timing trainer set", detail: "Ten reps of a chosen string preset at a threshold you can hold; note your consistency percentage honestly.", view: "weapon-lab", dose: "10 reps" },
            { id: "prac-sd-metronome", kind: "training-checklist", title: "Metronome cadence pass", detail: "Use the Live Companion's frame metronome at your chosen interval and sync ten inputs to the clicks.", view: "live-companion", dose: "10 synced inputs" },
          ],
          assessment: {
            id: "assess-string-discipline", type: "training-checklist", title: "String discipline checklist",
            passRule: "Both practice blocks confirmed; the consistency number is recorded, not guessed.",
            checklist: [
              { id: "step-assess-string-discipline-1", step: "Ten reps completed at the chosen threshold" },
              { id: "step-assess-string-discipline-2", step: "Consistency percentage recorded honestly" },
              { id: "step-assess-string-discipline-3", step: "Speed raised only after the threshold held" }
            ],
            rubric: [
              { id: "rub-sd-consistency", criterion: "Recorded consistency meets the chosen threshold", weight: 0.6 },
              { id: "rub-sd-progression", criterion: "Speed increased only after stability", weight: 0.4 },
            ],
          },
          requires: ["sub-conversion-recognition"],
        },
        {
          id: "sub-aerial-timing",
          registerId: "FND-075",
          foundationId: "F01",
          title: "Aerial timing",
          objectives: [{ id: "obj-at-1", text: "Practise jump-then-aerial sequences in the sandbox until five consecutive attempts complete, then repeat the same sequence in the real game and confirm honestly." }],
          lessons: [{
            id: "lesson-at-1", title: "The jump is part of the attack", minutes: 5,
            body: "Aerial conversions fail when the jump and the aerial are treated as separate actions. The movement reference documents dash-jump and fast drop; the aerial timing habit is the jump-aerial unit. The sandbox's Precision Landing and the timing trainer's aerial presets both train the unit; the native Training Mode confirms transfer. Watch your recorded jump tempo in replays afterwards — spikes in jump activations without aerials are the signature of wasted jumps.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-at-landing", kind: "simulator-challenge", refId: "precision-landing", title: "Precision Landing streak", detail: "Five consecutive completed attempts before moving on; restart the count on any failure.", view: "simulator", dose: "5-streak" },
            { id: "prac-at-review", kind: "replay-review", title: "Jump-tempo follow-up", detail: "Import a replay and read your jump activations per minute from the habit fingerprint panel; note whether jumps pair with aerials in your own judgement.", view: "watch", dose: "one review" },
          ],
          assessment: {
            id: "assess-aerial-timing", type: "simulator-assessment", challengeRef: "precision-landing",
            title: "Aerial timing completion assessment",
            passRule: "A stored completed Forge simulator run of Precision Landing is the evidence; the grade says nothing about real-game timing.",
            boundaryNote: "The movement sandbox is a Forge approximation with a physics/model signature — simulator results are never game telemetry.",
            rubric: [
              { id: "rub-at-complete", criterion: "A stored completed run exists", weight: 0.7 },
              { id: "rub-at-transfer", criterion: "Native confirmation recorded honestly", weight: 0.3 },
            ],
          },
          requires: ["sub-string-discipline"],
        },
      ]),
    },
    {
      id: "dom-dodge-reading",
      letter: "E",
      title: "Dodge reading, baiting and punish windows",
      foundationId: "F06",
      registerRange: "FND-031..FND-033",
      subskills: Object.freeze([
        {
          id: "sub-visual-cues",
          registerId: "FND-031",
          foundationId: "F06",
          title: "Visual cue awareness",
          objectives: [{ id: "obj-vc-1", text: "In Training Mode with the dodge dummy on Random, call out each dodge direction the moment it starts, for twenty dodges, and tally your call accuracy honestly." }],
          lessons: [{
            id: "lesson-vc-1", title: "Read the dodge, not the player", minutes: 6,
            body: "Dodge reads start as visual-cue training: the dummy's animation is the cue, the direction is the call. The Training Mode reference documents dodge reaction settings including Random and all nine directions; that menu is the reading gym. Twenty called dodges with an honest tally is the drill — Forge records the checklist confirmation, the tally itself is yours. Replays cannot show the opponent's dodge direction (input flags record buttons, not animations), so this skill is trained live, not in review.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-vc-calls", kind: "training-checklist", title: "Twenty dodge calls", detail: "Random dodge dummy, call each direction aloud, tally correct calls, record the tally honestly.", view: "library", dose: "20 dodges" },
            { id: "prac-vc-lab", kind: "training-checklist", title: "Weapon Lab dodge-read presets", detail: "Run the Weapon Lab's dodge-read timing preset once per direction to connect cues to punish waits.", view: "weapon-lab", dose: "9 presets" },
          ],
          assessment: {
            id: "assess-visual-cues", type: "training-checklist", title: "Dodge-calling checklist",
            passRule: "Tally recorded honestly; the checklist is the evidence, not a game measurement.",
            checklist: [
              { id: "step-assess-visual-cues-1", step: "Twenty dodge calls made and tallied" },
              { id: "step-assess-visual-cues-2", step: "All nine directions exercised in the Weapon Lab presets" },
              { id: "step-assess-visual-cues-3", step: "Tally recorded with the session date" }
            ],
            rubric: [
              { id: "rub-vc-tally", criterion: "Twenty calls made and tallied honestly", weight: 0.6 },
              { id: "rub-vc-directions", criterion: "All nine directions exercised in the Lab", weight: 0.4 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-event-classification",
          registerId: "FND-032",
          foundationId: "F06",
          title: "Event classification",
          objectives: [{ id: "obj-r4ec-1", text: "Classify ten recorded input bursts from one replay as exchange, dodge burst, or neutral, using only the input flags, and state one classification rule you used." }],
          lessons: [{
            id: "lesson-r4ec-1", title: "Classify what the flags actually show", minutes: 5,
            body: "An input burst is a run of active flags; classification is naming what kind of behaviour it records — an exchange (attack presses), a dodge burst (successive dodge activations), or neutral (quiet flags). The habit fingerprint panel computes exactly these families with their methods printed; doing it by hand once teaches you what the machine is doing. The classification rule you state is the deliverable — it must reference flags only.",
            source: HYPOTHESIS("Forge tactical hypothesis — input-burst classification practice"),
          }],
          practice: [
            { id: "prac-ec-bursts", kind: "replay-review", title: "Classify ten bursts", detail: "Use the Replay Data Player timeline: ten bursts, three labels, one stated rule. Mark anything ambiguous as unknown.", view: "watch", dose: "10 bursts" },
            { id: "prac-ec-fingerprint", kind: "replay-review", title: "Compare with the fingerprint panel", detail: "Run the habit fingerprint on the same replay and check your classifications against the panel's metric families.", view: "watch", dose: "one comparison" },
          ],
          assessment: {
            id: "assess-event-classification", type: "replay-review", title: "Burst classification review",
            passRule: "Ten classified bursts plus one stated rule; ambiguous cases marked unknown.",
            boundaryNote: "Classification reads the input-state record only: flags, timestamps, events.",
            rubric: [
              { id: "rub-ec-count", criterion: "Ten bursts classified", weight: 0.6 },
              { id: "rub-ec-rule", criterion: "One flags-only classification rule stated", weight: 0.4 },
            ],
          },
          requires: ["sub-visual-cues"],
        },
        {
          id: "sub-fact-hypothesis",
          registerId: "FND-033",
          foundationId: "F06",
          title: "Fact versus hypothesis",
          objectives: [{ id: "obj-fh-1", text: "Take one dodge-read conclusion from your notes and rewrite it as fact / hypothesis / guess with the evidence source named for each part." }],
          lessons: [{
            id: "lesson-fh-1", title: "Label your own conclusions", minutes: 4,
            body: "Forge's whole evidence discipline is: facts carry sources, hypotheses carry procedures, guesses carry nothing. Applied to dodge reads: a fact is what the recorded flags show (dodge activations, gaps), a hypothesis is what you predict (they will dodge out again), a guess is everything else. Rewriting one of your own conclusions in these three tiers is the drill; the Codex's verification labels are the reference standard.",
            source: HYPOTHESIS("Forge tactical hypothesis — three-tier conclusion labelling"),
          }],
          practice: [
            { id: "prac-fh-rewrite", kind: "training-checklist", title: "Three-tier rewrite", detail: "One conclusion rewritten into fact / hypothesis / guess with sources named.", view: "library", dose: "one rewrite" },
            { id: "prac-fh-codex", kind: "codex-reading", title: "Codex verification labels", detail: "Read how Codex records label verification and confidence; mirror the vocabulary.", view: "codex", dose: "one pass" },
          ],
          assessment: {
            id: "assess-fact-hypothesis", type: "knowledge-check", title: "Evidence tiers check",
            passRule: "Answer the questions below; a completed attempt records vocabulary, not gameplay.",
            rubric: [
              { id: "rub-fh-vocab", criterion: "Correctly assigns evidence tiers", weight: 0.5 },
              { id: "rub-fh-boundary", criterion: "States what input-only replays cannot show", weight: 0.5 },
            ],
            questions: [
              { id: "q-fh-1", prompt: "Which of these can a .replay file actually establish?", options: ["When dodge inputs fired", "Whether an attack hit", "Where players stood", "Who was favoured"], correctIndex: 0, explanation: "Replays record timestamped input flags and events; hit/position/outcome claims are outside that data." },
              { id: "q-fh-2", prompt: "Your prediction 'they will dodge out again' is best labelled…", options: ["A hypothesis with a verification procedure", "A verified fact", "A replay measurement", "A Codex record"], correctIndex: 0, explanation: "Predictions are hypotheses; the honest label keeps the coaching loop calibrated." },
            ],
          },
          requires: ["sub-event-classification"],
        },
      ]),
    },
    {
      id: "dom-disadvantage",
      letter: "F",
      title: "Disadvantage state, recovery and offstage survival",
      foundationId: "F02",
      registerRange: "FND-076..FND-078",
      subskills: Object.freeze([
        {
          id: "sub-jump-conservation",
          registerId: "FND-076",
          foundationId: "F02",
          title: "Jump conservation",
          objectives: [{ id: "obj-jc-1", text: "In ten sandbox recovery attempts, reach the ledge without using both jumps in more than half of them, and record the honest count." }],
          lessons: [{
            id: "lesson-jc-1", title: "Jumps are resources, not reflexes", minutes: 5,
            body: "Burning both jumps early is the classic offstage panic: the input log shows it as a jump burst right after leaving the stage. The Stage Return and Wall Return sandbox challenges make the resource visible — you finish or you fail. The honest count is the metric; Forge records it with its model signature. In replays, the post-KO and post-launch jump tempo is the fingerprint metric to watch afterwards.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-jc-return", kind: "simulator-challenge", refId: "stage-return", title: "Stage Return — jump budget", detail: "Ten attempts; count how many finished with at least one jump unused.", view: "simulator", dose: "10 attempts" },
            { id: "prac-jc-wall", kind: "simulator-challenge", refId: "wall-return", title: "Wall Return — route patience", detail: "Same budget rule against the wall geometry.", view: "simulator", dose: "5 attempts" },
          ],
          assessment: {
            id: "assess-jump-conservation", type: "simulator-assessment", challengeRef: "stage-return",
            title: "Jump conservation assessment",
            passRule: "A stored completed Stage Return run with the jump budget respected; Forge approximation, not telemetry.",
            boundaryNote: "Sandbox results are a Forge approximation with the model signature — never game telemetry.",
            rubric: [
              { id: "rub-jc-complete", criterion: "A stored completed run exists", weight: 0.7 },
              { id: "rub-jc-budget", criterion: "Jump budget respected in the attempt", weight: 0.3 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-recovery-routing",
          registerId: "FND-077",
          foundationId: "F02",
          title: "Recovery routing",
          objectives: [{ id: "obj-rr-1", text: "Name a default low route and a default high route back to stage, and complete each once in the sandbox and once in the real game." }],
          lessons: [{
            id: "lesson-rr-1", title: "Decide the route before you are offstage", minutes: 5,
            body: "Recovery panic comes from deciding mid-air. Decide now: a low route (below ledge, using the wall or recovery move) and a high route (above ledge, dropping in) for your main legend. The movement reference documents dodge and jump geometry; the sandbox exercises both routes. Replays afterwards show your recorded jump and dodge tempo in the offstage windows you label yourself.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-rr-sim", kind: "simulator-challenge", refId: "wall-return", title: "Both routes in the sandbox", detail: "One low-route completion and one high-route completion.", view: "simulator", dose: "2 completions" },
            { id: "prac-rr-native", kind: "training-checklist", title: "Both routes in the real game", detail: "Repeat both routes in native Training Mode; confirm honestly.", view: "library", dose: "one pass" },
          ],
          assessment: {
            id: "assess-recovery-routing", type: "training-checklist", title: "Route naming checklist",
            passRule: "Both routes named, drilled and confirmed honestly.",
            rubric: [
              { id: "rub-rr-named", criterion: "Low and high routes named", weight: 0.5 },
              { id: "rub-rr-drilled", criterion: "Both drilled in sandbox and native", weight: 0.5 },
            ],
            checklist: [
              { id: "step-rr-1", step: "Low route named and performed" },
              { id: "step-rr-2", step: "High route named and performed" },
              { id: "step-rr-3", step: "Situation note: when each fits" },
            ],
          },
          requires: ["sub-jump-conservation"],
        },
        {
          id: "sub-offstage-composure",
          registerId: "FND-078",
          foundationId: "F02",
          title: "Offstage composure",
          objectives: [{ id: "obj-oc-1", text: "After five offstage deaths across your replays, compare the recorded input rate in the following four seconds to your calm baseline and write one composure conclusion." }],
          lessons: [{
            id: "lesson-oc-1", title: "Calm is measurable in the buttons", minutes: 5,
            body: "Post-KO input spikes are the recorded signature of an unreset mind — the fingerprint metric fp-post-ko-panic prints its method openly. Composure training is pairing that observation with the sandbox's jump budget: fewer, later inputs offstage. This lesson deliberately makes no claim about the game state — only about your buttons.",
            source: HYPOTHESIS("Forge tactical hypothesis — post-launch input calm"),
          }],
          practice: [
            { id: "prac-oc-review", kind: "replay-review", title: "Five offstage windows", detail: "Five recorded offstage/KO windows; compare input rates to baseline using the fingerprint panel.", view: "watch", dose: "5 windows" },
            { id: "prac-oc-tilt", kind: "training-checklist", title: "Tilt reset once", detail: "Run the 60-second tilt reset protocol once this week and log it.", view: "daily-dojo", dose: "one reset" },
          ],
          assessment: {
            id: "assess-offstage-composure", type: "replay-review", title: "Composure review",
            passRule: "Five windows compared with one written composure conclusion.",
            boundaryNote: "Input rates come from the input-state record: button behaviour only.",
            rubric: [
              { id: "rub-oc-windows", criterion: "Five windows reviewed", weight: 0.6 },
              { id: "rub-oc-conclusion", criterion: "One honest composure conclusion", weight: 0.4 },
            ],
          },
          requires: ["sub-recovery-routing"],
        },
      ]),
    },
    {
      id: "dom-edgeguarding",
      letter: "G",
      title: "Edgeguarding, ledge trapping and stage control",
      foundationId: "F07",
      registerRange: "FND-037..FND-039",
      subskills: Object.freeze([
        {
          id: "sub-stage-position",
          registerId: "FND-037",
          foundationId: "F07",
          title: "Stage-position awareness",
          objectives: [{ id: "obj-sp-1", text: "During five sandbox Stage Return runs as the RETURNING player, note where your route was intercepted most easily, then re-run as the intercepting role." }],
          lessons: [{
            id: "lesson-sp-1", title: "Play both sides of the ledge", minutes: 6,
            body: "Stage-position awareness is trained fastest by swapping roles: the sandbox Stage Return makes you the recovering player, then your own routes become the edgeguard targets. The wiki's stage pages describe platform layouts; Forge's sandbox geometry is an approximation and says so on-panel. The deliverable is a written note about where routes are weak — not a claim about real stages.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-sp-return", kind: "simulator-challenge", refId: "stage-return", title: "Stage Return — target role", detail: "Five runs; note the interception-prone part of your route.", view: "simulator", dose: "5 runs" },
            { id: "prac-sp-note", kind: "training-checklist", title: "Weak-point note", detail: "Write where your own recovery route is weakest; that is your edgeguard homework against yourself.", view: "library", dose: "one note" },
          ],
          assessment: {
            id: "assess-stage-position", type: "training-checklist", title: "Position awareness checklist",
            passRule: "Both roles exercised and the weak-point note written.",
            checklist: [
              { id: "step-assess-stage-position-1", step: "Five Stage Return runs completed" },
              { id: "step-assess-stage-position-2", step: "Weak-point note written" },
              { id: "step-assess-stage-position-3", step: "One interception drill rehearsed" }
            ],
            rubric: [
              { id: "rub-sp-roles", criterion: "Both roles played in the sandbox", weight: 0.5 },
              { id: "rub-sp-note", criterion: "Weak-point note written", weight: 0.5 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-centre-control",
          registerId: "FND-038",
          foundationId: "F07",
          title: "Centre control",
          objectives: [{ id: "obj-cc-1", text: "In one replay, estimate from the input log which player re-engaged more often from exchanges near the middle of the timeline, and state what that suggests about tempo — labelled as an input-pattern statement only." }],
          lessons: [{
            id: "lesson-cc-1", title: "Tempo statements from input patterns", minutes: 5,
            body: "Centre control is a positional concept; input-only replays cannot show position. What they CAN show is tempo: who re-engages faster after exchanges, measured as exchange gaps. The honest framing is exactly that — a tempo statement, labelled as an input-pattern observation, never 'they held centre'. This discipline is the difference between a coachable habit and a fabricated highlight.",
            source: HYPOTHESIS("Forge tactical hypothesis — tempo as a centre-control proxy"),
          }],
          practice: [
            { id: "prac-cc-gaps", kind: "replay-review", title: "Tempo comparison note", detail: "Compare exchange gaps for both participants in one replay; write one tempo statement with the input-pattern label.", view: "watch", dose: "one comparison" },
            { id: "prac-cc-sim", kind: "simulator-challenge", refId: "platform-circuit", title: "Circuit as mid-stage routes", detail: "Practise routes that pass through the middle geometry of the circuit.", view: "simulator", dose: "3 runs" },
          ],
          assessment: {
            id: "assess-centre-control", type: "replay-review", title: "Tempo statement review",
            passRule: "One tempo comparison with the honest input-pattern framing.",
            boundaryNote: "No positional claims: the input-state record carries patterns only.",
            rubric: [
              { id: "rub-cc-comparison", criterion: "Exchange gaps compared for both players", weight: 0.6 },
              { id: "rub-cc-framing", criterion: "Statement framed as input-pattern, not position", weight: 0.4 },
            ],
          },
          requires: ["sub-stage-position"],
        },
        {
          id: "sub-edge-awareness",
          registerId: "FND-039",
          foundationId: "F07",
          title: "Edge awareness",
          objectives: [{ id: "obj-ea-1", text: "Build a one-page ledge-trap checklist for your main weapon from its Weapon Lab kill confirms, and tick it off once against a Training Mode dummy." }],
          lessons: [{
            id: "lesson-ea-1", title: "Ledge traps are checklists, not vibes", minutes: 5,
            body: "A ledge trap is a small set of options you have actually rehearsed: which attack covers the neutral getup, which covers the jump, which covers the wait. The Weapon Lab's kill confirms and neutral tools list those candidates with their provenance; the checklist is you choosing two or three and rehearsing them. The Training Mode verification procedures are printed on every entry — run them.",
            source: HYPOTHESIS("Forge tactical hypothesis — personal ledge-trap checklists"),
          }],
          practice: [
            { id: "prac-ea-lab", kind: "training-checklist", title: "Pick two ledge options", detail: "From your weapon's kill confirms, pick two ledge options and run their verification procedures.", view: "weapon-lab", dose: "2 options" },
            { id: "prac-ea-native", kind: "native-training", title: "Rehearse against the dummy", detail: "Ten ledge-trap reps in native Training Mode; tick after completion.", view: "library", dose: "10 reps" },
          ],
          assessment: {
            id: "assess-edge-awareness", type: "training-checklist", title: "Ledge-trap checklist",
            passRule: "Two options verified and rehearsed; patch recorded.",
            checklist: [
              { id: "step-assess-edge-awareness-1", step: "Two ledge options picked from the Weapon Lab" },
              { id: "step-assess-edge-awareness-2", step: "Both options verified per their printed procedures" },
              { id: "step-assess-edge-awareness-3", step: "Ten native Training Mode reps completed" }
            ],
            rubric: [
              { id: "rub-ea-verified", criterion: "Both options verified per their printed procedures", weight: 0.6 },
              { id: "rub-ea-rehearsed", criterion: "Ten reps completed in the real game", weight: 0.4 },
            ],
          },
          requires: ["sub-centre-control"],
        },
      ]),
    },
    {
      id: "dom-signature-discipline",
      letter: "H",
      title: "Signature discipline, risk management and stock closing",
      foundationId: "F08",
      registerRange: "FND-079..FND-081",
      subskills: Object.freeze([
        {
          id: "sub-sig-discipline",
          registerId: "FND-079",
          foundationId: "F08",
          title: "Signature discipline",
          objectives: [{ id: "obj-sig-1", text: "Count your heavy-attack share from one replay's habit fingerprint and set a target share for next week; state why in one sentence." }],
          lessons: [{
            id: "lesson-sig-1", title: "Sigs are commitments, priced in whiffs", minutes: 5,
            body: "The fingerprint's attack-mix metric prints your recorded heavy share and its method. A heavy attack is a commitment with a whiff price; discipline is choosing the share on purpose. Set a target band (for example 'heavies only as punish, not as approach'), then let next week's fingerprint audit you. The number is recorded-input truth; the target is your hypothesis.",
            source: HYPOTHESIS("Forge tactical hypothesis — intentional heavy-attack share"),
          }],
          practice: [
            { id: "prac-sig-read", kind: "replay-review", title: "Read your attack mix", detail: "One replay, fingerprint panel, attack-mix number written down with the method.", view: "watch", dose: "one read" },
            { id: "prac-sig-target", kind: "training-checklist", title: "Set the target band", detail: "One sentence target, e.g. 'heavies only after a successful dodge read'.", view: "library", dose: "one target" },
          ],
          assessment: {
            id: "assess-r4-sig-discipline", type: "replay-review", title: "Attack-mix discipline review",
            passRule: "Mix recorded with method + one target band stated.",
            boundaryNote: "Mix comes from the input-state record: presses, never connections.",
            rubric: [
              { id: "rub-sig-recorded", criterion: "Attack mix recorded with its method", weight: 0.5 },
              { id: "rub-sig-target", criterion: "Target band stated as a hypothesis", weight: 0.5 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-risk-assessment",
          registerId: "FND-080",
          foundationId: "F08",
          title: "Risk assessment",
          objectives: [{ id: "obj-ra-1", text: "For three of your own whiffed heavy inputs (found in the input log), name the safer alternative that was available — as a hypothesis to verify in Training Mode." }],
          lessons: [{
            id: "lesson-ra-1", title: "Price the risk before the press", minutes: 5,
            body: "Risk assessment is a naming drill: find heavy presses that preceded long quiet gaps (whiffs leave gaps in the flag record), name the safer option you had, and turn that naming into a Training Mode check. This keeps the exercise in evidence: flags show the press and the gap; the safer option is your hypothesis; the dummy test is the procedure.",
            source: HYPOTHESIS("Forge tactical hypothesis — safer-alternative naming"),
          }],
          practice: [
            { id: "prac-ra-log", kind: "replay-review", title: "Three whiff windows", detail: "Three heavy presses followed by long quiet gaps; name the safer alternative for each.", view: "watch", dose: "3 windows" },
            { id: "prac-ra-verify", kind: "native-training", title: "Verify one alternative", detail: "Test one named alternative against the Training Mode dummy; record the patch.", view: "library", dose: "one test" },
          ],
          assessment: {
            id: "assess-risk-assessment", type: "replay-review", title: "Risk naming review",
            passRule: "Three windows named with alternatives; one alternative verified.",
            boundaryNote: "Windows come from the input-state record: presses and quiet gaps only.",
            rubric: [
              { id: "rub-ra-windows", criterion: "Three whiff windows identified honestly", weight: 0.6 },
              { id: "rub-ra-verify", criterion: "One alternative verified in Training Mode", weight: 0.4 },
            ],
          },
          requires: ["sub-sig-discipline"],
        },
        {
          id: "sub-stock-closing",
          registerId: "FND-081",
          foundationId: "F08",
          title: "Stock closing",
          objectives: [{ id: "obj-sc-1", text: "For your main weapon, rehearse one kill-confirm option from the Weapon Lab ten times in Training Mode at the damage band it lists, and record the session." }],
          lessons: [{
            id: "lesson-sc-1", title: "Closers are rehearsed, not discovered", minutes: 5,
            body: "Stock closing fails when the finishing option is improvised. Pick ONE kill confirm from your weapon's Weapon Lab entry, note its damage band (white/yellow/orange/red), and rehearse it ten times in native Training Mode inside that band. The entry's provenance says community-referenced — your rehearsal is the verification procedure in action.",
            source: HYPOTHESIS("Forge tactical hypothesis — one closer, ten reps"),
          }],
          practice: [
            { id: "prac-sc-pick", kind: "training-checklist", title: "Pick the closer", detail: "One kill-confirm chosen from the Weapon Lab with its band noted.", view: "weapon-lab", dose: "one pick" },
            { id: "prac-sc-reps", kind: "native-training", title: "Ten reps inside the band", detail: "Ten successful reps in native Training Mode inside the listed damage band; tick honestly.", view: "library", dose: "10 reps" },
          ],
          assessment: {
            id: "assess-stock-closing", type: "training-checklist", title: "Closer rehearsal checklist",
            passRule: "Closer picked, band noted, ten reps confirmed.",
            checklist: [
              { id: "step-assess-stock-closing-1", step: "One kill-confirm closer chosen from the Weapon Lab" },
              { id: "step-assess-stock-closing-2", step: "Damage band noted" },
              { id: "step-assess-stock-closing-3", step: "Ten reps confirmed inside the band" }
            ],
            rubric: [
              { id: "rub-sc-picked", criterion: "One closer chosen with its band", weight: 0.5 },
              { id: "rub-sc-reps", criterion: "Ten reps confirmed honestly", weight: 0.5 },
            ],
          },
          requires: ["sub-risk-assessment"],
        },
      ]),
    },
    {
      id: "dom-adaptation",
      letter: "J",
      title: "Opponent adaptation and mid-set pattern recognition",
      foundationId: "F04",
      registerRange: "FND-019..FND-021",
      subskills: Object.freeze([
        {
          id: "sub-match-phase",
          registerId: "FND-019",
          foundationId: "F04",
          title: "Match phase awareness",
          objectives: [{ id: "obj-mp-1", text: "Split one replay timeline into thirds and describe how your input rate and dodge tempo shifted across the thirds, using the fingerprint numbers." }],
          lessons: [{
            id: "lesson-mp-1", title: "Phases show in the numbers", minutes: 5,
            body: "Match phases (opening / mid-game / closing) are visible in honest aggregates: input rate, dodge tempo, neutral share per third of the timeline. The fingerprint panel prints those metrics with methods; splitting a timeline into thirds is a manual pass over the same data. The conclusion you write must be about inputs, not about who was winning — the replay cannot tell you that.",
            source: HYPOTHESIS("Forge tactical hypothesis — phase analysis from input rates"),
          }],
          practice: [
            { id: "prac-mp-thirds", kind: "replay-review", title: "Thirds analysis", detail: "Three timeline thirds, fingerprint numbers per third, one written pattern note.", view: "watch", dose: "one analysis" },
            { id: "prac-mp-compare", kind: "replay-review", title: "Two-replay delta", detail: "Use the Competitive Hub's side-by-side comparison on two replays and read the deltas.", view: "competitive", dose: "one comparison" },
          ],
          assessment: {
            id: "assess-match-phase", type: "replay-review", title: "Phase awareness review",
            passRule: "Thirds compared with fingerprint numbers and one input-pattern conclusion.",
            boundaryNote: "Phase conclusions describe the input-state record, never scores or outcomes.",
            rubric: [
              { id: "rub-mp-thirds", criterion: "Timeline split and compared", weight: 0.5 },
              { id: "rub-mp-framing", criterion: "Conclusion framed as input-pattern only", weight: 0.5 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-score-state",
          registerId: "FND-020",
          foundationId: "F04",
          title: "Score-state literacy",
          objectives: [{ id: "obj-ss-1", text: "Log your own stock counts during three native games and afterwards compare post-KO input rates between the games you trailed and led, writing one honest note." }],
          lessons: [{
            id: "lesson-ss-1", title: "Score state is YOUR record, not the replay's", minutes: 5,
            body: "Replays do not carry stock counts. Score-state literacy is trained by self-logging: you note the stock situation per game, and afterwards the fingerprint compares input behaviour across those labels. The combination is honest — user-sourced game context plus recorded-input metrics — and it feeds the adaptive coach's tilt/readiness detection.",
            source: HYPOTHESIS("Forge tactical hypothesis — self-logged score state"),
          }],
          practice: [
            { id: "prac-ss-log", kind: "training-checklist", title: "Three-game stock log", detail: "Stock counts for three games, noted immediately after each.", view: "library", dose: "3 games" },
            { id: "prac-ss-compare", kind: "replay-review", title: "Trailing vs leading inputs", detail: "Compare post-KO input rates across those games' replays; one note.", view: "watch", dose: "one comparison" },
          ],
          assessment: {
            id: "assess-score-state", type: "replay-review", title: "Score-state comparison review",
            passRule: "Three logged games compared with one input-behaviour note.",
            boundaryNote: "Comparisons read the input-state record; stock context is user-logged, never replay data.",
            rubric: [
              { id: "rub-ss-logged", criterion: "Stock log complete for three games", weight: 0.5 },
              { id: "rub-ss-inputs", criterion: "Comparison stays about recorded inputs", weight: 0.5 },
            ],
          },
          requires: ["sub-match-phase"],
        },
        {
          id: "sub-plan-adjustment",
          registerId: "FND-021",
          foundationId: "F04",
          title: "Plan adjustment",
          objectives: [{ id: "obj-pa-1", text: "Write a mid-set adaptation trigger list (three IF/THEN lines) for your next tournament set and rehearse one trigger in Training Mode." }],
          lessons: [{
            id: "lesson-pa-1", title: "Adaptation is pre-decided", minutes: 5,
            body: "Mid-set adaptation fails when it is improvised under pressure. Write three IF/THEN triggers now (e.g. 'IF their dodge reads favour spot, THEN wait-punish more'), put them in the Set-Prep planner, and rehearse one trigger against the Training Mode dummy. The Competitive Hub's set-prep planner stores the list; the rehearsal makes it a habit instead of a hope.",
            source: HYPOTHESIS("Forge tactical hypothesis — pre-decided adaptation triggers"),
          }],
          practice: [
            { id: "prac-pa-planner", kind: "training-checklist", title: "Three IF/THEN triggers", detail: "Three triggers written into the Set-Prep planner.", view: "competitive", dose: "3 triggers" },
            { id: "prac-pa-rehearse", kind: "native-training", title: "Rehearse one trigger", detail: "One trigger drilled against the dummy; tick after completion.", view: "library", dose: "one drill" },
          ],
          assessment: {
            id: "assess-plan-adjustment", type: "training-checklist", title: "Adaptation trigger checklist",
            passRule: "Three triggers stored and one rehearsed.",
            checklist: [
              { id: "step-assess-plan-adjustment-1", step: "Three IF/THEN triggers written" },
              { id: "step-assess-plan-adjustment-2", step: "Triggers stored in the Set-Prep planner" },
              { id: "step-assess-plan-adjustment-3", step: "One trigger rehearsed against the dummy" }
            ],
            rubric: [
              { id: "rub-pa-stored", criterion: "Three IF/THEN triggers in the planner", weight: 0.6 },
              { id: "rub-pa-rehearsed", criterion: "One trigger rehearsed in Training Mode", weight: 0.4 },
            ],
          },
          requires: ["sub-score-state"],
        },
      ]),
    },
    {
      id: "dom-tournament-prep",
      letter: "K",
      title: "Tournament preparation, stage striking and matchup planning",
      foundationId: "F10",
      registerRange: "FND-055..FND-057",
      subskills: Object.freeze([
        {
          id: "sub-series-preparation",
          registerId: "FND-055",
          foundationId: "F10",
          title: "Series preparation",
          objectives: [{ id: "obj-sp2-1", text: "Build one complete opponent dossier in the Set-Prep planner (main legend, pocket, ban priorities, three adaptation triggers) for a real or hypothetical opponent." }],
          lessons: [{
            id: "lesson-sp2-1", title: "Dossiers are pre-decided sets", minutes: 6,
            body: "The Set-Prep planner stores user-authored dossiers: opponent label, main/pocket legends, stance notes, ban priorities and an adaptation checklist. Everything in the dossier is your authored judgement — the planner says so on the record. The deliverable this lesson is one complete dossier; the 2v2 role notes can wait.",
            source: HYPOTHESIS("Forge tactical hypothesis — complete opponent dossiers"),
          }],
          practice: [
            { id: "prac-sp2-dossier", kind: "training-checklist", title: "One complete dossier", detail: "All planner fields filled for one opponent.", view: "competitive", dose: "one dossier" },
            { id: "prac-sp2-strike", kind: "training-checklist", title: "Strike the dossier's pool", detail: "Run the striking simulator once using the dossier's ban priorities.", view: "competitive", dose: "one strike" },
          ],
          assessment: {
            id: "assess-series-preparation", type: "training-checklist", title: "Dossier completeness checklist",
            passRule: "Dossier complete and one striking sim run against it.",
            checklist: [
              { id: "step-assess-series-preparation-1", step: "All dossier fields filled for one opponent" },
              { id: "step-assess-series-preparation-2", step: "One striking simulation run with the dossier bans" },
              { id: "step-assess-series-preparation-3", step: "Dossier saved with a dated note" }
            ],
            rubric: [
              { id: "rub-sp2-fields", criterion: "All dossier fields filled", weight: 0.6 },
              { id: "rub-sp2-sim", criterion: "Striking sim run with the dossier's bans", weight: 0.4 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-map-selection",
          registerId: "FND-056",
          foundationId: "F10",
          title: "Map selection literacy",
          objectives: [{ id: "obj-ms-1", text: "Record your own win-rate notes for at least three tournament-pool stages from your own session notes, and state one striking priority derived from them." }],
          lessons: [{
            id: "lesson-ms-1", title: "Your stage notes, your striking", minutes: 5,
            body: "Stage-striking win rates in Forge come from your own local stage notes; the bundled sample profile is permanently labelled sample. Literacy is the loop: play, note the stage outcome honestly, derive a striking priority, verify it feels right next set. The registry carries the patch-tagged pool and the two patch-removed stages as warnings.",
            source: HYPOTHESIS("Forge tactical hypothesis — self-sourced stage notes"),
          }],
          practice: [
            { id: "prac-ms-notes", kind: "training-checklist", title: "Three stage notes", detail: "Own win-rate notes for three pool stages in the Stage Striking board.", view: "competitive", dose: "3 stages" },
            { id: "prac-ms-quiz", kind: "training-checklist", title: "Stage-strike speedrun", detail: "One Daily Dojo strike speedrun with your priorities applied.", view: "daily-dojo", dose: "one run" },
          ],
          assessment: {
            id: "assess-map-selection", type: "training-checklist", title: "Stage literacy checklist",
            passRule: "Three honest stage notes + one derived striking priority.",
            checklist: [
              { id: "step-assess-map-selection-1", step: "Three own-data stage notes recorded" },
              { id: "step-assess-map-selection-2", step: "One derived striking priority stated" },
              { id: "step-assess-map-selection-3", step: "One Daily Dojo strike speedrun completed" }
            ],
            rubric: [
              { id: "rub-ms-notes", criterion: "Three own-data stage notes", weight: 0.6 },
              { id: "rub-ms-priority", criterion: "One derived striking priority stated", weight: 0.4 },
            ],
          },
          requires: ["sub-series-preparation"],
        },
        {
          id: "sub-scouting-literacy",
          registerId: "FND-057",
          foundationId: "F10",
          title: "Opponent scouting literacy",
          objectives: [{ id: "obj-osl-1", text: "Pull one ranked profile through the official API bridge (when the key is configured) and separate, in writing, what the API numbers say from what your replay notes say." }],
          lessons: [{
            id: "lesson-osl-1", title: "Two ledgers, never mixed", minutes: 6,
            body: "The official Brawlhalla API (ranked Elo, legend play counts) and your replay-derived observations are two different evidence ledgers. Master Spec invariant: API stats stay separate from replay-derived facts. The scouting literacy drill is writing both ledgers side by side for one opponent and never letting either borrow the other's authority. Without an API key the bridge fail-closes honestly and the drill runs on your notes alone.",
            source: HYPOTHESIS("Forge tactical hypothesis — two-ledger scouting notes"),
          }],
          practice: [
            { id: "prac-osl-api", kind: "training-checklist", title: "API ledger (or honest skip)", detail: "Pull one profile via the Competitive Hub bridge; if the key is absent, record that the bridge is offline and continue with notes only.", view: "competitive", dose: "one profile" },
            { id: "prac-osl-notes", kind: "replay-review", title: "Replay ledger", detail: "One input-pattern note about the same opponent from a replay you hold.", view: "watch", dose: "one note" },
          ],
          assessment: {
            id: "assess-scouting-literacy", type: "knowledge-check", title: "Two-ledger check",
            passRule: "Questions answered; vocabulary and boundary, not gameplay.",
            rubric: [
              { id: "rub-osl-ledgers", criterion: "Correctly separates API stats from replay facts", weight: 0.5 },
              { id: "rub-osl-failclosed", criterion: "States the bridge's fail-closed behaviour", weight: 0.5 },
            ],
            questions: [
              { id: "q-osl-1", prompt: "Ranked Elo from the official API is…", options: ["API evidence, kept separate from replay facts", "Replay evidence", "A Forge approximation", "A coaching recommendation"], correctIndex: 0, explanation: "MASTER_SPEC invariant 6: API stats never mix with replay-derived facts." },
              { id: "q-osl-2", prompt: "Without FORGE_BRAWLHALLA_API_KEY the scouting bridge…", options: ["Fail-closes with an honest setup message", "Guesses profiles", "Uses sample data labelled real", "Blocks the whole app"], correctIndex: 0, explanation: "The bridge fail-closes by design; ranked scouting stays offline until the key is set." },
            ],
          },
          requires: ["sub-map-selection"],
        },
      ]),
    },
    {
      id: "dom-mindset",
      letter: "L",
      title: "Competitive mindset, tilt control and deliberate practice",
      foundationId: "F11",
      registerRange: "FND-061..FND-063, FND-066, FND-071",
      subskills: Object.freeze([
        {
          id: "sub-attention-control",
          registerId: "FND-061",
          foundationId: "F11",
          title: "Attention control",
          objectives: [{ id: "obj-r4ac-1", text: "Run one 15-minute session with a single written intention, and afterwards record whether the session stayed on that intention." }],
          lessons: [{
            id: "lesson-r4ac-1", title: "One intention per session", minutes: 4,
            body: "Deliberate practice research keeps coming back to one variable at a time. The adaptive coach enforces a single focus by contract; the session-level version is a written intention before you start and an honest post-session check. Forge logs the confirmation; the honesty is yours.",
            source: HYPOTHESIS("Forge tactical hypothesis — single-intention sessions"),
          }],
          practice: [
            { id: "prac-ac-intention", kind: "training-checklist", title: "Intention + check", detail: "Write one intention, run 15 minutes, record whether you stayed on it.", view: "library", dose: "one session" },
            { id: "prac-ac-dojo", kind: "training-checklist", title: "Daily Dojo stage discipline", detail: "Complete one Daily Dojo stage without switching tasks mid-stage.", view: "daily-dojo", dose: "one stage" },
          ],
          assessment: {
            id: "assess-attention-control", type: "training-checklist", title: "Attention checklist",
            passRule: "Intention written and honestly checked afterwards.",
            checklist: [
              { id: "step-assess-attention-control-1", step: "One intention written before the session" },
              { id: "step-assess-attention-control-2", step: "Fifteen minutes run on that intention" },
              { id: "step-assess-attention-control-3", step: "Post-session check recorded honestly" }
            ],
            rubric: [
              { id: "rub-ac-written", criterion: "One intention written before the session", weight: 0.5 },
              { id: "rub-ac-checked", criterion: "Post-session check recorded honestly", weight: 0.5 },
            ],
          },
          requires: [],
        },
        {
          id: "sub-composure",
          registerId: "FND-062",
          foundationId: "F11",
          title: "Composure",
          objectives: [{ id: "obj-co-1", text: "Complete the 60-second tilt reset protocol once after a frustrating session and record what the reset changed in your next session's intention." }],
          lessons: [{
            id: "lesson-co-1", title: "The reset is a protocol, not a mood", minutes: 4,
            body: "The tilt guard's 60-second reset is a fixed sequence: breathe, name what the data shows, pick one focus, decide the queue rule. Running it once after a frustrating session — and logging it — trains the trigger. The gamification tracker counts resets honestly; five completed resets earn the Un-Tiltable title.",
            source: HYPOTHESIS("Forge tactical hypothesis — scripted resets between sessions"),
          }],
          practice: [
            { id: "prac-co-reset", kind: "training-checklist", title: "One tilt reset", detail: "Run and log the full 60-second protocol.", view: "daily-dojo", dose: "one reset" },
            { id: "prac-co-readiness", kind: "training-checklist", title: "Readiness check-in", detail: "Set your readiness level honestly before the next session.", view: "library", dose: "one check-in" },
          ],
          assessment: {
            id: "assess-composure", type: "training-checklist", title: "Composure checklist",
            passRule: "Reset completed and logged; readiness set honestly.",
            checklist: [
              { id: "step-assess-composure-1", step: "Full 60-second tilt reset completed" },
              { id: "step-assess-composure-2", step: "Reset logged in the tracker" },
              { id: "step-assess-composure-3", step: "Readiness check-in recorded" }
            ],
            rubric: [
              { id: "rub-co-reset", criterion: "Full reset protocol completed", weight: 0.6 },
              { id: "rub-co-readiness", criterion: "Readiness check-in recorded", weight: 0.4 },
            ],
          },
          requires: ["sub-attention-control"],
        },
        {
          id: "sub-tilt-awareness",
          registerId: "FND-063",
          foundationId: "F11",
          title: "Tilt awareness",
          objectives: [{ id: "obj-ta-1", text: "Compare your post-KO input rates across a good day and a bad day from your replays, and write one sentence about what tilt looks like in YOUR buttons." }],
          lessons: [{
            id: "lesson-ta-1", title: "Tilt has a fingerprint", minutes: 5,
            body: "The fingerprint's post-KO panic metric and dodge-burst metric are the honest mirrors: tilt shows up as button behaviour you can measure. The drill is comparative — one good day, one bad day, your own numbers, your own sentence. The adaptive coach reads those same metrics to scale session intensity; awareness is you reading them first.",
            source: HYPOTHESIS("Forge tactical hypothesis — personal tilt signatures"),
          }],
          practice: [
            { id: "prac-ta-compare", kind: "replay-review", title: "Good day vs bad day", detail: "Two replays, two fingerprint reads, one written sentence.", view: "watch", dose: "one comparison" },
            { id: "prac-ta-flag", kind: "training-checklist", title: "Flag a tilt day", detail: "Use the tilt flag once when a day qualifies; the guard scales intensity accordingly.", view: "library", dose: "one flag" },
          ],
          assessment: {
            id: "assess-tilt-awareness", type: "replay-review", title: "Tilt signature review",
            passRule: "Two-day comparison with one personal-tilt sentence.",
            boundaryNote: "Tilt statements describe the input-state record behaviour, never game outcomes.",
            rubric: [
              { id: "rub-ta-compared", criterion: "Two days compared with fingerprint numbers", weight: 0.6 },
              { id: "rub-ta-sentence", criterion: "One personal tilt signature written", weight: 0.4 },
            ],
          },
          requires: ["sub-composure"],
        },
        {
          id: "sub-reflective-practice",
          registerId: "FND-066",
          foundationId: "F11",
          title: "Reflective practice",
          objectives: [{ id: "obj-rpr-1", text: "Grade one recorded video of your own play against the structured capture guide, writing only observations you can actually see on screen." }],
          lessons: [{
            id: "lesson-rpr-1", title: "The video only shows what it shows", minutes: 6,
            body: "A recorded video is the one evidence source where visible game state — stage position, stock counts, dodge animations — is actually on screen. That is also its limit: you are the grader. Forge does not and cannot analyse video automatically; every observation in a video-review record is your human judgement about pixels you watched. The discipline is writing what the frame shows, not what you assume happened, and separating what you saw from what you conclude.",
            source: HYPOTHESIS("Forge tactical hypothesis — structured human VOD review"),
          }],
          practice: [
            { id: "prac-rpr-vod", kind: "video-review", title: "One-asset VOD pass", detail: "Pick one recorded video of your play (stream VOD, screen recording, tournament footage), watch it once at full speed and once paused, and grade it against the capture guide below.", view: "pro", dose: "one video" },
            { id: "prac-rpr-replay", kind: "replay-review", title: "Cross-check one claim", detail: "Take one observation from your video pass that a replay could corroborate — an input timing, a dodge burst — and check it in the Replay Data Player's input-state record.", view: "watch", dose: "one cross-check" },
          ],
          assessment: {
            id: "assess-reflective-practice", type: "video-review", title: "Structured VOD review",
            passRule: "One video graded against the capture guide with visible-state observations written and a source label recorded.",
            boundaryNote: "Video review is graded by a human — you. Forge performs no automated video understanding and never claims to; only observations you actually saw on screen belong in the record.",
            captureGuide: "Watch for visible game state only: stock counts, stage position and distance, dodge animations you saw, damage colour bands on the HUD, and your own inputs if the recording shows them. Write each note as 'I saw …', and mark anything you infer as a hypothesis.",
            rubric: [
              { id: "rub-rp-vod-ref", criterion: "Video source labelled (what, when, which set)", weight: 0.2 },
              { id: "rub-rp-observations", criterion: "Visible-state observations written as 'I saw …' statements", weight: 0.5 },
              { id: "rub-rp-separated", criterion: "Seen facts separated from inferred hypotheses", weight: 0.3 },
            ],
          },
        },
        {
          id: "sub-transfer-assessment",
          registerId: "FND-071",
          foundationId: "F11",
          title: "Transfer assessment",
          objectives: [{ id: "obj-ta2-1", text: "Take one completed practice intention into later real matches, and record honestly whether you consciously applied it, citing what happened." }],
          lessons: [{
            id: "lesson-ta2-1", title: "Transfer is checked in real matches, by you", minutes: 5,
            body: "Bands built from checklists, quizzes and reviews prove knowledge and repetition — they do not prove transfer. The only evidence that a trained skill reached your real games is what happened in those games, and the only person who can attest to it honestly is you. A transfer record names the intention, the number of later matches played, whether the intention was consciously applied, and what actually happened. Forge stores the self-report and prints it as one; it never converts your account into a verified fact.",
            source: HYPOTHESIS("Forge tactical hypothesis — self-reported transfer records"),
          }],
          practice: [
            { id: "prac-ta2-intention", kind: "training-checklist", title: "Carry the intention forward", detail: "Pick the active focus or one completed subskill intention and write it down verbatim before playing.", view: "library", dose: "one intention" },
            { id: "prac-ta2-matches", kind: "match-transfer-review", title: "Transfer check over later matches", detail: "Play at least one real match with that intention active, then record the transfer review: intention, match count, applied yes/no, and what actually happened.", view: "profile", dose: "one record per session" },
          ],
          assessment: {
            id: "assess-transfer", type: "match-transfer-review", title: "Match transfer review",
            passRule: "One later-match record naming the intention, the match count, whether it was consciously applied, and what happened.",
            boundaryNote: "Transfer records are self-report plus your own match notes. The workspace stores and prints the self-report honestly — it cannot verify in-game behaviour, and no automation stands in for your account.",
            rubric: [
              { id: "rub-ta2-intention", criterion: "One specific practice intention named", weight: 0.25 },
              { id: "rub-ta2-matches", criterion: "Number of later matches recorded (1–50)", weight: 0.2 },
              { id: "rub-ta2-applied", criterion: "Honest applied / not-applied answer", weight: 0.25 },
              { id: "rub-ta2-evidence", criterion: "Evidence note says what actually happened", weight: 0.3 },
            ],
          },
          requires: ["sub-attention-control"],
        },
      ]),
    },
  ]),
});
