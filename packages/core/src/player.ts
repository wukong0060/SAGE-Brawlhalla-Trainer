import type { ReplayMarker } from './types';

/**
 * Pure helpers behind the Replay viewer. The viewer plays an ordinary video
 * file the player supplies (MP4, WebM, and MOV/MKV when the built-in media
 * player supports the codec) and pins replay-note markers to timestamps.
 * Nothing here touches the DOM; the component owns the <video> element.
 */

export const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.5, 2] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

/** Step used for "±1 frame" until the viewer has measured the file's real frame interval. */
export const DEFAULT_FRAME_SECONDS = 1 / 60;

/** Only frame intervals inside this range are trusted when measuring a file. */
export const MIN_FRAME_SECONDS = 1 / 240;
export const MAX_FRAME_SECONDS = 1 / 5;

/** Step used by the ±5 s skip buttons. */
export const SEEK_STEP_SECONDS = 5;

/** How close (in seconds) the playhead must be to a marker for it to count as active. */
export const ACTIVE_MARKER_WINDOW_SECONDS = 1.5;

/** A usable media duration: finite and greater than zero. */
export function safeDuration(duration: number | null | undefined): number {
  return typeof duration === 'number' && Number.isFinite(duration) && duration > 0 ? duration : 0;
}

/**
 * "m:ss.d" (tenths) or "h:mm:ss.d" for the viewer's clock. Negative, NaN and
 * infinite inputs show as zero. Tenths are dropped when `withTenths` is false.
 */
