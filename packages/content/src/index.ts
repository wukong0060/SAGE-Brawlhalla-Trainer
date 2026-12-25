import type {
  ArtSource,
  BotTier,
  ContentBundle,
  Drill,
  FileCategory,
  FileSupport,
  FileTypeCategory,
  FileTypeRecord,
  GuideDirectoryEntry,
  GuideDirectoryLevel,
  GuideDirectorySource,
  GuideDirectoryTopic,
  GuideFragility,
  HelpGuide,
  LegendRecord,
  LibraryEntry,
  Provenance,
  WeaponRecord,
  FileSignatureSpec,
  SignatureFamily,
} from '@sage-forge/core';

import rawBotLadder from '../data/bot-ladder.json';
import rawDrills from '../data/drills.json';
import rawFileSignatures from '../data/file-signatures.json';
import rawFileTypes from '../data/file-types.json';
import rawGuideDirectory from '../data/guide-directory.json';
import rawGuides from '../data/guides.json';
import rawLegends from '../data/legends.json';
import rawLibrary from '../data/library.json';
import rawWeapons from '../data/weapons.json';

export const CONTENT_VERSION = '3.0.0-remake.18';

/** Attach the shared roster provenance object to each roster row. */
function withProvenance<T extends { id: string; name: string }>(rows: T[], provenance: Provenance): (T & { provenance: Provenance })[] {
  // A row may carry its own provenance (e.g. weapons the API does not confirm); the shared one is the fallback.
  return rows.map((row) => ({ provenance, ...row }));
}

const weaponRoster = withProvenance(rawWeapons.weapons, rawWeapons.rosterProvenance as Provenance);
const legendRoster = withProvenance(rawLegends.legends, rawLegends.rosterProvenance as Provenance);
const ladderProvenance = rawBotLadder.ladderProvenance as Provenance;

export const WEAPONS: readonly WeaponRecord[] = weaponRoster.map((w) => {
  const iconSource = (w as { iconSource?: ArtSource }).iconSource;
  return {
    id: w.id,
    name: w.name,
    provenance: w.provenance,
    ...(iconSource ? { iconSource } : {}),
  };
});

/** Weapon ids that ship a bundled official icon in apps/web/public/weapons. */
export const WEAPON_ICON_IDS: readonly string[] = WEAPONS.filter((w) => w.iconSource).map((w) => w.id);

export const LEGENDS: readonly LegendRecord[] = legendRoster.map((l) => ({
  id: l.id,
  name: l.name,
  brawlhallaId: l.brawlhallaId,
  weaponIds: [...l.weaponIds],
  stats: {
    strength: l.stats.strength,
    dexterity: l.stats.dexterity,
    defense: l.stats.defense,
    speed: l.stats.speed,
  },
  provenance: l.provenance,
}));

export const DRILLS: readonly Drill[] = rawDrills as unknown as Drill[];

export const BOT_TIERS: readonly BotTier[] = rawBotLadder.tiers.map((tier) => ({
  id: tier.id,
  name: tier.name,
  order: tier.order,
  summary: tier.summary,
  criteria: [...tier.criteria],
  passesRequired: tier.passesRequired,
  drillIds: [...tier.drillIds],
  provenance: ladderProvenance,
}));

export const LIBRARY: readonly LibraryEntry[] = rawLibrary as unknown as LibraryEntry[];

/** Long-form community guides shown in Help (training mode, replay review). */
export const GUIDES: readonly HelpGuide[] = rawGuides.guides as unknown as HelpGuide[];

export function getGuide(id: string): HelpGuide | undefined {
  return GUIDES.find((g) => g.id === id);
}

/* ------------------------------------------------------------------ */
/* Community guide directory (links only; research archive)            */
/* ------------------------------------------------------------------ */

export const GUIDE_DIRECTORY_POLICY: Provenance = rawGuideDirectory.policy as Provenance;

