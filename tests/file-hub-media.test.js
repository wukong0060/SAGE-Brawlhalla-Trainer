// Binary media inspection (v13.1.0) — container-signature detection with the
// honesty boundary: at most 64 bytes read, extension checked against the
// signature, payload never parsed or executed.
import test from "node:test";
import assert from "node:assert/strict";
import { inspectBinaryFile, MEDIA_SNIFF_BYTES, FILE_INSPECT_SCHEMA } from "../src/file-hub.js";

const u8 = (...bytes) => new Uint8Array(bytes);
const ascii = (text) => new Uint8Array([...text].map((ch) => ch.charCodeAt(0)));

test("image signatures: png, jpeg, gif and webp containers are detected", () => {
  assert.equal(inspectBinaryFile({ filename: "clip.png", size: 1000, head: u8(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0) }).detected, "image/png");
  assert.equal(inspectBinaryFile({ filename: "clip.jpg", size: 1000, head: u8(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0) }).family, "image");
  const gif = inspectBinaryFile({ filename: "clip.gif", size: 1000, head: ascii("GIF89a\0\0\0\0") });
  assert.equal(gif.detected, "image/gif");
  assert.equal(gif.extensionMatch, true);
  const webp = inspectBinaryFile({ filename: "clip.webp", size: 1000, head: ascii("RIFF____WEBP") });
  assert.equal(webp.detected, "image/webp");
  assert.equal(webp.container, "webp");
});

test("video and audio containers: mp4 brands, EBML, mp3 (ID3 and bare frame), wav, ogg, flac", () => {
  const mp4 = inspectBinaryFile({ filename: "match.mp4", size: 9_000_000, head: ascii("____ftypisom____") });
  assert.equal(mp4.detected, "video/mp4");
  assert.equal(mp4.family, "video");
  assert.match(mp4.warnings.join(" "), /brand isom/);
  const m4a = inspectBinaryFile({ filename: "voice.m4a", size: 900_000, head: ascii("____ftypM4A ____") });
  assert.equal(m4a.detected, "audio/mp4");
  const webm = inspectBinaryFile({ filename: "capture.webm", size: 8_000_000, head: u8(0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0) });
  assert.equal(webm.detected, "video/webm");
  assert.ok(webm.warnings.some((w) => /Matroska/.test(w)));
  assert.equal(inspectBinaryFile({ filename: "talk.mp3", size: 500_000, head: ascii("ID3\x03\0\0\0\0\0") }).detected, "audio/mpeg");
  const bare = inspectBinaryFile({ filename: "talk.mp3", size: 500_000, head: u8(0xff, 0xe2, 0x11, 0x08, 0x00, 0x00, 0x00, 0x00) });
  assert.equal(bare.detected, "audio/mpeg");
  assert.ok(bare.warnings.some((w) => /frame sync/.test(w)));
  assert.equal(inspectBinaryFile({ filename: "b.ogp", size: 10, head: ascii("OggS____") }).detected, "audio/ogg");
  assert.equal(inspectBinaryFile({ filename: "a.flac", size: 10, head: ascii("fLaC____") }).container, "flac");
  const wav = inspectBinaryFile({ filename: "a.wav", size: 10, head: ascii("RIFF____WAVE") });
  assert.equal(wav.detected, "audio/wav");
  assert.equal(wav.extensionMatch, true);
});

test("documents and archives: pdf, zip, and OOXML-as-zip honesty", () => {
  assert.equal(inspectBinaryFile({ filename: "brief.pdf", size: 10, head: ascii("%PDF-1.7\n\0") }).family, "document");
  const zip = inspectBinaryFile({ filename: "pack.zip", size: 10, head: u8(0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0) });
  assert.equal(zip.detected, "application/zip");
  assert.equal(zip.family, "archive");
  const docx = inspectBinaryFile({ filename: "report.docx", size: 10, head: u8(0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0) });
  assert.equal(docx.extensionMatch, true);
  assert.ok(docx.warnings.some((w) => /not opened/.test(w)));
});

test("extension mismatches warn but never reject; missing extensions are stated", () => {
  const mismatch = inspectBinaryFile({ filename: "video.avi", size: 10, head: u8(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) });
  assert.equal(mismatch.ok, true);
  assert.equal(mismatch.extensionMatch, false);
  assert.ok(mismatch.warnings.some((w) => /filename says "\.avi"/.test(w)));
  const noExt = inspectBinaryFile({ filename: "just_a_file", size: 10, head: u8(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0) });
  assert.equal(noExt.extension, null);
  assert.ok(noExt.warnings.some((w) => /no extension/.test(w)));
});

test("unknown signatures are honest results, not throws", () => {
  const result = inspectBinaryFile({ filename: "mystery.bin", size: 10, head: u8(0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07) });
  assert.equal(result.ok, false);
  assert.equal(result.detected, null);
  assert.equal(result.signature, null);
  assert.match(result.boundaries, /first 64 bytes/);
});

test("fail-closed argument validation throws with specific reasons", () => {
  assert.throws(() => inspectBinaryFile({ filename: "  ", size: 10, head: u8(0, 0, 0, 0, 0, 0, 0, 0) }), /non-empty filename/);
  assert.throws(() => inspectBinaryFile({ filename: "a.png", size: 0, head: u8(0, 0, 0, 0, 0, 0, 0, 0) }), /positive finite/);
  assert.throws(() => inspectBinaryFile({ filename: "a.png", size: -4, head: u8(0, 0, 0, 0, 0, 0, 0, 0) }), /positive finite/);
  assert.throws(() => inspectBinaryFile({ filename: "a.png", size: Number.NaN, head: u8(0, 0, 0, 0, 0, 0, 0, 0) }), /positive finite/);
  assert.throws(() => inspectBinaryFile({ filename: "a.png", size: 10, head: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }), /Uint8Array/);
  assert.throws(() => inspectBinaryFile({ filename: "a.png", size: 10, head: u8(0x89, 0x50, 0x4e) }), /at least 8/);
});

test("sniff window is bounded and the schema constant is stable", () => {
  assert.equal(MEDIA_SNIFF_BYTES, 64);
  assert.equal(FILE_INSPECT_SCHEMA, "forge.file-inspect.v1");
  const big = new Uint8Array(200).fill(0xab);
  big[0] = 0x89; big[1] = 0x50; big[2] = 0x4e; big[3] = 0x47;
  big[4] = 0x0d; big[5] = 0x0a; big[6] = 0x1a; big[7] = 0x0a;
  const result = inspectBinaryFile({ filename: "big.png", size: 123456, head: big });
  assert.equal(result.ok, true);
  assert.equal(result.reportedSize, 123456);
  assert.equal(result.signature, "89 50 4e 47 0d 0a 1a 0a");
});
