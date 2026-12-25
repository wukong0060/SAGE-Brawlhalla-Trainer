import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  MAX_MEDIA_BYTES,
  MEDIA_HEAD_BYTES,
  MEDIA_TAIL_BYTES,
  PLAYBACK_RATES,
  defaultIdFactory,
  findMediaClipForFile,
  formatPlayerTime,
  mediaClipFromValidation,
  mediaClipMatchesFile,
  refreshMediaClip,
  validateMedia,
  type MediaClip,
  type MediaValidation,
  type ValidatedMedia,
} from '@sage-forge/core';
import { FILE_SIGNATURES, FILE_TYPES, viewerSupportForName } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Banner, Button, Card, ConfirmButton, FoldCard, Pill } from '../shared/ui';
import { formatBytes, pluralize, shortDateTime } from '../shared/format';

/** Synthetic test clip bundled with the app (apps/web/public/samples). Not gameplay. */
const SAMPLE_CLIP_NAME = 'forge-sample-clip.webm';
const SAMPLE_CLIP_URL = `samples/${SAMPLE_CLIP_NAME}`;

/** Extensions the file-type registry lists as playable video (viewer level). */
const PLAYABLE_VIDEO_EXTS = FILE_TYPES.filter((t) => t.category === 'video' && t.support === 'viewer').map((t) => t.ext);

type PickTarget = { kind: 'new' } | { kind: 'relink'; id: string } | { kind: 'sample' };

interface LoadedMedia {
  clipId: string | null;
  fileName: string;
  media: ValidatedMedia;
  url: string;
  sample: boolean;
}

interface Measured {
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
}

const EMPTY_MEASURED: Measured = { width: null, height: null, durationSeconds: null };

function formatTime(seconds: number | null): string {
  return seconds !== null && seconds > 0 ? formatPlayerTime(seconds) : 'Not stated in the header';
}

