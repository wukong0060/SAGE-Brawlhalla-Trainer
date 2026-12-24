// SAGE FORGE — Embedded VOD Study Hub engine (R4).
//
// Privacy + security rules (MASTER_SPEC, RESEARCH_SOURCES.md):
//   - Only privacy-enhanced youtube-nocookie.com embeds; never the
//     tracking player. URL validation is strict both here and in the
//     React layer; zero scraping, zero media downloads, credentials-free.
//   - Offline: saved timestamps, notes and drill links keep working;
//     iframes only render online (the UI checks the AI/network status).
//   - AI study synthesis is labelled `User-Sourced Video Notes · Model
//     Summary` and is produced by the deterministic rules offline.
//
// Timestamps: MM:SS or HH:MM:SS; bookmarks carry structured categories;
// A-B loops clamp to sane ranges. All client-side, no network needed.

export const VOD_STORE_FORMAT = "forge.vod-study.v1";
export const VOD_STORAGE_KEY = "forge.vod-library.v1";
export const MAX_VOD_ENTRIES = 200;
export const MAX_BOOKMARKS_PER_VOD = 60;

export const BOOKMARK_CATEGORIES = Object.freeze([
  "Combo Execution", "Neutral Spacing", "Edgeguard", "Dodge Read",
  "Stage Control", "Adaptation", "Stock Closeout", "Recovery",
]);

const YT_HOSTS = new Set(["www.youtube.com", "youtube.com", "youtu.be", "www.youtu.be", "m.youtube.com", "music.youtube.com"]);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseYouTubeUrl(rawUrl) {
  const text = String(rawUrl ?? "").trim();
  if (!text || text.length > 600) return { ok: false, error: "Paste a YouTube URL." };
  let url;
  try {
    url = new URL(text.startsWith("http") ? text : `https://${text}`);
  } catch {
    return { ok: false, error: "That is not a valid URL." };
  }
  if (url.protocol !== "https:") return { ok: false, error: "Only https:// URLs are accepted." };
  if (!YT_HOSTS.has(url.hostname)) return { ok: false, error: "Only YouTube URLs are accepted (youtube.com or youtu.be)." };
  let videoId = null;
  if (url.hostname.endsWith("youtu.be")) {
    videoId = url.pathname.slice(1).split("/")[0];
  } else {
    const queryId = url.searchParams.get("v");
    const pathMatch = url.pathname.match(/\/(shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
    videoId = queryId || (pathMatch ? pathMatch[2] : null);
  }
  if (!videoId || !VIDEO_ID.test(videoId)) return { ok: false, error: "Could not read an 11-character YouTube video id from that URL." };
  const startParam = Number(url.searchParams.get("t")?.replace(/[^\d]/g, "") ?? 0) || 0;
  return {
    ok: true,
    videoId,
    startSeconds: Math.min(Math.max(startParam, 0), 14 * 3600),
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  };
}

export function parseTimestamp(text) {
  const match = String(text ?? "").trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})$/);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (minutes > 59 || seconds > 59) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatTimestamp(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function validateBookmark(bookmark) {
  if (!bookmark || typeof bookmark !== "object") return { ok: false, errors: ["bookmark must be an object"] };
  const errors = [];
  const seconds = Math.floor(Number(bookmark.seconds));
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 14 * 3600) errors.push("bookmark.seconds must be 0-50400");
  if (!BOOKMARK_CATEGORIES.includes(bookmark.category)) errors.push(`bookmark.category must be one of: ${BOOKMARK_CATEGORIES.join(", ")}`);
  const note = String(bookmark.note ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 400);
  return errors.length ? { ok: false, errors } : { ok: true, value: { seconds, category: bookmark.category, note } };
}

export function validateLoop(loop) {
  if (!loop || typeof loop !== "object") return { ok: false, error: "loop must be an object" };
  const a = Math.floor(Number(loop.startSeconds));
  const b = Math.floor(Number(loop.endSeconds));
  if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) return { ok: false, error: "loop times must be non-negative" };
  if (b <= a) return { ok: false, error: "loop end must come after its start" };
  if (b - a > 120) return { ok: false, error: "keep A-B loops under two minutes" };
  return { ok: true, value: { startSeconds: a, endSeconds: b } };
}

/* ---------------------------------------------------------------
   Library store: user-added VODs + curated entries. The curated
   list ships with the OFFICIAL Brawlhalla channel only (a stable,
   verifiable URL) — everything else is user-sourced, dated records.
   --------------------------------------------------------------- */