export function formatPlayerTime(seconds: number | null | undefined, withTenths = true): string {
  const safe = typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const whole = Math.floor(safe);
  const tenths = Math.floor((safe - whole) * 10);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  const tail = withTenths ? `.${tenths}` : '';
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${tail}`;
  return `${m}:${String(s).padStart(2, '0')}${tail}`;
}

/** Clamp a seek target to [0, duration]; unknown duration only clamps at zero. */
export function clampMediaTime(seconds: number, duration: number | null | undefined): number {
  const safe = Number.isFinite(seconds) ? seconds : 0;
  const max = safeDuration(duration);
  if (safe <= 0) return 0;
  return max > 0 ? Math.min(safe, max) : safe;
}

/**
 * One frame-step (or ±SEEK_STEP_SECONDS) from the current position.
 * `direction` is -1 or 1; anything else is treated as 0.
 */
export function stepMediaTime(
  current: number,
  direction: -1 | 1 | 0,
  stepSeconds: number,
  duration: number | null | undefined,
): number {
  const base = Number.isFinite(current) ? current : 0;
  const step = Number.isFinite(stepSeconds) && stepSeconds > 0 ? stepSeconds : 0;
  return clampMediaTime(base + direction * step, duration);
}

/** Keep a measured frame interval inside the trusted range. */
export function sanitiseFrameSeconds(seconds: number | null | undefined): number {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return DEFAULT_FRAME_SECONDS;
  if (seconds < MIN_FRAME_SECONDS || seconds > MAX_FRAME_SECONDS) return DEFAULT_FRAME_SECONDS;
  return seconds;
}

/**
 * Median frame interval from observed presentation times (seconds between
 * consecutive frames). Returns DEFAULT_FRAME_SECONDS when there is not enough
 * evidence to trust a measurement.
 */
export function medianFrameSeconds(deltas: readonly number[]): number {
  const clean = deltas.filter((d) => typeof d === 'number' && Number.isFinite(d) && d >= MIN_FRAME_SECONDS && d <= MAX_FRAME_SECONDS).sort((a, b) => a - b);
  if (clean.length === 0) return DEFAULT_FRAME_SECONDS;
  const mid = Math.floor(clean.length / 2);
  const median = clean.length % 2 === 1 ? clean[mid]! : (clean[mid - 1]! + clean[mid]!) / 2;
  return sanitiseFrameSeconds(median);
}

/** Shortest A–B loop worth playing; points closer than this count as not set. */
export const MIN_LOOP_SECONDS = 0.2;

/** An A–B loop range in seconds, ordered (a < b) and inside the file. */
export interface LoopRange {
  a: number;
  b: number;
}

/**
 * Turn the two loop points (each null or a time in seconds) into a usable range.
 * Both must be set and finite; they are ordered (swapped if B is before A),
 * clamped to the file's duration, and must be at least MIN_LOOP_SECONDS apart.
 */
export function loopRange(a: number | null, b: number | null, duration: number | null | undefined): LoopRange | null {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  // A known duration is required: without it there is no B to stop at.
  const max = safeDuration(duration);
  if (max <= 0) return null;
  const lo = clampMediaTime(Math.min(a, b), max);
  const hi = clampMediaTime(Math.max(a, b), max);
  if (hi - lo < MIN_LOOP_SECONDS) return null;
  return { a: lo, b: hi };
}

/**
 * Where an active A–B loop should send the playhead, or null when it should stay
 * put: returns `range.a` once `time` has reached the end of the loop. The small
 * tolerance lets a coarse `timeupdate` that lands just short of B still wrap.
 */
export function loopRewind(time: number, range: LoopRange | null, tolerance = 0.05): number | null {
  if (!range || !Number.isFinite(time)) return null;
  const slack = Number.isFinite(tolerance) && tolerance > 0 ? Math.min(tolerance, (range.b - range.a) / 2) : 0;
  return time >= range.b - slack ? range.a : null;
}

/** The playback rate closest to `wanted`, falling back to 1×. */
export function nearestPlaybackRate(wanted: number): PlaybackRate {
  if (!Number.isFinite(wanted) || wanted <= 0) return 1;
  let best: PlaybackRate = 1;
  let bestGap = Infinity;
  for (const rate of PLAYBACK_RATES) {
    const gap = Math.abs(rate - wanted);
    if (gap < bestGap) {
      best = rate;
      bestGap = gap;
    }
  }
  return best;
}

/** Position of a timestamp on the timeline as 0–100 %, or null when it has no place. */
export function markerPercent(atSec: number | null, duration: number | null | undefined): number | null {
  const max = safeDuration(duration);
  if (max <= 0) return null;
  if (atSec === null || !Number.isFinite(atSec)) return null;
  return Math.max(0, Math.min(100, (atSec / max) * 100));
}

/**
 * The marker the playhead is currently "on": the timed marker closest to
 * `timeSec` within the active window. Ties resolve to the earlier marker.
 */
export function nearestMarker(markers: readonly ReplayMarker[], timeSec: number, windowSec = ACTIVE_MARKER_WINDOW_SECONDS): ReplayMarker | null {
  if (!Number.isFinite(timeSec)) return null;
  let best: ReplayMarker | null = null;
  let bestGap = Infinity;
  for (const m of markers) {
    if (m.atSec === null || !Number.isFinite(m.atSec) || m.atSec < 0) continue;
    const gap = Math.abs(m.atSec - timeSec);
    const earlierOnTie = best !== null && best.atSec !== null && m.atSec < best.atSec;
    if (gap <= windowSec && (gap < bestGap || (gap === bestGap && earlierOnTie))) {
      best = m;
      bestGap = gap;
    }
  }
  return best;
}

/** The next timed marker strictly after `timeSec` (wraps to the first one), or null when none exist. */
export function nextMarkerAfter(markers: readonly ReplayMarker[], timeSec: number): ReplayMarker | null {
  const timed = markers.filter((m): m is ReplayMarker & { atSec: number } => m.atSec !== null && Number.isFinite(m.atSec) && m.atSec >= 0).sort((a, b) => a.atSec - b.atSec);
  if (timed.length === 0) return null;
  return timed.find((m) => m.atSec > timeSec + 0.05) ?? timed[0]!;
}

/** The previous timed marker before `timeSec` (wraps to the last one), or null when none exist. */
export function previousMarkerBefore(markers: readonly ReplayMarker[], timeSec: number): ReplayMarker | null {
  const timed = markers.filter((m): m is ReplayMarker & { atSec: number } => m.atSec !== null && Number.isFinite(m.atSec) && m.atSec >= 0).sort((a, b) => a.atSec - b.atSec);
  if (timed.length === 0) return null;
  const earlier = timed.filter((m) => m.atSec < timeSec - 0.05);
  return earlier.length > 0 ? earlier[earlier.length - 1]! : timed[timed.length - 1]!;
}
