import {
  buildReplayTimelineEvents,
  summarizeMovementPatterns,
  summarizePlayerInputs,
  summarizePlayerWindow,
  summarizeInputRhythm
} from "./coach-insights.js";
import { normalizeMatchReports } from "./match-notebook.js";

export const REPLAY_INTELLIGENCE_VERSION = "3.0";
export const CROSS_MATCH_MIN_REPORTS = 3;
export const CROSS_MATCH_MAX_REPORTS = 30;

const INPUT_LABELS = Object.freeze({
  lightAttack: "Light attack input",
  heavyAttack: "Heavy attack input",
  dodgeDash: "Dodge / dash input",
  jump: "Jump input",
  moveLeft: "Move-left input",
  moveRight: "Move-right input",
  drop: "Drop input",
  pickupThrow: "Pickup / throw input"
});

function finite(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function mean(values) {
  const clean = values.filter(finite);
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) / clean.length : null;
}
function median(values) {
  const clean = values.filter(finite).sort((a, b) => a - b);
  if (!clean.length) return null;
  const middle = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[middle] : (clean[middle - 1] + clean[middle]) / 2;
}
function range(values) {
  const clean = values.filter(finite);
  return clean.length ? { min: Math.min(...clean), max: Math.max(...clean) } : { min: null, max: null };
}
function safeDurationMs(replay) {
  const value = replay?.metadata?.lengthMs ?? replay?.metadata?.durationMs;
  return finite(value) && value >= 0 ? value : null;
}
function safePercent(count, total) {
  return finite(count) && finite(total) && total > 0 ? count / total * 100 : null;
}
function sampleCountFor(report) {
  return finite(report?.metrics?.sampleCount) ? report.metrics.sampleCount : 0;
}

/**
 * Compare participants using only fields actually present in the normalized
 * replay. All percentages describe stored input-state samples, not skill.
 */
export function buildParticipantComparison(replay) {
  if (!replay || !Array.isArray(replay.players)) throw new Error("Participant comparison requires a normalized replay.");
  return replay.players.slice(0, 8).map((player) => {
    const inputs = summarizePlayerInputs(replay, player.entityId);
    const movement = summarizeMovementPatterns(replay, player.entityId);
    const rhythm = summarizeInputRhythm(replay, player.entityId);
    const koCount = (replay.deaths ?? []).filter((death) => death.entityId === player.entityId).length;
    const durationMinutes = safeDurationMs(replay) ? safeDurationMs(replay) / 60000 : null;
    return {
      entityId: player.entityId,
      name: String(player.name ?? "Player"),
      team: Number.isInteger(player.team) ? player.team : null,
      sampleCount: inputs.sampleCount,
      recordedKoCount: koCount,
      inputActivity: Object.fromEntries(Object.entries(inputs.activeSamples).map(([key, count]) => [key, {
        count,
        percent: safePercent(count, inputs.sampleCount)
      }])),
      directionSamples: movement.directionalSamples,
      directionShares: Object.fromEntries(Object.entries(movement.directionalSamples).map(([key, count]) => [key, safePercent(count, movement.sampleCount)])),
      directionStateChanges: movement.directionStateChanges,
      directionChangesPerMinute: durationMinutes && durationMinutes > 0 ? movement.directionStateChanges / durationMinutes : null,
      medianSampleIntervalMs: rhythm.medianIntervalMs,
      p90SampleIntervalMs: rhythm.p90IntervalMs,
      fullStateChanges: rhythm.fullStateChanges,
      evidence: "Recorded input-state samples and KO markers only"
    };
  });
}

/**
 * Build bounded pre/post context around each recorded KO marker. This is
 * descriptive context, not a causal explanation for a KO.
 */
