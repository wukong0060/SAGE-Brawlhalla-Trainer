// Runtime performance instrumentation (v9.1.0) — closes the "no runtime
// instrumentation" engineering-debt item alongside the shipped byte budgets
// (QA-005 covers bundle sizes; this module covers what the shell actually
// spends at runtime).
//
// Honesty contracts:
//   - Everything is client-side timing only. Nothing is uploaded, nothing
//     leaves the device; the report says so on every line.
//   - If the environment lacks a monotonic clock (no performance.now), the
//     recorder fails closed to an explicit disabled state — it never guesses
//     timings from Date.now().
//   - Sample buffers are ring-capped (oldest samples drop) so a long session
//     cannot grow memory without bound.
//   - Thresholds are declared, not invented: a measure only "breaches" when a
//     threshold was configured for its name.

export const PERF_REPORT_SCHEMA = "forge.perf.v1";

const DEFAULT_MAX_SAMPLES = 40;

export function createPerfRecorder({
  perfNow = () => {
    const clock = globalThis.performance;
    return typeof clock?.now === "function" ? clock.now() : null;
  },
  now = () => new Date(),
  maxSamples = DEFAULT_MAX_SAMPLES,
  thresholds = {},
} = {}) {
  const samples = new Map();
  const open = new Map();

  // Availability is evaluated once at creation: performance.now does not
  // appear or vanish mid-session in supported environments, and sampling the
  // clock for a check must never itself advance a monotonic reading.
  const hasClock = (() => {
    const value = perfNow();
    return typeof value === "number" && Number.isFinite(value);
  })();

  function record(name, durationMs) {
    if (!samples.has(name)) samples.set(name, []);
    const list = samples.get(name);
    list.push(durationMs);
    if (list.length > maxSamples) list.splice(0, list.length - maxSamples);
  }

  return {
    schema: PERF_REPORT_SCHEMA,
    isEnabled: () => hasClock,
    start(name) {
      if (!hasClock) return false;
      open.set(name, perfNow());
      return true;
    },
    stop(name) {
      const startedAt = open.get(name);
      if (startedAt === undefined || !hasClock) return null;
      open.delete(name);
      const durationMs = perfNow() - startedAt;
      record(name, durationMs);
      return durationMs;
    },
    measure(name, fn) {
      const started = this.start(name);
      try {
        return fn();
      } finally {
        if (started) this.stop(name);
      }
    },
    getReport() {
      const measures = {};
      for (const [name, list] of samples) {
        const count = list.length;
        const lastMs = list[count - 1];
        const total = list.reduce((sum, value) => sum + value, 0);
        const thresholdMs = thresholds[name];
        const breaches = Number.isFinite(thresholdMs)
          ? list.filter((value) => value > thresholdMs).length
          : null;
        measures[name] = {
          count,
          lastMs: Math.round(lastMs * 100) / 100,
          avgMs: Math.round((total / count) * 100) / 100,
          maxMs: Math.round(Math.max(...list) * 100) / 100,
          ...(Number.isFinite(thresholdMs) ? { thresholdMs, breaches } : {}),
        };
      }
      return {
        schema: PERF_REPORT_SCHEMA,
        enabled: hasClock,
        generatedAt: now().toISOString(),
        maxSamples,
        note: "Client-side timings only — measured on this device, never uploaded. Runtime observations complement, never replace, the shipped bundle budgets (QA-005).",
        measures,
      };
    },
    reset() {
      samples.clear();
      open.clear();
    },
  };
}

// Shell singleton: view-render and boot spans declared here so every wiring
// site shares one recorder. Thresholds are pessimistic screen-paint budgets,
// not engine claims.
export const perfRecorder = createPerfRecorder({
  thresholds: {
    "boot:first-render": 1200,
    "view:render": 250,
  },
});
