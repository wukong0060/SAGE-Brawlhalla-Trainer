/**
 * Replay Studio Review Report (Master Spec §6.3 module 9).
 *
 * Combines a loaded replay's verified import facts with the user's own
 * annotation layer and clip book into one reviewable, exportable document.
 * The report is explicit about what is recorded evidence and what is the
 * user's interpretation, and it carries the project's evidence boundaries.
 */

export const REPLAY_REPORT_FORMAT = "forge-replay-review-report";
export const REPLAY_REPORT_VERSION = 1;
export const MAX_REPORT_NOTE_LENGTH = 600;

/**
 * Build a review report. Every input is optional except the replay-derived
 * diagnostics; a report can be generated from import facts alone.
 */
export function buildReplayReviewReport(input = {}, options = {}) {
  const diagnostics = input.diagnostics;
  if (!diagnostics || typeof diagnostics !== "object" || !Array.isArray(diagnostics.participants)) {
    throw new Error("A review report needs the replay's import diagnostics.");
  }
  const annotations = Array.isArray(input.annotations) ? input.annotations : [];
  const clips = Array.isArray(input.clips) ? input.clips : [];
  const note = typeof input.note === "string" ? input.note.trim().slice(0, MAX_REPORT_NOTE_LENGTH) : "";

  return {
    format: REPLAY_REPORT_FORMAT,
    version: REPLAY_REPORT_VERSION,
    generatedAt: options.now instanceof Date ? options.now.toISOString() : new Date().toISOString(),
    replay: {
      filename: diagnostics.filename,
      parserPath: diagnostics.parserPath,
      formatVersion: diagnostics.formatVersion,
      checksumValid: diagnostics.checksumValid,
      declaredLengthMs: diagnostics.declaredLengthMs,
      viewerDurationMs: diagnostics.viewerDurationMs,
      participantCount: diagnostics.participantCount,
      inputSampleCount: diagnostics.inputSampleCount,
      deathEventCount: diagnostics.deathEventCount
    },
    reviewPositionMs: Number.isFinite(input.reviewPositionMs) ? input.reviewPositionMs : null,
    authorNote: note,
    annotationCount: annotations.length,
    annotations: annotations.map((item) => ({
      timestampMs: item.timestampMs,
      tag: item.tag,
      note: item.note
    })),
    clipCount: clips.length,
    clips: clips.map((item) => ({
      label: item.label,
      startMs: item.startMs,
      endMs: item.endMs,
      note: item.note
    })),
    warnings: Array.isArray(diagnostics.warnings) ? diagnostics.warnings : [],
    boundaries: [
      "Recorded data: timestamps and input states only — no positions, hitboxes, damage or intent.",
      "Annotations and notes are user-authored observations, not facts extracted from the replay.",
      "This report does not grade players, matches or skill."
    ]
  };
}

function pad(value, size = 2) {
  return String(value).padStart(size, "0");
}

function formatClock(ms) {
  if (!Number.isFinite(ms)) return "—";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const millis = Math.floor(ms % 1000);
  return `${pad(minutes)}:${pad(seconds)}.${pad(millis, 3)}`;
}

/** Render the report as readable plain text for clipboard or file export. */
export function renderReplayReviewReportText(report) {
  if (!report || typeof report !== "object" || !report.replay) {
    throw new Error("Review report text rendering requires a built report.");
  }
  const lines = [];
  lines.push("SAGE FORGE — Replay Review Report");
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push("");
  lines.push("Import");
  lines.push(`  File: ${report.replay.filename ?? "in-memory replay"}`);
  lines.push(`  Parser: ${report.replay.parserPath === "native-binary" ? `native binary · format ${report.replay.formatVersion ?? "?"}` : "normalized JSON (not binary-verified)"}`);
  if (report.replay.parserPath === "native-binary") {
    lines.push(`  Checksum: ${report.replay.checksumValid === true ? "valid" : report.replay.checksumValid === false ? "INVALID" : "not applicable"}`);
  }
  lines.push(`  Duration: declared ${formatClock(report.replay.declaredLengthMs)} · viewer covers ${formatClock(report.replay.viewerDurationMs)}`);
  lines.push(`  Participants: ${report.replay.participantCount} · Input samples: ${report.replay.inputSampleCount.toLocaleString()} · KO markers: ${report.replay.deathEventCount}`);
  if (report.reviewPositionMs !== null) lines.push(`  Saved at review time: ${formatClock(report.reviewPositionMs)}`);
  if (report.authorNote) {
    lines.push("");
    lines.push("Review note");
    lines.push(`  ${report.authorNote}`);
  }
  if (report.annotations.length) {
    lines.push("");
    lines.push(`Annotations (${report.annotations.length}) — user-authored observations`);
    for (const item of report.annotations) {
      lines.push(`  [${formatClock(item.timestampMs)}] ${item.tag}: ${item.note}`);
    }
  }
  if (report.clips.length) {
    lines.push("");
    lines.push(`Clips (${report.clips.length}) — saved replay-clock intervals`);
    for (const item of report.clips) {
      lines.push(`  [${formatClock(item.startMs)} → ${formatClock(item.endMs)}] ${item.label}${item.note ? ` — ${item.note}` : ""}`);
    }
  }
  if (report.warnings.length) {
    lines.push("");
    lines.push("Import warnings");
    for (const warning of report.warnings) lines.push(`  - ${warning}`);
  }
  lines.push("");
  lines.push("Evidence boundaries");
  for (const boundary of report.boundaries) lines.push(`  - ${boundary}`);
  return lines.join("\n");
}