export function buildKoContextExplorer(replay, { beforeMs = 5000, afterMs = 2000, limit = 24 } = {}) {
  if (!replay || !Array.isArray(replay.players) || !Array.isArray(replay.deaths)) {
    throw new Error("KO context requires a normalized replay with participant and event arrays.");
  }
  const before = Math.max(500, Math.min(15000, finite(beforeMs) ? beforeMs : 5000));
  const after = Math.max(0, Math.min(10000, finite(afterMs) ? afterMs : 2000));
  const cap = Math.max(1, Math.min(50, Number.isInteger(limit) ? limit : 24));
  const duration = safeDurationMs(replay);
  return replay.deaths
    .filter((death) => finite(death.timestampMs) && death.timestampMs >= 0)
    .slice(0, cap)
    .map((death, index) => {
      const victim = replay.players.find((player) => player.entityId === death.entityId) ?? null;
      const startMs = Math.max(0, death.timestampMs - before);
      const endMs = duration === null ? death.timestampMs + after : Math.min(duration, death.timestampMs + after);
      const participantWindows = replay.players.slice(0, 8).map((player) => {
        const beforeWindow = summarizePlayerWindow(replay, player.entityId, startMs, death.timestampMs);
        const afterWindow = summarizePlayerWindow(replay, player.entityId, death.timestampMs, endMs);
        return {
          entityId: player.entityId,
          name: player.name,
          isRecordedVictim: player.entityId === death.entityId,
          before: beforeWindow,
          after: afterWindow,
          beforeDirectionShare: beforeWindow.sampleCount ? {
            left: beforeWindow.counts.moveLeft / beforeWindow.sampleCount * 100,
            right: beforeWindow.counts.moveRight / beforeWindow.sampleCount * 100,
            jump: beforeWindow.counts.jump / beforeWindow.sampleCount * 100,
            dodgeDash: beforeWindow.counts.dodgeDash / beforeWindow.sampleCount * 100
          } : null,
          afterDirectionShare: afterWindow.sampleCount ? {
            left: afterWindow.counts.moveLeft / afterWindow.sampleCount * 100,
            right: afterWindow.counts.moveRight / afterWindow.sampleCount * 100,
            jump: afterWindow.counts.jump / afterWindow.sampleCount * 100,
            dodgeDash: afterWindow.counts.dodgeDash / afterWindow.sampleCount * 100
          } : null
        };
      });
      return {
        id: `ko-context-${index}-${death.timestampMs}-${death.entityId}`,
        timestampMs: death.timestampMs,
        victimEntityId: death.entityId,
        victimName: victim?.name ?? `Entity ${death.entityId}`,
        startMs,
        endMs,
        beforeMs: death.timestampMs - startMs,
        afterMs: endMs - death.timestampMs,
        participantWindows,
        evidence: "Recorded KO marker with nearby input-state samples. This does not establish why the KO happened."
      };
    });
}

function contextValues(reports, accessor) {
  return [...new Set(reports.map(accessor).filter((value) => value !== null && value !== undefined && value !== ""))];
}

function buildTrendMetric(key, label, unit, values) {
  const finiteValues = values.filter(finite);
  const first = finiteValues[0] ?? null;
  const latest = finiteValues.at(-1) ?? null;
  const spread = range(finiteValues);
  return {
    key,
    label,
    unit,
    average: mean(finiteValues),
    median: median(finiteValues),
    min: spread.min,
    max: spread.max,
    first,
    latest,
    observedChange: first !== null && latest !== null ? latest - first : null,
    availableMatches: finiteValues.length
  };
}

/**
 * Cross-match trends from Match Vault summaries. Requires explicit same-player
 * confirmation because Match Vault intentionally does not store account IDs.
 */
