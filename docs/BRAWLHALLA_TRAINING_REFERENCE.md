# Brawlhalla Training Reference — Forge 2.5.0

**Research reviewed:** 7 November 2026  
**Implementation scope:** bot difficulty, general movement behaviour, positional awareness, frame-by-frame observation, visual feedback and practice-session organization.

## What the Forge environment does

The Training Environment is a local setup planner and practice log. It does not connect to, read, or control the Brawlhalla client. The player applies any selected in-game settings manually, performs the session and then logs the session in Forge.

The builder stores a validated local setup under `forge.brawlhalla-training-environment.v1`. Notes and settings remain on the user's device. Forge does not observe the session or verify that the in-game setup was applied.

## Bot difficulty options

Forge displays the six named bot settings used in Training-related bot menus:

| Setting | Forge classification | Important note |
|---|---|---|
| Pushover | Training AI option | Kept distinct from the Stand behaviour. Do not assume that every custom bot lobby exposes it. |
| Easy | Lower bot difficulty | Useful for a lower-pressure practice session. |
| Medium | Middle bot difficulty | Not a player-rank benchmark. |
| Hard | Higher bot difficulty | The official bot update places it in the more advanced behaviour group. |
| Extreme | Advanced bot setting | Added with the advanced bot update. |
| Chosen | Highest named setting in this list | Not equivalent to a competitive rank or human player rating. |

The official Patch 4.04 announcement introduced Extreme and Chosen alongside the existing Easy, Medium and Hard labels. The official Patch 8.03 notes describe bot personalities as varied and difficulty-dependent, with more capable movement behaviour in the Hard-to-Chosen range. These are qualitative descriptions, not calibrated skill ratings.

Pushover is treated as a Training AI option. The actual installed game's menu is authoritative if menu availability changes across modes, platforms or updates. Forge normalizes it away in non-Training match formats rather than implying every lobby has that option.

## Movement-focused bot settings

Forge represents only the general movement behaviours relevant to this environment:

- **Stand:** a stationary reference for position and spacing observation.
- **Jump:** a repeated jump behaviour for observing vertical movement.
- **Evasive:** the evasive movement behaviour.
- **Selected difficulty AI:** use the selected bot difficulty's default behaviour.

The Bot React Options catalogue in Forge includes only the general jump responses: none, up, left, right and random. Other reaction categories are intentionally not reproduced in this feature.

## Practice modes and routes

### Standard Training

**Route:** Offline Play → Training → Standard Training.

This is the main configurable practice room. Forge supports its movement-oriented bot choices and records whether Frame Step and Show Force are part of the user's planned session.

### Training Mode in Queue

**Route:** Player Menu → Preferences → Training Mode in Queue / Waiting Room.

This starts a 1v1 Training session against a bot while matchmaking is in progress. The exact preference label can differ by client version and platform. The queue session is treated as a Training room for the subset of settings represented here.

### Bot Match

**Route:** Offline Play → Couch Party → Party → Bot Override; alternatively, use the lobby's Bot Match setting.

Brawlhalla's official Bot Matches announcement documents the Bot Override and Bot Match paths. Bot difficulty, map and optional match handicaps are configured in-game. Forge records the intended setup; it cannot create or modify the lobby.

### Custom Bot Lobby

**Route:** Custom Game lobby → bot match settings.

This is a custom-match practice format rather than Standard Training. Forge keeps Training-room-only behaviour and review selections out of this mode. The currently displayed in-game options take precedence.

### Tutorial and Challenges

**Routes:** Offline Play → Tutorial; Offline Play → Challenges.

These are structured offline learning routes. Forge records them as practice sources but does not duplicate their individual challenge instructions.

### Offline Tournament

**Route:** Offline Play → Tournament.

This is a local tournament-style practice format, not a configurable Training room. Forge includes it for set routines, consistency and between-game review notes.

## Training-room tools

### Frame Step

Frame Step allows the user to pause a Training session and advance or rewind through the simulation one frame at a time. Forge can record whether a session plans to use it; it cannot operate the tool inside the game.

### Show Force

The Show Force indicator was added under the earlier name Show Impulse and was subsequently renamed Show Force in the official patch notes. Forge records whether the user plans to enable the visual aid manually.

## Forge-only planning controls

The following fields belong to Forge, not the Brawlhalla settings menu:

- Session duration.
- Session objective.
- Setup notes.
- Saved presets.
- Progress logging.
- Checkboxes recording whether Frame Step or Show Force are planned for the session.

They are labelled as planning controls so that Forge does not imply that it can change game settings.

## Presets

- **Stationary reference:** Pushover and Stand in Standard Training.
- **Movement observation:** Easy with Jump behaviour.
- **Defensive awareness:** Medium with Evasive movement and a random jump response.
- **Advanced movement check:** Chosen with the selected difficulty AI and Frame Step planned.
- **Queue warm-up:** Medium difficulty in Training Mode in Queue with a short objective.

Presets are setup starting points, not claims of rank equivalence or guaranteed improvement.

## Progress integration

1. Select a practice route and, where applicable, a bot setting.
2. Choose a general movement behaviour and jump response when the selected mode supports Training-room settings.
3. Mark Frame Step and Show Force as planned when useful.
4. Save the setup or copy a checklist.
5. Apply the relevant settings manually in Brawlhalla.
6. Log the session in Forge Progress history.

The saved session contains the chosen objective, duration and user-entered notes. It is not telemetry and does not grade execution automatically.

## Research sources

- Brawlhalla, **New Cosmetic Items and Advanced AI — Patch 4.04** (12 August 2020): introduction of Extreme and Chosen alongside earlier bot difficulty labels. https://www.brawlhalla.com/news/new-cosmetic-items-and-advanced-ai-patch-4-04
- Brawlhalla, **New Legend: Seven, Brawlhallidays, and New Challenges! — Patch 8.03** (21 December 2023): bot personality and difficulty-dependent movement improvements. https://www.brawlhalla.com/news/new-legend-seven-patch-8-03
- Brawlhalla, **Bot Matches and Bubble Tag!** (22 February 2023): Bot Override and Bot Match setup. https://www.brawlhalla.com/news/bot-matches-and-bubble-tag
- Brawlhalla, **New Legend: Rupture — Patch 10.02** (21 January 2026): addition of the Show Impulse training indicator. https://www.brawlhalla.com/news/new-legend-rupture-patch-10-02
- Brawlhalla, **Patch Preview 10.03 Part 2** (2026): renaming of Show Impulse to Show Force. https://www.brawlhalla.com/news/patch-preview-10-03-part-2
- Brawlhalla official patch history, checked on 7 November 2026 for the current public release line. https://www.brawlhalla.com/news/patch-notes

**Limitations:** menu labels and availability can change. Forge focuses on general movement, bot difficulty and observation tools; it is not a complete mirror of every Training tab or every match configuration. Verify the current in-game menu before relying on a route or option.
