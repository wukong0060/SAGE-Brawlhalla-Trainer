/**
 * Optional synthesised chime for due reminders and the drill timer (R07, R40).
 * Generated with the Web Audio API: no audio files are bundled or fetched, and
 * nothing plays unless the player turned the chime on in Settings.
 */
export function playChime(): boolean {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    const ctx = new Ctor();
    const start = ctx.currentTime;
    [880, 1174.66].forEach((frequency, index) => {
      const at = start + index * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.16, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.4);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
    return true;
  } catch {
    return false;
  }
}