/** Public resources listed as reference links only — never lessons, never fetched on load. */
export const GUIDE_DIRECTORY: readonly GuideDirectoryEntry[] = (rawGuideDirectory.entries as unknown as GuideDirectoryEntry[]).map((e) => ({
  id: e.id,
  title: e.title,
  creator: e.creator,
  source: e.source,
  url: e.url,
  ...(e.steamId ? { steamId: e.steamId } : {}),
  level: e.level,
  topics: [...e.topics],
  patchFragility: e.patchFragility,
  lastChecked: e.lastChecked,
  note: e.note,
  provenance: GUIDE_DIRECTORY_POLICY,
}));

export function getGuideDirectoryEntry(id: string): GuideDirectoryEntry | undefined {
  return GUIDE_DIRECTORY.find((e) => e.id === id);
}

export const GUIDE_DIRECTORY_SOURCE_LABELS: Record<GuideDirectorySource, string> = {
  'official-wiki': 'Official wiki',
  'community-wiki': 'Community wiki',
  'official-site': 'Official site',
  'steam-guide': 'Steam guide',
  'forum-thread': 'Forum thread',
  'reddit-thread': 'Reddit thread',
  'youtube-video': 'Video',
  'youtube-playlist': 'Video playlist',
  article: 'Article',
  community: 'Community site',
  reference: 'Reference site',
  vod: 'VOD archive',
  tournament: 'Tournament page',
};

export const GUIDE_DIRECTORY_TOPICS: readonly { id: GuideDirectoryTopic; label: string }[] = [
  { id: 'fundamentals', label: 'Fundamentals & improvement' },
  { id: 'movement', label: 'Movement' },
  { id: 'neutral', label: 'Neutral & spacing' },
  { id: 'defence', label: 'Defence & reads' },
  { id: 'advantage', label: 'Advantage & edge-guarding' },
  { id: 'training-method', label: 'Training method' },
  { id: 'review', label: 'Review & pro study' },
  { id: 'settings', label: 'Settings & controls' },
  { id: 'terminology', label: 'Terminology' },
  { id: 'teams', label: '2v2 & team play' },
  { id: 'community', label: 'Communities & coaching' },
  { id: 'tournament', label: 'Tournaments & VODs' },
  { id: 'reference', label: 'Reference & patch notes' },
];

export const GUIDE_DIRECTORY_LEVEL_LABELS: Record<GuideDirectoryLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  'all-levels': 'All levels',
};

export const GUIDE_FRAGILITY_LABELS: Record<GuideFragility, string> = {
  low: 'Ages slowly',
  medium: 'Partly ages with patches',
  high: 'Patch-fragile',
};

export function guideDirectoryTopicLabel(id: GuideDirectoryTopic): string {
  return GUIDE_DIRECTORY_TOPICS.find((t) => t.id === id)?.label ?? id;
}

/* ------------------------------------------------------------------ */
/* File-type capability registry (authored policy; see core types)     */
/* ------------------------------------------------------------------ */

export const FILE_TYPE_POLICY: Provenance = rawFileTypes.policy as Provenance;

export const FILE_TYPE_CATEGORIES: readonly FileTypeCategory[] = rawFileTypes.categories.map((c) => ({
  id: c.id as FileCategory,
  label: c.label,
}));

export const FILE_TYPES: readonly FileTypeRecord[] = rawFileTypes.types.map((t) => ({
  ext: t.ext,
  label: t.label,
  category: t.category as FileCategory,
  support: t.support as FileSupport,
  note: t.note,
  provenance: FILE_TYPE_POLICY,
}));

export const FILE_SUPPORT_LABELS: Record<FileSupport, string> = {
  'import-export': 'Import & export',
  export: 'Export only',
  viewer: 'Plays in viewer',
  'filename-only': 'Name only',
  catalogued: 'Catalogued',
  blocked: 'Blocked',
};

/** Order used when listing support levels, most capable first. */
export const FILE_SUPPORTS: readonly FileSupport[] = ['import-export', 'export', 'viewer', 'filename-only', 'catalogued', 'blocked'];

