import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  DIMENSION_LABELS,
  MARKER_TAG_LABELS,
  MARKER_TAGS,
  NOTE_TAG_SUGGESTIONS,
  PLAYBACK_RATES,
  SEEK_STEP_SECONDS,
  clampMediaTime,
  defaultIdFactory,
  compareNotes,
  formatPlayerTime,
  hasMarkerRange,
  loopRange,
  loopRewind,
  markerAtLabel,
  markerLoopRange,
  markerPercent,
  markerRangeLabel,
  medianFrameSeconds,
  nearestMarker,
  nextMarkerAfter,
  parseMarkerTime,
  previousMarkerBefore,
  previousNoteForFile,
  reviewStreak,
  safeDuration,
  sortedMarkers,
  stepMediaTime,
  type MarkerTag,
  type ReplayMarker,
  type ReplayNote,
} from '@sage-forge/core';
import { viewerSupportForName } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Banner, Button, Card, EmptyState, Field, FoldCard, Pill } from '../shared/ui';
import { shortDateTime } from '../shared/format';

/** How many recent frame intervals are kept to estimate the file's frame duration. */
const FRAME_SAMPLE_SIZE = 12;

/** Synthetic test clip bundled with the app (apps/web/public/samples). Not gameplay. */
const SAMPLE_CLIP_NAME = 'forge-sample-clip.webm';
const SAMPLE_CLIP_URL = `samples/${SAMPLE_CLIP_NAME}`;

/** The bits of HTMLVideoElement's frame-callback API that not every webview exposes. */
type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: VideoFrameRequestCallback) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

function noteTime(note: ReplayNote): string {
  return note.updatedAt.slice(0, 10);
}

