import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapReplayTimeToCompanionVideo } from "../src/replay-video-sync.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const server = readFileSync(new URL("../server.mjs", import.meta.url), "utf8");
const tauri = readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8");

test("Replay Viewer exposes working data scrubber controls independently of companion footage", () => {
  for (const id of ["view-watch", "replay-viewer-state", "replay-viewer-prev", "replay-viewer-play", "replay-viewer-next", "replay-viewer-speed", "replay-viewer-scrubber", "replay-viewer-time", "replay-viewer-duration", "replay-viewer-snapshots", "watch-video-file", "match-video", "watch-offset", "watch-event-list", "watch-rewind", "watch-loop-stop"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Replay Viewer element: ${id}`);
  }
  assert.match(html, /A native \.replay file stores timestamps and input states, not rendered gameplay footage/i);
  assert.match(html, /accept="video\/mp4,video\/webm/);
  assert.match(html, /replay-viewer\.css/);
  assert.match(app, /buildReplayViewerSnapshot/);
  assert.match(app, /findAdjacentReplayMoment/);
  assert.match(app, /toggleReplayDataPlayback/);
  assert.match(app, /replayViewerScrubber\.addEventListener\("input"/);
  assert.match(app, /replayViewerPlayButton\.addEventListener\("click"/);
  assert.match(app, /buildReplayTimelineEvents/);
  assert.match(app, /startPreKoLoop/);
  assert.match(app, /watch: "Replay data player"/);
  assert.match(app, /syncCompanionVideoPlaybackAt/);
  assert.match(app, /mapped\.status === "before-video"/);
  assert.match(app, /state\.companionSyncEnabled = true/);
  assert.match(app, /state\.companionSyncEnabled = false/);
  assert.match(app, /replayViewerProgrammaticVideoPause/);
  assert.match(app, /document\.querySelector\("#watch-loop-stop"\)\.disabled = true/);
  assert.match(app, /previously loaded replay remains available/);
  assert.match(app, /The video was re-aligned to the selected replay time/);
  assert.doesNotMatch(app, /\.catch\(\(\) => \{\}\)/);
  assert.match(app, /The video was re-aligned to the selected replay time/);
  assert.doesNotMatch(app, /\.catch\(\(\) => \{\}\)/);
});

test("successful native replay import opens the data viewer after all replay panels render", () => {
  const start = app.indexOf("async function importReplayFile(file)");
  const end = app.indexOf('document.querySelector("#replay-file").addEventListener', start);
  assert.ok(start >= 0 && end > start, "native replay import function must exist");
  const importer = app.slice(start, end);
  const successPath = importer.split("} catch (error) {")[0];
  assert.match(successPath, /await readReplayBinaryFile\(file\)/);
  assert.match(successPath, /state\.currentReplay = replay/);
  assert.match(successPath, /renderReplaySummary\(result, replay, file\.size\)/);
  assert.match(successPath, /renderReplayViewer\(\)/);
  assert.match(successPath, /renderWatchLab\(\)/);
  assert.match(successPath, /navigate\("watch"\)/);
  assert.ok(successPath.indexOf("renderWatchLab()") < successPath.indexOf('navigate("watch")'));
  const failurePath = importer.split("} catch (error) {")[1] ?? "";
  assert.doesNotMatch(failurePath, /navigate\("watch"\)/, "failed import must not navigate away from its error message");
  assert.match(html, /Replay <em>cinema<\/em>/);
});

test("Coach Desk provides spoken advice and explicitly labels local evidence mode", () => {
  assert.match(html, /LOCAL EVIDENCE MODE/);
  assert.match(html, /coach-speak/);
  assert.match(html, /coach-voice-select/);
  assert.match(app, /speechSynthesis\.speak/);
  assert.match(app, /answerCoachQuestion/);
});

test("local video blob playback is permitted without enabling general external connections", () => {
  assert.match(server, /media-src 'self' blob:/);
  assert.match(server, /connect-src 'self'/);
  assert.match(tauri, /media-src 'self' blob:/);
  assert.match(tauri, /connect-src 'self'/);
});


test("Mechanics Lab uses a generic synthetic timing model and structured curriculum", () => {
  for (const id of ["view-library", "timing-startup", "timing-active", "timing-recovery", "timing-track", "timing-readout", "training-drill-grid", "training-drill-detail"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing Mechanics Lab element: ${id}`);
  }
  assert.match(html, /SYNTHETIC MODEL/);
  assert.match(html, /not live game data/i);
  assert.match(app, /calculateSyntheticTiming/);
  assert.match(app, /TRAINING_DRILLS/);
});

test("Progress dashboard persists training records locally and excludes replay/video contents", () => {
  for (const id of ["progress-graded", "progress-score", "progress-drills", "progress-latest", "progress-history", "progress-export", "progress-clear"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing progress element: ${id}`);
  }
  assert.match(app, /saveProgress/);
  assert.match(app, /addScenarioGrade/);
  assert.match(app, /completeTrainingDrill/);
  assert.match(html, /Replay and video files are not saved in this history/);
});


test("companion video offset maps replay time correctly, including recordings that start late", () => {
  assert.deepEqual(mapReplayTimeToCompanionVideo(0, 3.5, 120), { status: "before-video", currentTimeSeconds: null });
  assert.deepEqual(mapReplayTimeToCompanionVideo(3500, 3.5, 120), { status: "ready", currentTimeSeconds: 0 });
  assert.deepEqual(mapReplayTimeToCompanionVideo(4500, 3.5, 120), { status: "ready", currentTimeSeconds: 1 });
  assert.deepEqual(mapReplayTimeToCompanionVideo(125000, 3.5, 120), { status: "after-video", currentTimeSeconds: null });
  assert.equal(mapReplayTimeToCompanionVideo(-1, 0, 120).status, "invalid-replay-time");
  assert.equal(mapReplayTimeToCompanionVideo(1000, Number.NaN, 120).status, "invalid-offset");
});
