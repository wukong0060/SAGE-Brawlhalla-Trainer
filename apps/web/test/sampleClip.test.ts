import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MAX_MEDIA_BYTES, MEDIA_HEAD_BYTES, probeHeader } from '@sage-forge/core';

/**
 * Guards the bundled synthetic sample clip: "Try the sample clip" in the Replay
 * viewer and My Gameplay offers it, and the app copy names 24 s, 1280×720, 30 fps,
 * VP9 + Opus. The core header probe must agree with that copy.
 */
const SAMPLE_PATH = fileURLToPath(new URL('../public/samples/forge-sample-clip.webm', import.meta.url));

describe('bundled synthetic sample clip', () => {
  const bytes = readFileSync(SAMPLE_PATH);
  const head = new Uint8Array(bytes.subarray(0, Math.min(bytes.length, MEDIA_HEAD_BYTES)));

  it('is a WebM file inside the media size cap', () => {
    expect(bytes.length).toBeGreaterThan(200_000);
    expect(bytes.length).toBeLessThan(MAX_MEDIA_BYTES);
    expect([...bytes.subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
  });

  it('states the duration, dimensions, codec and audio that the app copy describes', () => {
    const result = probeHeader('webm', head);
    expect(result?.ok).toBe(true);
    if (!result || !result.ok) throw new Error('expected the sample clip header probe to succeed');
    expect(result.probe).toMatchObject({
      format: 'webm',
      kind: 'video',
      width: 1280,
      height: 720,
      codec: 'V_VP9',
      durationSeconds: 24,
      channels: 1,
      sampleRate: 48000,
    });
    expect(result.probe.fields.find((f) => f.label === 'Tracks found in the header')?.value).toBe('2');
    expect(result.probe.fields.find((f) => f.label === 'EBML doc type')?.value).toBe('webm');
    expect(result.probe.notes.join(' ')).not.toContain('Duration element was not');
    expect(result.probe.notes.join(' ')).not.toContain('No video track dimensions');
  });
});