export function Replays({ go }: { go: Go }) {
  const { state, legends, saveReplayNote } = useForge();

  const notes = useMemo(() => [...state.replayNotes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [state.replayNotes]);
  const [noteId, setNoteId] = useState<string | null>(null);
  const note = notes.find((n) => n.id === noteId) ?? notes[0] ?? null;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('');
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sampleLoading, setSampleLoading] = useState(false);

  /** A–B loop: session-only points on the loaded video (not saved to the note). */
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [looping, setLooping] = useState(false);
  const loop = loopRange(loopA, loopB, duration);
  const loopActive = looping && loop !== null;

  /** Recent frame-to-frame intervals measured from the video, used for ±1 frame. */
  const lastFrame = useRef<number | null>(null);
  const deltas = useRef<number[]>([]);
  const [measuredFrame, setMeasuredFrame] = useState(false);

  // Revoke the object URL when it is replaced or the view is left.
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Measure the real frame interval when the webview supports frame callbacks.
  useEffect(() => {
    const fv = videoRef.current as FrameVideo | null;
    if (!videoUrl || !fv || typeof fv.requestVideoFrameCallback !== 'function') return;
    let cancelled = false;
    let handle = 0;
    const tick: VideoFrameRequestCallback = (_now, meta) => {
      if (cancelled) return;
      const last = lastFrame.current;
      lastFrame.current = meta.mediaTime;
      if (last !== null && meta.mediaTime > last) {
        deltas.current.push(meta.mediaTime - last);
        if (deltas.current.length > FRAME_SAMPLE_SIZE) deltas.current.shift();
        if (deltas.current.length >= 2) setMeasuredFrame(true);
      }
      handle = fv.requestVideoFrameCallback!(tick);
    };
    handle = fv.requestVideoFrameCallback(tick);
    return () => {
      cancelled = true;
      try {
        fv.cancelVideoFrameCallback?.(handle);
      } catch {
        /* older webviews: nothing to cancel */
      }
    };
  }, [videoUrl]);

  const seekTo = useCallback((seconds: number) => {
    const v = videoRef.current;
    const target = clampMediaTime(seconds, v?.duration);
    if (v) {
      try {
        v.currentTime = target;
      } catch {
        /* metadata not ready yet; the time display still updates */
      }
    }
    setTime(target);
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || !videoUrl) {
      setNotice('Open a video file first — then Play, scrub and step through it here.');
      return;
    }
    if (v.paused) {
      // With an A–B loop on and the playhead at or past B, play from A again.
      const back = loopActive ? loopRewind(v.currentTime, loop) : null;
      if (back !== null) seekTo(back);
      void v.play().catch(() => {
        setVideoError('The built-in media player could not start this file. Its codec may be unsupported — try MP4 (H.264/AAC) or WebM. Nothing was uploaded.');
      });
    } else {
      v.pause();
    }
  }, [loop, loopActive, seekTo, videoUrl]);

  const stepFrame = useCallback(
    (dir: -1 | 1) => {
      const v = videoRef.current;
      if (!v || !videoUrl) return;
      v.pause();
      const frame = medianFrameSeconds(deltas.current);
      seekTo(stepMediaTime(v.currentTime, dir, frame, v.duration));
    },
    [seekTo, videoUrl],
  );

  const skip = useCallback(
    (dir: -1 | 1) => {
      const v = videoRef.current;
      if (!v || !videoUrl) return;
      seekTo(stepMediaTime(v.currentTime, dir, SEEK_STEP_SECONDS, v.duration));
    },
    [seekTo, videoUrl],
  );

  const allMarkers = note?.markers ?? [];
  const markers = useMemo(() => sortedMarkers(allMarkers), [allMarkers]);
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const streak = useMemo(() => reviewStreak(state, now), [state, now]);
  const previousNote = note ? previousNoteForFile(state.replayNotes, note, note.updatedAt) : null;
  const comparison = note && previousNote ? compareNotes(previousNote, note) : null;
  const active = videoUrl ? nearestMarker(allMarkers, time) : null;

  const jumpToMarker = useCallback(
    (m: ReplayMarker) => {
      if (!videoUrl) {
        setNotice('Open a video file first — marker times then jump the video straight to that moment.');
        return;
      }
      seekTo(m.atSec ?? 0);
    },
    [seekTo, videoUrl],
  );

  const jumpMarker = useCallback(
    (dir: -1 | 1) => {
      if (!videoUrl) return;
      const target = dir === 1 ? nextMarkerAfter(allMarkers, time) : previousMarkerBefore(allMarkers, time);
      if (target) seekTo(target.atSec ?? 0);
    },
    [allMarkers, seekTo, time, videoUrl],
  );

  /** Put a new object URL into the stage. Shared by picked files and the bundled sample. */
  const openVideoUrl = (url: string, name: string, noticeText: string) => {
    setFileError(null);
    setVideoError(null);
    setVideoName(name);
    setDuration(0);
    setTime(0);
    setPlaying(false);
    setMeasuredFrame(false);
    setLoopA(null);
    setLoopB(null);
    setLooping(false);
    lastFrame.current = null;
    deltas.current = [];
    setVideoUrl(url);
    setNotice(noticeText);
  };

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const verdict = viewerSupportForName(file.name);
    if (!verdict.ok) {
      setFileError(verdict.message);
      setNotice(null);
      return;
    }
    openVideoUrl(URL.createObjectURL(file), file.name, `${file.name} opened from this device. It is read by the built-in media player and never uploaded.`);
  };

  /** Load the synthetic sample clip bundled with the app through the same path as a picked file. */
  const loadSample = async () => {
    if (sampleLoading) return;
    setSampleLoading(true);
    setFileError(null);
    setVideoError(null);
    try {
      const verdict = viewerSupportForName(SAMPLE_CLIP_NAME);
      if (!verdict.ok) throw new Error(verdict.message);
      const res = await fetch(SAMPLE_CLIP_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = new Blob([await res.arrayBuffer()], { type: 'video/webm' });
      openVideoUrl(
        URL.createObjectURL(blob),
        SAMPLE_CLIP_NAME,
        'Sample clip loaded from the app’s own files — a synthetic demo clip, not gameplay. Nothing was downloaded or uploaded.',
      );
    } catch {
      setFileError('The built-in sample clip could not be loaded from the app files. You can still open your own video file.');
    } finally {
      setSampleLoading(false);
    }
  };

  /** Playhead in seconds, rounded to 0.01 s, for loop points. */
  const playhead = (): number => {
    const v = videoRef.current;
    const raw = v ? v.currentTime : time;
    return Math.round(clampMediaTime(raw, v?.duration ?? duration) * 100) / 100;
  };

  const onStageKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)) return;
    switch (e.key) {
      case ' ':
      case 'k':
        e.preventDefault();
        togglePlay();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (e.shiftKey) skip(-1);
        else stepFrame(-1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (e.shiftKey) skip(1);
        else stepFrame(1);
        break;
      case 'j':
        skip(-1);
        break;
      case 'l':
        skip(1);
        break;
      case 'p':
        jumpMarker(-1);
        break;
      case 'n':
        jumpMarker(1);
        break;
      case 'a':
        if (videoUrl) setLoopA(playhead());
        break;
      case 'b':
        if (videoUrl) setLoopB(playhead());
        break;
      case 'o':
        if (loop !== null) setLooping((on) => !on);
        break;
      default:
        break;
    }
  };

  /* ---------------- marker form ---------------- */

  const [mAt, setMAt] = useState('');
  const [mTag, setMTag] = useState<MarkerTag>('mistake');
  const [mText, setMText] = useState('');
  const [mError, setMError] = useState<string | null>(null);

  const addMarker = () => {
    if (!note) return;
    const text = mText.trim();
    if (text === '') {
      setMError('Describe what happened in a few words.');
      return;
    }
    let atSec: number | null = null;
    if (mAt.trim() !== '') {
      atSec = parseMarkerTime(mAt);
      if (atSec === null) {
        setMError('Time must look like 1:23 or a plain number of seconds.');
        return;
      }
    }
    const marker: ReplayMarker = { id: defaultIdFactory('marker'), atSec, tag: mTag, text };
    saveReplayNote({ ...note, markers: [...note.markers, marker] });
    setMText('');
    setMAt('');
    setMError(null);
    setNotice(atSec === null ? `Marker added to “${note.title}”.` : `Marker added at ${markerAtLabel(atSec)} in “${note.title}”.`);
  };

  const removeMarker = (id: string) => {
    if (!note) return;
    saveReplayNote({ ...note, markers: note.markers.filter((m) => m.id !== id) });
  };

  const frameLabel = measuredFrame ? 'measured from this file' : '1/60 s until the file reports its frame rate';
  const activeLegend = note?.legendId ? (legends.find((l) => l.id === note.legendId)?.name ?? note.legendId) : null;

  return (
    <div className="bento view-enter">
      <Card
        className="span-8"
        eyebrow="Replays"
        title="Replay viewer"
        action={<Pill tone={videoUrl ? 'good' : 'default'}>{videoUrl ? 'Local video' : 'No video loaded'}</Pill>}
      >
        <div className="stack">
          <div
            className="replay-stage-wrap"
            tabIndex={0}
            role="group"
            aria-label="Replay viewer stage. Space plays or pauses, arrow keys step one frame, J and L skip five seconds, P and N jump between markers, A and B set loop points and O turns the loop on or off."
            onKeyDown={onStageKey}
          >
            {videoUrl ? (
              <div className="replay-stage">
                <video
                  key={videoUrl}
                  ref={videoRef}
                  id="rp-video"
                  className="replay-video"
                  src={videoUrl}
                  playsInline
                  preload="metadata"
                  onClick={togglePlay}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    setDuration(safeDuration(v.duration));
                    setTime(v.currentTime);
                  }}
                  onDurationChange={(e) => setDuration(safeDuration(e.currentTarget.duration))}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    setTime(v.currentTime);
                    // A–B loop: wrap back to A once the playhead reaches B.
                    const back = loopActive ? loopRewind(v.currentTime, loop) : null;
                    if (back !== null) {
                      try {
                        v.currentTime = back;
                      } catch {
                        /* media not seekable yet */
                      }
                      setTime(back);
                    }
                  }}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onEnded={() => setPlaying(false)}
                  onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
                  onError={() =>
                    setVideoError(
                      'The built-in media player could not decode this file. The container or codec may be unsupported — MP4 (H.264/AAC) and WebM (VP9/Opus) are the safest choices. Nothing was uploaded.',
                    )
                  }
                />
                {active && (
                  <div className="replay-caption">
                    <Pill tone="accent">
                      {markerAtLabel(active.atSec)} · {MARKER_TAG_LABELS[active.tag]}
                    </Pill>
                    <span className="small">{active.text}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="replay-placeholder">
                <span className="replay-placeholder-mark" aria-hidden="true">
                  ▶
                </span>
                <strong>Open a local video of your match</strong>
                <p className="small muted">
                  Forge plays ordinary video files on this device with the app’s built-in media player: MP4 (H.264/AAC) and WebM are the safest choices; MOV and
                  MKV play only when that player supports their codec. The file is read right here on this device.
                </p>
                <div className="row replay-placeholder-actions">
                  <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
                    Open video file
                  </Button>
                  <Button variant="ghost" onClick={() => void loadSample()} disabled={sampleLoading}>
                    {sampleLoading ? 'Loading sample…' : 'Try the sample clip'}
                  </Button>
                </div>
                <p className="small muted">
                  No recording handy? The sample is a synthetic 24-second demo clip (two abstract markers, a burned-in frame counter and timecode, three scripted
                  clash points, a quiet tone) that ships inside Forge — not gameplay, nothing downloaded.
                </p>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            id="rp-file"
            className="visually-hidden"
            type="file"
            tabIndex={-1}
            aria-label="Open a local video file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            onChange={onPickFile}
          />

          {fileError && <Banner tone="danger">{fileError}</Banner>}
          {videoError && <Banner tone="danger">{videoError}</Banner>}
          {notice && !fileError && !videoError && (
            <div className="banner banner-info" role="status">
              <div>{notice}</div>
            </div>
          )}

          {/* Transport */}
          <div className="replay-controls" role="group" aria-label="Playback controls">
            <Button variant="primary" size="sm" onClick={togglePlay} disabled={!videoUrl} aria-keyshortcuts="Space">
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => skip(-1)} disabled={!videoUrl} title="Back 5 seconds (J)">
              −5 s
            </Button>
            <Button variant="ghost" size="sm" onClick={() => stepFrame(-1)} disabled={!videoUrl} title={`Step back one frame (${frameLabel})`}>
              −1 frame
            </Button>
            <Button variant="ghost" size="sm" onClick={() => stepFrame(1)} disabled={!videoUrl} title={`Step forward one frame (${frameLabel})`}>
              +1 frame
            </Button>
            <Button variant="ghost" size="sm" onClick={() => skip(1)} disabled={!videoUrl} title="Forward 5 seconds (L)">
              +5 s
            </Button>
            <label className="replay-rate">
              <span className="visually-hidden">Playback speed</span>
              <select
                id="rp-rate"
                className="select"
                value={rate}
                disabled={!videoUrl}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setRate(next);
                  if (videoRef.current) videoRef.current.playbackRate = next;
                }}
              >
                {PLAYBACK_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </label>
            <span className="replay-clock mono" aria-live="off">
              {formatPlayerTime(time)} <span className="muted">/ {formatPlayerTime(duration, false)}</span>
            </span>
            {videoUrl && (
              <Button variant="quiet" size="sm" onClick={() => fileInputRef.current?.click()}>
                Open another…
              </Button>
            )}
          </div>

          {/* A–B loop: repeat one exchange or recovery while you study it */}
          <div className="replay-loop" role="group" aria-label="Loop between two points (A to B)">
            <span className="label" style={{ margin: 0 }}>
              Loop
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={!videoUrl || duration <= 0}
              title="Set loop start (A) at the playhead (key: A)"
              onClick={() => setLoopA(playhead())}
            >
              Set A
            </Button>
            <span className="mono small replay-loop-point" aria-label={loopA === null ? 'Point A not set' : `Point A at ${formatPlayerTime(loopA)}`}>
              A {loopA === null ? '—' : formatPlayerTime(loopA)}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={!videoUrl || duration <= 0}
              title="Set loop end (B) at the playhead (key: B)"
              onClick={() => setLoopB(playhead())}
            >
              Set B
            </Button>
            <span className="mono small replay-loop-point" aria-label={loopB === null ? 'Point B not set' : `Point B at ${formatPlayerTime(loopB)}`}>
              B {loopB === null ? '—' : formatPlayerTime(loopB)}
            </span>
            <Button
              variant={loopActive ? 'primary' : 'ghost'}
              size="sm"
              aria-pressed={loopActive}
              disabled={!videoUrl || loop === null}
              title={
                loop === null
                  ? 'Set A and B (at least 0.2 s apart) first, then loop the section while it plays'
                  : 'Repeat the section between A and B while the video plays (key: O)'
              }
              onClick={() => setLooping((on) => !on)}
            >
              {loopActive ? 'Loop on' : 'Loop A–B'}
            </Button>
            {(loopA !== null || loopB !== null) && (
              <Button
                variant="quiet"
                size="sm"
                onClick={() => {
                  setLoopA(null);
                  setLoopB(null);
                  setLooping(false);
                }}
              >
                Clear
              </Button>
            )}
            {loopA !== null && loopB !== null && loop === null && (
              <span className="small muted">A and B must be at least 0.2 s apart.</span>
            )}
          </div>

          {/* Timeline */}
          <div className="replay-timeline">
            <div className="replay-rail" aria-label="Markers on the timeline">
              {markers.map((m) => {
                const pct = markerPercent(m.atSec, duration);
                if (pct === null) return null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`replay-tick tick-${m.tag}`}
                    style={{ left: `${pct}%` }}
                    title={`${markerRangeLabel(m)} · ${MARKER_TAG_LABELS[m.tag]}: ${m.text}`}
                    aria-label={`Jump to marker at ${markerRangeLabel(m)}: ${m.text}`}
                    onClick={() => jumpToMarker(m)}
                  />
                );
              })}
            </div>
            <input
              id="rp-seek"
              className="replay-range"
              type="range"
              min={0}
              max={duration > 0 ? duration : 1}
              step={0.01}
              value={duration > 0 ? Math.min(time, duration) : 0}
              disabled={!videoUrl || duration <= 0}
              aria-label="Seek through the video"
              onChange={(e) => seekTo(Number(e.target.value))}
            />
            <div className="row-between">
              <span className="small muted">{videoUrl ? videoName : 'No file loaded'}</span>
              <span className="small muted">
                Space play · ←/→ frame · Shift+←/→ 5 s · P/N markers · A/B loop · O loop on/off
              </span>
            </div>
          </div>

          <details className="replay-shortcuts">
            <summary>Shortcut sheet</summary>
            <ul>
              <li><strong>Space</strong> — play or pause</li>
              <li><strong>← / →</strong> — step one frame</li>
              <li><strong>Shift + ← / →</strong> or <strong>J / L</strong> — skip 5 seconds</li>
              <li><strong>P / N</strong> — previous or next marker</li>
              <li><strong>A / B</strong> — set loop start and end at the playhead</li>
              <li><strong>O</strong> — turn the A–B loop on or off</li>
              <li><strong>?</strong> — open the app-wide shortcut sheet (when not typing)</li>
            </ul>
            <p className="small muted">Remap the app-wide keys in Settings → Keyboard. These viewer keys are fixed because they only act while the viewer has focus.</p>
          </details>
        </div>
      </Card>

      <Card
        className="span-4"
        eyebrow="Markers"
        title={note ? `Note: ${note.title}` : 'Replay note'}
        action={activeLegend ? <Pill>{activeLegend}</Pill> : undefined}
      >
        {notes.length === 0 ? (
          <EmptyState
            title="No replay notes yet"
            action={
              <Button variant="ghost" size="sm" onClick={() => go('review')}>
                Go to Review
              </Button>
            }
          >
            A replay note holds the markers you jump to here. Write your first note in Review, then come back to watch a video against it.
          </EmptyState>
        ) : (
          <div className="stack">
            <Field label="Note these markers belong to" htmlFor="rp-note">
              <select
                id="rp-note"
                className="select"
                value={note?.id ?? ''}
                onChange={(e) => {
                  setNoteId(e.target.value);
                  setNotice(null);
                }}
              >
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title} · {noteTime(n)}
                  </option>
                ))}
              </select>
            </Field>

            <p className="small muted" style={{ margin: 0 }} title="Weeks in a row with at least one replay note">
              Review streak: {streak.weeks} {streak.weeks === 1 ? 'week' : 'weeks'} in a row · {streak.thisWeek ? 'reviewed this week' : 'no note yet this week'}
            </p>

            {note && (
              <>
                {note.replayFileName && (
                  <p className="small muted" style={{ margin: 0 }}>
                    Marked up against: <span className="mono">{note.replayFileName}</span> (file name only)
                  </p>
                )}

                <div>
                  <div className="label" style={{ marginBottom: 6 }}>
                    Suggested tags
                  </div>
                  <div className="row" role="group" aria-label="Suggested replay tags" style={{ flexWrap: 'wrap' }}>
                    {NOTE_TAG_SUGGESTIONS.map((sg) => {
                      const on = note.tags.includes(sg.dimension);
                      return (
                        <Button
                          key={sg.id}
                          variant={on ? 'primary' : 'ghost'}
                          size="sm"
                          aria-pressed={on}
                          onClick={() =>
                            saveReplayNote({
                              ...note,
                              tags: on ? note.tags.filter((t) => t !== sg.dimension) : [...note.tags, sg.dimension],
                            })
                          }
                        >
                          {sg.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {comparison && (
                  <details className="replay-compare">
                    <summary>Compare with the previous review ({shortDateTime(comparison.previous.updatedAt)})</summary>
                    <ul className="small">
                      {comparison.summaryChanged && <li>Summary was rewritten.</li>}
                      {comparison.nextActionChanged && (
                        <li>
                          Next action changed: “{comparison.previous.nextAction || 'none'}” → “{note.nextAction || 'none'}”.
                        </li>
                      )}
                      {comparison.tagsAdded.length > 0 && <li>Areas added: {comparison.tagsAdded.map((t) => DIMENSION_LABELS[t]).join(', ')}.</li>}
                      {comparison.tagsRemoved.length > 0 && <li>Areas removed: {comparison.tagsRemoved.map((t) => DIMENSION_LABELS[t]).join(', ')}.</li>}
                      {comparison.markersAdded.length > 0 && <li>New markers: {comparison.markersAdded.map((m) => m.text).join('; ')}.</li>}
                      {comparison.markersRemoved.length > 0 && <li>Markers dropped: {comparison.markersRemoved.map((m) => m.text).join('; ')}.</li>}
                      {!comparison.summaryChanged &&
                        !comparison.nextActionChanged &&
                        comparison.tagsAdded.length === 0 &&
                        comparison.tagsRemoved.length === 0 &&
                        comparison.markersAdded.length === 0 &&
                        comparison.markersRemoved.length === 0 && <li>Nothing changed since the previous review.</li>}
                    </ul>
                  </details>
                )}

                <div>
                  <div className="label" style={{ marginBottom: 6 }}>
                    Markers on this note
                  </div>
                  {markers.length === 0 ? (
                    <div className="small muted">No markers yet. Add one below at the moment you want to remember.</div>
                  ) : (
                    <ul className="list replay-marker-list" aria-label="Markers">
                      {markers.map((m) => {
                        const isActive = active?.id === m.id;
                        const timed = m.atSec !== null;
                        return (
                          <li key={m.id} className={`item replay-marker${isActive ? ' is-active' : ''}`}>
                            <div className="item-main">
                              <button
                                type="button"
                                className="replay-marker-jump mono"
                                onClick={() => jumpToMarker(m)}
                                title={timed ? 'Jump the viewer to this marker' : 'This marker has no time yet'}
                              >
                                {markerRangeLabel(m)}
                              </button>
                              <div style={{ minWidth: 0 }}>
                                <div className="small">
                                  <strong style={{ color: 'var(--text-2)' }}>{MARKER_TAG_LABELS[m.tag]}:</strong> {m.text}
                                </div>
                              </div>
                            </div>
                            {hasMarkerRange(m) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={!videoUrl}
                                title={videoUrl ? 'Loop this marker range in the viewer' : 'Open a video first to loop a range'}
                                onClick={() => {
                                  const range = markerLoopRange(m);
                                  if (!range) return;
                                  setLoopA(range.from);
                                  setLoopB(range.to);
                                  setLooping(true);
                                  seekTo(range.from);
                                  setNotice(`Looping ${markerRangeLabel(m)}.`);
                                }}
                              >
                                Loop range
                              </Button>
                            )}
                            <Button variant="quiet" size="sm" aria-label={`Remove marker ${markerAtLabel(m.atSec)}`} onClick={() => removeMarker(m.id)}>
                              Remove
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="stack" style={{ gap: 6 }}>
                  <div className="field-row">
                    <Field label="Time" htmlFor="rp-mk-at" hint="m:ss or seconds. Empty = no time.">
                      <div className="row">
                        <input
                          id="rp-mk-at"
                          className="input grow"
                          value={mAt}
                          placeholder="0:00"
                          onChange={(e) => {
                            setMAt(e.target.value);
                            setMError(null);
                          }}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!videoUrl || duration <= 0}
                          title={videoUrl ? 'Use the playhead position' : 'Open a video first to use the playhead position'}
                          onClick={() => {
                            setMAt(markerAtLabel(Math.floor(time)));
                            setMError(null);
                          }}
                        >
                          Use playhead
                        </Button>
                      </div>
                    </Field>
                    <Field label="Type" htmlFor="rp-mk-tag">
                      <select id="rp-mk-tag" className="select" value={mTag} onChange={(e) => setMTag(e.target.value as MarkerTag)}>
                        {MARKER_TAGS.map((t) => (
                          <option key={t} value={t}>
                            {MARKER_TAG_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="What happened" htmlFor="rp-mk-text" error={mError ?? undefined}>
                    <input
                      id="rp-mk-text"
                      className="input"
                      maxLength={200}
                      value={mText}
                      placeholder="e.g. Dodged early and drifted under the stage"
                      onChange={(e) => {
                        setMText(e.target.value);
                        setMError(null);
                      }}
                    />
                  </Field>
                  <div className="row">
                    <Button variant="primary" size="sm" onClick={addMarker}>
                      Add marker
                    </Button>
                    <span className="small muted">Saved straight into this replay note.</span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Card>

      <FoldCard className="span-12" eyebrow="Tips" title="Getting the most out of the viewer" summary="Step and loop, slow down or speed up, and where markers live.">
        <ul className="replay-scope-list replay-tips">
          <li>
            <strong>Pause first, then step.</strong> Frame stepping uses the file’s real frame interval when your browser reports it, otherwise 1/60 s — the
            sample clip’s burned-in counter shows exactly what happened.
          </li>
          <li>
            <strong>Loop one exchange.</strong> Set A where the moment starts and B where it ends, then turn Loop A–B on. Loop points last for this viewing
            session; markers are saved to the note.
          </li>
          <li>
            <strong>Slow down to read it, speed up to find it.</strong> 0.25×–0.5× helps with a fast exchange; 1.5×–2× helps you scan for the moment worth
            studying.
          </li>
          <li>
            <strong>Markers belong to the note.</strong> Pick the replay note in Review first, then add or remove markers here — they stay in sync with Review
            and your backup.
          </li>
          <li>
            <strong>If a file cannot be played, the player says why.</strong> MP4 (H.264/AAC) and WebM are the safest formats; MOV and MKV work when your
            player supports their codec. Help → Replays explains the full picture.
          </li>
        </ul>
        <div className="row" style={{ marginTop: 12 }}>
          <Button variant="ghost" size="sm" onClick={() => go('help', 'help-replays')}>
            Replay viewer in Help
          </Button>
        </div>
      </FoldCard>
    </div>
  );
}
