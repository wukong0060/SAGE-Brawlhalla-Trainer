# Pro settings and controls survey

> Research file (24 Dec 2026). Reference only — not bundled content. See
> [README.md](README.md) for labels and caveats. Menu facts come from the
> official Brawlhalla Wiki (wiki.gg): Settings page last edited 2025-12-07,
> Controls page last edited 2024-03-11.

**Evidence base, honestly stated first:** there is no prosettings.net-style
Brawlhalla database and no public dataset of what pros actually bind. Pro
inputs come from community posts, pro answers on Reddit, and YouTube titles;
Reddit was reachable only as search snippets, so every Reddit point is
**snippet-level**.

## 1. Camera and visibility (menu facts)

| Setting | Options | What it does |
| --- | --- | --- |
| **Camera Mode** | Default, Action, Classic, Fixed, Close | **Default** = identical to Classic (PC default, absent on some consoles). **Action** = Classic plus a slight zoom when players are close and more screen shake on impact. **Classic** = keeps all players and weapon throws visible; briefly shifts to spawns; will not zoom past medium distance. **Fixed** = whole map, never moves. **Close** = zooms very close when players are close; throws/spawns shown via an off-screen indicator instead; default on mobile/console. Switch adds a Handheld Camera tab. `[OFFICIAL-REFERENCE via wiki.gg]` |
| **Background** | Default, Simple Backgrounds, Blur Background Low/Med/High | Added to help distinguish players from the background. Community picks Simple or Blur to cut visual noise. `[wiki.gg / COMMUNITY]` |
| **Name / Icon Size** | Default, Big, Big Icons, Big Names | Visibility aid; no official performance claims. |
| **Player Names** | All, Only you, Your team, Never, HUD Only | Visibility. |
| **Team Icons** | All, Only you, Your team, Mixed, Damage, Never | 2v2 clarity. |
| **Combat Broadcast** | toggle | Off is the community norm for less clutter. |
| **Spectate Delay** | Quality / Speed / Custom | Affects spectating only, not your own play. |

**Camera consensus:** the most-quoted community line is "most pros use either
action or close. Just don't use default" `[COMMUNITY snippet]`. No pro-pick
percentage exists. Bonus relevance: the 11.02 hotfix's own workaround says
"switch to Classic or Fixed camera" to limit a camera-behaviour bug (see
[patch-11-02-meta.md](patch-11-02-meta.md)) — so whatever is your main, know
where Classic and Fixed are.

## 2. Controls and bindings

**Default presets** `[OFFICIAL-REFERENCE via wiki.gg]`:

| Preset | Jump | Move | Drop | Quick | Heavy | Grab/Throw | Dodge/Dash |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Keyboard A | ↑ | ←/→ | ↓ | C | X | V | Z |
| Keyboard B | W | A/D | S | J | K | H | L |
| Keyboard + Mouse | W / Space | A/D | S | LMB | RMB | MMB | Shift |
| Xbox | A | L-stick | down | X | B or Y | LB/RB | LT/RT |
| Switch | B | L-stick | down | Y | A/X | L/R | ZL/ZR |

**Gameplay toggles and what the community says to do with them:**

- **Improved Sticks** — the one option with an official paper trail: a Patch
  4.00 controller note said a diagonal at the edge of the stick used to be read
  as neutral, and the change did not affect players with the option disabled.
  `[OFFICIAL, via the Perfectly Nintendo archive]` Community snippet: new
  accounts get it enabled; it keeps cardinal movement directions. The
  widely-repeated deadzone percentage claim is **community-reported and
  unverified** — a hypothesis to test, not a fact.
- **Pick Up With Quick Attack** — community consensus is **off**, so a quick
  attack near a weapon attacks instead of grabbing. `[COMMUNITY]`
- **Tap/Press Up to Jump** — community consensus is **off**, so up and down
  stay clean for aim and drop-through. `[COMMUNITY]`
- **Dodge/Dash placement** — common advice is a dedicated finger: shoulder
  button on controller, or a key under a pinky/index finger on keyboard. Do not
  put Jump on the same input as Aim Up. `[COMMUNITY]`
- **D-pad vs stick** — preference; fighting-game backgrounds favour D-pad,
  others stay on stick. Test both for a week each. `[COMMUNITY]`
- **Vibration** — many controller players turn it off; preference. `[COMMUNITY]`

**Named keyboard layouts** (Reddit "Brawlhalla Controls List" snippet
`[COMMUNITY]`): **Dobrein** — move WASD, Space jump, J light, K heavy, L dodge,
H throw. **Addymestic** — RDFG + Space (the snippet was cut off; full layout not
captured). **Keyboard vs controller:** no distribution statistics exist; a pro
social post noted keyboard was long considered the superior input while
controller players "have been winning a lot more" lately `[COMMUNITY snippet]`.

## 3. Display, performance and launch options

From the Steam guide "How to Reduce Lag & Freezebites" (posted 13 Mar 2025,
updated 20 Nov 2025) `[COMMUNITY, author claims]`:

| Option | Meaning |
| --- | --- |
| `-setfps N` | Play at a chosen FPS up to monitor refresh instead of default 60 (set to your Hz). |
| `-triplebuffer` | Pre-renders an extra frame: smoother, costs one frame of input lag; turns off V-Sync and allows FPS above refresh. |
| `-nonetworknext` | Disables Network Next (default-on routing system); author calls it preference. |
| `-noeac` | **Not a legitimate recommendation.** It disables Easy Anti-Cheat; PC custom tournaments require EAC, and this project's rules forbid anti-cheat bypass. Listed only so the advice is recognised and refused. |

Other community tips: NVIDIA Control Panel → Brawlhalla → Power Management =
Prefer maximum performance; Windows Graphics settings → hardware-accelerated GPU
scheduling, variable refresh rate, high-performance GPU for Brawlhalla; close
background programs. `[COMMUNITY]`

## 4. Network hygiene

The official lag-help page is diagnostic, not advice: it gives region test
hosts, a `ping` / `tracert` procedure and asks for the report by e-mail to
support. `[OFFICIAL]` (link kept in the sources of the original report;
the page was updated 2026-02-10.)

## 5. A defensible starting setup

`[INFERENCE — a composite of the above, not a pro census]` Camera: Action
(closest to "Classic framing that reacts when players close"); Background:
Simple; Pick Up With Quick Attack: Off; Tap Up to Jump: Off; Dodge on its own
finger; `-setfps <your Hz>`; `-triplebuffer` only while testing whether you
want it. Then change one thing at a time and judge in the Training Room —
camera and bindings are feel, not facts.

## Honest limits

- No measured pro-pick percentages exist for any of these settings.
- The wiki pages are a community-maintained reference to the official menu;
  options and labels can change between patches — say "check your current menu"
  wherever this is shown to a player.
