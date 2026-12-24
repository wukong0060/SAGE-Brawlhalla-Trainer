/**
 * Maps a Brawlhalla replay-clock timestamp to an independently recorded video.
 * Positive offsets mean the video recording starts after replay time zero.
 */
export function mapReplayTimeToCompanionVideo(timestampMs, offsetSeconds, durationSeconds = null) {
  if (!Number.isFinite(timestampMs) || timestampMs < 0) {
    return { status: "invalid-replay-time", currentTimeSeconds: null };
  }
  if (!Number.isFinite(offsetSeconds)) {
    return { status: "invalid-offset", currentTimeSeconds: null };
  }
  const currentTimeSeconds = timestampMs / 1000 - offsetSeconds;
  if (currentTimeSeconds < 0) {
    return { status: "before-video", currentTimeSeconds: null };
  }
  if (Number.isFinite(durationSeconds) && durationSeconds >= 0 && currentTimeSeconds > durationSeconds) {
    return { status: "after-video", currentTimeSeconds: null };
  }
  return { status: "ready", currentTimeSeconds };
}
