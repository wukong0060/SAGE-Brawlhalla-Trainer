import { describe, expect, it } from 'vitest';
import {
  ACTIVE_MARKER_WINDOW_SECONDS,
  DEFAULT_FRAME_SECONDS,
  PLAYBACK_RATES,
  clampMediaTime,
  formatPlayerTime,
  loopRange,
  loopRewind,
  MIN_LOOP_SECONDS,
  markerPercent,
  medianFrameSeconds,
  nearestMarker,
  nearestPlaybackRate,
  nextMarkerAfter,
  previousMarkerBefore,
  safeDuration,
  sanitiseFrameSeconds,
  stepMediaTime,
  type ReplayMarker,
} from '../src/index';

function marker(id: string, atSec: number | null): ReplayMarker {
  return { id, atSec, tag: 'mistake', text: `marker ${id}` };
}

describe('player clock', () => {
  it('formats seconds as m:ss.d and h:mm:ss.d', () => {
    expect(formatPlayerTime(0)).toBe('0:00.0');
    expect(formatPlayerTime(5.43)).toBe('0:05.4');
    expect(formatPlayerTime(83.29)).toBe('1:23.2');
    expect(formatPlayerTime(600)).toBe('10:00.0');
    expect(formatPlayerTime(3661.5)).toBe('1:01:01.5');
  });

  it('treats negative, NaN and infinite times as zero', () => {
    expect(formatPlayerTime(-4)).toBe('0:00.0');
    expect(formatPlayerTime(Number.NaN)).toBe('0:00.0');
    expect(formatPlayerTime(Number.POSITIVE_INFINITY)).toBe('0:00.0');
    expect(formatPlayerTime(null)).toBe('0:00.0');
    expect(formatPlayerTime(undefined)).toBe('0:00.0');
  });

  it('can drop the tenths for total-length labels', () => {
    expect(formatPlayerTime(83.29, false)).toBe('1:23');
    expect(formatPlayerTime(3723, false)).toBe('1:02:03');
  });
});

describe('player seeking', () => {
  it('only trusts a finite, positive duration', () => {
    expect(safeDuration(12.5)).toBe(12.5);
    expect(safeDuration(0)).toBe(0);
    expect(safeDuration(-1)).toBe(0);
    expect(safeDuration(Number.NaN)).toBe(0);
    expect(safeDuration(Number.POSITIVE_INFINITY)).toBe(0);
    expect(safeDuration(null)).toBe(0);
  });

  it('clamps seek targets to the media length', () => {
    expect(clampMediaTime(-3, 60)).toBe(0);
    expect(clampMediaTime(30, 60)).toBe(30);
    expect(clampMediaTime(90, 60)).toBe(60);
    expect(clampMediaTime(Number.NaN, 60)).toBe(0);
    // Before metadata arrives there is no upper bound, only the floor at zero.
    expect(clampMediaTime(42, Number.NaN)).toBe(42);
    expect(clampMediaTime(42, 0)).toBe(42);
    expect(clampMediaTime(-1, 0)).toBe(0);
  });

  it('steps forward and back without leaving the file', () => {
    expect(stepMediaTime(10, 1, 5, 60)).toBe(15);
    expect(stepMediaTime(10, -1, 5, 60)).toBe(5);
    expect(stepMediaTime(2, -1, 5, 60)).toBe(0);
    expect(stepMediaTime(58, 1, 5, 60)).toBe(60);
    expect(stepMediaTime(Number.NaN, 1, 5, 60)).toBe(5);
    // A zero or invalid step never moves the playhead.
    expect(stepMediaTime(10, 1, 0, 60)).toBe(10);
    expect(stepMediaTime(10, 1, Number.NaN, 60)).toBe(10);
    // A zero direction is a no-op.
    expect(stepMediaTime(10, 0, 5, 60)).toBe(10);
  });
});

describe('frame stepping', () => {
  it('falls back to 1/60 s when nothing has been measured', () => {
    expect(DEFAULT_FRAME_SECONDS).toBeCloseTo(1 / 60, 10);
    expect(medianFrameSeconds([])).toBe(DEFAULT_FRAME_SECONDS);
    expect(medianFrameSeconds([Number.NaN, 0, 5])).toBe(DEFAULT_FRAME_SECONDS);
    expect(sanitiseFrameSeconds(Number.NaN)).toBe(DEFAULT_FRAME_SECONDS);
    expect(sanitiseFrameSeconds(1)).toBe(DEFAULT_FRAME_SECONDS);
    expect(sanitiseFrameSeconds(0.0001)).toBe(DEFAULT_FRAME_SECONDS);
  });

  it('uses the median of plausible frame intervals', () => {
    // 30 fps file: ~0.0333 s per frame.
    expect(medianFrameSeconds([0.0333, 0.0334, 0.0333, 0.5])).toBeCloseTo(0.0333, 5);
    // 60 fps file: ~0.0167 s per frame.
    expect(medianFrameSeconds([0.0167, 0.0166, 0.0168])).toBeCloseTo(0.0167, 5);
    // Junk samples are ignored, not averaged in.
    expect(medianFrameSeconds([0.04, 0.04, 0.04, 9, -1, Number.NaN])).toBe(0.04);
  });

  it('keeps measured intervals inside the trusted range', () => {
    expect(sanitiseFrameSeconds(0.04)).toBe(0.04);
    expect(sanitiseFrameSeconds(0.001)).toBe(DEFAULT_FRAME_SECONDS);
    expect(sanitiseFrameSeconds(0.5)).toBe(DEFAULT_FRAME_SECONDS);
  });
});

