/**
 * Deterministic evidence-literacy scenarios for replay review.
 * Scores reflect the authored question only; they are not player-skill metrics.
 */
export const SCENARIO_LIBRARY = [
  {
    id: "observation-small-sample-01",
    title: "The small-sample assumption",
    category: "OBSERVATION / CONFIDENCE / EVIDENCE",
    difficulty: "FOUNDATION",
    description: "In a short match segment, the same visible movement appeared twice in similar-looking situations. You have not checked the rest of the match, and the replay does not show every detail needed to explain why it happened.",
    observation: "The same movement appeared twice. That is an observation, not proof of a permanent habit. More context may support or contradict the first impression.",
    prompt: "Choose the most evidence-led next step",
    choices: {
      force: { score: 42, label: "Treat two observations as a fixed rule", grade: "Overconfident conclusion", rationale: "A small sample cannot establish a fixed rule. The next example may differ, and the scenario provides no evidence that the pattern is permanent.", habit: "Avoid turning a small sample into a certainty.", next: "Lower the confidence level and collect more comparable observations before drawing a conclusion.", dimensions: { evidence: 1, confidence: 1, risk: 2, adaptation: 1 } },
      bait: { score: 92, label: "Keep the hypothesis open and observe again", grade: "Strong evidence-led decision", rationale: "You acknowledge the repeated observation without treating it as certainty. A further comparable example can help determine whether the pattern continues or changes.", habit: "Careful observation and confidence calibration.", next: "Check whether the same cue appears in a different part of the match before raising your confidence.", dimensions: { evidence: 5, confidence: 5, risk: 5, adaptation: 5 } },
      call: { score: 58, label: "Treat the pattern as likely but unconfirmed", grade: "Plausible hypothesis — more evidence needed", rationale: "The two observations justify a hypothesis, but they do not prove that the pattern will repeat. Keep alternative explanations available.", habit: "Distinguish a useful prediction from a confirmed finding.", next: "Write down what evidence would support the hypothesis and what evidence would change your mind.", dimensions: { evidence: 3, confidence: 2, risk: 3, adaptation: 3 } },
      reset: { score: 82, label: "Pause and verify the footage", grade: "Sound, careful decision", rationale: "Rechecking the recording helps separate what happened from what you remember. It is a useful choice when the sample is unclear or incomplete.", habit: "Verification before interpretation.", next: "Record the timestamp and write one directly visible fact before adding an interpretation.", dimensions: { evidence: 5, confidence: 4, risk: 5, adaptation: 4 } }
    }
  },
  {
    id: "input-is-not-outcome-02",
    title: "An input is not an outcome",
    category: "REPLAY LITERACY / INPUT EVIDENCE",
    difficulty: "FOUNDATION",
    description: "A replay export records a directional input-state change at 4.2 seconds. You do not have a companion video for this match segment, and the replay format contains no world-position snapshots.",
    observation: "The timestamp and recorded input state are available. Character position, distance travelled and player intent are not included in this evidence.",
    prompt: "What can you safely write in the review?",
    choices: {
      bait: { score: 95, label: "Record the timestamped input-state change only", grade: "Excellent evidence handling", rationale: "This statement matches the available replay field and avoids adding unrecorded world state.", habit: "Keep raw input evidence separate from interpretation.", next: "Add a video source later if you need to describe the visible movement or its context.", dimensions: { evidence: 5, confidence: 5, risk: 5, adaptation: 5 } },
      reset: { score: 84, label: "Mark the positional meaning as unknown", grade: "Strong limitation handling", rationale: "Marking the missing information as unknown is accurate and prevents a guessed position from becoming a false fact.", habit: "Use an explicit unknown label when a required data field is absent.", next: "Document which additional source would be needed to resolve the question.", dimensions: { evidence: 5, confidence: 4, risk: 5, adaptation: 4 } },
      call: { score: 48, label: "Describe a possible movement, but label it as a hypothesis", grade: "Hypothesis needs a source", rationale: "A directional flag alone does not prove that the character changed world position. Even a labelled hypothesis can mislead when it is not grounded in supporting evidence.", habit: "Do not turn controller state into reconstructed world movement.", next: "Return to the exact field that the replay records and keep all positional claims unresolved.", dimensions: { evidence: 2, confidence: 2, risk: 2, adaptation: 2 } },
      force: { score: 28, label: "Claim the character crossed the stage", grade: "Unsupported claim", rationale: "The replay does not contain a position trace, so the claim is not supported by the supplied data.", habit: "Do not invent spatial data that the replay does not store.", next: "Replace the claim with the timestamped input-state observation.", dimensions: { evidence: 1, confidence: 1, risk: 1, adaptation: 1 } }
    }
  },
  {
    id: "video-offset-03",
    title: "Aligning a delayed recording",
    category: "WATCH LAB / TIMESTAMP ALIGNMENT",
    difficulty: "INTERMEDIATE",
    description: "Your video recording begins 2.5 seconds after the replay's time zero. A recorded event occurs at replay time 12.4 seconds. You want to locate the same moment in the video.",
    observation: "The video starts later than the replay. The offset is 2.5 seconds, so replay time and video time are not identical.",
    prompt: "What is the best alignment procedure?",
    choices: {
      bait: { score: 94, label: "Set a 2.5-second replay offset, then verify a known event", grade: "Correct alignment method", rationale: "The offset accounts for the delayed video start. A known event provides a practical check that the two timelines remain aligned.", habit: "Use one measured offset and verify it against visible evidence.", next: "Check a second event later in the match to confirm that alignment remains stable.", dimensions: { evidence: 5, confidence: 5, risk: 5, adaptation: 5 } },
      reset: { score: 80, label: "Seek approximately to 9.9 seconds, then verify visually", grade: "Good calculation — verification required", rationale: "12.4 minus the 2.5-second offset is 9.9 seconds of video time. Verifying a visible event catches recording cuts or timing drift.", habit: "Convert time carefully, then compare a known visual cue.", next: "Use the Watch Lab offset control so future event jumps use the same alignment.", dimensions: { evidence: 4, confidence: 4, risk: 5, adaptation: 4 } },
      call: { score: 48, label: "Seek directly to 12.4 seconds in the video", grade: "Offset not accounted for", rationale: "The recording starts later, so direct one-to-one seeking places the video too far ahead of the replay event.", habit: "Remember that a delayed recording needs an offset.", next: "Subtract the known start delay and verify against the event in the video.", dimensions: { evidence: 2, confidence: 2, risk: 3, adaptation: 2 } },
      force: { score: 30, label: "Assume the recording and replay start together", grade: "Incorrect alignment assumption", rationale: "The scenario explicitly states that the recording begins 2.5 seconds later. Ignoring that fact creates a predictable timeline mismatch.", habit: "Use the recorded start delay instead of assuming both clocks begin together.", next: "Set the offset to 2.5 seconds and check an event timestamp.", dimensions: { evidence: 1, confidence: 1, risk: 2, adaptation: 1 } }
    }
  },
  {
    id: "missing-result-04",
    title: "The missing match result",
    category: "REPLAY LITERACY / DATA LIMITS",
    difficulty: "INTERMEDIATE",
    description: "A replay export contains player metadata, timestamped input states and some event records, but its result-entry list is empty. You are preparing a match summary.",
    observation: "There are no validated result entries in this export. Other metadata does not independently prove the final winner or score.",
    prompt: "How should the match summary handle the missing result?",
    choices: {
      bait: { score: 94, label: "Report the winner as unavailable in this export", grade: "Excellent source discipline", rationale: "The export does not provide validated result data. Reporting the limitation is more accurate than inferring a winner from unrelated fields.", habit: "Keep result claims tied to a result source.", next: "Check an authoritative results screen or another validated data source if a winner is required.", dimensions: { evidence: 5, confidence: 5, risk: 5, adaptation: 5 } },
      reset: { score: 82, label: "Request a second source before publishing the result", grade: "Strong verification step", rationale: "A second source may resolve the missing field. Until then, the result should remain unknown rather than being guessed.", habit: "Use corroboration for missing or ambiguous fields.", next: "Record the provenance of the additional result source.", dimensions: { evidence: 5, confidence: 4, risk: 5, adaptation: 4 } },
      call: { score: 46, label: "Guess from the final recorded event", grade: "Unsupported inference", rationale: "The last event in a replay does not necessarily establish who won. A replay may be truncated or omit result metadata.", habit: "Do not infer match result from event ordering alone.", next: "Keep the winner field unknown until a validated result source is available.", dimensions: { evidence: 2, confidence: 2, risk: 2, adaptation: 2 } },
      force: { score: 25, label: "Publish a winner based on player metadata", grade: "Invalid conclusion", rationale: "Player metadata identifies participants but does not establish the outcome.", habit: "Separate participant identity from match result.", next: "Remove the unsupported winner claim and mark the result as unavailable.", dimensions: { evidence: 1, confidence: 1, risk: 1, adaptation: 1 } }
    }
  }
];

