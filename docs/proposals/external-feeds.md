# Proposal — external feeds (tournaments on start.gg and similar) (DRAFT, not adopted)

**Status:** Draft for owner review, 25 Dec 2026. Not adopted. Do not build from
this page. It asks the owner for an endpoint decision and an ADR 0003 amendment.
ADR 0012 (25 Dec 2026) names no tournament-feed provider; the draft still waits
on the owner.

**Answers the inventory items:** ranked list #10 (start.gg tournament feeds) and
the Unblock P5 "live tournament feeds (start.gg) research" line.

## The boundary today

- ADR 0003: the only network calls are Brawlhalla public-API requests the player
  starts themselves; any other endpoint is not in the allowlist.
- ADR 0006: the desktop CSP allows `https://api.brawlhalla.com` only.
- ADR 0010: the service worker never intercepts or caches API calls.
- Today start.gg appears only as a directory link to the official league page
  in the `.16` guide directory. Opening it is an ordinary browser navigation.

## What the amendment would allow

A read-only **tournament feed** on the Tracker or Replays view:

- **Explicit press only.** A *Check tournaments* button (plus an optional
  region/query field) makes one request. No polling, no scheduled refresh, no
  cache warming, no push.
- **Named endpoint.** The owner names one public start.gg endpoint (v2 GraphQL
  or a public tournament/search route) and its terms. If the public route
  needs a token, the player's own token is stored locally in
  `sage-forge.state` only, never in the bundle, never in logs or backups unless
  the player chooses to include it (and the backup preview says so).
- **Labelled third-party data.** Rows show the source, fetch time and a
  `community`-style source label; they are tournament facts from start.gg, not
  verified game facts. Offline or on failure, the last fetch is shown with its
  date or the readable error.
- **Local use only.** Bracket names, dates and links can be attached to event
  debriefs the player already writes; nothing is uploaded.
- **CSP and docs.** The origin is added to the desktop CSP and to the Help
  "Every network request Forge can make" table in the same release. The service
  worker still never intercepts or caches it.

## What it would not change

- No accounts, no sign-in, no cloud sync, no telemetry, no analytics (ADR 0003).
- No background requests, no notifications, no automatic reminders from a feed
  (ADR 0007).
- No scraping of pages outside the agreed API; no fetching of player profiles
  or personal data beyond what the public tournament endpoint returns.
- No tournament automation or game-side tooling (AGENTS.md); an offline bracket
  viewer is not part of this proposal.
- The directory links stay regardless; the feed is an addition, not a
  replacement for the links-only policy.

## Decisions requested

- Which endpoint (URL, API version) is approved, and do its terms allow a
  desktop app to call it on the player's press?
- Does the route need a token? If yes, is a player-supplied local token
  acceptable, or should the feature stay link-only until a public route exists?
- Should fetched tournament data be stored beyond the session or shown live
  only?
- Which view owns it (Tracker, Replays or a new small card)?

## Acceptance criteria (if adopted)

- ADR 0003 (and ADR 0006 for the CSP) names the endpoint; the Help network
  table lists it; a test asserts no request runs without the press.
- The client is a pure parser in `packages/core` over a synthetic payload plus
  one live exercise recorded in the roadmap, with the network error path shown
  in the UI.
- Nothing is written to state before validation; the backup envelope remains
  compatible.