describe('playback rates', () => {
  it('offers a fixed ladder from 0.25× to 2×', () => {
    expect([...PLAYBACK_RATES]).toEqual([0.25, 0.5, 0.75, 1, 1.5, 2]);
  });

  it('snaps any requested rate to the nearest offered one', () => {
    expect(nearestPlaybackRate(1)).toBe(1);
    expect(nearestPlaybackRate(0.9)).toBe(1);
    expect(nearestPlaybackRate(1.4)).toBe(1.5);
    expect(nearestPlaybackRate(0.26)).toBe(0.25);
    expect(nearestPlaybackRate(5)).toBe(2);
    expect(nearestPlaybackRate(0.01)).toBe(0.25);
    expect(nearestPlaybackRate(Number.NaN)).toBe(1);
    expect(nearestPlaybackRate(-2)).toBe(1);
  });
});

describe('marker timeline', () => {
  it('places markers as percentages of the video length', () => {
    expect(markerPercent(30, 120)).toBe(25);
    expect(markerPercent(0, 120)).toBe(0);
    expect(markerPercent(120, 120)).toBe(100);
    expect(markerPercent(150, 120)).toBe(100);
    expect(markerPercent(-5, 120)).toBe(0);
  });

  it('returns no position without a usable duration or time', () => {
    expect(markerPercent(10, 0)).toBeNull();
    expect(markerPercent(10, Number.NaN)).toBeNull();
    expect(markerPercent(null, 120)).toBeNull();
    expect(markerPercent(Number.NaN, 120)).toBeNull();
  });

  it('finds the marker under the playhead within the active window', () => {
    const markers = [marker('a', 10), marker('b', null), marker('c', 40), marker('d', 41.5)];
    expect(nearestMarker(markers, 10.4)?.id).toBe('a');
    expect(nearestMarker(markers, 11.4)?.id).toBe('a');
    // 11.6 is further than the 1.5 s window from both 10 and 40.
    expect(nearestMarker(markers, 11.6)).toBeNull();
    // At 40.9 s both 40 and 41.5 are in the window; 41.5 is closer, so it wins.
    expect(nearestMarker(markers, 40.9)?.id).toBe('d');
    expect(nearestMarker(markers, 40.2)?.id).toBe('c');
    expect(nearestMarker(markers, 41.4)?.id).toBe('d');
    expect(nearestMarker(markers, Number.NaN)).toBeNull();
    expect(nearestMarker([], 10)).toBeNull();
    expect(ACTIVE_MARKER_WINDOW_SECONDS).toBe(1.5);
  });

  it('breaks ties in favour of the earlier marker, whatever the list order', () => {
    expect(nearestMarker([marker('late', 10.5), marker('early', 9.5)], 10)?.id).toBe('early');
    expect(nearestMarker([marker('early', 9), marker('late', 11)], 10)?.id).toBe('early');
  });

  it('ignores markers without a time', () => {
    const markers = [marker('untimed', null), marker('timed', 20)];
    expect(nearestMarker(markers, 20)?.id).toBe('timed');
    expect(nextMarkerAfter(markers, 0)?.id).toBe('timed');
    expect(previousMarkerBefore(markers, 30)?.id).toBe('timed');
    expect(nextMarkerAfter([marker('untimed', null)], 5)).toBeNull();
    expect(previousMarkerBefore([], 5)).toBeNull();
  });

  it('builds an ordered A–B loop range and refuses incomplete or tiny ones', () => {
    expect(loopRange(1, 3, 8)).toEqual({ a: 1, b: 3 });
    // B before A is swapped into order; both are clamped to the file length.
    expect(loopRange(5, 2, 8)).toEqual({ a: 2, b: 5 });
    expect(loopRange(6, 20, 8)).toEqual({ a: 6, b: 8 });
    // Needs both points, finite numbers, and at least MIN_LOOP_SECONDS between them.
    expect(loopRange(null, 3, 8)).toBeNull();
    expect(loopRange(1, null, 8)).toBeNull();
    expect(loopRange(Number.NaN, 3, 8)).toBeNull();
    expect(loopRange(2, 2.1, 8)).toBeNull();
    expect(loopRange(2, 2 + MIN_LOOP_SECONDS, 8)).toEqual({ a: 2, b: 2 + MIN_LOOP_SECONDS });
    expect(loopRange(2, 3, 0)).toBeNull();
  });

  it('rewinds the playhead to A only once it reaches B', () => {
    const range = { a: 1, b: 3 };
    expect(loopRewind(0.5, range)).toBeNull();
    expect(loopRewind(2.5, range)).toBeNull();
    expect(loopRewind(2.96, range)).toBe(1); // within tolerance of B
    expect(loopRewind(3, range)).toBe(1);
    expect(loopRewind(3.4, range)).toBe(1); // coarse timeupdate landed past B
    expect(loopRewind(3, null)).toBeNull();
    expect(loopRewind(Number.NaN, range)).toBeNull();
    // Tolerance is capped at half the loop, so a very short loop still plays before wrapping.
    const short = { a: 1, b: 1.2 };
    expect(loopRewind(1.05, short, 5)).toBeNull();
    expect(loopRewind(1.1, short, 5)).toBe(1);
    expect(loopRewind(1.2, short, 5)).toBe(1);
  });

  it('jumps to the next and previous timed marker, wrapping at the ends', () => {
    const markers = [marker('b', 20), marker('a', 5), marker('c', 50)];
    expect(nextMarkerAfter(markers, 0)?.id).toBe('a');
    expect(nextMarkerAfter(markers, 5)?.id).toBe('b');
    expect(nextMarkerAfter(markers, 50)?.id).toBe('a');
    expect(previousMarkerBefore(markers, 60)?.id).toBe('c');
    expect(previousMarkerBefore(markers, 20)?.id).toBe('a');
    expect(previousMarkerBefore(markers, 5)?.id).toBe('c');
  });
});