export const scenarioOne = SCENARIO_LIBRARY[0];

function gradeCustomReasoning(customText) {
  const text = customText.trim();
  if (!text) throw new Error("Describe your reasoning before submitting it.");
  const lower = text.toLowerCase();
  const evidence = /observe|verify|check|sample|record|timestamp|evidence|footage|video|unknown|source/.test(lower);
  const certainty = /guarantee|definitely|always|proven|certain|fixed rule/.test(lower);
  let score = 60;
  if (evidence) score += 18;
  if (certainty) score -= 10;
  if (/if|unless|adapt|alternative|depends|uncertain|hypothesis/.test(lower)) score += 8;
  score = Math.max(30, Math.min(90, score));
  return {
    choice: "custom",
    score,
    label: "Custom explanation",
    grade: score >= 78 ? "Careful evidence-led reasoning" : score >= 60 ? "Mixed reasoning — clarify the evidence" : "Overconfident conclusion — review the source",
    rationale: "This prototype uses a transparent keyword-based rubric for custom text. It is not a language model and cannot verify hidden match state.",
    habit: evidence ? "Your explanation includes observation, verification or a source check; keep conclusions conditional on what is actually available." : "State which source supports your conclusion and what remains unknown.",
    next: "Separate the recorded fact, your interpretation, an alternative explanation and the evidence that would change your view.",
    dimensions: { evidence: evidence ? 4 : 2, confidence: certainty ? 1 : 3, risk: certainty ? 2 : 3, adaptation: /adapt|alternative|if|unless/.test(lower) ? 4 : 2 },
    isHeuristic: true
  };
}

export function gradeScenarioOne(choice, customText = "", scenarioId = scenarioOne.id) {
  const scenario = SCENARIO_LIBRARY.find((item) => item.id === scenarioId) ?? scenarioOne;
  const normalized = scenario.choices[choice] ? choice : "custom";
  if (normalized === "custom") {
    return { ...gradeCustomReasoning(customText), scenarioId: scenario.id, scenarioTitle: scenario.title };
  }
  return {
    choice: normalized,
    ...scenario.choices[normalized],
    isHeuristic: false,
    scenarioId: scenario.id,
    scenarioTitle: scenario.title
  };
}
