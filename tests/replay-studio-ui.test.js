import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("v6.0.0 Replay Studio upgrade is registered in the shell version", () => {
  assert.equal(pkg.version, "17.0.0");
  assert.match(html, /SAGE FORGE — Brawlhalla Player Development Platform · 17.0.0/);
});

test("Replay data player exposes a recorded input lane stage", () => {
  for (const id of ["replay-stage-canvas", "replay-stage-status"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Replay Studio stage element: ${id}`);
  }
  assert.match(html, /role="img"/);
  assert.match(html, /Lanes show recorded inputs — never positions, hitboxes or footage/i);
  assert.match(app, /function drawReplayStageCanvas/);
  assert.match(app, /buildReplayStageModel\(replay, state\.replayViewerTimeMs\)/);
  assert.match(app, /drawReplayStage\(context, model,/);
  assert.match(app, /import \{\s*\n\s*buildReplayStageModel, drawReplayStage/);
  // The stage hook runs in both the loaded and the empty viewer branches.
  assert.match(app, /drawReplayStageCanvas\(replay\);/);
  assert.match(app, /drawReplayStageCanvas\(null\);/);
});

test("annotation layer stores user-authored notes against the replay identity", () => {
  for (const id of ["replay-annotation-panel", "replay-annotation-form", "replay-annotation-tag", "replay-annotation-note", "replay-annotation-playhead", "replay-annotation-list", "replay-annotation-count", "replay-annotation-status", "replay-annotation-export", "replay-annotation-import-open", "replay-annotation-import"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing annotation element: ${id}`);
  }
  assert.match(html, /never a fact extracted from the replay file/i);
  assert.match(app, /createReplayAnnotation\(\{/);
  assert.match(app, /addReplayAnnotation\(state\.replayAnnotationStore, annotation\)/);
  assert.match(app, /saveReplayAnnotations\(state\.replayAnnotationStore, browserStorage\)/);
  assert.match(app, /function renderReplayAnnotations/);
  assert.match(app, /getReplayIdentity\(state\.currentReplay\)/);
  assert.match(app, /createReplayAnnotationPack\(state\.replayAnnotationStore\)/);
  assert.match(app, /mergeReplayAnnotationImport\(state\.replayAnnotationStore, parsed\.annotations\)/);
});

test("clip book saves bounded review bookmarks on the replay clock", () => {
  for (const id of ["replay-clip-panel", "replay-clip-form", "replay-clip-label", "replay-clip-playhead", "replay-clip-list", "replay-clip-count", "replay-clip-status", "replay-clip-export", "replay-clip-import-open", "replay-clip-import"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing clip element: ${id}`);
  }
  assert.match(html, /not trimmed media files/i);
  assert.match(app, /createReplayClip\(\{/);
  assert.match(app, /addReplayClip\(state\.replayClipStore, clip\)/);
  assert.match(app, /function renderReplayClips/);
  assert.match(app, /createReplayClipPack\(state\.replayClipStore\)/);
});

test("import diagnostics describe the import without grading anyone", () => {
  for (const id of ["replay-diagnostics-panel", "replay-diagnostics-content", "replay-diagnostics-state"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing diagnostics element: ${id}`);
  }
  assert.match(html, /Diagnostics describe the import, never the players/i);
  assert.match(app, /function renderReplayDiagnosticsPanel/);
  assert.match(app, /buildCurrentReplayDiagnostics\(file\.size\)/);
  assert.match(app, /attachChecksumIdentity\(diagnostics, replay\.integrity\?\.checksumStored\)/);
});

test("replay library keeps local import metadata without storing file contents", () => {
  for (const id of ["replay-library-panel", "replay-library-list", "replay-library-count", "replay-library-status", "replay-library-export", "replay-library-clear"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing library element: ${id}`);
  }
  assert.match(html, /Replay and video files themselves are never stored/i);
  assert.match(app, /recordReplayImport\(state\.replayLibrary, state\.currentReplayDiagnostics\)/);
  assert.match(app, /saveReplayLibrary\(state\.replayLibrary, browserStorage\)/);
  assert.match(app, /function renderReplayLibrary/);
});

test("review report combines evidence and user observations behind explicit boundaries", () => {
  for (const id of ["replay-report-panel", "replay-report-note", "replay-report-build", "replay-report-copy", "replay-report-download", "replay-report-output", "replay-report-status"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing report element: ${id}`);
  }
  assert.match(html, /labels recorded evidence and personal observations separately/i);
  assert.match(app, /buildReplayReviewReport\(\{/);
  assert.match(app, /renderReplayReviewReportText\(report\)/);
  assert.match(app, /downloadTextFile\("forge-replay-review-report\.txt", lastReplayReportText\)/);
  assert.match(app, /function downloadTextFile/);
});

test("successful replay imports refresh every Replay Studio surface", () => {
  const start = app.indexOf("async function importReplayFile(file)");
  const end = app.indexOf('document.querySelector("#replay-file").addEventListener', start);
  const importer = app.slice(start, end);
  const successPath = importer.split("} catch (error) {")[0];
  for (const call of ["renderReplayViewer()", "renderReplayDiagnosticsPanel()", "renderWatchLab()", "renderReplayStudioPanels()", 'navigate("watch")']) {
    assert.match(successPath, new RegExp(call.replace(/[()]/g, "\\$&")));
  }
  assert.ok(successPath.indexOf("renderReplayViewer()") < successPath.indexOf('navigate("watch")'));
  assert.match(app, /function renderReplayStudioPanels/);
  assert.match(app, /renderReplayDiagnosticsPanel\(\);\nrenderReplayLibrary\(\);\nrenderReplayStudioPanels\(\);/);
});
