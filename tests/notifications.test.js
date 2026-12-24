import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildNotices,
  dismissNotice,
  loadDismissedNotices,
  saveDismissedNotices,
  createDefaultNoticeFacts,
} from "../src/notifications.js";
import { CODEX_SEED, isRecordStale } from "../src/game-codex.js";

function staleCopy(record) {
  const copy = JSON.parse(JSON.stringify(record));
  copy.provenance = { ...copy.provenance, checkedOn: "2026-01-01", reviewDays: 30 };
  assert.equal(isRecordStale(copy, "2026-11-08"), true);
  return copy;
}

test("empty facts produce no notices (no fabrication)", () => {
  const notices = buildNotices(createDefaultNoticeFacts(), []);
  assert.equal(notices.length, 0);
});

test("review queue, stale codex and cycle progress each surface a notice", () => {
  const notices = buildNotices(
    {
      ...createDefaultNoticeFacts(),
      today: "2026-11-08",
      codexRecords: [staleCopy(CODEX_SEED[0])],
      knowledgeReviewQueueSize: 2,
      practiceCycle: { target: 3, sessions: [{}, {}] },
      academyRankGoal: { awaitingSnapshot: true },
    },
    [],
  );
  const ids = notices.map((notice) => notice.id);
  assert.ok(ids.includes("knowledge-review-queue"));
  assert.ok(ids.includes("codex-stale-records"));
  assert.ok(ids.includes("practice-cycle-progress"));
  assert.ok(ids.includes("academy-rank-snapshot"));
  const cycle = notices.find((notice) => notice.id === "practice-cycle-progress");
  assert.match(cycle.title, /2 of 3/);
  for (const notice of notices) {
    assert.ok(notice.action?.view, "every notice points somewhere actionable");
  }
});

test("idle practice notice fires only after three quiet days", () => {
  const facts = { ...createDefaultNoticeFacts(), today: "2026-11-08" };
  assert.equal(buildNotices({ ...facts, lastPracticeDate: "2026-11-07" }, []).length, 0);
  assert.equal(buildNotices({ ...facts, lastPracticeDate: "2026-11-06" }, []).length, 0);
  const idle = buildNotices({ ...facts, lastPracticeDate: "2026-11-05" }, []);
  assert.equal(idle.length, 1);
  assert.equal(idle[0].id, "practice-idle");
});

test("dismissed ids remove notices and persist with a cap", () => {
  const facts = { ...createDefaultNoticeFacts(), knowledgeReviewQueueSize: 3, academyRankGoal: { awaitingSnapshot: true } };
  const first = buildNotices(facts, []);
  assert.equal(first.length, 2);
  const dismissed = dismissNotice([], "knowledge-review-queue");
  const second = buildNotices(facts, dismissed);
  assert.equal(second.length, 1);
  assert.equal(second[0].id, "academy-rank-snapshot");

  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(saveDismissedNotices(Array.from({ length: 260 }, (_, i) => `n${i}`), storage), true);
  const loaded = loadDismissedNotices(storage);
  assert.equal(loaded.length, 200);
  assert.ok(loaded.every((id) => typeof id === "string"));

  store.set("forge.notifications.dismissed.v1", "{broken");
  assert.deepEqual(loadDismissedNotices(storage), []);
});

test("invalid codex records never crash the notice builder", () => {
  const notices = buildNotices({ ...createDefaultNoticeFacts(), codexRecords: [null, "junk", 42] }, []);
  assert.ok(Array.isArray(notices));
});
