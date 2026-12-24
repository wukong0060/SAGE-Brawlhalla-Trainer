/**
 * Brawlhalla replay timestamps are stored in milliseconds in the supported
 * reader format. Keep the original integer value in exports and convert only
 * for display; do not treat timestamps as 60 FPS frame counters.
 */
export const REPLAY_TIMESTAMP_UNITS_PER_SECOND = 1000;

export function replayTimestampSeconds(timestampMs) {
  if (typeof timestampMs !== "number" || !Number.isFinite(timestampMs) || timestampMs < 0) {
    return null;
  }
  return timestampMs / REPLAY_TIMESTAMP_UNITS_PER_SECOND;
}

export function formatReplayTimestamp(timestampMs) {
  const seconds = replayTimestampSeconds(timestampMs);
  if (seconds === null) return "Unknown";

  const totalMs = Math.round(timestampMs);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const wholeSeconds = Math.floor((totalMs % 60_000) / 1_000);
  const milliseconds = totalMs % 1_000;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(wholeSeconds).padStart(2, "0");
  const mmm = String(milliseconds).padStart(3, "0");

  return hours > 0
    ? `${hours}:${mm}:${ss}.${mmm}`
    : `${minutes}:${ss}.${mmm}`;
}
