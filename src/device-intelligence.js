// SAGE FORGE — Device Intelligence & Performance Center (v9.3.0).
// The FORGE 3.0 "Replay Theater, AI Vision & Device Intelligence" directive,
// sections 4-5: an automatic, honest device report; a gaming-performance
// session record with sample-size-gated 1%/0.1% lows; a benchmark studio
// with before/after comparisons; and a low-resource-mode recommendation.
//
// Honesty envelope (enforced here, printed in UI):
//  - Every field carries provenance: MEASURED · DERIVED · USER RECORDED ·
//    UNAVAILABLE · PERMISSION REQUIRED. Missing sensors show UNAVAILABLE,
//    never zero.
//  - This build runs in a browser/WebView: temperatures, fan speeds, clocks,
//    driver versions and per-process frame times are NOT exposed — they are
//    reported UNAVAILABLE with the exact reason, never invented.
//  - PresentMon / LibreHardwareMonitor / OBS-WebSocket integration is
//    Windows-desktop work (R6) and is not claimed here.
//  - A general network RTT test is NOT Brawlhalla server ping; the two are
//    labelled separately and the game-server value is never fabricated.

export const DEVICE_REPORT_SCHEMA = "forge.device-report.v1";
export const PERFORMANCE_SESSION_SCHEMA = "forge.perf-session.v1";
export const BENCHMARK_STORE_FORMAT = "forge.benchmark-history.v1";
export const BENCHMARK_HISTORY_CAP = 40;

export const PROVENANCE = Object.freeze(["measured", "derived", "user-recorded", "unavailable", "permission-required"]);

export const DEVICE_BOUNDARIES = Object.freeze({
  sensors: "Temperatures, fan speeds, clock rates and voltages are not exposed to a browser/WebView. They are reported UNAVAILABLE — never zero, never estimated.",
  presentmon: "Per-process frame-time capture (PresentMon) is Windows-desktop (R6) work and is not claimed in this build.",
  librehardwaremonitor: "LibreHardwareMonitor sensor access requires native integration and often elevated permissions; it is not claimed in this build.",
  obs: "OBS WebSocket capture integration is planned R6 desktop work; this build does not claim recording control.",
  network: "A general RTT test against any endpoint is not Brawlhalla server ping. Forge labels general network tests and game-server measurements separately and never invents the latter."
});

export const LOW_END_RULE = "Low-End Mode is recommended when reported device memory is 4 GB or less, or logical cores are 4 or fewer, or the viewport is narrower than 1366 px — printed with the exact rule that triggered it.";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function field(label, value, provenance, detail = "") {
  return { label, value, provenance, detail };
}

/**
 * Build a device capability report from a navigator-like environment.
 * Every field is tagged; nothing is inferred beyond the printed rules.
 */