/** Lower-case an extension and strip any leading dots: ".JSON" → "json". */
export function normaliseExt(ext: string): string {
  return ext.trim().toLowerCase().replace(/^\.+/, '');
}

export function getFileType(ext: string): FileTypeRecord | undefined {
  const wanted = normaliseExt(ext);
  return FILE_TYPES.find((t) => t.ext === wanted);
}

/** Registry entry for a file name or path; undefined when the extension is not listed. */
export function fileTypeForName(fileName: string): FileTypeRecord | undefined {
  const base = fileName.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return undefined;
  return getFileType(base.slice(dot + 1));
}

export function fileTypeCounts(): Record<FileSupport, number> {
  const counts: Record<FileSupport, number> = { 'import-export': 0, export: 0, viewer: 0, 'filename-only': 0, catalogued: 0, blocked: 0 };
  for (const t of FILE_TYPES) counts[t.support] += 1;
  return counts;
}

/** What the Replay viewer will do with a file the player picked. */
export type ViewerVerdict =
  | { ok: true; ext: string; type: FileTypeRecord }
  | { ok: false; reason: 'blocked' | 'replay' | 'not-playable' | 'unknown'; message: string };

/**
 * Decide whether the Replay viewer should try to open a file, and explain
 * plainly when it will not. The viewer plays ordinary video files on-device;
 * it never decodes game replays, never opens catalogued formats and never
 * touches a blocked one.
 */
export function viewerSupportForName(fileName: string): ViewerVerdict {
  const base = (fileName.split(/[\\/]/).pop() ?? '').trim();
  const dot = base.lastIndexOf('.');
  const ext = dot > 0 && dot < base.length - 1 ? normaliseExt(base.slice(dot + 1)) : '';
  const type = ext ? getFileType(ext) : undefined;
  if (!type) {
    return {
      ok: false,
      reason: 'unknown',
      message: ext
        ? `Forge does not recognise .${ext}, so the Replay viewer will not open it. It plays MP4 (H.264/AAC) and WebM, plus MOV or MKV when the built-in media player supports the codec.`
        : 'That file has no extension, so the Replay viewer cannot tell what it is. Pick an MP4 or WebM video.',
    };
  }
  if (type.support === 'viewer') return { ok: true, ext: type.ext, type };
  if (type.support === 'blocked') {
    return {
      ok: false,
      reason: 'blocked',
      message: `.${type.ext} is refused by design (${type.label}). Forge never opens executables, scripts, model pickles or key material — pick a video file instead.`,
    };
  }
  if (type.category === 'replay') {
    return {
      ok: false,
      reason: 'replay',
      message: `.${type.ext} is a name-only replay format: Forge does not decode game replays. Keep the file name in a replay note to find the match later, and to watch it here record or export the match as MP4 or WebM.`,
    };
  }
  if (type.category === 'video') {
    return {
      ok: false,
      reason: 'not-playable',
      message: `.${type.ext} (${type.label}) is catalogued only — the built-in media player cannot reliably open it. Convert the clip to MP4 or WebM, or keep its name in a replay note.`,
    };
  }
  return {
    ok: false,
    reason: 'not-playable',
    message: `.${type.ext} (${type.label}) is not a video. The Replay viewer only plays MP4, WebM, MOV and MKV video files.`,
  };
}

/**
 * True when the file name has an extension Forge refuses by design
 * (executables, scripts, model pickles, keys, encrypted blobs, packet captures).
 */
export function isBlockedFileName(fileName: string): boolean {
  return fileTypeForName(fileName)?.support === 'blocked';
}

/* ------------------------------------------------------------------ */
/* File-signature inspection table (ADR 0010; data module)             */
/* ------------------------------------------------------------------ */

export const SIGNATURE_POLICY: Provenance = rawFileSignatures.policy as Provenance;

export const SIGNATURE_FAMILIES: readonly { id: SignatureFamily; label: string }[] = rawFileSignatures.families.map((f) => ({
  id: f.id as SignatureFamily,
  label: f.label,
}));