export const CURATED_LIBRARY = Object.freeze([
  {
    id: "curated-brawlhalla-official",
    title: "Brawlhalla official channel (patch trailers, dev content)",
    channel: "Brawlhalla (official)",
    videoId: null, // channel-level entry: the UI links out; no embed guesswork
    channelUrl: "https://www.youtube.com/@Brawlhalla",
    tags: ["official", "patch-notes", "trailers"],
    provenance: "Tier 1 — official channel; content watched off-platform",
    checkedDate: "2026-11-13",
  },
]);

export function createVodEntry({ title, url, tags = [], notes = "" }) {
  const parsed = parseYouTubeUrl(url);
  if (!parsed.ok) throw new Error(parsed.error);
  return {
    schema: VOD_STORE_FORMAT,
    id: `vod-${parsed.videoId}`,
    title: String(title ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 160) || "Untitled VOD",
    videoId: parsed.videoId,
    embedUrl: parsed.embedUrl,
    tags: tags.map((tag) => String(tag).slice(0, 40)).slice(0, 8),
    notes: String(notes ?? "").slice(0, 2000),
    bookmarks: [],
    loop: null,
    addedAt: new Date().toISOString(),
    provenance: "User-sourced · credential-free link · zero scraping",
  };
}

export function loadVodLibrary(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(VOD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_VOD_ENTRIES) : [];
  } catch {
    return [];
  }
}

export function saveVodLibrary(entries, storage = globalThis.localStorage) {
  try {
    storage?.setItem(VOD_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_VOD_ENTRIES)));
    return true;
  } catch {
    return false;
  }
}

export function addBookmark(entry, bookmark) {
  const result = validateBookmark(bookmark);
  if (!result.ok) throw new Error(result.errors.join("; "));
  const next = { ...entry, bookmarks: [...(entry.bookmarks ?? []), result.value].sort((a, b) => a.seconds - b.seconds) };
  if (next.bookmarks.length > MAX_BOOKMARKS_PER_VOD) next.bookmarks.length = MAX_BOOKMARKS_PER_VOD;
  return next;
}

export function setLoop(entry, loop) {
  const result = validateLoop(loop);
  if (!result.ok) throw new Error(result.error);
  return { ...entry, loop: result.value };
}

/* ---------------------------------------------------------------
   Deterministic study synthesis (offline): convert timestamped
   notes into a Training Lab drill checklist / Weapon Lab preset.
   Label: `User-Sourced Video Notes · Model Summary`.
   --------------------------------------------------------------- */

export function synthesizeDrillChecklist(entry) {
  const bookmarks = entry?.bookmarks ?? [];
  const byCategory = new Map();
  for (const bookmark of bookmarks) {
    byCategory.set(bookmark.category, (byCategory.get(bookmark.category) ?? 0) + 1);
  }
  const steps = [];
  for (const [category, count] of [...byCategory.entries()].sort((a, b) => b[1] - a[1])) {
    const stamp = bookmarks.find((bookmark) => bookmark.category === category);
    if (category === "Combo Execution") {
      steps.push({ kind: "weapon-lab", title: `Drill the combo from [${formatTimestamp(stamp.seconds)}] (${category})`, refId: "timing-tight-string", seconds: 240, targetReps: 10 });
    } else if (category === "Neutral Spacing" || category === "Stage Control") {
      steps.push({ kind: "simulator-challenge", title: `Movement route from [${formatTimestamp(stamp.seconds)}] (${category})`, refId: "dash-jump-landing", seconds: 240, targetReps: 3 });
    } else if (category === "Dodge Read") {
      steps.push({ kind: "weapon-lab", title: `Dodge-read timing from [${formatTimestamp(stamp.seconds)}]`, refId: "timing-dodge-pause", seconds: 240, targetReps: 10 });
    } else {
      steps.push({ kind: "training-checklist", title: `Reproduce in Training Mode: ${category} [${formatTimestamp(stamp.seconds)}]`, seconds: 180, detail: stamp.note || "Watch the cited section, then reproduce it in the native Training Mode." });
    }
  }
  if (!steps.length) {
    steps.push({ kind: "training-checklist", title: "Add timestamped bookmarks first — the synthesis works from your notes", seconds: 60 });
  }
  return {
    schema: "forge.vod-drill-checklist.v1",
    source: entry?.id ?? "unknown",
    label: "User-Sourced Video Notes · Model Summary",
    generatedOffline: true,
    steps: steps.slice(0, 8),
    note: "Built deterministically from your bookmarks. When GLM-5.3-Flash is online it may annotate, never gate.",
  };
}