export function buildDeviceReport(env = {}) {
  if (!isRecord(env)) throw new Error("device report needs a navigator-like object");
  const cores = Number.isInteger(env.hardwareConcurrency) && env.hardwareConcurrency > 0 ? env.hardwareConcurrency : null;
  const memoryGb = Number.isFinite(env.deviceMemory) && env.deviceMemory > 0 ? env.deviceMemory : null;
  const screen = isRecord(env.screen) ? env.screen : {};
  const viewportWidth = Number.isFinite(env.viewportWidth) && env.viewportWidth > 0 ? Math.round(env.viewportWidth) : null;
  const connection = isRecord(env.connection) ? env.connection : null;
  const ua = typeof env.userAgent === "string" ? env.userAgent.slice(0, 220) : null;
  const platform = typeof env.platform === "string" ? env.platform.slice(0, 60) : null;

  const fields = [
    field("Logical cores", cores, cores === null ? "unavailable" : "measured", cores === null ? "navigator.hardwareConcurrency not exposed by this browser" : "reported by the browser"),
    field("Device memory", memoryGb === null ? null : `${memoryGb} GB`, memoryGb === null ? "unavailable" : "measured", memoryGb === null ? "navigator.deviceMemory not exposed (or blocked); total RAM is never guessed" : "browser-reported approximate memory (Chrome family caps the value)"),
    field("Viewport width", viewportWidth === null ? null : `${viewportWidth} px`, viewportWidth === null ? "unavailable" : "measured", viewportWidth === null ? "viewport not passed" : "current layout viewport"),
    field("Screen resolution", Number.isFinite(screen.width) && Number.isFinite(screen.height) ? `${screen.width}×${screen.height}` : null, Number.isFinite(screen.width) ? "measured" : "unavailable", "screen object as reported by the browser"),
    field("Device pixel ratio", Number.isFinite(screen.devicePixelRatio) ? screen.devicePixelRatio : null, Number.isFinite(screen.devicePixelRatio) ? "measured" : "unavailable", ""),
    field("User agent", ua, ua ? "measured" : "unavailable", "identifies the browser/WebView family only"),
    field("Platform string", platform, platform ? "measured" : "unavailable", ""),
    field("CPU model / clocks", null, "unavailable", DEVICE_BOUNDARIES.sensors),
    field("GPU model / driver", null, "unavailable", "WebGL renderer strings identify the adapter only vaguely; no driver version is claimed"),
    field("Temperatures / fans / voltages", null, "unavailable", DEVICE_BOUNDARIES.sensors),
    field("Per-process frame times", null, "unavailable", DEVICE_BOUNDARIES.presentmon),
    field("Battery state", null, "unavailable", "getBattery() is not available in this context or was removed; power state is not guessed"),
    field("Network type / RTT", connection && Number.isFinite(connection.rtt) ? `${connection.effectiveType ?? "unknown"} · ~${connection.rtt} ms` : null, connection && Number.isFinite(connection.rtt) ? "measured" : "unavailable", connection ? "browser estimate of general network quality — NOT Brawlhalla server ping" : "Network Information API not exposed"),
    field("Storage quota / usage", isRecord(env.storage) && Number.isFinite(env.storage.usage) ? `${Math.round(env.storage.usage / 1048576)} MB used` : null, isRecord(env.storage) && Number.isFinite(env.storage.usage) ? "measured" : "unavailable", "origin storage quota, not disk capacity")
  ];

  const triggers = [];
  if (memoryGb !== null && memoryGb <= 4) triggers.push(`device memory ${memoryGb} GB ≤ 4 GB`);
  if (cores !== null && cores <= 4) triggers.push(`${cores} logical cores ≤ 4`);
  if (viewportWidth !== null && viewportWidth < 1366) triggers.push(`viewport ${viewportWidth} px < 1366 px`);
  const lowEndMode = triggers.length
    ? { recommended: true, rule: LOW_END_RULE, triggers }
    : { recommended: false, rule: LOW_END_RULE, triggers: [] };

  const unavailable = fields.filter((row) => row.provenance === "unavailable").map((row) => row.label);
  return {
    schema: DEVICE_REPORT_SCHEMA,
    capturedAt: new Date().toISOString(),
    fields,
    lowEndMode,
    unavailable,
    boundaries: DEVICE_BOUNDARIES,
    note: "Report built from what the browser can honestly see. Fields marked UNAVAILABLE were not measured and are never replaced with invented values."
  };
}

/**
 * Host-side report (Node): the machine running the Forge server. This is
 * real measurement — but it measures the SERVER host, which may not be the
 * game machine; the report states exactly that.
 */
export function buildHostReport(osLike) {
  if (!osLike) {
    throw new Error("buildHostReport needs an injected os-like object (server.mjs passes node:os) — the browser build uses buildDeviceReport instead");
  }
  const os = osLike;
  const cpus = typeof os.cpus === "function" ? os.cpus() : [];
  const fields = [
    field("CPU model", cpus[0]?.model?.trim() ?? null, cpus.length ? "measured" : "unavailable", `${cpus.length} logical cores`),
    field("Logical cores", cpus.length || null, cpus.length ? "measured" : "unavailable", ""),
    field("Total RAM", typeof os.totalmem === "function" ? `${Math.round(os.totalmem() / 1073741824)} GB` : null, typeof os.totalmem === "function" ? "measured" : "unavailable", "host running the Forge server"),
    field("Free RAM", typeof os.freemem === "function" ? `${Math.round(os.freemem() / 1073741824)} GB` : null, typeof os.freemem === "function" ? "measured" : "unavailable", "instantaneous reading"),
    field("OS", typeof os.platform === "function" && typeof os.release === "function" ? `${os.platform()} ${os.release()}` : null, typeof os.platform === "function" ? "measured" : "unavailable", ""),
    field("Architecture", typeof os.arch === "function" ? os.arch() : null, typeof os.arch === "function" ? "measured" : "unavailable", ""),
    field("Uptime", typeof os.uptime === "function" ? `${Math.round(os.uptime() / 3600)} h` : null, typeof os.uptime === "function" ? "measured" : "unavailable", ""),
    field("Temperatures / fans", null, "unavailable", "Node cannot read hardware sensors without native modules; not claimed"),
    field("GPU / driver", null, "unavailable", "not exposed by Node core APIs; not claimed")
  ];
  return {
    schema: DEVICE_REPORT_SCHEMA,
    host: true,
    capturedAt: new Date().toISOString(),
    fields,
    note: "Measured on the machine running the Forge server — which may not be the machine running Brawlhalla. Sensor fields stay UNAVAILABLE."
  };
}

