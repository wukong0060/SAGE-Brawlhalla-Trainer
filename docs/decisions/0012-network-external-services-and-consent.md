# 0012 — Network, external services and consented cloud processing

- **Status:** Accepted (supersedes ADR 0003; amends ADR 0006 item 2 and ADR 0010 item 1 for the phases named below)
- **Date:** 2026-12-25
- **Code (when each phase ships):** `packages/core/src/youtube.ts`, `apps/web/src/features/YoutubeStudy.tsx`, `apps/web/src/features/Settings.tsx`, `apps/desktop/src-tauri/tauri.conf.json`, `packages/core/test/youtube.test.ts`

## Context

ADR 0003 allowed exactly one outbound host (`api.brawlhalla.com`) and forbade
everything else. The owner's expansion brief asks for an in-app YouTube study
experience through official integration methods, optional cloud AI processing
with consent, and other explicitly chosen external services. A blanket host
list cannot express that safely, so this record replaces it with a
capability-specific rule: who may be contacted, on whose action, with what
data, and with which consent.

## Decision

1. **Explicit player action is still required for every outbound request.**
   No request runs on launch, on a timer, on focus, during analysis, or in the
   background. No accounts, telemetry, analytics, ads, crash reporting, remote
   fonts or remote scripts are added. Offline, every local feature keeps
   working and each remote action fails with a readable message.

2. **Named providers only, each in its own tested module.** A provider is
   added only by the phase that ships it and only with URL builders, defensive
   parsers and synthetic-fixture tests (no live network in tests):

   | Provider | Endpoint / mechanism | Trigger | Data sent |
   | --- | --- | --- | --- |
   | Brawlhalla public API | `https://api.brawlhalla.com/v1/...` (unchanged) | stats sync, legend refresh, tracker lookup, leaderboard fetch | player ID the player typed; region/bracket filters |
   | YouTube embed | `https://www.youtube-nocookie.com/embed/<videoId>` in an `<iframe>` | the player presses **Load player** on a study item (the iframe is not inserted before that press) | normal web request made by the embedded player; no Forge data |
   | YouTube Data API v3 | `https://www.googleapis.com/youtube/v3/search` (and `videos` for metadata) | the player presses **Search** with their own API key | search terms, region/page options, the player's own API key |
   | Optional cloud AI | provider endpoint chosen in Settings | a per-request consent dialog the player accepts for that request only | derived text and numbers only (never raw video or audio unless the dialog says otherwise and the player accepts) |

   A provider not listed here is not allowed. Adding one means editing this
   table in a new or amended ADR first.

3. **Keys stay local and optional.** No API key ships with Forge. A key the
   player enters is stored only in local state (never in exports, backups
   shown in previews, logs or URLs beyond the request itself) and can be
   removed in Settings. Without a YouTube key, search is disabled with an
   explanation; pasting a video URL or id still reaches the official embed.

4. **Official integration only.** YouTube is used through its own embed
   player and, optionally, the public Data API v3. Forge never downloads,
   proxies, records, decodes or stores YouTube media, never bypasses access
   restrictions, ads or age/region gates, and never uses unofficial endpoints.
   Unavailable, private, removed, restricted or embedding-disabled videos are
   reported as such and nothing is estimated from them. Automated analysis
   runs only on media the player is authorised to access locally (ADR 0013).

5. **Consent for any cloud processing.** Local processing is the default and
   needs no consent beyond the player picking the file. A cloud request is a
   single explicit action with a dialog that names the provider, the exact
   payload categories sent, and what is not sent; refusing changes nothing.
   Nothing derived from video, notes or the pro database is uploaded without
   that dialog.

6. **Content-Security-Policy moves by phase, narrowly.** The desktop CSP in
   `apps/desktop/src-tauri/tauri.conf.json` starts as it is today. The phase
   that ships YouTube embed adds only `frame-src https://www.youtube-nocookie.com`
   (and `connect-src` gains `https://www.googleapis.com` only when Data API
   search ships). No wildcard hosts, no `unsafe-eval`, no remote script
   sources: the embed is an iframe, not a remote script. A test pins the CSP
   to the directives this ADR allows. `docs/roadmap.md` records the exact CSP
   when it changes.

7. **Service worker stays same-origin.** The offline shell (ADR 0010) keeps
   caching the app's own same-origin shell only. It never intercepts, caches
   or proxies `api.brawlhalla.com`, YouTube, Google APIs or any other
   cross-origin request, and still contains no push, background sync,
   periodic sync or analytics code.

8. **Privacy statement stays literal.** The Help network table (R97) lists
   every request Forge can make, including the new providers, as each phase
   ships. The privacy sentence is updated to say: "Forge only goes online when
   you press a button — stats sync, legend refresh, tracker lookup, YouTube
   search or the YouTube player."

## Consequences

- The app stays local-first and fully usable offline; YouTube and cloud AI
  are optional conveniences that fail visibly when offline or unconfigured.
- YouTube's availability, quotas, terms and regional restrictions apply; the
  player's own API key carries that player's quota.
- A desktop shell CSP is no longer a single-host line; it is reviewed per
  phase and pinned by tests.

## What this does not claim

- It does not authorise any request beyond the table above; in particular no
  game-client, Bifrost, Steam or console service is contacted.
- It does not promise that YouTube search or playback is available in every
  region, account state or network.
- It does not make any cloud provider's handling of a consented payload
  Forge's responsibility; the dialog says what is sent, the provider's terms
  govern it.
