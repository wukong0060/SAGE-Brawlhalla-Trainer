import test from "node:test";
import assert from "node:assert/strict";
import {
  answerCoachQuestion,
  buildPlayerCoachBrief,
  buildReplayTimelineEvents,
  summarizePlayerInputs,
  summarizePlayerWindow,
  summarizeInputRhythm
} from "../src/coach-insights.js";

const sampleReplay = {
  players: [
    { entityId: 1, name: "Player One", team: 1, inputCount: 5 },
    { entityId: 2, name: "Player Two", team: 2, inputCount: 2 }
  ],
  inputs: {
    "1": [
      { timestampMs: 1000, inputState: 0 },
      { timestampMs: 1500, inputState: 0x0100 },
      { timestampMs: 2000, inputState: 0x0100 | 0x0010 },
      { timestampMs: 3500, inputState: 0 },
      { timestampMs: 4500, inputState: 0x0080 }
    ],
    "2": [
      { timestampMs: 1000, inputState: 0 },
      { timestampMs: 2000, inputState: 0x0040 }
    ]
  },
  deaths: [{ entityId: 1, timestampMs: 5000 }],
  summary: { resultEntryCount: 0 }
};

test("summarizes active input-state samples and observed rising edges", () => {
  const result = summarizePlayerInputs(sampleReplay, 1);
  assert.equal(result.sampleCount, 5);
  assert.equal(result.activeSamples.dodgeDash, 2);
  assert.equal(result.activeSamples.jump, 1);
  assert.equal(result.activeSamples.lightAttack, 1);
  assert.equal(result.risingEdges.dodgeDash, 1);
  assert.equal(result.risingEdges.jump, 1);
  assert.equal(result.risingEdges.lightAttack, 1);
});

test("summarizes a bounded pre-KO window using millisecond timestamps", () => {
  const result = summarizePlayerWindow(sampleReplay, 1, 1000, 5000);
  assert.equal(result.sampleCount, 5);
  assert.equal(result.counts.dodgeDash, 2);
});

test("timeline contains KO and observed input transition events in time order", () => {
  const events = buildReplayTimelineEvents(sampleReplay, 20);
  assert.equal(events[0].timestampMs, 1500);
  assert.equal(events.at(-1).kind, "ko");
  assert.ok(events.some((event) => event.label.includes("Dodge / dash")));
});

test("coach brief keeps input evidence separate from causes of a KO", () => {
  const brief = buildPlayerCoachBrief(sampleReplay, 1);
  assert.match(brief.summary, /Player One/);
  assert.match(brief.speech, /do not reveal/);
  assert.match(brief.insights.map((item) => item.body).join(" "), /not a causal explanation/);
});

test("coach Q&A answers common replay questions without inventing a winner", () => {
  assert.match(answerCoachQuestion("Why did I get KO'd?", sampleReplay, 1), /does not prove what caused/);
  assert.match(answerCoachQuestion("Who won?", sampleReplay, 1), /no result entries/);
  assert.match(answerCoachQuestion("How do I watch it?", sampleReplay, 1), /MP4 or WebM/);
});


test("empty JSON export input stream does not invent an input focus", () => {
  const jsonOnlyReplay = { players: [{ entityId: 9, name: "No Inputs", team: null }], deaths: [], summary: { resultEntryCount: 0 } };
  const brief = buildPlayerCoachBrief(jsonOnlyReplay, 9);
  assert.equal(brief.metrics.sampleCount, 0);
  assert.equal(brief.focus, "Review match context");
  assert.match(brief.drill, /Review one KO window/);
});

test("timeline transition sampling stays bounded for large input streams", () => {
  const records = Array.from({ length: 12000 }, (_, index) => ({ timestampMs: index * 100, inputState: index % 2 ? 0x0100 : 0 }));
  const large = { players: [{ entityId: 7, name: "Many Inputs" }], inputs: { "7": records }, deaths: [] };
  const events = buildReplayTimelineEvents(large, 40);
  assert.ok(events.length <= 40);
  assert.equal(events[0].kind, "input");
});

test("summarizes directional input states without claiming actual position", async () => {
  const { summarizeMovementPatterns } = await import("../src/coach-insights.js");
  const replay = {
    inputs: {
      "7": [
        { timestampMs: 0, inputState: 0x0004 },
        { timestampMs: 16, inputState: 0x0004 },
        { timestampMs: 32, inputState: 0x0008 },
        { timestampMs: 48, inputState: 0x0000 },
        { timestampMs: 64, inputState: 0x000C }
      ]
    }
  };
  const result = summarizeMovementPatterns(replay, 7);
  assert.deepEqual(result.directionalSamples, { left: 2, right: 1, neutral: 1, both: 1 });
  assert.equal(result.directionStateChanges, 3);
  assert.equal(result.medianSampleIntervalMs, 16);
});

test("Coach Q&A explains directional input counts without converting them into position claims", async () => {
  const { answerCoachQuestion } = await import("../src/coach-insights.js");
  const replay = {
    players: [{ entityId: 3, name: "Test player", team: 0 }],
    deaths: [],
    inputs: { "3": [
      { timestampMs: 0, inputState: 0x0004 },
      { timestampMs: 10, inputState: 0x0008 },
      { timestampMs: 20, inputState: 0x0000 }
    ] },
    summary: { resultEntryCount: 0 }
  };
  const answer = answerCoachQuestion("Show my movement direction pattern", replay, 3);
  assert.match(answer, /left-active/);
  assert.match(answer, /do not reconstruct the character's position/);
});


test("summarizes replay input timestamp spacing without calling it reaction time", () => {
  const result = summarizeInputRhythm(sampleReplay, 1);
  assert.equal(result.sampleCount, 5);
  assert.equal(result.medianIntervalMs, 750);
  assert.equal(result.p90IntervalMs, 1500);
  assert.equal(result.intervalsOver250ms, 4);
  assert.equal(result.fullStateChanges, 4);
});

test("Coach Q&A explains input rhythm as sample spacing, not controller latency", () => {
  const answer = answerCoachQuestion("What is my input rhythm?", sampleReplay, 1);
  assert.match(answer, /median interval between stored samples is 750 ms/);
  assert.match(answer, /not measured reaction time or controller latency/);
});

test("coach brief includes a bounded input rhythm evidence insight", () => {
  const brief = buildPlayerCoachBrief(sampleReplay, 1);
  const insight = brief.insights.find((item) => item.heading === "Input timeline rhythm");
  assert.ok(insight);
  assert.match(insight.body, /not a measurement of reaction time/);
});
