import { PRACTICE_FOCUSES } from "./training-lab.js";

/**
 * Practice blueprints are deliberately limited to general learning skills:
 * observation, video literacy, stage-space awareness, input-data literacy,
 * and reflective planning. They contain no move lists or weapon instructions.
 */
export const STUDY_PLANS = [
  {
    id: "quick-observation",
    title: "Quick replay scan",
    category: "Replay literacy",
    minutes: 5,
    focus: "Replay observation",
    level: "Foundation",
    objective: "Build the habit of separating directly visible evidence from assumptions.",
    steps: [
      "Choose one short replay or video segment.",
      "Write down two facts that are directly visible or recorded.",
      "Mark one question the available evidence cannot answer.",
      "Choose one moment to inspect more closely next time."
    ],
    reflection: "Which assumption became less certain after checking the source?"
  },
  {
    id: "movement-audit",
    title: "Movement and input review",
    category: "Movement awareness",
    minutes: 10,
    focus: "Movement awareness",
    level: "Foundation",
    objective: "Compare recorded directional-input patterns with the matching visual context.",
    steps: [
      "Select two short windows from the same match.",
      "Note the recorded input states and their timestamps.",
      "Compare each window with the companion video when available.",
      "Describe visible movement separately from what the input data alone records."
    ],
    reflection: "What did the video confirm that the input timeline could not show by itself?"
  },
  {
    id: "stage-space-review",
    title: "Stage-space review",
    category: "Visual awareness",
    minutes: 10,
    focus: "Stage awareness",
    level: "Foundation",
    objective: "Practise describing screen-relative space consistently across several moments.",
    steps: [
      "Pause the recording at three different timestamps.",
      "Describe each visible position relative to the stage centre and nearest edge.",
      "Compare how the visible space changes between the three moments.",
      "Mark any moment where the camera or recording makes position uncertain."
    ],
    reflection: "At which timestamp was the available visual space easiest to describe accurately?"
  },
  {
    id: "input-rhythm-audit",
    title: "Input timeline literacy",
    category: "Recorded data",
    minutes: 8,
    focus: "Input rhythm",
    level: "Intermediate",
    objective: "Interpret timestamp spacing without confusing it with reaction time or controller latency.",
    steps: [
      "Open the replay input timeline and choose two comparable windows.",
      "Compare the timestamp intervals and note any unusually large gaps.",
      "Check the corresponding video before explaining a gap.",
      "Label each conclusion as observed, supported interpretation or unresolved."
    ],
    reflection: "What is the strongest claim the timestamps alone support?"
  },
  {
    id: "complete-review",
    title: "Complete post-match review",
    category: "Structured review",
    minutes: 20,
    focus: "Balanced review",
    level: "Intermediate",
    objective: "Turn one match into a small, evidence-backed learning objective.",
    steps: [
      "Choose one KO or clearly visible change in match momentum.",
      "Record the timestamp and describe the visual context without guessing hidden state.",
      "Find a second comparable moment before calling something a repeated pattern.",
      "Write one uncertainty and one alternative explanation.",
      "Choose one observable behaviour to pay attention to in a later review."
    ],
    reflection: "What single, observable question will guide your next review?"
  },
  {
    id: "mechanics-vocabulary",
    title: "Mechanics vocabulary check",
    category: "Learning foundations",
    minutes: 5,
    focus: "Mechanics vocabulary",
    level: "Foundation",
    objective: "Use general timing vocabulary accurately without treating a synthetic example as game data.",
    steps: [
      "Review the generic startup, active and recovery definitions in Timing & Review Lab.",
      "Move through the synthetic timeline one tick at a time.",
      "Explain what each phase label describes in the illustrative model.",
      "State clearly that the example is not a measurement of a real game action."
    ],
    reflection: "Which timing term can you now explain in your own words?"
  }
];

export function getStudyPlan(planId) {
  const plan = STUDY_PLANS.find((item) => item.id === planId);
  return plan ? {
    ...plan,
    steps: [...plan.steps]
  } : null;
}

export function createStudySessionPayload(planId, reflection = "") {
  const plan = STUDY_PLANS.find((item) => item.id === planId);
  if (!plan) throw new Error("Choose a recognised practice blueprint.");
  if (!PRACTICE_FOCUSES.includes(plan.focus)) throw new Error("This practice blueprint has an unsupported focus.");
  const note = typeof reflection === "string" ? reflection.trim().slice(0, 260) : "";
  return {
    focus: plan.focus,
    minutes: plan.minutes,
    note: note ? `${plan.title}: ${note}`.slice(0, 300) : `${plan.title} completed`
  };
}
