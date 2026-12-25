# Proposal — patch-versioned knowledge (DRAFT, not adopted)

**Status:** Draft for owner review, 25 Dec 2026. Not adopted. Do not build from
this page. It asks the owner for a source decision (R55) and, if a fetch is
wanted, an ADR 0003 amendment. ADR 0012 (25 Dec 2026) names no patch-notes
provider, so no fetch is allowed; the draft still waits on the owner.

**Answers the inventory items:** roadmap open work "Patch-versioned knowledge",
owner-gated R55, the patch-timeline and priority parts of the research archive,
and the "legacy-only" Patch 11.02 implementation (which stays on the legacy
branch).

## The boundary today

- The roster, weapon pairs and base stats follow patches through the legend
  refresh (explicit press, `api.brawlhalla.com` only).
- Drills, bot gates and library articles are deliberately **patch-independent**;
  there are no patch-tagged variants and no patch notes in the app.
- No patch feed exists: ADR 0003 allows only explicit-press requests to
  `api.brawlhalla.com`, and the content policy forbids invented patch facts.

## What the amendment would allow

A dated, sourced **patch digest** with two paths for the owner to choose from:

- **Option A — manual digest (no network).** The owner names an official source
  (for example the official patch-notes page). Entries are written by hand as
  one line per change with the patch name, date, source URL and the affected
  roster field where known; they live in `packages/content` (or in state if the
  owner prefers them user-supplied) with `community` or `verified` depending on
  whether the line is quoted from the official notes. No request is ever made.
- **Option B — explicit-press fetch.** A named official endpoint is added to
  the ADR 0003 allowlist, to the desktop CSP and to the Help network table. One
  button press fetches the latest notes; the response is shown with its source
  and fetch date and stored locally with a timestamp. The service worker still
  never intercepts or caches the endpoint. No polling, no background refresh.

In both options:

- **Patch tags on records.** A record may carry `patch` / `patchScope` in its
  provenance. A mechanics record from the change queue already asks for a patch
  tag; the digest makes the patch names consistent in one list.
- **Roster diffs.** A roster refresh already reports what changed against the
  bundled snapshot; the digest can link a diff to its patch line without
  asserting more than the API returned.
- **Staleness flag.** Content that names a patch shows the patch and date next
  to it; content without a patch stays patch-independent by design.
- **Research hub.** The digest is the sourced-record, staleness-flagged part of
  the research archive; the `.16` guide directory already carries last-checked
  dates and patch-fragility.

## What it would not change

- No numeric balance values, frame data, hitboxes or tier lists from community
  sources or design documents; the Wukong manual's `[DESIGN]` values stay out.
- No scraping, no HTML parsing of arbitrary pages unless the owner approves a
  single named endpoint in Option B; no background or scheduled fetch.
- Drills, bot gates and library articles stay patch-independent unless the owner
  explicitly commissions a patch-tagged variant as new authored content.
- No assumption about future patches, no "latest patch" inference beyond the
  fetched or entered date.
- The legacy branch's 24-file Patch 11.02 implementation is not ported.

## Decisions requested

- Which official source is authoritative, and which options are approved (A,
  B, or both)?
- If B: the endpoint URL, response shape, terms of use, and whether the notes
  may be stored in full or only as short one-line summaries and links.
- Do digest entries ship in `packages/content` with a release, or stay on the
  player's device only?
- Should the roster diff ever say which patch a change belongs to, or only the
  refresh date (the API's own information)?

## Acceptance criteria (if adopted)

- ADR names the source, the option, and any allowlist/CSP change; Help's
  "Every network request Forge can make" table is updated in the same release.
- Content tests cover entries (source URL, date, no invented numbers) and the
  UI labels each entry with its source and date.
- `docs/remaining-backlog.md` marks R55 shipped or stays open with the decision
  recorded.