/** Signature table the Lab inspector matches against; it never changes a file-type registry level. */
export const FILE_SIGNATURES: readonly FileSignatureSpec[] = rawFileSignatures.signatures as unknown as FileSignatureSpec[];

export const CONTENT_PATCH_SCOPE =
  'Authored training design (patch-independent). Legend roster, weapon pairs and base stats (strength/dexterity/defense/speed) taken from the Brawlhalla Developer API static legend list on 2026-12-24 (49 legends). Portraits are official artwork from cms.brawlhalla.com/legends, weapon icons are the official in-game glyphs from the Brawlhalla Wiki (Fandom), both retrieved 2026-12-24. Brawlhalla art © Blue Mammoth Games. The file-type registry is an authored capability policy: it states which formats this build reads, writes, plays in the Replay viewer and My Gameplay, or refuses. The Replay viewer and My Gameplay play ordinary local video files (MP4/WebM, plus MOV/MKV when the built-in media player supports the codec); My Gameplay validates the bytes first and saves only the base name and header facts of each clip; neither decodes .bhreplay or .replay files. Practice guides are community knowledge or authored method: the screen-and-controls guide documents the in-game menus as shown on the Brawlhalla Wiki on 2026-12-24 and tells the reader to check the current menu; the session-structure guide and the observation-procedure guide are Forge-authored and patch-independent. The community guide directory is community knowledge: reference links to public resources with a creator, level, topics, an estimated patch-fragility and the date the link was last checked (2026-12-24); Forge does not host, endorse or verify them and fetches nothing until a link is pressed.';

export function getContent(): ContentBundle {
  return {
    version: CONTENT_VERSION,
    patchScope: CONTENT_PATCH_SCOPE,
    drills: [...DRILLS],
    weapons: [...WEAPONS],
    legends: [...LEGENDS],
    botTiers: [...BOT_TIERS],
    library: [...LIBRARY],
    guides: [...GUIDES],
    guideDirectory: [...GUIDE_DIRECTORY],
  };
}

export function getDrill(id: string): Drill | undefined {
  return DRILLS.find((d) => d.id === id);
}

export function getLegend(id: string): LegendRecord | undefined {
  return LEGENDS.find((l) => l.id === id);
}

export function getWeapon(id: string): WeaponRecord | undefined {
  return WEAPONS.find((w) => w.id === id);
}

/** Resolve the numeric legend id reported by the Brawlhalla API (e.g. 35 → Mordex). */
export function getLegendByBrawlhallaId(brawlhallaId: number): LegendRecord | undefined {
  return LEGENDS.find((l) => l.brawlhallaId === brawlhallaId);
}

/** "Diana · Bow / Blasters" — the legend's name and its two in-game weapons. */
export function legendWeaponLine(legend: LegendRecord): string {
  return `${legend.name} · ${legend.weaponIds.map((id) => getWeapon(id)?.name ?? id).join(' / ')}`;
}

export function getLibraryEntry(id: string): LibraryEntry | undefined {
  return LIBRARY.find((e) => e.id === id);
}

/** Drill id → suggested minutes, for progress summaries. */
export function minutesByDrill(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const drill of DRILLS) out[drill.id] = drill.minutes;
  return out;
}

/** Human label for a status badge. */
export function statusLabel(status: Provenance['status']): string {
  switch (status) {
    case 'authored':
      return 'Forge-authored';
    case 'community':
      return 'Community knowledge';
    case 'verified':
      return 'Verified';
    case 'deprecated':
      return 'Deprecated';
  }
}

/* ------------------------------------------------------------------ */
/* Library search across articles, guides and file types (R53)          */
/* ------------------------------------------------------------------ */

export type ContentSearchKind = 'guide' | 'library' | 'file-type' | 'directory';

export interface ContentSearchResult {
  kind: ContentSearchKind;
  /** Guide id, library entry id, file-type extension or directory entry id. */
  id: string;
  title: string;
  /** One-line context (source, category or support level). */
  subtitle: string;
  /** The matching snippet: a section heading or the matching text. */
  detail: string;
  /** Anchor inside Help for a guide section match, when one matched. */
  sectionId?: string;
}

