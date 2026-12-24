/**
 * Replay review report exports — Markdown, CSV and standalone HTML.
 *
 * All three formats render the SAME verified facts and user-authored
 * annotations, and all three carry the project's evidence boundaries in the
 * document itself. Generation is pure string building so it unit-tests
 * without a DOM; the browser wires the resulting text to a Blob download.
 */

import { formatReplayTimestamp } from "./replay-time.js";

function escapeHtmlText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeMarkdown(value) {
  return String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function factRows(report) {
  const replay = report?.replay ?? {};
  return [
    ["Replay file", replay.filename ?? "unknown"],
    ["Parser path", replay.parserPath ?? "unknown"],
    ["Format version", replay.formatVersion ?? "unknown"],
    ["Checksum", replay.checksumValid ? "verified against stored value" : "not verified / absent"],
    ["Declared length (ms)", replay.declaredLengthMs ?? "unavailable"],
    ["Viewer duration (ms)", replay.viewerDurationMs ?? "unavailable"],
    ["Participants", replay.participantCount ?? "unavailable"],
    ["Input samples", replay.inputSampleCount ?? "unavailable"],
    ["Recorded KO markers", replay.deathEventCount ?? "unavailable"],
    ["Generated at", report?.generatedAt ?? ""]
  ];
}

export function buildReportMarkdown(report) {
  if (!report || typeof report !== "object") throw new Error("A report object is required.");
  const replay = report.replay ?? {};
  const lines = [];
  lines.push(`# Forge replay review report`);
  lines.push("");
  lines.push(`_Generated ${report.generatedAt ?? "unknown date"} · ${escapeMarkdown(replay.filename ?? "unknown file")}_`);
  lines.push("");
  lines.push(`## Verified import facts`);
  lines.push("");
  lines.push("| Fact | Value |");
  lines.push("| --- | --- |");
  for (const [key, value] of factRows(report)) lines.push(`| ${key} | ${escapeMarkdown(value)} |`);
  lines.push("");
  lines.push(`## Review note`);
  lines.push("");
  lines.push(report.authorNote ? escapeMarkdown(report.authorNote) : "_No review note was attached._");
  lines.push("");
  lines.push(`## Annotations (${report.annotationCount ?? 0})`);
  lines.push("");
  const annotations = Array.isArray(report.annotations) ? report.annotations : [];
  if (!annotations.length) {
    lines.push("_No annotations were attached to this report._");
  } else {
    for (const item of annotations) {
      lines.push(`- **${formatReplayTimestamp(item.timestampMs)}** · ${escapeMarkdown(item.tag)} — ${escapeMarkdown(item.note)}`);
    }
  }
  lines.push("");
  lines.push(`## Clips (${report.clipCount ?? 0})`);
  lines.push("");
  const clips = Array.isArray(report.clips) ? report.clips : [];
  if (!clips.length) {
    lines.push("_No clips were attached to this report._");
  } else {
    for (const item of clips) {
      lines.push(`- **${escapeMarkdown(item.label)}** · ${formatReplayTimestamp(item.startMs)} → ${formatReplayTimestamp(item.endMs)}${item.note ? ` — ${escapeMarkdown(item.note)}` : ""}`);
    }
  }
  lines.push("");
  const warnings = Array.isArray(report.warnings) ? report.warnings : [];
  if (warnings.length) {
    lines.push(`## Import warnings`);
    lines.push("");
    for (const warning of warnings) lines.push(`- ${escapeMarkdown(warning)}`);
    lines.push("");
  }
  lines.push(`## Evidence boundaries`);
  lines.push("");
  for (const boundary of Array.isArray(report.boundaries) ? report.boundaries : []) lines.push(`- ${escapeMarkdown(boundary)}`);
  lines.push("");
  return lines.join("\n");
}

export function buildReportCsv(report) {
  if (!report || typeof report !== "object") throw new Error("A report object is required.");
  const rows = [];
  rows.push(["section", "timestampMs", "label", "detail"].join(","));
  for (const [key, value] of factRows(report)) {
    rows.push(["fact", "", csvCell(key), csvCell(value)].join(","));
  }
  if (report.authorNote) rows.push(["note", "", csvCell("review note"), csvCell(report.authorNote)].join(","));
  for (const item of Array.isArray(report.annotations) ? report.annotations : []) {
    rows.push(["annotation", Number(item.timestampMs ?? 0), csvCell(item.tag), csvCell(item.note)].join(","));
  }
  for (const item of Array.isArray(report.clips) ? report.clips : []) {
    rows.push(["clip", Number(item.startMs ?? 0), csvCell(item.label), csvCell(item.note ?? `${formatReplayTimestamp(item.startMs)} -> ${formatReplayTimestamp(item.endMs)}`)].join(","));
  }
  for (const warning of Array.isArray(report.warnings) ? report.warnings : []) {
    rows.push(["warning", "", csvCell("import warning"), csvCell(warning)].join(","));
  }
  rows.push(["boundary", "", csvCell("evidence boundary"), ""].join(","));
  for (const boundary of Array.isArray(report.boundaries) ? report.boundaries : []) {
    rows.push(["boundary", "", csvCell("evidence boundary"), csvCell(boundary)].join(","));
  }
  return `${rows.join("\n")}\n`;
}

export function buildReportHtml(report) {
  if (!report || typeof report !== "object") throw new Error("A report object is required.");
  const replay = report.replay ?? {};
  const annotations = Array.isArray(report.annotations) ? report.annotations : [];
  const clips = Array.isArray(report.clips) ? report.clips : [];
  const warnings = Array.isArray(report.warnings) ? report.warnings : [];
  const factList = factRows(report)
    .map(([key, value]) => `<tr><th>${escapeHtmlText(key)}</th><td>${escapeHtmlText(value)}</td></tr>`)
    .join("");
  const annotationList = annotations.length
    ? annotations.map((item) => `<li><strong>${escapeHtmlText(formatReplayTimestamp(item.timestampMs))}</strong> · ${escapeHtmlText(item.tag)} — ${escapeHtmlText(item.note)}</li>`).join("")
    : `<li class="empty">No annotations were attached to this report.</li>`;
  const clipList = clips.length
    ? clips.map((item) => `<li><strong>${escapeHtmlText(item.label)}</strong> · ${escapeHtmlText(formatReplayTimestamp(item.startMs))} → ${escapeHtmlText(formatReplayTimestamp(item.endMs))}${item.note ? ` — ${escapeHtmlText(item.note)}` : ""}</li>`).join("")
    : `<li class="empty">No clips were attached to this report.</li>`;
  const warningList = warnings.length
    ? `<ul>${warnings.map((warning) => `<li>${escapeHtmlText(warning)}</li>`).join("")}</ul>`
    : `<p class="empty">No import warnings.</p>`;
  const boundaryList = (Array.isArray(report.boundaries) ? report.boundaries : [])
    .map((boundary) => `<li>${escapeHtmlText(boundary)}</li>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Forge replay review report — ${escapeHtmlText(replay.filename ?? "unknown")}</title>
<style>
  body{font:15px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;margin:0 auto;padding:32px 20px;max-width:860px;color:#17202e;background:#f6f8fc}
  h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 8px;border-bottom:1px solid #d7deeb;padding-bottom:4px}
  .meta{color:#5b6880;font-size:13px;margin-bottom:20px}
  table{border-collapse:collapse;width:100%;background:#fff;border:1px solid #d7deeb;border-radius:8px;overflow:hidden}
  th,td{text-align:left;padding:7px 12px;border-bottom:1px solid #e6ebf5;font-size:14px;vertical-align:top}
  th{width:38%;color:#41506b;font-weight:600;background:#f1f4fa}
  li{margin:6px 0}.empty{color:#71809b;font-style:italic;list-style:none}
  .boundaries{background:#fff8e8;border:1px solid #eedeb0;border-radius:8px;padding:12px 18px}
  footer{margin-top:32px;color:#71809b;font-size:12px}
</style>
</head>
<body>
<h1>Forge replay review report</h1>
<p class="meta">Generated ${escapeHtmlText(report.generatedAt ?? "unknown date")} · ${escapeHtmlText(replay.filename ?? "unknown file")}</p>
<h2>Verified import facts</h2>
<table><tbody>${factList}</tbody></table>
<h2>Review note</h2>
<p>${report.authorNote ? escapeHtmlText(report.authorNote) : "<em>No review note was attached.</em>"}</p>
<h2>Annotations (${annotations.length})</h2>
<ul>${annotationList}</ul>
<h2>Clips (${clips.length})</h2>
<ul>${clipList}</ul>
<h2>Import warnings</h2>
${warningList}
<h2>Evidence boundaries</h2>
<div class="boundaries"><ul>${boundaryList}</ul></div>
<footer>Produced locally by SAGE FORGE. This file contains your own observations plus verified replay import facts; it was never uploaded anywhere.</footer>
</body>
</html>
`;
}
