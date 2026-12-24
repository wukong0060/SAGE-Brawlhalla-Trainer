// Device Intelligence (v9.3.0) — provenance-tagged reports, sample-gated
// lows, benchmark history, honest network records, low-end recommendation.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDeviceReport, buildHostReport, validatePerformanceSession, compareSessions,
  loadBenchmarkHistory, saveBenchmarkHistory, validateNetworkRecord,
  DEVICE_BOUNDARIES, LOW_END_RULE, PROVENANCE
} from "../src/device-intelligence.js";

const NAV = {
  hardwareConcurrency: 8,
  deviceMemory: 8,
  viewportWidth: 1560,
  screen: { width: 1920, height: 1080, devicePixelRatio: 1 },
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) ForgeTest",
  platform: "Linux x86_64",
  connection: { effectiveType: "4g", rtt: 50 },
  storage: { usage: 1048576 }
};

test("every device report field carries provenance and missing data is UNAVAILABLE", () => {
  const report = buildDeviceReport(NAV);
  assert.equal(report.schema, "forge.device-report.v1");
  for (const row of report.fields) {
    assert.ok(PROVENANCE.includes(row.provenance), `field "${row.label}" provenance ${row.provenance}`);
    if (row.value === null) assert.equal(row.provenance, "unavailable", `"${row.label}" should be unavailable, not invented`);
  }
  const cpu = report.fields.find((row) => row.label === "CPU model / clocks");
  assert.equal(cpu.value, null);
  assert.equal(cpu.provenance, "unavailable");
  assert.match(cpu.detail, /never zero|UNAVAILABLE|not exposed/i);
  const cores = report.fields.find((row) => row.label === "Logical cores");
  assert.equal(cores.value, 8);
  assert.equal(cores.provenance, "measured");
});

test("an empty environment reports UNAVAILABLE instead of zeros", () => {
  const report = buildDeviceReport({});
  const cores = report.fields.find((row) => row.label === "Logical cores");
  assert.equal(cores.value, null);
  assert.equal(cores.provenance, "unavailable");
  assert.ok(report.unavailable.length >= 6);
  assert.match(report.note, /never replaced with invented values/);
});

test("the low-end recommendation prints the rule that triggered it", () => {
  const light = buildDeviceReport({ ...NAV, hardwareConcurrency: 4, deviceMemory: 4, viewportWidth: 1280 });
  assert.equal(light.lowEndMode.recommended, true);
  assert.equal(light.lowEndMode.triggers.length, 3);
  assert.match(light.lowEndMode.rule, /Low-End Mode is recommended/);
  const heavy = buildDeviceReport(NAV);
  assert.equal(heavy.lowEndMode.recommended, false);
});

test("boundaries are explicit about what this build does not claim", () => {
  assert.match(DEVICE_BOUNDARIES.presentmon, /R6/);
  assert.match(DEVICE_BOUNDARIES.librehardwaremonitor, /not claimed/);
  assert.match(DEVICE_BOUNDARIES.obs, /planned R6/);
  assert.match(DEVICE_BOUNDARIES.network, /not Brawlhalla server ping/i);
  assert.match(DEVICE_BOUNDARIES.sensors, /never zero, never estimated/);
});

test("the host report measures the server machine and says so", () => {
  const osLike = {
    cpus: () => [{ model: "Intel(R) Core(TM) i5-6300U CPU @ 2.40GHz" }, {}, {}, {}],
    totalmem: () => 8589934592,
    freemem: () => 4294967296,
    platform: () => "linux",
    release: () => "6.8.0",
    arch: () => "x64",
    uptime: () => 7200
  };
  const report = buildHostReport(osLike);
  const cpu = report.fields.find((row) => row.label === "CPU model");
  assert.match(cpu.value, /i5-6300U/);
  const ram = report.fields.find((row) => row.label === "Total RAM");
  assert.equal(ram.value, "8 GB");
  assert.match(report.note, /may not be the machine running Brawlhalla/);
  assert.equal(report.fields.find((row) => row.label === "Temperatures / fans").provenance, "unavailable");
  assert.throws(() => buildHostReport(), /injected os-like object/);
});