function guideBlockText(guide: HelpGuide): string {
  const parts: string[] = [guide.title, guide.summary];
  for (const section of guide.sections) {
    parts.push(section.heading, section.lead ?? '');
    for (const block of section.blocks) {
      if (block.kind === 'paragraph' || block.kind === 'callout') parts.push(block.text, block.kind === 'callout' ? block.title : '');
      else if (block.kind === 'table') parts.push(block.columns.join(' '), ...block.rows.map((r) => r.join(' ')));
      else parts.push(...block.items);
    }
  }
  return parts.join('\n').toLowerCase();
}

function sectionText(section: HelpGuide['sections'][number]): string {
  const parts: string[] = [section.heading, section.lead ?? ''];
  for (const block of section.blocks) {
    if (block.kind === 'paragraph' || block.kind === 'callout') parts.push(block.text, block.kind === 'callout' ? block.title : '');
    else if (block.kind === 'table') parts.push(block.columns.join(' '), ...block.rows.map((r) => r.join(' ')));
    else parts.push(...block.items);
  }
  return parts.join(' ').toLowerCase();
}

/**
 * Search Help guides, Library articles and file types (R53). Every word of the
 * query must match somewhere on the item (case-insensitive). Pure local data;
 * nothing is fetched and no saved state is read.
 */
export function searchContent(query: string, limit = 30): ContentSearchResult[] {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w !== '');
  if (words.length === 0) return [];
  const out: ContentSearchResult[] = [];
  const matches = (haystack: string) => words.every((w) => haystack.includes(w));

  for (const guide of GUIDES) {
    if (!matches(guideBlockText(guide))) continue;
    const matchedSection = guide.sections.find((s) => matches(sectionText(s)));
    out.push({
      kind: 'guide',
      id: guide.id,
      title: guide.title,
      subtitle: `Guide · ${guide.minutes} min read · ${statusLabel(guide.provenance.status)}`,
      detail: matchedSection ? `Section: ${matchedSection.heading}` : guide.summary,
      ...(matchedSection ? { sectionId: matchedSection.id } : {}),
    });
  }
  for (const entry of LIBRARY) {
    const haystack = [entry.title, entry.question, entry.whatWeKnow, entry.whatIsUnverified, entry.category].join('\n').toLowerCase();
    if (!matches(haystack)) continue;
    out.push({
      kind: 'library',
      id: entry.id,
      title: entry.title,
      subtitle: `Library · ${entry.category} · ${statusLabel(entry.provenance.status)}`,
      detail: entry.question,
    });
  }
  for (const type of FILE_TYPES) {
    const haystack = [type.ext, type.label, type.note, type.category, type.support].join('\n').toLowerCase();
    if (!matches(haystack)) continue;
    out.push({
      kind: 'file-type',
      id: type.ext,
      title: `.${type.ext} — ${type.label}`,
      subtitle: `File type · ${FILE_SUPPORT_LABELS[type.support]}`,
      detail: type.note,
    });
  }
  for (const entry of GUIDE_DIRECTORY) {
    const haystack = [
      entry.title,
      entry.creator,
      entry.note,
      GUIDE_DIRECTORY_SOURCE_LABELS[entry.source],
      GUIDE_DIRECTORY_LEVEL_LABELS[entry.level],
      ...entry.topics.map(guideDirectoryTopicLabel),
    ]
      .join('\n')
      .toLowerCase();
    if (!matches(haystack)) continue;
    out.push({
      kind: 'directory',
      id: entry.id,
      title: entry.title,
      subtitle: `Guide directory · ${GUIDE_DIRECTORY_SOURCE_LABELS[entry.source]} · ${GUIDE_DIRECTORY_LEVEL_LABELS[entry.level]}`,
      detail: `${entry.note} — link last checked ${entry.lastChecked}.`,
    });
  }
  return out.slice(0, Math.max(0, limit));
}