export function MyGameplay({ go }: { go: Go }) {
  const { state, saveMediaClip, removeMediaClip } = useForge();
  const clips = state.mediaClips;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const targetRef = useRef<PickTarget>({ kind: 'new' });
  const loadedRef = useRef<LoadedMedia | null>(null);

  const [loaded, setLoaded] = useState<LoadedMedia | null>(null);
  const [measured, setMeasured] = useState<Measured>(EMPTY_MEASURED);
  const [rate, setRate] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const replaceLoaded = useCallback((next: LoadedMedia | null) => {
    const previous = loadedRef.current;
    if (previous) URL.revokeObjectURL(previous.url);
    loadedRef.current = next;
    setLoaded(next);
    setMeasured(EMPTY_MEASURED);
    setRate(1);
    setVideoError(null);
  }, []);

  useEffect(() => {
    return () => {
      if (loadedRef.current) URL.revokeObjectURL(loadedRef.current.url);
    };
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (v) v.playbackRate = rate;
  }, [rate, loaded]);

  const openPicker = (target: PickTarget) => {
    targetRef.current = target;
    fileInputRef.current?.click();
  };

  const processFile = async (file: File, target: PickTarget) => {
    setError(null);
    setNotice(null);
    setVideoError(null);

    const verdict = viewerSupportForName(file.name);
    if (!verdict.ok) {
      setError(verdict.message);
      return;
    }

    setBusy(true);
    try {
      const head = new Uint8Array(await file.slice(0, Math.min(file.size, MEDIA_HEAD_BYTES)).arrayBuffer());
      const tail = file.size > MEDIA_HEAD_BYTES ? new Uint8Array(await file.slice(Math.max(0, file.size - MEDIA_TAIL_BYTES)).arrayBuffer()) : null;
      const result: MediaValidation = validateMedia({
        fileName: file.name,
        sizeBytes: file.size,
        headBytes: head,
        tailBytes: tail,
        signatures: FILE_SIGNATURES,
        playableExtensions: PLAYABLE_VIDEO_EXTS,
      });
      if (!result.ok) {
        setError(`${result.errors.join(' ')}`);
        return;
      }

      const now = new Date();
      let clipId: string | null = null;
      let clip: MediaClip | null = null;
      if (target.kind === 'relink') {
        const existing = clips.find((c) => c.id === target.id);
        if (!existing) {
          setError('That clip is no longer in your list. Import the video again to add it back.');
          return;
        }
        if (!mediaClipMatchesFile(existing, file.name, file.size)) {
          setError('That is a different file (name or byte size changed). Choose the same video you imported, or use Import video to add it as a new clip.');
          return;
        }
        clip = refreshMediaClip(existing, result.media, now);
        clipId = clip.id;
      } else if (target.kind === 'new') {
        const existing = findMediaClipForFile(clips, file.name, file.size);
        clip = existing ? refreshMediaClip(existing, result.media, now) : mediaClipFromValidation(defaultIdFactory('clip'), result.media, now);
        clipId = clip.id;
      }

      const url = URL.createObjectURL(file);
      replaceLoaded({ clipId, fileName: result.media.fileName, media: result.media, url, sample: target.kind === 'sample' });
      if (clip) {
        saveMediaClip(clip);
        setNotice(
          target.kind === 'relink'
            ? `“${clip.fileName}” is open again from this device. Its saved properties were refreshed; the video itself is never stored.`
            : `“${clip.fileName}” was validated and opened from this device. Its base name and technical properties are saved; the video itself is never stored or uploaded.`,
        );
      } else {
        setNotice('Sample clip validated and opened from the app’s own files — a synthetic demo clip, not gameplay. Nothing was downloaded, uploaded or saved.');
      }
    } catch {
      setError('The file could not be read on this device. Check that it is still available and try again. Nothing was saved.');
    } finally {
      setBusy(false);
    }
  };

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = targetRef.current;
    targetRef.current = { kind: 'new' };
    if (!file) return;
    void processFile(file, target);
  };

  const loadSample = async () => {
    if (busy) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch(SAMPLE_CLIP_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const file = new File([await res.arrayBuffer()], SAMPLE_CLIP_NAME, { type: 'video/webm' });
      await processFile(file, { kind: 'sample' });
    } catch {
      setError('The built-in sample clip could not be loaded from the app files. You can still import your own video file.');
    } finally {
      setBusy(false);
    }
  };

  const onLoadedMetadata = () => {
    const v = videoRef.current;
    const current = loadedRef.current;
    if (!v || !current) return;
    const width = v.videoWidth > 0 ? v.videoWidth : null;
    const height = v.videoHeight > 0 ? v.videoHeight : null;
    const durationSeconds = Number.isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration * 1000) / 1000 : null;
    setMeasured({ width, height, durationSeconds });
    v.playbackRate = rate;
    if (current.clipId) {
      const clip = clips.find((c) => c.id === current.clipId);
      if (clip) {
        const filled: MediaClip = {
          ...clip,
          width: clip.width ?? width,
          height: clip.height ?? height,
          durationSeconds: clip.durationSeconds ?? durationSeconds,
        };
        if (filled.width !== clip.width || filled.height !== clip.height || filled.durationSeconds !== clip.durationSeconds) {
          saveMediaClip(filled);
        }
      }
    }
  };

  const removeClip = (clip: MediaClip) => {
    removeMediaClip(clip.id);
    if (loadedRef.current?.clipId === clip.id) replaceLoaded(null);
    setNotice(`“${clip.fileName}” was removed from the clip list. The video file on your device is untouched.`);
  };

  const currentClip = loaded?.clipId ? clips.find((c) => c.id === loaded.clipId) ?? null : null;
  const probe = loaded?.media.probe ?? null;
  const facts = {
    width: currentClip?.width ?? probe?.width ?? measured.width,
    height: currentClip?.height ?? probe?.height ?? measured.height,
    durationSeconds: currentClip?.durationSeconds ?? probe?.durationSeconds ?? measured.durationSeconds,
    codec: currentClip?.codec ?? probe?.codec ?? null,
    fps: currentClip?.fps ?? probe?.fps ?? null,
  };

  return (
    <div className="bento view-enter">
      <Card
        className="span-8"
        eyebrow="My Gameplay"
        title="Local video import and playback"
        action={<Pill tone={loaded ? 'good' : 'default'}>{loaded ? (loaded.sample ? 'Sample loaded' : 'Clip loaded') : 'No video loaded'}</Pill>}
      >
        <div className="stack">
          <div className="replay-stage-wrap">
            {loaded ? (
              <div className="replay-stage">
                <video
                  key={loaded.url}
                  ref={videoRef}
                  id="mg-video"
                  className="replay-video"
                  src={loaded.url}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={onLoadedMetadata}
                  onError={() =>
                    setVideoError(
                      'The built-in media player could not decode this file. The container passed validation, but its codec may be unsupported — MP4 (H.264/AAC) and WebM (VP9/Opus) are the safest choices. Nothing was uploaded.',
                    )
                  }
                />
              </div>
            ) : (
              <div className="replay-placeholder">
                <span className="replay-placeholder-mark" aria-hidden="true">
                  ▶
                </span>
                <strong>Import a local recording</strong>
                <p className="small muted">
                  Forge checks the file’s bytes and header before opening it, then plays it on this device with the built-in media player. MP4 (H.264/AAC) and WebM are
                  the safest choices; MOV and MKV open only when that player supports their codec.
                </p>
                <div className="row replay-placeholder-actions">
                  <Button variant="primary" onClick={() => openPicker({ kind: 'new' })} disabled={busy}>
                    {busy ? 'Checking file…' : 'Import video'}
                  </Button>
                  <Button variant="ghost" onClick={() => void loadSample()} disabled={busy}>
                    Try the sample clip
                  </Button>
                </div>
                <p className="small muted">
                  No recording handy? The sample is a synthetic 24-second demo clip (two abstract markers, a burned-in frame counter, three scripted clash points)
                  that ships inside Forge — not gameplay, nothing downloaded.
                </p>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            id="mg-file"
            className="visually-hidden"
            type="file"
            tabIndex={-1}
            aria-label="Choose a local video file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            onChange={onPickFile}
          />

          {error && <Banner tone="danger">{error}</Banner>}
          {videoError && <Banner tone="danger">{videoError}</Banner>}
          {notice && !error && !videoError && (
            <div className="banner banner-info" role="status">
              <div>{notice}</div>
            </div>
          )}

          {loaded && (
            <div className="replay-controls" role="group" aria-label="Playback options">
              <Button variant="ghost" size="sm" onClick={() => openPicker({ kind: 'new' })} disabled={busy}>
                Import another video
              </Button>
              <label className="row small muted replay-rate" htmlFor="mg-rate">
                Speed
                <select id="mg-rate" className="select" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                  {PLAYBACK_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r}×
                    </option>
                  ))}
                </select>
              </label>
              <span className="small muted">Playback runs locally in the built-in player; nothing is uploaded.</span>
            </div>
          )}

          <Banner tone="accent">
            <strong>What this is:</strong> validation, saved clip properties and local playback. Analysis, frame sampling, event detection and coaching are not in this
            release. The video stays on this device: Forge saves only its base name and the technical facts below — never the file, its path or its frames.
          </Banner>
        </div>
      </Card>

      <Card
        className="span-4"
        eyebrow="Selected clip"
        title="Verified clip properties"
        action={<Pill tone="good">Verified data</Pill>}
      >
        {loaded ? (
          <div className="stack">
            <p className="small muted" style={{ margin: 0 }}>
              Read from the file header and, where the header is silent, from the built-in player. These are facts about the file, not gameplay analysis.
            </p>
            <dl className="media-facts">
              <dt>Base name</dt>
              <dd className="mono" style={{ overflowWrap: 'anywhere' }}>
                {loaded.fileName}
              </dd>
              <dt>Format</dt>
              <dd>
                {loaded.media.formatLabel} · {loaded.media.container}
              </dd>
              <dt>Size</dt>
              <dd>{formatBytes(loaded.media.sizeBytes)}</dd>
              <dt>Duration</dt>
              <dd>{formatTime(facts.durationSeconds)}</dd>
              <dt>Dimensions</dt>
              <dd>{facts.width !== null && facts.height !== null ? `${facts.width} × ${facts.height}` : 'Not stated in the header'}</dd>
              <dt>Codec</dt>
              <dd>{facts.codec ?? 'Not stated in the header'}</dd>
              <dt>Frame rate</dt>
              <dd>{facts.fps !== null ? `${Math.round(facts.fps * 100) / 100} fps` : 'Not stated in the header'}</dd>
              <dt>Source</dt>
              <dd>{loaded.sample ? 'Bundled synthetic sample (not gameplay)' : currentClip ? `Saved clip · imported ${shortDateTime(currentClip.importedAt)}` : 'Local file'}</dd>
            </dl>
            {loaded.media.extMismatch && <Banner tone="info">{loaded.media.extMismatch}</Banner>}
            {probe && probe.fields.length > 0 && (
              <div>
                <div className="eyebrow">Header fields read</div>
                <ul className="small muted" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {probe.fields.map((f) => (
                    <li key={f.label}>
                      {f.label}: {f.value}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {probe && probe.notes.length > 0 && (
              <div>
                <div className="eyebrow">Probe notes</div>
                <ul className="small muted" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {probe.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            No clip is loaded. Import a video or try the sample clip: Forge then shows the container, size, duration, dimensions and codec it could verify from the
            bytes. Values the header does not state stay unknown — Forge does not guess them.
          </p>
        )}
      </Card>

      <FoldCard
        className="span-8"
        eyebrow="My clips"
        title={`Saved clip list · ${pluralize(clips.length, 'clip')}`}
        summary={
          clips.length === 0
            ? 'Imported clip names and their verified header facts are listed here.'
            : 'Base names and verified header facts only — never the video itself.'
        }
        action={
          <Button variant="primary" size="sm" onClick={() => openPicker({ kind: 'new' })} disabled={busy}>
            Import video
          </Button>
        }
      >
        <p className="small muted" style={{ marginTop: 0 }}>
          Forge keeps only each clip’s base name and technical properties (up to {Math.round(MAX_MEDIA_BYTES / (1024 * 1024 * 1024))} GB per file). After reloading,
          choose the same file again to play it; the video itself is never stored, copied or uploaded.
        </p>
        {clips.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>
            No clips saved yet. Import a local recording above and its validated properties will appear here.
          </p>
        ) : (
          <ul className="media-clip-list" aria-label="Saved clips">
            {clips.map((clip) => {
              const isLoaded = loaded?.clipId === clip.id;
              return (
                <li key={clip.id} className="media-clip-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <strong className="mono" style={{ overflowWrap: 'anywhere' }}>
                        {clip.fileName}
                      </strong>
                      {isLoaded && <Pill tone="good">Loaded</Pill>}
                    </div>
                    <div className="small muted">
                      {clip.formatLabel} · {formatBytes(clip.sizeBytes)}
                      {clip.durationSeconds !== null ? ` · ${formatPlayerTime(clip.durationSeconds)}` : ''}
                      {clip.width !== null && clip.height !== null ? ` · ${clip.width} × ${clip.height}` : ''} · imported {shortDateTime(clip.importedAt)}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <Button variant="ghost" size="sm" onClick={() => openPicker({ kind: 'relink', id: clip.id })} disabled={busy}>
                      Open file again
                    </Button>
                    <ConfirmButton variant="ghost" size="sm" confirmLabel="Remove record?" onConfirm={() => removeClip(clip)}>
                      Remove
                    </ConfirmButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>
          Looking for timestamp notes and A–B loops? They live in{' '}
          <Button variant="quiet" size="sm" onClick={() => go('replays')}>
            Open Replays
          </Button>
          . Clear this list in Settings → Data whenever you like; the video files on your device are never touched.
        </p>
      </FoldCard>

      <FoldCard className="span-4" eyebrow="Next" title="What comes later" summary="Frame sampling, visual estimates and what stays closed.">
        <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Frame sampling and visual estimates arrive in a later phase, each labelled with method and confidence.</li>
          <li>Analysis is refused when no detector is available, and it never claims exact game state from pixels.</li>
          <li>Nothing is uploaded; cloud processing, if ever added, needs your explicit consent per request.</li>
        </ul>
      </FoldCard>
    </div>
  );
}
