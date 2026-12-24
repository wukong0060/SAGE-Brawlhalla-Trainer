// Universal File Hub v1 (v11.0.0) — content-first detection, RFC4180 CSV,
// SRT/VTT subtitles with bookmark drafts, Markdown structure, metadata-only
// import records.
import test from "node:test";
import assert from "node:assert/strict";
import {
  detectFileKind, parseCsv, parseSubtitles, cuesToBookmarkDrafts,
  parseMarkdownDocument, recordImport, saveImports, loadImports, importFile,
  FILE_HUB_SCHEMA, FILE_HUB_BOUNDARIES, MAX_CSV_ROWS, MAX_CUES, MAX_IMPORT_BYTES, MAX_BOOKMARKS_PER_VOD
} from "../src/file-hub.js";

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
};

const CSV = `weapon,note,patch\nsword,"works at ledge, ""safely""",11.00\nscythe,read pressure,11.00\n`;

test("kind detection is content-first; extensions are never trusted alone", () => {
  assert.equal(detectFileKind("mystery.bin", "WEBVTT\n\n00:01.000 --> 00:02.000\nHello"), "vtt");
  assert.equal(detectFileKind("mystery.bin", "1\n00:00:01,000 --> 00:00:02,000\nHello"), "srt");
  assert.equal(detectFileKind("mystery.bin", CSV), "csv");
  assert.equal(detectFileKind("mystery.bin", "# Title\n\nBody text here"), "markdown");
  assert.equal(detectFileKind("mystery.bin", '{"schema":"x"}'), "json");
  assert.equal(detectFileKind("notes.md", "plain text without structure"), "markdown", "a .md name breaks a tie — it never creates a kind");
  assert.equal(detectFileKind("notes.bin", "plain text without structure"), "text");
  assert.match(FILE_HUB_BOUNDARIES.extensions, /never trusted/);
});

test("parseCsv handles RFC4180 quoting and reports ragged rows", () => {
  const parsed = parseCsv(CSV);
  assert.deepEqual(parsed.headers, ["weapon", "note", "patch"]);
  assert.equal(parsed.rowCount, 2);
  assert.equal(parsed.rows[0].note, 'works at ledge, "safely"');
  assert.equal(parsed.rows[1].weapon, "scythe");
  const ragged = parseCsv("a,b\n1,2,3\n4,5");
  assert.ok(ragged.warnings.some((warning) => /row 2/.test(warning)));
  assert.equal(ragged.rows[0].a, "1", "extra cells keep their position; missing cells stay empty");
  assert.equal(ragged.rows[1].b, "5");
  assert.throws(() => parseCsv("a,,b\n1,2,3"), /empty column name/);
  assert.throws(() => parseCsv('"unterminated,2'), /unterminated quoted field/);
  assert.throws(() => parseCsv(""), /no rows/);
  const manyRows = parseCsv(`h\n${Array.from({ length: MAX_CSV_ROWS + 5 }, (_, i) => `r${i}`).join("\n")}`);
  assert.equal(manyRows.truncated, true);
  assert.equal(manyRows.rowCount, MAX_CSV_ROWS);
  assert.ok(manyRows.warnings.some((warning) => /row cap/.test(warning)));
  assert.throws(() => parseCsv("x".repeat(MAX_IMPORT_BYTES + 10)), /import limit/);
});

test("parseSubtitles reads SRT and WebVTT with validation", () => {
  const srt = parseSubtitles("1\n00:00:01,000 --> 00:00:02,500\nFirst cue line\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond <i>cue</i>\n");
  assert.equal(srt.format, "srt");
  assert.equal(srt.cueCount, 2);
  assert.equal(srt.cues[0].startMs, 1000);
  assert.equal(srt.cues[0].endMs, 2500);
  assert.equal(srt.cues[1].text, "Second cue", "markup stripped, text stays opaque");
  const vtt = parseSubtitles("WEBVTT\n\n00:01.000 --> 00:02.000\nHello there\n\n00:03.500 --> 00:04.000\nSecond");
  assert.equal(vtt.format, "vtt");
  assert.equal(vtt.cues[1].startMs, 3500);
  const messy = parseSubtitles("WEBVTT\n\n00:05.000 --> 00:04.000\nbackwards\n\n00:06.000 --> 00:07.000\n\n\n00:08.000 --> 00:09.000\nok");
  assert.ok(messy.warnings.some((warning) => /end is not after start/.test(warning)), "backwards cue skipped with a warning");
  assert.ok(messy.warnings.some((warning) => /empty text/.test(warning)), "empty cue skipped with a warning");
  assert.equal(messy.cueCount, 1);
  assert.throws(() => parseSubtitles("no timing lines at all"), /no SRT or WebVTT cue timing/);
  assert.throws(() => parseSubtitles("WEBVTT\n\nonly broken stuff -->"), /no valid cues parsed/);
});

