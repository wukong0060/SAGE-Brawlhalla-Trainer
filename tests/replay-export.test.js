import test from "node:test";
import assert from "node:assert/strict";
import { buildReportMarkdown, buildReportCsv, buildReportHtml } from "../src/replay-export.js";
import { buildReplayReviewReport } from "../src/replay-report.js";

const REPORT = buildReplayReviewReport({
  diagnostics: {
    filename: "[11.00] SmallWasteland (7).replay",
    parserPath: "binary",
    formatVersion: 271,
    checksumValid: true,
    declaredLengthMs: 542_132,
    viewerDurationMs: 542_132,
    participantCount: 2,
    participants: [{ entityId: 1 }, { entityId: 2 }],
    inputSampleCount: 72,
    deathEventCount: 0,
    warnings: ["No death markers were recorded in this replay."]
  },
  reviewPositionMs: 30_500,
  note: "Check the opening dash, next session | revisit.",
  annotations: [
    { timestampMs: 12_000, tag: "observation", note: "opening dash felt rushed" },
    { timestampMs: 48_250, tag: "question", note: "was this a dodge or a drop?" }
  ],
  clips: [{ label: "Opening", startMs: 0, endMs: 15_000, note: "first 15 seconds" }]
});

test("markdown export carries facts, annotations, clips and boundaries", () => {
  const markdown = buildReportMarkdown(REPORT);
  assert.match(markdown, /^# Forge replay review report/);
  assert.match(markdown, /\| Checksum \| verified against stored value \|/);
  assert.match(markdown, /\| Input samples \| 72 \|/);
  assert.match(markdown, /0:12\.000.*observation.*opening dash felt rushed/s);
  assert.match(markdown, /\*\*Opening\*\* · 0:00\.000 → 0:15\.000/);
  assert.match(markdown, /Check the opening dash, next session \\\| revisit\./);
  assert.match(markdown, /## Evidence boundaries/);
  assert.match(markdown, /No death markers were recorded/);
});

test("markdown escapes pipes so a note cannot break the table", () => {
  // The note's pipe is escaped as \| so it cannot break a Markdown table.
  const markdown = buildReportMarkdown(REPORT);
  assert.match(markdown, /Check the opening dash, next session \\\| revisit\./);
});

test("csv export has a stable header and quoted risky cells", () => {
  const csv = buildReportCsv(REPORT);
  const lines = csv.trimEnd().split("\n");
  assert.equal(lines[0], "section,timestampMs,label,detail");
  assert.ok(lines.some((line) => line.startsWith("fact,,Input samples,72")));
  assert.ok(lines.some((line) => line.startsWith("annotation,12000,observation,")));
  assert.ok(lines.some((line) => /"Check the opening dash, next session \| revisit\."/.test(line)));
  assert.ok(lines.filter((line) => line.startsWith("boundary,")).length >= 1);
});

test("html export is a standalone document with escaped content", () => {
  const html = buildReportHtml(REPORT);
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<title>Forge replay review report — \[11\.00\] SmallWasteland \(7\)\.replay<\/title>/);
  assert.match(html, /opening dash felt rushed/);
  assert.match(html, /Evidence boundaries/);
  assert.ok(!html.includes("<script"));
  // The pipe in the note must not be escaped into an entity problem; but
  // angle brackets in user content must be neutralised.
  const hostile = buildReplayReviewReport({
    diagnostics: { filename: "x.replay", parserPath: "binary", formatVersion: 271, checksumValid: false, declaredLengthMs: 1, viewerDurationMs: 1, participantCount: 1, participants: [], inputSampleCount: 1, deathEventCount: 0, warnings: [] },
    note: "<img src=x onerror=alert(1)>"
  });
  const hostileHtml = buildReportHtml(hostile);
  assert.ok(!hostileHtml.includes("<img src=x"));
  assert.ok(hostileHtml.includes("&lt;img src=x"));
});

test("all exports reject non-report input", () => {
  assert.throws(() => buildReportMarkdown(null), /report object/);
  assert.throws(() => buildReportCsv("x"), /report object/);
  assert.throws(() => buildReportHtml(42), /report object/);
});
