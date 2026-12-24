# Forge Competitive Data — API v1 foundation

**Project version:** 2.1.0  
**Implementation status:** source and web integration implemented; live API connectivity and native Windows compilation must be verified in the target environment.

## Official source

Forge integrates the official Brawlhalla Developer API v1:

- API documentation: https://dev.brawlhalla.com/
- Player statistics: https://dev.brawlhalla.com/v1/endpoints/player/getplayerstats/
- Ranked leaderboard: https://dev.brawlhalla.com/v1/endpoints/leaderboards/getrankings/
- Ranked 2v2 teams: https://dev.brawlhalla.com/v1/endpoints/player/getplayerteams/
- Player guild: https://dev.brawlhalla.com/v1/endpoints/player/getplayerguild/
- Static Legends: https://dev.brawlhalla.com/v1/endpoints/static/legends/getlegends/
- Privacy: https://dev.brawlhalla.com/reference/privacy/

API documentation was reviewed on November 4, 2026. Endpoint parameters, response fields and policy must be checked again before future releases.

## Enabled endpoints

| Endpoint | Forge use | Local storage |
|---|---|---|
| `player/stats?mode=all` | Account aggregates and per-Legend aggregates | Limited account and per-Legend fields |
| `player/stats?mode=ranked_1v1` | Personal ranked 1v1 snapshot | Rating, peak, wins/games, tier and region when returned |
| `player/stats?mode=ranked_3v3` | Personal ranked 3v3 snapshot | Kept separately from 1v1 and 2v2 |
| `player/teams` | Ranked 2v2 partner records | Partner label/ID and returned team summary fields |
| `player/guild` | Current guild summary | Selected guild/member fields |
| `leaderboard/ranked` | Current 1v1, 2v2 or 3v3 board pages | In-memory page state; not permanent history |
| `static/legends` | Names, aliases and general attributes | Names, aliases, Strength, Dexterity, Defense and Speed |

The API does not supply a general per-match history endpoint in the reviewed contract. Forge does not present API snapshots as match history. Local rating history begins only after the user synchronises Forge and is a sequence of dated observations collected by this application.

## Request and cache policy

- The official API documentation lists a limit of 2,000 requests per five-minute window. Forge applies a more conservative local request guard of 80 requests per five-minute window in the client and 100 in the web proxy.
- Cache TTLs: player stats 2 minutes, 2v2 teams 5 minutes, guild 10 minutes, leaderboard pages 90 seconds, and static Legend records 24 hours.
- The browser uses the same-origin `/api/brawlhalla/` bridge. The desktop build uses a Tauri command with a 12-second timeout.
- Only a fixed endpoint allowlist and validated query parameters are accepted.
- No API key or personal access token is stored by Forge.
- API requests happen only after the user submits a profile sync or leaderboard/catalogue action.

## Data minimisation

The API payload is filtered before it enters the UI. Forge currently retains selected account totals; selected per-Legend aggregate fields; 1v1/3v3 ranked aggregates; selected 2v2 partnership summaries; selected guild fields; and four general Legend attributes.

Weapon-specific fields and weapon-specific performance fields are excluded from the client and server sanitizers. Raw API responses are not saved to local storage. User-entered Brawlhalla IDs and synchronised summaries remain on the local device until the user removes them or clears application storage.

Removing a Forge profile deletes Forge's local profile and snapshots only. It does not delete or modify the corresponding public Brawlhalla account or API record.

## Interpretation limits

- Current leaderboard pages are live snapshots, not a historical ranking archive.
- Personal rating snapshots are captured at sync time; the first sync does not recover earlier historical rating values.
- 2v2 partnership records are distinct from 1v1 and 3v3 solo player statistics.
- Missing API fields remain unavailable; Forge must not invent them.
- Rating changes between snapshots may reflect season resets, corrections or API refresh timing. They are not automatically attributed to a particular match or training activity.
- The API's public-statistics privacy terms should be reviewed before any future shared profile, coach portal or cloud service is added.

## Native desktop security

The Tauri command exposes only the endpoint allowlist and query allowlist. Its response is reduced to the same selected field groups as the web proxy. The app CSP does not grant general browser network access; the desktop client uses the explicit command.

Native compilation has to be completed in a supported Windows + Rust + WebView2 environment. Passing JavaScript tests does not certify the Tauri/Rust build.
