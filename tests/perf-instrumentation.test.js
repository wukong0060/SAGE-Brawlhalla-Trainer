// Runtime performance instrumentation (v9.1.0) — closes the "no runtime
// instrumentation" engineering-debt item. The recorder must fail closed
// without a monotonic clock, cap its ring buffers, honour declared
// thresholds and print the local-only note on every report.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPerfRecorder, PERF_REPORT_SCHEMA, perfRecorder } from "../src/perf-instrumentation.js";

test("the recorder measures spans and reports count/last/avg/max", () => {
  let tick = 0;
  const clock = () => { tick += 10; return tick; };
  const recorder = createPerfRecorder({ perfNow: clock, now: () => new Date("2026-11-13T00:00:00Z") });
  assert.equal(recorder.isEnabled(), true);
  recorder.start("view:render");
  const duration = recorder.stop("view:render");
  assert.equal(duration, 10);
  const report = recorder.getReport();
  assert.equal(report.schema, PERF_REPORT_SCHEMA);
  assert.equal(report.enabled, true);
  assert.equal(report.generatedAt, "2026-11-13T00:00:00.000Z");
  const measure = report.measures["view:render"];
  assert.equal(measure.count, 1);
  assert.equal(measure.lastMs, 10);
  assert.equal(measure.avgMs, 10);
  assert.equal(measure.maxMs, 10);
  assert.match(report.note, /never uploaded/);
});

test("without a monotonic clock the recorder fails closed to an explicit disabled state", () => {
  const recorder = createPerfRecorder({ perfNow: () => null });
  assert.equal(recorder.isEnabled(), false);
  assert.equal(recorder.start("view:render"), false);
  assert.equal(recorder.stop("view:render"), null);
  const report = recorder.getReport();
  assert.equal(report.enabled, false);
  assert.deepEqual(report.measures, {});
});

test("threshold breaches are only counted when a threshold was declared", () => {
  let tick = 0;
  const clock = () => { tick += 25; return tick; };
  const recorder = createPerfRecorder({ perfNow: clock, thresholds: { "boot:first-render": 20 } });
  recorder.start("boot:first-render");
  recorder.stop("boot:first-render");
  recorder.start("view:render");
  recorder.stop("view:render");
  const { measures } = recorder.getReport();
  assert.equal(measures["boot:first-render"].breaches, 1);
  assert.equal(measures["boot:first-render"].thresholdMs, 20);
  assert.equal(measures["view:render"].breaches, undefined, "no threshold declared — no breach claim");
  assert.equal(measures["view:render"].thresholdMs, undefined);
});

test("sample buffers are ring-capped and reset clears everything", () => {
  let tick = 0;
  const clock = () => { tick += 1; return tick; };
  const recorder = createPerfRecorder({ perfNow: clock, maxSamples: 3 });
  for (let i = 0; i < 5; i += 1) {
    recorder.start("view:render");
    recorder.stop("view:render");
  }
  const measure = recorder.getReport().measures["view:render"];
  assert.equal(measure.count, 3, "oldest samples drop");
  assert.equal(measure.lastMs, 1);
  recorder.reset();
  assert.deepEqual(recorder.getReport().measures, {});
});

test("measure() records even when the wrapped function throws", () => {
  const recorder = createPerfRecorder({ perfNow: () => 0 });
  assert.throws(() => recorder.measure("view:render", () => { throw new Error("boom"); }), /boom/);
  assert.equal(recorder.getReport().measures["view:render"].count, 1);
});

test("the shell singleton declares its budgets and validates", () => {
  assert.equal(perfRecorder.schema, PERF_REPORT_SCHEMA);
  assert.equal(typeof perfRecorder.isEnabled(), "boolean");
  const report = perfRecorder.getReport();
  assert.equal(report.schema, PERF_REPORT_SCHEMA);
  assert.match(report.note, /QA-005/);
});