// ---------------------------------------------------------------------------
// Gaming performance session records (user-entered or tool-entered data)
// ---------------------------------------------------------------------------

/**
 * Validate one performance session. 1% / 0.1% lows are only accepted when
 * the sample size supports them (< 300 samples: no 1% low; < 1000: no 0.1%
 * low) — otherwise they are stored as null and flagged UNAVAILABLE.
 */
export function validatePerformanceSession(input) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["performance session must be an object"] };
  const fpsAvg = Number(input.fpsAvg);
  if (!Number.isFinite(fpsAvg) || fpsAvg <= 0 || fpsAvg > 1000) errors.push("fpsAvg must be between 0 and 1000");
  const sampleSize = Number(input.sampleSize);
  if (!Number.isInteger(sampleSize) || sampleSize < 1 || sampleSize > 10_000_000) errors.push("sampleSize must be a positive integer");
  const fpsLow1 = input.fpsLow1 === undefined || input.fpsLow1 === null ? null : Number(input.fpsLow1);
  const fpsLow01 = input.fpsLow01 === undefined || input.fpsLow01 === null ? null : Number(input.fpsLow01);
  let low1 = null;
  let low01 = null;
  const flags = [];
  if (Number.isFinite(fpsLow1)) {
    if (fpsLow1 <= 0 || fpsLow1 > fpsAvg) errors.push("fpsLow1 must be positive and at or below fpsAvg");
    else if (sampleSize < 300) { flags.push("1% low withheld: sample below 300 frames"); }
    else low1 = fpsLow1;
  }
  if (Number.isFinite(fpsLow01)) {
    if (fpsLow01 <= 0 || fpsLow01 > fpsAvg) errors.push("fpsLow01 must be positive and at or below fpsAvg");
    else if (sampleSize < 1000) { flags.push("0.1% low withheld: sample below 1000 frames"); }
    else low01 = fpsLow01;
  }
  if (low01 !== null && low1 !== null && low01 > low1) errors.push("the 0.1% low cannot exceed the 1% low");
  const cpuLoad = input.cpuLoad === undefined || input.cpuLoad === null ? null : Number(input.cpuLoad);
  const gpuLoad = input.gpuLoad === undefined || input.gpuLoad === null ? null : Number(input.gpuLoad);
  for (const [label, value] of [["cpuLoad", cpuLoad], ["gpuLoad", gpuLoad]]) {
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) errors.push(`${label} must be between 0 and 100 percent`);
  }
  if (errors.length) return { ok: false, errors };
  const session = {
    schema: PERFORMANCE_SESSION_SCHEMA,
    id: typeof input.id === "string" && input.id.length >= 4 && input.id.length <= 80 ? input.id : `session-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    label: typeof input.label === "string" ? input.label.slice(0, 120) : "",
    kind: input.kind === "benchmark" ? "benchmark" : "session",
    fpsAvg: Math.round(fpsAvg * 100) / 100,
    fpsLow1: low1,
    fpsLow01: low01,
    cpuLoad: cpuLoad === null ? null : Math.round(cpuLoad * 10) / 10,
    gpuLoad: gpuLoad === null ? null : Math.round(gpuLoad * 10) / 10,
    sampleSize,
    flags,
    source: input.source === "tool" ? "tool" : "user-recorded",
    recordedAt: typeof input.recordedAt === "string" && Number.isFinite(Date.parse(input.recordedAt)) ? new Date(input.recordedAt).toISOString() : new Date().toISOString(),
    note: typeof input.note === "string" ? input.note.slice(0, 300) : ""
  };
  return { ok: true, value: session, errors };
}

/** Compare two sessions (before/after) without pretending causation. */
export function compareSessions(before, after) {
  const a = validatePerformanceSession(before);
  const b = validatePerformanceSession(after);
  if (!a.ok) throw new Error(`before session invalid: ${a.errors.join("; ")}`);
  if (!b.ok) throw new Error(`after session invalid: ${b.errors.join("; ")}`);
  const deltaFps = Math.round((b.value.fpsAvg - a.value.fpsAvg) * 100) / 100;
  const deltaPct = a.value.fpsAvg ? Math.round((deltaFps / a.value.fpsAvg) * 1000) / 10 : null;
  return {
    before: a.value, after: b.value,
    deltaFps,
    deltaPercent: deltaPct,
    note: `Average FPS moved ${deltaFps >= 0 ? "+" : ""}${deltaFps} (${deltaPct >= 0 ? "+" : ""}${deltaPct ?? "?"}%). A before/after comparison shows correlation between your recorded runs — changing one setting at a time and re-running the same scenario is what makes the comparison meaningful.`
  };
}

/** Persist a benchmark history (validated rows only, capped). */
export function loadBenchmarkHistory(storage) {
  try {
    const raw = storage?.getItem?.(BENCHMARK_STORE_FORMAT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed?.schema !== BENCHMARK_STORE_FORMAT || !Array.isArray(parsed.sessions)) return [];
    const sessions = [];
    for (const candidate of parsed.sessions.slice(0, BENCHMARK_HISTORY_CAP)) {
      const result = validatePerformanceSession(candidate);
      if (result.ok) sessions.push(result.value);
    }
    return sessions;
  } catch {
    return [];
  }
}

export function saveBenchmarkHistory(sessions, storage) {
  const validated = [];
  for (const candidate of sessions.slice(0, BENCHMARK_HISTORY_CAP)) {
    const result = validatePerformanceSession(candidate);
    if (!result.ok) return { saved: false, reason: `session "${candidate?.id ?? "?"}": ${result.errors.join("; ")}` };
    validated.push(result.value);
  }
  try {
    storage?.setItem?.(BENCHMARK_STORE_FORMAT, JSON.stringify({ schema: BENCHMARK_STORE_FORMAT, sessions: validated }));
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: error.message };
  }
}

/** A user-run network record. General endpoint ≠ game server, by label. */
export function validateNetworkRecord(input) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["network record must be an object"] };
  const endpointKind = input.endpointKind;
  if (!["general-endpoint", "game-server"].includes(endpointKind)) {
    errors.push('endpointKind must be "general-endpoint" or "game-server"');
  }
  if (endpointKind === "game-server" && input.source !== "tool") {
    errors.push('a "game-server" measurement must come from a real measurement tool (source: "tool") — Forge never fabricates it');
  }
  const rttMs = Number(input.rttMs);
  if (!Number.isFinite(rttMs) || rttMs < 0 || rttMs > 5000) errors.push("rttMs must be between 0 and 5000");
  const jitterMs = input.jitterMs === undefined || input.jitterMs === null ? null : Number(input.jitterMs);
  if (jitterMs !== null && (!Number.isFinite(jitterMs) || jitterMs < 0 || jitterMs > 2000)) errors.push("jitterMs must be between 0 and 2000");
  const packetLoss = input.packetLossPercent === undefined || input.packetLossPercent === null ? null : Number(input.packetLossPercent);
  if (packetLoss !== null && (!Number.isFinite(packetLoss) || packetLoss < 0 || packetLoss > 100)) errors.push("packetLossPercent must be between 0 and 100");
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      endpointKind,
      endpoint: typeof input.endpoint === "string" ? input.endpoint.slice(0, 120) : "",
      rttMs: Math.round(rttMs * 10) / 10,
      jitterMs: jitterMs === null ? null : Math.round(jitterMs * 10) / 10,
      packetLossPercent: packetLoss === null ? null : Math.round(packetLoss * 10) / 10,
      source: input.source === "tool" ? "tool" : "user-recorded",
      recordedAt: typeof input.recordedAt === "string" && Number.isFinite(Date.parse(input.recordedAt)) ? new Date(input.recordedAt).toISOString() : new Date().toISOString(),
      note: endpointKind === "general-endpoint"
        ? "General network measurement — explicitly NOT Brawlhalla server ping."
        : "Game-server measurement recorded from an external tool; Forge did not produce this number."
    }
  };
}
