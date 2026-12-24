# Post-Patch 11.02 meta

> Research file (24 Dec 2026). Reference only — not bundled content. Balance
> changes are recorded as **direction only**; the numeric values are in the
> official notes linked below and were deliberately not copied into this
> archive. See [README.md](README.md).

## 1. The official patch (published 2026-12-08; Switch release Dec 9)

Header: Brawlhalla × My Hero Academia (Midoriya/Tezca, Bakugo/Petra,
Todoroki/Caspian), the U.S.J. Facility map with a ceiling above the main
platform, Brawlhallidays 2026, Battle Pass Classic 9 (Dec 16), Morgwyn Gold
price. Previous patch: 11.01 (2026-11-18, "New Legend: Morgwyn & In-Game
Tournaments Phase 1").

### Balance changes — qualitative direction `[OFFICIAL]`

| Weapon | Direction | Summary of the lines |
| --- | --- | --- |
| **Axe** | Buff | Neutral Light and Neutral Air damage up; Side Air time-to-hit shorter. |
| **Battle Boots** | Buff | Neutral Light damage up; Down Light active-input stun longer. |
| **Blasters** | Nerf | Side Light and Neutral Air recover-on-miss longer. |
| **Bow** | Buff | Neutral Air force up; Recovery force slightly up. |
| **Cannon** | Nerf | Down Light and Side Light miss recover longer. |
| **Gauntlets** | Nerf (biggest) | Neutral Air and Side Air miss recover longer plus less acceleration on miss; Side Air damage and force down. |
| **Hammer** | Buff | Side Air damage up, miss recover shorter; Down Air more threat coverage at the start of the hit window. |
| **Katars** | Buff | Down Air grounded max damage up; more damage shifted into the ground hit. |
| **Rocket Lance** | Buff | Side Light time-to-hit shorter; Neutral Air more coverage at the top; Side Air force up; Down Air more coverage at the rear edge. |
| **Scythe** | Buff | Side Light and Down Light damage up (active-input and normal). |
| **Spear** | Buff | Down Light force slightly up plus a larger max DI angle in the repeat combo; Neutral Air and Side Air more coverage. |
| **Unarmed** | Nerf | Down Heavy min charge longer; force down. |
| Sword / Orb / Chakram / Greatsword | Unchanged | No lines. |

### Non-balance items in the same patch that change how matches play `[OFFICIAL]`

- **Weapon Spawn update graduated into all queues.** While you hold a weapon,
  the spawn closest to you deactivates; if all spawns are deactivated by armed
  players, any spawn can be chosen (the original behaviour). A spawn viewer was
  added to Training Mode and replays (red rectangle = spawn, outlined =
  deactivated).
- **In-Game Tournaments Open Beta** — open to accounts two months or older;
  seeding by peak Elo; the loser of a match strikes maps first; Valhallan rank
  icon in tournament history.
- **No map-pool rotation** listed for 11.02 (the 11.01 pool rotation stands;
  the U.S.J. Facility is an event map).

## 2. What happened after release — the hotfix

- Official Brawlhalla X post (snippet; the page is JS-only so the body was not
  retrievable): "It was discovered after the release of Patch 11.02 that the
  graduated Weapon spawn updates allowed complete denial of Weapon spawns on
  some Maps and Game Modes." `[OFFICIAL, snippet-level]`
- Perfectly Nintendo Switch update archive, "Hotfix" released **Dec 14/15
  2026**, "No patch notes available", source Blue Mammoth: **fixes a bug with
  camera behaviour** (workaround: switch to Classic or Fixed camera), **fixes
  the Weapon Spawn issue**, **re-enables cross-play**. `[SECONDARY quoting Blue
  Mammoth]`
- A Brawlhalla X snippet: a hotfix was released for Xbox and PlayStation
  consoles while a Switch fix was still being investigated. `[OFFICIAL,
  snippet-level]`
- Reddit r/Brawlhalla "What is going on??" snippet: a bug with the new weapon
  spawning mechanics; devs aware; a camera fix also released. `[COMMUNITY
  snippet]`

Practical meta state at the time: **11.02 balance + the Dec 14/15
weapon-spawn/camera hotfix.** No full official hotfix notes page was found —
only the archive and X snippets.

## 3. Community reaction

- r/Brawlhalla "Brawlhalla new balance patch 11.02" snippets: "this patch is
  great. Pretty much every buff and nerf feels fair and well thought out, for
  every weapon" and "it feels like all the weapons are now much closer to being
  on equal footing." `[COMMUNITY snippet]`
- No widespread complaint thread about the balance numbers was found; the
  complaint volume was about the weapon-spawn bug, not the tuning.

## 4. Tier-list landscape — read this before trusting any list

| Source | Date | Status |
| --- | --- | --- |
| esports.gg legends tier list (post-BCX 2026) | 2026-11-24 | **Pre-11.02.** Snippet only (403). |
| esports.gg weapon tier list | 2026-11 | **Pre-11.02.** Snippet only. |
| pocketgamer "Brawlhalla tier list [December 2026]" | 2026-12-15 | Post-hotfix editorial; claims pick/win-rate grounding but cites no data; S tier lists ~30+ entries (implausible). Low authority. |
| Cosolix & Balloonboy "LEGENDS & WEAPONS Pro Brawlhalla Tier List (Winter 2026)" (YouTube) | unknown | Exists; content not extractable. |
| esportstales diamond list | last modified Feb 2025 | Stale — not usable. |
| pockettactics tier list | snippet dated Sep 2026 | Pre-11.02 — not used. |

**Bottom line:** there is no post-11.02 pro-consensus tier list, no
pick-rate/win-rate dataset and no post-11.02 LAN event data in the open web as
of 2026-12-24. The credible pro lists predate the patch by two weeks.

## 5. Read of the patch direction `[INFERENCE from the official lines — not community consensus]`

- **Clear winners on paper:** Scythe and Rocket Lance (multiple lines each),
  Axe, Battle Boots, Hammer, Katars, Spear, Bow.
- **Clear losers on paper:** Gauntlets (four nerfs), Blasters, Cannon
  (out-of-hit recovery penalties), Unarmed.
- **Relatively worse without being touched:** Sword, Orb, Chakram, Greatsword —
  eight weapons got buffs and they did not.
- **The weapon-spawn rule is the bigger meta shift than any number:** holding a
  weapon now removes the spawn nearest you, which rewards armed players
  pressing unarmed opponents and makes map position around spawns a live
  decision. The first version could deny spawns entirely (hotfixed), so treat
  every current spawn interaction as "post-hotfix" until re-tested.
- Pre-11.02 esports picks (Scythe, Gauntlets, Hammer, Spear) mostly got buffed
  or left untouched except Gauntlets — if Gauntlets really was a top pick, that
  is the list most likely to move.

## Where this leaves the project

- The v17 branch's Patch 11.02 baseline records the Dec 8 notes and "no
  map-pool rotation"; it does **not** mention the Dec 14/15 hotfix or the
  post-release spawn-denial incident.
- The remake has no patch baseline: drills, bot gates and library entries are
  deliberately patch-independent and content is not refreshed per patch (see
  `docs/roadmap.md`, open work item 2).
- Training-Mode verification — measuring what actually changed for the weapons
  you play — is the honest follow-up, not assuming from notes.

## Sources

- [Patch 11.02 official notes — Brawlhalla x My Hero Academia](https://www.brawlhalla.com/news/patch-1102-my-hero-academia/)
- [Brawlhalla on X — graduated Weapon spawn statement](https://x.com/Brawlhalla/status/2131105485634109836)
- [Brawlhalla on X — hot fix for Xbox and PlayStation consoles](https://x.com/Brawlhalla/status/2123151767172976729)
- [Perfectly Nintendo — Brawlhalla (Switch): all the updates](https://www.perfectly-nintendo.com/brawlhalla-switch-software-updates/)
- [Brawlhalla Wiki — Settings](https://brawlhalla.wiki.gg/wiki/Settings) · [Controls](https://brawlhalla.wiki.gg/wiki/Controls)
- [Brawlhalla — Troubleshooting Connection Lag (official)](https://cms.brawlhalla.com/lag-help/)
- [r/Brawlhalla — Brawlhalla new balance patch 11.02](https://www.reddit.com/r/Brawlhalla/comments/1yglvyt/)
- [r/Brawlhalla — What is going on??](https://www.reddit.com/r/Brawlhalla/comments/1ygtfjz/)
- [r/Brawlhalla — about weapon spawn rng](https://www.reddit.com/r/Brawlhalla/comments/1m62jnb/)
- [pocketgamer — Brawlhalla tier list (December 2026)](https://www.pocketgamer.com/brawlhalla/tier-list/)
- [esports.gg — Brawlhalla tier list: the best legends](https://esports.gg/news/fgc/brawlhalla-legends-tier-list/)
- [esports.gg — Brawlhalla weapon tier list](https://esports.gg/guides/fgc/brawlhalla-weapon-tier-list/)
- [esportstales — Brawlhalla tier list (stale)](https://www.esportstales.com/brawlhalla/tier-list-best-legends-at-diamond)
- [pockettactics — Brawlhalla tier list](https://www.pockettactics.com/brawlhalla/tier-list)
- [YouTube — Cosolix & Balloonboy: Legends & Weapons Pro Brawlhalla Tier List (Winter 2026)](https://www.youtube.com/watch?v=oR5t6PLPxKw)
- [YouTube — BCX 2026 1v1 Legends Tier List Explained](https://www.youtube.com/watch?v=ws7cPH2_eI0)
- [joinkult.gg — Brawlhalla patches](https://joinkult.gg/games/brawlhalla/patches)
