# Research archive

Research gathered on 24 Dec 2026 and written up as chat reports; it lands here
for the first time with this archive. **It is reference material, not bundled
content and not verified Forge facts.** The rules for turning any of it into
content are in the [content policy](../content-policy.md) and the
[plans archive README](../plans/README.md).

## Evidence labels used in these notes

| Label | Meaning |
| --- | --- |
| `[OFFICIAL]` | Stated by Brawlhalla / Blue Mammoth Games (official notes, official site, official X post). |
| `[OFFICIAL-REFERENCE via wiki.gg]` | Menu or option facts as documented on the official Brawlhalla Wiki (wiki.gg). |
| `[SECONDARY quoting Blue Mammoth]` | A third-party page quoting an official statement. |
| `[COMMUNITY]` / `[COMMUNITY snippet]` | Community guides, Reddit posts, videos. "snippet" = read only through a search-result excerpt. |
| `[INFERENCE]` | The author's reading of the evidence — never a fact. |
| `[SOURCED]` / `[DESIGN]` / `[UNVERIFIED]` | The Wukong manual's own honesty tags. |

## Caveats that apply throughout

- Reddit blocked automated fetching (403 on old.reddit and the `.json`
  endpoint); every Reddit point is **snippet-level** unless said otherwise, and
  post bodies could not be read.
- There is **no prosettings-style Brawlhalla database** and no public dataset of
  what pros bind. Pro inputs are community posts, pro answers and video titles.
- There is **no post-11.02 pro-consensus tier list**, no pick-rate/win-rate
  dataset and no post-11.02 LAN data in the open web as of 24 Dec 2026; the
  credible pro lists predate the patch.
- Community guides (Steam, YouTube, TikTok, SEO blogs) are opinion and
  patch-fragile. Numeric combo, damage or frame claims from them are not
  facts and are not copied here.
- Numeric values from official patch notes and from the Wukong manual were
  quoted for reading in the original chat report only. This archive keeps the
  **qualitative direction** and links to the source; it does not restate the
  numbers.
- Links were checked when the research ran (24 Dec 2026). A few entries carry
  their own flag (stale, removed, unverified) from that time.
- No scraping or fetching tooling was added; nothing here triggers a network
  request from the app.

## Documents

| Document | What it holds |
| --- | --- |
| [guides-catalogue.md](guides-catalogue.md) | Multi-wave sweep of Brawlhalla learning resources: hubs, Steam guides (with IDs and authors), videos, threads, tools, coaching services, VODs; the Steam hub sweep; refused cheat guides; what a guide catalogue would store. |
| [pro-settings-and-controls.md](pro-settings-and-controls.md) | Pro settings and controls survey: camera and visibility options, default controller/keyboard presets, gameplay toggles, named layouts, display and launch options, network hygiene, a defensible starting setup. |
| [patch-11-02-meta.md](patch-11-02-meta.md) | Patch 11.02 (2026-12-08): what changed in direction, non-balance changes, the 14/15 Dec hotfix, community reaction, the tier-list landscape, and an `[INFERENCE]` read of the patch direction. |
| [camera-research.md](camera-research.md) | Camera options, the community pick, and the research priorities that followed (settings/controls, post-patch validation, anti-lag, methodology, tournament pathway). |
| [wukong-manual-notes.md](wukong-manual-notes.md) | Notes on the owner-supplied "WUKONG — Brawlhalla Mega Training Manual" (Merged Master Edition 4.0, 14 Dec 2026): structure, honesty tags, training method, limits on reuse. |
| [external-repos-triage.md](external-repos-triage.md) | Triage of 14 external projects plus a second scan: replay readers, forbidden positions sources, official-API clients, Slippi and fighting-game references, start.gg, CV stack. |

## What is safe to reuse as content

- **Authored training method** (loops, practice cycles, session lengths as
  suggestions, reflection prompts) with `authored` provenance.
- **Menu and settings explanations** at `community` with the wiki as the named
  source and a `patchScope`, phrased as "check your current menu".
- **Guide directory entries** (link, creator, type, level, last-checked,
  patch-fragility) as reference links, not as lessons and never with
  weapon-combo or frame claims. The curated output of
  [guides-catalogue.md](guides-catalogue.md) shipped as
  [`packages/content/data/guide-directory.json`](../../packages/content/data/guide-directory.json)
  in `3.0.0-remake.16` — 62 link-only entries shown in the Library, still
  `community` and never verified.
- **Never** as verified facts: tier lists, pro settings percentages, frame
  numbers, combo lists, "true combo" claims, anything `[DESIGN]` (Wukong's
  11.02 Spear test sheet), anything `[INFERENCE]` presented as consensus.