export function buildCrossMatchTrends(inputReports, selectedReportIds, { sameParticipantConfirmed = false, minReports = CROSS_MATCH_MIN_REPORTS } = {}) {
  const reports = normalizeMatchReports(inputReports);
  const ids = [...new Set(Array.isArray(selectedReportIds) ? selectedReportIds.filter((id) => typeof id === "string") : [])];
  const selected = ids.map((id) => reports.find((report) => report.id === id)).filter(Boolean).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const required = Math.max(CROSS_MATCH_MIN_REPORTS, Math.min(CROSS_MATCH_MAX_REPORTS, Number.isInteger(minReports) ? minReports : CROSS_MATCH_MIN_REPORTS));
  if (selected.length < required) throw new Error(`Select at least ${required} saved match reports for cross-match analysis.`);
  if (selected.length > CROSS_MATCH_MAX_REPORTS) throw new Error(`Choose no more than ${CROSS_MATCH_MAX_REPORTS} reports at a time.`);
  if (!sameParticipantConfirmed) throw new Error("Confirm that the selected report uses the same participant before analysing cross-match trends.");

  const warnings = [];
  const names = contextValues(selected, (report) => report.selectedPlayerName);
  const playlistNames = contextValues(selected, (report) => report.matchContext?.playlistName);
  const playlistIds = contextValues(selected, (report) => report.matchContext?.playlistId);
  const mapIds = contextValues(selected, (report) => report.matchContext?.mapId);
  const formats = contextValues(selected, (report) => report.source?.formatVersion);
  if (names.length > 1) warnings.push("Selected participant display names differ. Verify aliases and selection manually; names are not identity proof.");
  if (playlistNames.length > 1 || playlistIds.length > 1) warnings.push("The selected reports contain different playlist/mode labels. Aggregates may mix different match contexts.");
  if (mapIds.length > 1) warnings.push("The selected reports contain different map identifiers.");
  if (formats.length > 1) warnings.push("The selected reports use different replay format versions.");
  if (selected.some((report) => report.source?.checksumState !== "verified")) warnings.push("At least one selected report is not backed by a verified native replay checksum.");
  const lowSampleReports = selected.filter((report) => sampleCountFor(report) < 10);
  if (lowSampleReports.length) warnings.push(`${lowSampleReports.length} selected report(s) have fewer than 10 saved input samples; input-rate trends may be unreliable.`);

  const metrics = selected.map((report) => {
    const durationMinutes = report.summary.durationMs > 0 ? report.summary.durationMs / 60000 : null;
    const count = sampleCountFor(report);
    const active = report.metrics.activeSamples ?? {};
    const direction = report.metrics.directionalSamples ?? {};
    const directionTotal = Object.values(direction).reduce((sum, value) => sum + (finite(value) ? value : 0), 0);
    const selectedPlayerKoCount = finite(report.summary.selectedPlayerKoCount) ? report.summary.selectedPlayerKoCount : null;
    return {
      reportId: report.id,
      createdAt: report.createdAt,
      sampleCount: count,
      durationMs: report.summary.durationMs,
      koCount: report.summary.koCount,
      selectedPlayerKoCount,
      medianIntervalMs: report.metrics.medianIntervalMs,
      p90IntervalMs: report.metrics.p90IntervalMs,
      directionalChangesPerMinute: durationMinutes && durationMinutes > 0 ? report.metrics.directionalChanges / durationMinutes : null,
      fullStateChangesPerMinute: durationMinutes && durationMinutes > 0 ? report.metrics.fullStateChanges / durationMinutes : null,
      activeRates: Object.fromEntries(Object.entries(INPUT_LABELS).map(([key]) => [key, report.metrics.activeSampleAvailability?.[key] === false ? null : safePercent(active[key], count)])),
      directionShares: {
        left: safePercent(direction.left, directionTotal),
        right: safePercent(direction.right, directionTotal),
        neutral: safePercent(direction.neutral, directionTotal),
        both: safePercent(direction.both, directionTotal)
      }
    };
  });

  const trendMetrics = [
    buildTrendMetric("sampleCount", "Input samples per match", "samples", metrics.map((item) => item.sampleCount)),
    buildTrendMetric("medianIntervalMs", "Median sample interval", "ms", metrics.map((item) => item.medianIntervalMs)),
    buildTrendMetric("p90IntervalMs", "90th-percentile sample interval", "ms", metrics.map((item) => item.p90IntervalMs)),
    buildTrendMetric("directionalChangesPerMinute", "Directional state changes", "changes/min", metrics.map((item) => item.directionalChangesPerMinute)),
    buildTrendMetric("fullStateChangesPerMinute", "Full input-state changes", "changes/min", metrics.map((item) => item.fullStateChangesPerMinute)),
    buildTrendMetric("koCount", "Recorded KO markers per match", "markers", metrics.map((item) => item.koCount)),
    buildTrendMetric("selectedPlayerKoCount", "Recorded KOs against selected participant", "markers", metrics.map((item) => item.selectedPlayerKoCount))
  ];

  const inputActivity = Object.entries(INPUT_LABELS).map(([key, label]) => {
    const values = metrics.map((item) => item.activeRates[key]).filter(finite);
    const spread = range(values);
    return {
      key,
      label,
      averageActiveShare: mean(values),
      minActiveShare: spread.min,
      maxActiveShare: spread.max,
      shareRange: spread.min !== null && spread.max !== null ? spread.max - spread.min : null,
      availableMatches: values.length
    };
  });
  const directionalActivity = ["left", "right", "neutral", "both"].map((key) => ({
    key,
    label: key === "both" ? "Both directions" : key === "neutral" ? "No direction held" : `Move ${key}`,
    averageShare: mean(metrics.map((item) => item.directionShares[key])),
    availableMatches: metrics.filter((item) => finite(item.directionShares[key])).length
  }));

  return {
    schemaVersion: "forge.cross-match-trends.v1",
    matchesAnalysed: selected.length,
    participantConfirmed: true,
    participantLabels: names,
    period: { firstMatchAt: selected[0].createdAt, lastMatchAt: selected.at(-1).createdAt },
    context: { playlistNames, playlistIds, mapIds, replayFormats: formats },
    metrics: trendMetrics,
    inputActivity,
    directionalActivity,
    perMatch: metrics,
    warnings,
    interpretation: "These are descriptive trends in saved replay summaries, not a skill score, causal explanation, win prediction or proof of improvement. Changes may reflect mode, map, format, sample coverage or other match context."
  };
}

export function buildReplayIntelligenceSnapshot(replay, selectedEntityId = null) {
  if (!replay || !Array.isArray(replay.players)) throw new Error("Replay Intelligence requires a normalized replay.");
  const participants = buildParticipantComparison(replay);
  const events = buildReplayTimelineEvents(replay, 120).slice(0, 1000);
  const koContexts = buildKoContextExplorer(replay, { beforeMs: 5000, afterMs: 2000, limit: 30 });
  const selected = participants.find((item) => item.entityId === selectedEntityId) ?? participants[0] ?? null;
  return {
    version: REPLAY_INTELLIGENCE_VERSION,
    durationMs: safeDurationMs(replay),
    participantCount: participants.length,
    inputSampleCount: participants.reduce((sum, item) => sum + item.sampleCount, 0),
    koEventCount: koContexts.length,
    selectedParticipant: selected,
    participants,
    events,
    koContexts,
    limitations: [
      "Participant comparisons describe recorded input-state samples and KO markers only.",
      "The replay does not reconstruct player world positions, hitboxes, damage, confirmed hits, physical controller events or intent.",
      "Input transition markers are sampled and bounded for display; they are not a complete game-event log."
    ]
  };
}