test("performance sessions gate 1%/0.1% lows by sample size", () => {
  const small = validatePerformanceSession({ fpsAvg: 60, sampleSize: 120, fpsLow1: 45, fpsLow01: 40 });
  assert.equal(small.ok, true);
  assert.equal(small.value.fpsLow1, null, "1% low withheld below 300 samples");
  assert.equal(small.value.fpsLow01, null, "0.1% low withheld below 1000 samples");
  assert.equal(small.value.flags.length, 2);
  const supported = validatePerformanceSession({ fpsAvg: 60, sampleSize: 2400, fpsLow1: 45, fpsLow01: 38 });
  assert.equal(supported.value.fpsLow1, 45);
  assert.equal(supported.value.fpsLow01, 38);
  assert.equal(validatePerformanceSession({ fpsAvg: 60, sampleSize: 2400, fpsLow1: 70 }).ok, false, "1% low above average rejected");
  assert.equal(validatePerformanceSession({ fpsAvg: 60, sampleSize: 2400, fpsLow01: 50, fpsLow1: 45 }).ok, false, "0.1% above 1% rejected");
  assert.equal(validatePerformanceSession({ fpsAvg: 2000, sampleSize: 10 }).ok, false);
  assert.equal(validatePerformanceSession({ fpsAvg: 60 }).ok, false, "sampleSize is required");
});

test("benchmark comparison reports deltas without claiming causation", () => {
  const comparison = compareSessions(
    { id: "before", fpsAvg: 58, sampleSize: 2400, kind: "benchmark" },
    { id: "after", fpsAvg: 63, sampleSize: 2400, kind: "benchmark" }
  );
  assert.equal(comparison.deltaFps, 5);
  assert.match(comparison.note, /correlation/);
  assert.throws(() => compareSessions({ fpsAvg: 10, sampleSize: 1 }, { fpsAvg: "x", sampleSize: 1 }), /after session invalid/);
});

test("benchmark history persists validated sessions only", () => {
  const storage = {
    data: {},
    getItem(key) { return this.data[key] ?? null; },
    setItem(key, value) { this.data[key] = value; }
  };
  const sessions = [{ id: "bench-1", fpsAvg: 58, sampleSize: 2400 }, { id: "bench-2", fpsAvg: 61, sampleSize: 2400 }];
  assert.equal(saveBenchmarkHistory(sessions, storage).saved, true);
  assert.equal(loadBenchmarkHistory(storage).length, 2);
  assert.equal(saveBenchmarkHistory([{ id: "bad", fpsAvg: 9999, sampleSize: 10 }], storage).saved, false);
});

test("network records keep general endpoints and game servers separate", () => {
  const general = validateNetworkRecord({ endpointKind: "general-endpoint", endpoint: "speedtest.example", rttMs: 42, jitterMs: 3, packetLossPercent: 0.1 });
  assert.equal(general.ok, true);
  assert.match(general.value.note, /NOT Brawlhalla server ping/);
  const fabricated = validateNetworkRecord({ endpointKind: "game-server", endpoint: "brawlhalla", rttMs: 30 });
  assert.equal(fabricated.ok, false, "game-server numbers must come from a real tool");
  const tool = validateNetworkRecord({ endpointKind: "game-server", endpoint: "brawlhalla", rttMs: 30, source: "tool" });
  assert.equal(tool.ok, true);
  assert.match(tool.value.note, /Forge did not produce this number/);
  assert.equal(validateNetworkRecord({ endpointKind: "galaxy", rttMs: 10 }).ok, false);
  assert.equal(validateNetworkRecord({ endpointKind: "general-endpoint", rttMs: 9999 }).ok, false);
});