test("subtitle drafts bridge to VOD bookmarks and respect the entry cap", () => {
  const srt = parseSubtitles("1\n00:00:01,000 --> 00:00:02,000\nOne\n\n2\n00:00:01,500 --> 00:00:03,000\nOne and a half (same second, deduped)\n\n3\n00:00:05,000 --> 00:00:06,000\nTwo");
  const drafts = cuesToBookmarkDrafts(srt, { category: "habit" });
  assert.equal(drafts.drafts.length, 2, "same-second cues collapse to one draft");
  assert.equal(drafts.drafts[0].seconds, 1);
  assert.equal(drafts.drafts[0].category, "habit");
  assert.equal(drafts.drafts[0].source, "subtitle-import");
  assert.match(drafts.note, /Drafts only/);
  const flood = { cues: Array.from({ length: MAX_BOOKMARKS_PER_VOD + 30 }, (_, i) => ({ startMs: i * 1000, endMs: i * 1000 + 500, text: `c${i}` })), cueCount: MAX_BOOKMARKS_PER_VOD + 30 };
  const capped = cuesToBookmarkDrafts(flood);
  assert.equal(capped.drafts.length, MAX_BOOKMARKS_PER_VOD);
  assert.match(capped.note, /beyond the cap/);
  assert.throws(() => cuesToBookmarkDrafts({ cues: "no" }), /parseSubtitles result/);
});

test("parseMarkdownDocument extracts structure without interpretation", () => {
  const doc = parseMarkdownDocument("# My study notes\n\nSome body words here.\n## Section one\n\nMore words.\n```\n# not a heading inside a fence\n```", { filename: "study-notes.md" });
  assert.equal(doc.title, "My study notes");
  assert.equal(doc.headings.length, 2, "fenced lines are not headings");
  assert.ok(doc.headings[1].text === "Section one" && doc.headings[1].level === 2);
  assert.ok(doc.wordCount > 8);
  assert.equal(doc.readingMinutes >= 1, true);
  assert.match(doc.note, /yours, not Forge's/);
  assert.match(FILE_HUB_BOUNDARIES.execution, /executes content/i);
  const untitled = parseMarkdownDocument("plain text", { filename: "scratch.txt" });
  assert.equal(untitled.title, "scratch");
});

test("import records store metadata + bounded preview, never whole bytes", () => {
  const { record } = importFile({ filename: "notes.csv", text: CSV });
  assert.equal(record.schema, FILE_HUB_SCHEMA);
  assert.equal(record.kind, "csv");
  assert.ok(record.sha256.length === 64);
  assert.equal(record.summary.rows, 2);
  assert.ok(record.preview.length <= 600);
  assert.throws(() => importFile({ filename: "big.csv", text: "x".repeat(MAX_IMPORT_BYTES + 10) }), /import limit/);
  assert.throws(() => recordImport({ filename: "x.csv", kind: "exe", text: "hi" }), /import kind must be one of/);
  assert.throws(() => importFile({ filename: "x.json", text: "{broken json" }), /declared JSON does not parse/);
});

test("the import store round-trips and caps at 50 records", () => {
  const storage = fakeStorage();
  const { record } = importFile({ filename: "notes.csv", text: CSV });
  saveImports([record], storage);
  const loaded = loadImports(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, record.id);
  assert.deepEqual(loadImports({ getItem: () => "[" }), []);
  const many = Array.from({ length: 60 }, () => record);
  const saved = saveImports(many, storage);
  assert.equal(saved.records.length, 50);
});
