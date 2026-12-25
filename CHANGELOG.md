# Changelog

Notable changes to SAGE FORGE. One version string covers the workspace
manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
(`apps/desktop/src-tauri`). What is checked and what is still open is tracked
in [`docs/roadmap.md`](docs/roadmap.md).

## 3.0.0-remake.21 — 2026-12-25

A richer synthetic sample clip and a quieter topbar. The bundled sample clip
is replaced with a 24-second, 1280×720 abstract demo generated in a browser
(WebCodecs, no ffmpeg, no new dependency), and the topbar no longer repeats the
player tag on every view. No state field, export format, content record,
network rule or Lab rule changed; the sample clip stays synthetic.

### Added

- **New synthetic sample clip** (`apps/web/public/samples/forge-sample-clip.webm`,
  2,551,289 bytes; 24 s, 1280×720, 30 fps, 720 frames, VP9 `V_VP9` + Opus,
  48 kHz mono): an abstract arena with two plain markers (amber A, cyan B),
  chapters on a progress bar (START, 1 · APPROACH, 2 · EXCHANGES, 3 · RESET,
  END), three scripted clash points (10.5 s, 12.0 s, 13.5 s), a burned-in frame
  number (`frame 000`–`frame 719`) and timecode, a “SAGE FORGE · SYNTHETIC
  SAMPLE” watermark, and a quiet 330 Hz tone with a short soft blip at each
  clash. It is still synthetic — not gameplay, not Brawlhalla footage and not
  a recording of anyone’s match, with no game art, audio or inputs.
- **Browser generator** (`scripts/gen-sample-clip.html`): self-contained page
  that draws every frame on a canvas, encodes video with WebCodecs
  `VideoEncoder` (VP9) and audio with `AudioEncoder` (Opus), muxes a WebM in
  the page (EBML header, Info, Tracks with OpusHead, clusters, cues) and
  downloads `forge-sample-clip.webm`. Exposes `window.forgeSampleClip` (`spec`,
  `drawFrame`, `generateClip`). No ffmpeg and no new dependency.
- **`apps/web/test/sampleClip.test.ts`** (2 tests): the bundled clip is a WebM
  inside the media size cap and its core header probe states format `webm`,
  video kind, 1280×720, `V_VP9`, 24 s, 1 audio channel at 48000 Hz, 2 tracks
  and doc type `webm` — the facts the app copy names.

### Changed

- **Topbar**: the player-tag pill is removed on every view; the topbar keeps
  only the Help button, and the tag stays in the sidebar player chip. The
  `.topbar > .pill` CSS rule was removed.
- **Sample-clip copy** in My Gameplay, the Replay viewer and Help describes the
  24-second clip (two abstract markers, a burned-in frame counter and timecode,
  three scripted clash points, a quiet tone) and keeps the “not gameplay,
  nothing downloaded” disclosure. The Home What’s-new card lists the changes.
- **Docs**: `apps/web/public/samples/README.md` and ADR 0004 item 10 describe
  the new clip and generator; an update note was added under ADR 0004, and
  `AGENTS.md` records the sample-clip rule.

### Removed

- `scripts/gen-sample-clip.sh`, the ffmpeg-based generator of the earlier
  8-second test pattern.

### Tests

- `apps/web/test/sampleClip.test.ts` (2 tests, see above). Suite total: 520
  tests in 36 files.

### Verification

- `npm run check` green: typecheck for web and core, 520 tests in 36 files,
  production build.
- Generated-page checks pass (`file-types`, `file-signatures`, `status`),
  link check 57 Markdown files / 332 relative links / 0 broken,
  `git diff --check` clean (one CRLF notice for
  `apps/web/public/samples/README.md`), `sidecar.py --manifest` prints,
  `extractor.py --selftest` 8/8.
- In-app browser run on the Vite dev server (`127.0.0.1:5173`): on 25 Dec 2026
  every view’s topbar read “Help” with 0 `.pill` elements, and the sidebar
  `.player-chip` kept the tag; the Home What’s-new card read
  `3.0.0-REMAKE.21` with the new sample-clip text; Help listed the `.21` bullet
  above `.20` with the updated Replays help text; About read
  `SAGE FORGE 3.0.0-remake.21`. In My Gameplay, *Try the sample clip* opened
  `forge-sample-clip.webm` from the app’s own files (`readyState` 4, 24 s,
  1280×720; facts WebM/Matroska, 2.4 MB, 0:24.0, 1280×720, `V_VP9`, “Bundled
  synthetic sample (not gameplay)”; header fields Timecode scale 1000000 ns,
  EBML doc type `webm`, Tracks found in the header 2; notice “Sample clip
  validated and opened…”); Play advanced the clock (0.0 → 0.96 s), and at
  12.0 s the picture read `frame 360` / `00:12.000`. In the Replay viewer the
  same button loaded the clip (notice “Sample clip loaded…”, no error banner,
  `readyState` 4, duration 24, 1280×720, time label “0:00.0 / 0:24”); at
  10.5 s the picture read `frame 315` / `00:10.500` (chapter “2 · EXCHANGES”);
  Play from 2.0 s reached 3.95 s; “+1 frame” three times from 9.0 s moved
  `currentTime` 9 → 9.0167 → 9.0333 → 9.05 s. The hidden-tab part of the run
  delivered no `requestVideoFrameCallback` samples, so the documented 1/60 s
  frame-step fallback applied; the measured 1/30 s path was not re-exercised
  in this run. No console errors or warnings; 56 requests, all GET and all
  same-origin (`image` 43, `media` 11, `fetch` 2 — the two fetches were
  `/samples/forge-sample-clip.webm`, 200, `video/webm`); none cross-origin.
  While the tab was hidden (`document.hidden = true`) real page screenshots
  were NOT RUN; after it became visible (509 × 545) screenshots of Home, About,
  My Gameplay (frame 360 / 00:12.000, “Sample loaded”) and Replays (frame 315 /
  00:10.500, “Local video”) were captured and viewed, each with only the Help
  button in the topbar. NOT RUN: the native OS file picker, and pointer clicks
  (the buttons were activated through the DOM).

## 3.0.0-remake.20 — 2026-12-25

A calmer default layout and a Forge calendar. The repeated page-title header
is gone, sidebar groups fold like subsections, secondary cards start collapsed
so each view leads with its main task, and seasonal / holiday windows can tint
the accents of the dark themes. One settings field was added (`eventThemes`,
default on); the state schema stays at v3 and older saved data loads
unchanged. No network call, export format, content record or Lab rule changed.

### Added

- **Forge calendar** (`packages/core/src/seasonal.ts`, exported from core):
  seven authored calendar windows — New Year (30 Dec–5 Jan, wrapping the year
  boundary), Valentine’s Day (7–15 Feb), spring (1 Mar–31 May), summer
  (1 Jun–31 Aug), autumn (1 Sep–30 Nov), Halloween (25 Oct–2 Nov) and winter
  (1–29 Dec) — each with a tone, a three-colour swatch, a short blurb and a
  practice prompt. Windows resolve on the device’s local calendar day; when
  two overlap the shorter, more specific window wins (Halloween over autumn).
  `SEASONAL_NOTE` and `SEASONAL_LIMITATIONS` state plainly that these are
  Forge’s calendar themes, not Brawlhalla events, patch dates or a game
  schedule, and that nothing is fetched for them.
- **Event accent palette** (`apps/web/src/styles/tokens.css`): `data-event` on
  `<html>` (set by `App.tsx` from the active window, re-checked every minute)
  swaps accent, brand, selection, glow, tab and heat tokens for six palettes
  (New Year gold, Valentine rose, spring green, summer orange, Halloween /
  autumn violet, winter ice). Paper and Contrast are excluded and keep their
  palettes.
- **Home event strip** (`apps/web/src/features/Today.tsx`): while a window is
  active, a seasonal card shows the swatch, name, blurb, *Try today* prompt,
  days left, day count and the “not a game schedule” note.
- **Settings → Appearance**: a **Calendar event themes** switch (on by
  default), the current window with days left or the next window with days
  until, the limitations note, and the active window’s swatch and prompt when
  the event theme applies. Saved as `settings.eventThemes`: a missing value
  defaults to on, a non-boolean is repaired and reported, and a saved `false`
  survives backup and restore (`storage-backup.test.ts`, `release15.test.ts`).
- **`FoldCard` and `FoldGroup`** (`apps/web/src/shared/ui.tsx`): disclosure
  cards (`<button aria-expanded aria-controls>` on the title; body unmounted
  while closed) and a 12-column group wrapper. The sidebar’s Practice /
  Compete / Review / Reference groups are collapsible toggles whose items are
  the subsections; the active view’s group reopens on navigation, and a
  group the player closed by hand stays closed during that visit.

### Changed

- The repeated visible page-title header (`.topbar-title`, e.g. “Home” above
  the Home hero) is removed. The topbar keeps only the Help button and the
  tag pill; non-Home views keep an `sr-only` h1 for screen readers.
- Secondary cards start collapsed. Home: What’s new, This week, Weekly digest,
  Milestones (the event strip, Daily plan, rest-week summary, Coach and
  reminders stay visible). Train: Rotation & templates (open while rotating),
  Bot ladder, Your roster. Lab: Move list, Inspector. Ranked: History, Season
  archive, Crew / scrim log, Events debrief. Tracker: Players you follow, the
  Power rankings group, Main legends. Review: Drill suggestions. Replays:
  Tips. Progress: Self-rated quality, Small multiples, Week by week,
  Comparison, Milestones, Brawlhalla sync (Recent drill results stays open).
  Library: the article list and each article, the roster card, the guide
  directory and the file-types reference. My Gameplay: My clips, What comes
  later. About: the four secondary cards. Settings: Data, Brawlhalla stats
  sync, Accessibility & display, Keyboard. Cards that hold unsaved drafts or
  the view’s main task (Player card, Appearance, Ranked session, Review note
  editor, drill runner, import cards) stay visible.

### Tests

- `packages/core/test/seasonal.test.ts` (7 tests): table shape and unique ids,
  every window’s boundary dates on both sides, overlap priority (Halloween
  over autumn), day / days-left arithmetic including the wrapping New Year
  window, the next window and its day count, local-day handling at 00:00 and
  23:59:59, and the tone set.
- `storage-backup.test.ts` gains a default / repair / backup round-trip test
  for `eventThemes`; `Settings` literals in `reports.test.ts` and
  `release15.test.ts` include the new field.

### Verification

- `npm run check` green: typecheck for web and core, 518 tests in 35 files,
  production build.
- Generated-page checks pass (`file-types`, `file-signatures`, `status`),
  link check 57 Markdown files / 332 relative links / 0 broken,
  `git diff --check` clean (one CRLF notice for `ui.tsx`), `sidecar.py
  --manifest` prints, `extractor.py --selftest` 8/8.
- In-app browser run on the Vite dev server (`127.0.0.1:5173`, hidden tab,
  1320 × 728 after `activate()`): on 25 Dec 2026 the root carried
  `data-event="winter"`; Home showed the Winter strip (swatch, blurb, *Try
  today* prompt, “Forge calendar theme — not a game schedule.”, 4 days left,
  Day 25 of 29, 985 × 138 px) and the What’s-new card read
  `3.0.0-REMAKE.20`; no view showed a visible topbar/page-title h1 (Home keeps
  its hero h1, other views an `sr-only` h1). Sidebar: collapsing Compete
  unmounted its items and set `aria-expanded="false"`; navigating Home through
  the shortcut handler while Practice was collapsed reopened Practice;
  `aria-controls` targets resolved on every fold (0 mismatches). Folds start
  closed on every view as listed above; expanding mounts a matching
  `.fold-body` (Progress “What you are working towards”, Library “8 articles
  to read” → first article with provenance badge; typing in the article search
  switched it to “1 article match this filter” open; roster fold showed 147
  images; Tracker power rankings opened to its empty card). Event themes:
  Midnight + winter gave accent `#5bb8f0` / accent-2 `#a8e0ff`; the Calendar
  event themes switch off removed `data-event`, restored `#4a6cf0` and saved
  `eventThemes: false`; on again saved `true` and `#5bb8f0`; Blueprint paper
  stayed `#2445cf` and High contrast `#ffd400` with `data-event` present;
  Settings showed “Right now: Winter · day 25 of 29 · 4 days left” with the
  limitations note; Help listed the `.20` bullet above `.19` and About read
  `SAGE FORGE 3.0.0-remake.20`. No console errors or warnings; one network
  request (a `data:` favicon image), no cross-origin and no non-GET requests.
  Screenshots were NOT RUN: the tab was hidden (`visibilityState=hidden`) and
  screenshot calls returned `NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`; layout was
  checked through DOM geometry instead. The automation `pressKey` did not
  deliver shortcut keys, so the shortcut path was exercised with a synthetic
  `keydown` event on `window`.

## 3.0.0-remake.19 — 2026-12-25

A design refresh that blends the existing SAGE FORGE layout and five themes
with darker surfaces, a new emblem, grouped navigation, a reorganised Lab and
rebuilt file pickers. No domain rule, state field, export format, network
call or content record changed, and the Lab still uses only Forge's own model
placeholders (no Brawlhalla art, audio or inputs).

### Added

- **Forge emblem** (`apps/web/src/shared/brand.tsx`): the shield-and-diamond
  mark from the app icon, drawn inline and coloured by the theme
  (`--brand-from` / `--brand-to`), shown as a dark glass tile in the sidebar and
  on the onboarding gate card. The sidebar brand is now an icon-only button
  that goes Home (`aria-label="SAGE FORGE — Home"`); the visible "SAGE FORGE"
  and "LOCAL-FIRST PLAYER DEVELOPMENT" sidebar text and the "SAGE FORGE"
  topbar eyebrow are gone.
- **Grouped sidebar navigation** (`NAV_GROUPS` in `App.tsx`): Practice (Home,
  My Gameplay, Train, Lab), Compete (Ranked, Tracker), Review (Review, Replays,
  Progress) and Reference (Library, Help, Settings), each with a small group
  label. The mobile tab bar reads the same flat list and lays out as 6 × 2.
- **`FileDrop` control** (`apps/web/src/shared/ui.tsx`): a hidden file input
  behind one styled drop-or-browse button with a keyboard-reachable target,
  drag-over highlight and single or multiple files. It replaces the native
  `<input type="file">` in the Lab inspector (`#lab-file`), Review sidecar and
  bundle import (`#rv-import`, multiple) and the Progress → Weekly calendar
  shared-plan preview (`#cal-plan-import`); the My Gameplay, Replay viewer and
  Settings pickers already used a hidden input with a styled button.
- **Lab inspector rework**: the Inspector card is now a two-column panel — the
  drop control and a collapsible *What the inspector reads — and what stays
  out* note on the left, and a structured result card on the right showing the
  file name, a status pill (*Inspected* / *Loaded into the tools* / *Not
  accepted* / *Refused*) and colour-coded note lists for heads-up, facts read
  and errors. Files refused by signature (for example an executable) now show a
  red *Refused* pill and red notes; previously refusal lines were plain text.
  The signature reference is collapsible, with a filter box and horizontally
  scrollable tables.
- **Home hero lattice** (`HeroLattice` in `Today.tsx`): decorative wireframe
  SVG art in the hero card built from `--accent` / `--accent-2`; hidden at
  narrow widths.
- **Asset guard** (`apps/web/test/assets.test.ts`, 3 tests): every legend in
  the roster must ship a real PNG portrait (≥ 128 × 128, ≥ 4 KB) and every
  weapon a legend uses must ship a PNG icon (≥ 32 × 32, ≥ 512 B) that is also
  listed in `WEAPON_ICON_IDS`; every bundled weapon icon must carry provenance
  (URL, page, retrieval date). `vitest.config.ts` includes
  `apps/web/test/**/*.test.ts`.
- **Warn tokens** (`--warn`, `--warn-ink`, `--warn-line`, `--warn-soft`) in all
  five themes; the inspector's heads-up notes use them.

### Changed

- **Midnight theme tokens refreshed** (`tokens.css`): deeper chrome, slightly
  lifted panels, softer lines, larger radii (10 / 14 / 20 px) and updated page
  glows. Noir, Arena, Blueprint paper and Contrast keep their palettes and
  inherit the new radii through tokens; all colours still come from one file.
- **Shell**: the sidebar adds a soft brand glow, grouped nav with labels and an
  avatar-initial player chip; the topbar title is a large `h1`; cards gain a
  faint top sheen and inset highlight; the legend grid uses 72 px portraits on
  a warmer gradient card with a small hover lift. The legend roster continues
  to use the bundled official portraits and weapon icons.
- **Lab layout**: the "Lab · Forge simulator" disclaimer card, the "A practice
  arena Forge owns" title and the "Forge trainee vs training dummy" heading
  are removed; the cards sit in a 12-column grid (arena `span-8`, setup
  `span-4`, move list and trial runner `span-6` each, inspector `span-12`)
  and a compact note under the arena keeps the disclosure that it is Forge's
  own 60 Hz simulator on placeholder **model** values, not Brawlhalla. The
  `.lab-arena` radius now uses `--radius-m`.
- **Version bump**: `CONTENT_VERSION` (data unchanged, so `CONTENT_PATCH_SCOPE`
  is unchanged), `APP_VERSION`, the workspace manifests, `package-lock.json`,
  the service-worker cache name, the Tauri package and `tauri.conf.json`,
  `apps/desktop/README.md`, `release15.test.ts` and the `WHAT'S_NEW` card move
  to `3.0.0-remake.19`.

### Verification

- `npm run check`: typecheck (core + web) green; **510 Vitest tests in 34
  files** (507 + 3 asset guards); production build green (the existing
  chunk-size warning is unchanged).
- Generated pages: `write-file-types-doc.mjs --check`,
  `write-signatures-doc.mjs --check`, `write-status-doc.mjs --check` all match
  (100 register items: 87 shipped, 1 in part, 12 open — unchanged).
- Link check (57 Markdown files, 332 relative links, 0 broken); `git diff
  --check` clean; `sidecar.py --manifest` prints; `extractor.py --selftest`
  8/8.
- In-app browser run on the Vite dev server (`127.0.0.1:5173`, hidden tab,
  pre-seeded synthetic profile; phone-width 509 × 545 and desktop-width
  973 × 545 viewports): the sidebar brand button renders the inline emblem at
  38 px with no visible "SAGE FORGE" or tagline, and the topbar shows only the
  page title; at 973 px the sidebar shows four labelled groups (Practice 4,
  Compete 2, Review 3, Reference 3) and the Home hero lattice renders; Lab
  shows no old disclaimer card or headings, the model-only note is present and
  the cards render in a grid, with a two-column inspector at 973 px; the
  inspector rendered *Inspected* for a fetched legend PNG (PNG signature,
  260 × 257), a heads-up for a plain-text file named `.js`, and a red *Refused*
  pill for synthetic `MZ` bytes; the Library listed 49 legend cards and all 147
  images (49 portraits + 98 weapon icons) decoded (`naturalWidth > 0`) once
  forced eager in the hidden tab, and the legend showcase opened with the real
  portrait and icons; Review and Progress showed the new drop controls; after
  the version bump the What's-new card read `3.0.0-REMAKE.19` with the new
  points and Help listed the `.19` bullet and `content 3.0.0-remake.19`; no
  console errors or warnings and no cross-origin requests. Screenshots were
  captured for Home at 973 px in Contrast (grouped sidebar and hero lattice),
  Home at 509 px in Midnight, Arena and Paper (2 × 6 tab bar), the Lab and both
  inspector results. A Library visual screenshot (its images are lazy and do
  not load while the tab is hidden) and the native file-picker dialog were NOT
  RUN; drag-and-drop was exercised with a synthetic drop event, not a pointer
  drag.

## 3.0.0-remake.18 — 2026-12-25

Phase 2 of the AI gameplay-intelligence expansion: **My Gameplay** — local
video import, validation, metadata and playback. No frame sampling, detection,
YouTube, pro-database, comparison or coaching code ships in this phase, and no
network provider or CSP rule was added.

### Added

- **My Gameplay view** (`apps/web/src/features/MyGameplay.tsx`), in the sidebar
  after Home (shortcut `m`, per-view tour, new video icon): import a local
  MP4/WebM/MOV/MKV file up to 4 GB or try the bundled synthetic sample; the
  validation ladder runs before any player is created; the built-in media
  player plays the file from an in-memory object URL with speed 0.25×–2×; the
  *Verified clip properties* card lists read-only header facts (base name,
  format, container, size, duration, dimensions, codec, frame rate where the
  header or player states them) and the raw probe fields/notes; the saved clip
  list offers *Open file again* (the chosen file must match the saved base name
  and byte size) and *Remove* (clears the record only; the file on disk is
  untouched). Copy states plainly that analysis, frame sampling and coaching
  are not in this release, that the video, its path and its frames are never
  stored or uploaded, and that the sample is a synthetic test pattern.
- **`packages/core/src/media.ts`** (pure, 19 tests in `media.test.ts`):
  `validateMedia` runs extension hint → magic bytes (the bytes decide; an
  extension mismatch is a warning) → header probe → size cap and refuses with
  readable reasons and changes nothing; `sanitizeBaseFileName`,
  `mediaClipFromValidation`, `refreshMediaClip`, `mediaClipMatchesFile`,
  `findMediaClipForFile`; `sanitizeMediaClip` / `sanitizeMediaClips` drop
  damaged rows, strip paths, cap notes and enforces `MEDIA_CLIP_MAX_ROWS`
  (200). Constants `MEDIA_HEAD_BYTES`, `MEDIA_TAIL_BYTES`, `MAX_MEDIA_BYTES`,
  `DEFAULT_PLAYABLE_EXTENSIONS`.
- **`probeMp4Tail`** in `packages/core/src/headerProbes.ts`: finds a complete
  `moov` box in the trailing window (including 64-bit and size-0 boxes) when an
  MP4 keeps its movie header after the media data; covered by
  `media.test.ts`.
- **Saved clip list** in local state: additive `mediaClips` (schema v3), repaired
  on load with a report note, counted in backup previews, cleared by Settings →
  Data → Clear one part → *My Gameplay clip list (metadata only)*, and saved
  through `saveMediaClip` / `removeMediaClip` in the store.
- **Help and docs**: My Gameplay row in the Help view list, a `.18` release
  bullet, the video-refusal and analysis FAQ answers rewritten for both the
  Replay viewer and My Gameplay, the network note updated (My Gameplay makes no
  request), `docs/AI_PLATFORM.md` (phase 2 done, phase 3 next), `docs/roadmap.md`
  (stage table, phase table, release pass), `docs/content-policy.md`,
  `README.md`, `AGENTS.md`.

### Changed

- Video rows in `packages/content/data/file-types.json` keep `viewer` level;
  their notes and the viewer level meaning now name both the Replay viewer and
  My Gameplay (validated before playback; metadata only). `media-analyze` stays
  unused until frame sampling ships. `docs/file-types.md` regenerated.
- `CONTENT_PATCH_SCOPE`, `CONTENT_VERSION`, `APP_VERSION`, the workspace
  manifests, `apps/web/package.json`, `package-lock.json`, the service-worker
  cache name, the Tauri package/`tauri.conf.json`, `apps/desktop/README.md`,
  `release15.test.ts` and the `WHAT'S_NEW` card move to `3.0.0-remake.18`.
- Shortcut default-key order test updated for the new `m` shortcut (`?1234567m89hs`).
- `limitLabel` in `media.ts` shows KB/bytes for caps below 1 MB; stored clip
  numbers with fractions are rejected (not rounded) during sanitisation.

### Verification

- `npm run check`: typecheck (core + web) green; **507 Vitest tests in 33 files**
  (486 + 19 media + 1 storage repair + 1 shortcut expectation adjusted), production
  build green.
- Generated pages: `write-file-types-doc.mjs --check`,
  `write-signatures-doc.mjs --check`, `write-status-doc.mjs --check` all match
  (100 register items: 87 shipped, 1 in part, 12 open — unchanged).
- `python services/sidecar-python/extractor.py --selftest`: 8/8 checks;
  `sidecar.py --manifest` prints the stub manifest.
- Link check: 57 Markdown files, 332 relative links, 0 broken; `git diff --check`
  clean.
- In-app browser on the production preview (hidden tab, DOM-driven, synthetic
  profile): Home showed the `.18` What's-new card; My Gameplay rendered its
  empty state; *Try the sample clip* loaded the sample (validated, *Sample
  loaded*, 640 × 360, 0:08.0, codec V_VP9, video `readyState` 4, playback
  advanced to 0.51 s, speed 1.5× applied to the element, nothing saved); a
  fetched copy named `browser-check.webm` imported through the hidden file
  input was validated and saved as one clip (base name, 208,968 bytes,
  Matroska/EBML, 640 × 360, 8.008 s, V_VP9; no path field; video never stored);
  a synthetic PNG named `fake.mp4` was refused with “The bytes identify this as
  PNG image, not a video. Nothing was saved.”, leaving the clip list unchanged;
  after a reload the saved clip row was still listed with no video loaded; Help
  showed version `3.0.0-remake.18` with the `.18` release bullet and the new
  FAQ answer; no console errors or warnings and no cross-origin requests.
  **NOT RUN**: pointer clicks, the native file picker, a real screen recording,
  screenshots.
- Caught during the browser run and fixed before the final build: loading the
  sample left the hidden picker target set to `sample`, so the next picked file
  was treated as a sample and not saved.

## 3.0.0-remake.17 — 2026-12-25

Phase 1 of the AI gameplay-intelligence expansion: new architecture decisions,
an architecture page and rule updates for authorised gameplay analysis,
official YouTube study, a local pro database, gated comparisons and
evidence-linked coaching. No runtime behaviour changed in this phase: no
network provider added, no CSP change, no decoder, no new state field, no new
dependency.

### Added

- **ADRs 0012–0016** in `docs/decisions/` (old ADRs kept as history and marked
  superseded in place and in the index):
  - **ADR 0012 — network, external services and consent** (supersedes ADR 0003;
    amends ADR 0006 item 2 and ADR 0010 item 1 per phase): explicit player press
    for every request; named providers only — Brawlhalla API unchanged, official
    YouTube embed (`https://www.youtube-nocookie.com/embed/<id>` iframe after
    *Load player*), YouTube Data API v3 search with the player's own key on
    *Search*, optional cloud AI behind a per-request consent dialog; keys stay
    local, optional and removable, never in exports or logs; no download,
    proxy, record or bypass of YouTube; CSP grows by narrow directives only
    when a phase ships; service worker stays same-origin only.
  - **ADR 0013 — authorised media analysis** (supersedes ADR 0004 item 8 and
    its frame-extraction refusal; keeps the viewer rules): authorised local
    recordings may be decoded and frame-sampled for `visual-estimate` output
    (method + confidence), never exact positions, hitboxes, frame data, damage
    or inputs and never uploaded; `.bhreplay` / `.replay` stay `filename-only`;
    no screen capture, hooks, memory reads, input injection or audio analysis.
  - **ADR 0014 — capability-based file handling** (supersedes ADR 0005): files
    are untrusted data, never executed, unpacked or unpickled; capability
    levels gain `media-analyze` and `import-data`; the validation ladder runs
    extension hint → magic bytes → header probe → size cap → typed reader; a
    level rises only in the phase that ships its code, tests and docs.
  - **ADR 0015 — analysis pipeline, evidence model and AI coaching** (supersedes
    ADR 0009): modular stages with pure logic in `packages/core/src/analysis/`
    and browser decoders in `apps/web/src/shared/analysis/`; four evidence
    labels — `verified-data`, `visual-estimate`, `ai-interpretation`, `unknown`;
    no fabricated results (missing detector → `unavailable`), every insight
    references its evidence; no ML runtime, weights or new dependency without a
    proposal; local by default, cloud only with per-request consent; coaching
    writes nothing without a button press.
  - **ADR 0016 — pro player database, comparison validity and platform state**:
    local public-information-only `proPlayers` records with source and
    retrieval date; facts and interpretations kept as separate labelled
    records; comparability gates (mode, matchup, patch, perspective, camera/UI,
    resolution, coverage) yield `not-comparable` or `low-confidence` with
    reasons and never a skill rank or "plays like" claim; side-by-side playback
    uses authorised local files or the official embed; sections map onto the
    existing shell; state stays additive under schema v3, private by default.
- **`docs/AI_PLATFORM.md`**: supersession table, pipeline diagram and stage-to-
  module table, evidence model, pro database and comparison rules, privacy and
  network table, ten-section UX mapping, phases 1–9 (Phase 1 done, Phase 2
  next), testing strategy and what stays closed.

### Changed

- `docs/decisions/README.md` marks ADR 0003, 0004, 0005 and 0009 superseded and
  indexes ADRs 0012–0016; ADRs 0006 and 0010 carry dated update notes (CSP and
  service-worker rules stand).
- `AGENTS.md`, `docs/content-policy.md`, `docs/roadmap.md`, `README.md`,
  `docs/recommendations.md`, `docs/remaining-backlog.md`,
  `docs/inventory-triage.md` and `docs/proposals/README.md` (with the five
  drafts) record the adopted rules, the Phase 1 status and which drafts remain
  unadopted. No register count changed (87 shipped, 1 in part, 12 open).
- Version bumped to `3.0.0-remake.17` across workspace manifests
  (`package-lock.json`), `APP_VERSION`, `CONTENT_VERSION`, the Tauri
  `Cargo.toml` / `tauri.conf.json`, the desktop README, the service-worker
  cache name, `release15.test.ts`, `appmeta.ts` What's-new and the Help release
  list.

### Verification

- `npm run check` — typecheck core + web, 487 tests in 32 files passed,
  production build passed.
- `write-file-types-doc.mjs --check`, `write-signatures-doc.mjs --check`,
  `write-status-doc.mjs --check` — all pass.
- `python services/sidecar-python/extractor.py --selftest` — 8/8;
  `python services/sidecar-python/sidecar.py --manifest` — prints.
- Link check: 57 Markdown files, 332 relative links, 0 broken.
- `git diff --check` — clean.
- In-app browser on the production preview (pre-loaded synthetic profile,
  DOM-driven): Home showed the `3.0.0-remake.17` What's-new card with its three
  points; Help showed version `3.0.0-remake.17` and the new release bullet
  naming `docs/AI_PLATFORM.md`; no console errors or warnings and no
  cross-origin requests. Pointer clicks and screenshots were NOT RUN.

## 3.0.0-remake.16 — 2026-12-25

The compatible-now part of the planning inventory: a community guide directory
as reference links only, a generated register status page, an exhaustive
inventory triage and five draft ADR amendment proposals. No boundary moved, no
register row changed (still 87 shipped, 1 in part and 12 open), no state-schema
change, no new dependency, no new network request.

### Added

- **Community guide directory** (Library → *Guide directory*):
  `packages/content/data/guide-directory.json` holds 62 public links — guides,
  videos, wikis, threads, tools and tournament pages — with creator, source
  type, level, topics, an estimated patch fragility and `lastChecked`. Status is
  `community`, links are `https:` only and open in a new tab on the player's
  press; Forge does not host, embed, endorse or verify them and nothing is
  fetched until a link is pressed. The card filters by topic and level;
  *Search everything* finds directory entries from the bundled text alone;
  About shows the link count. Tests in `content.test.ts` cover ids, URLs,
  Steam-guide ids, the shared check date, labels, provenance and banned wording
  (weapon-use terms, frame counts, combo/tier-list/cheat wording).
- **Generated register status page**: `scripts/status-doc.mjs` (pure parser and
  renderer), `scripts/status-doc.d.mts`, `scripts/write-status-doc.mjs`
  (`--check` fails when stale) and `docs/status.md` — counts by area with the
  12 open and 1 partial item listed. `content.test.ts` fails when the page
  drifts from `docs/recommendations.md` or when the backlog counts and the
  register disagree.
- **Inventory triage**: `docs/inventory-triage.md` classifies every line of the
  five-layer planning inventory as shipped, built unverified, register row,
  owner-gated, closed by rule, proposal or paper only, and corrects stale
  "in part" claims in the roadmap (only R81 and R88 remain partial or open
  among them).
- **Draft ADR amendment proposals** in `docs/proposals/` (README plus five
  drafts — observation pipeline, desktop capabilities, patch-versioned
  knowledge, shared formats and file hub, external feeds). **Drafts only**:
  nothing there is adopted and none of it may be built until an ADR replaces or
  narrows the rule it names.

### Changed

- `CONTENT_VERSION` and the workspace version move to `3.0.0-remake.16`
  (`APP_VERSION`, manifests, Tauri package, service-worker cache name, Help
  release notes, What's new card).
- `docs/content-policy.md`, `docs/content-authoring-checklist.md`,
  `docs/research/README.md`, `docs/plans/README.md`, `docs/roadmap.md`,
  `docs/recommendations.md`, `docs/remaining-backlog.md`, `README.md` and
  `AGENTS.md` describe the directory, the generated status page, the triage and
  the proposals, and the checks list gains `write-status-doc.mjs --check`.
- Tests: 487 tests in 32 files (480 before), adding the guide-directory,
  generated-status and backlog-consistency tests.

### Verification

`npm run check` green (typecheck core and web, 487 tests in 32 files,
production build). The three generated-page checks
(`write-file-types-doc.mjs --check`, `write-signatures-doc.mjs --check`,
`write-status-doc.mjs --check`) pass. `extractor.py --selftest` 8/8;
`sidecar.py --manifest` prints. Link check: 51 Markdown files,
282 relative links, 0 broken. `git diff --check` clean. In-app browser on the production preview (hidden tab, DOM-driven): first-run gate completed with a synthetic profile; Library showed the directory card with 62 links; topic and level filters narrowed it (movement 7, beginner 22, movement + beginner 5, back to all 62); *Search everything* returned directory entries and its button scrolled to the card; links are `https:` with `target="_blank"` and `rel="noopener noreferrer"`; no external resource requests and no console errors. Pointer clicks, opening a native new tab and screenshots were NOT RUN.

## 3.0.0-remake.15 — 2026-12-25

The buildable-now batch: every item in section A of the remaining backlog — 56
register items plus the R23, R41, R52 and R93 remainders — under ADR 0011. No
state-schema change (additive fields under schema v3); the replay-note sidecar
and notes bundle move to version 2 for ranged markers; two CSV exports gain a
trailing column. Every new setting is off or at its default until chosen.

### Added

- **ADR 0011 — accessibility, onboarding and additive records**
  (`docs/decisions/0011-accessibility-onboarding-and-additive-records.md`;
  amends ADR 0007 and ADR 0010 narrowly). ADR index and amendment notes updated.
- **Practice & training (R01–R10)**
  - R01: six drill variants in `packages/content/data/drills.json` (three
    `warm-up`, three `short`; 26 drills in total) with `Drill.variant`; Train
    shows a *Variant* badge and a filter.
  - R02: **Rotation mode** in Train — pick 3–5 drills, rotate on a timer with
    the current step marked; session-only.
  - R03: **Session templates** — user-defined drill sets stored in
    `sessionTemplates` (`buildSessionTemplate` in `extras.ts`).
  - R04: **drill notes** — an optional one-line note on the drill runner is
    saved with the drill log entry and exported in the existing `note` column
    of the drill-log CSV.
  - R05: **bot-gate ladder** with pass dates (`botGatePassDates` in `bots.ts`).
  - R06: **Repeat last session** on Home — pre-filled, edited before save.
  - R07: optional **timer chime** (`apps/web/src/shared/chime.ts`, Web Audio,
    synthesised, off by default, no audio files).
  - R09: **difficulty-ramp suggestion** from the last 14 days
    (`rampSuggestion` in `habits.ts`) — suggestion only, never edits the plan.
  - R10: **first-three-sessions walkthrough** (`FIRST_SESSIONS_TOUR` in
    `tour.tsx`), dismissible, recorded in `toursSeen`.
- **Ranked & competition (R12–R19)**
  - R12: **pre-ranked checklist** (warm-up done, stopping rule set, water) per
    local day in `preRankedChecklists`.
  - R13: **stopping-rule warning** after two losses in a row or the chosen
    limit (`lossRunWarning` in `ranked.ts`) — in-app only, never blocks play.
  - R14: **opponent archetype tags** on ranked sets (`RankedSet.archetype`,
    `sanitizeArchetypeTags`), exported as trailing CSV column `archetype`.
  - R15: **session duration** from local start/end clock
    (`sessionDurationMinutes`).
  - R16: **Elo milestone markers** on the Home and Progress graphs
    (`eloMilestones` in `ranked.ts`) — triangles drawn from synced snapshots
    only, no new request.
  - R17: **season rollover archive** (`archiveSeason` in `extras.ts`), local
    and part of backups.
  - R19: **crew / scrim log** (`buildScrim`), user-typed names and scores only.
- **Replays & review (R21–R30)**
  - R21: **ranged markers** ("0:42–0:51") — `ReplayMarker.endSec`,
    `SIDECAR_VERSION = 2` and `BUNDLE_VERSION = 2`; readers accept v1 and v2.
  - R22: suggested replay-note tag chips (recovery, neutral, edge-guard,
    mindset) beside the free-text field.
  - R24: **loop the current marker range** in the Replay viewer
    (`markerLoopRange`); session-only.
  - R26: **review streak** — weeks in a row with at least one review note
    (`reviewStreak` in `habits.ts`).
  - R28: **shortcut sheet** inside the Replays view.
  - R30: **compare with previous review** for the same replay file name
    (`previousNoteForFile`, `compareNotes` in `replays.ts`) — local notes
    only.
- **Planning, calendar & habits (R33–R50)**
  - R33: **multi-day plans** — pin a drill to a day or rotate Mon/Wed/Fri
    (`PlanPin`, `pinOccursOn`, `addDrillToWeek` in `plan.ts`).
  - R35: **skip / move** a planned drill (`PlanSkip`, `skipPlanDrill`).
  - R36: **drill-linked reminders** (`Reminder.drillId`; opening the reminder
    opens the drill; trailing CSV column `drill_id`).
  - R37: **weekly review prompt** on the first open after a week ends
    (`weeklyReviewSeen`).
  - R38: **rest-day markers** (`restDays`; the generated plan is empty on them).
  - R40: optional synthesised **chime for due reminders** while the app is
    open — same setting as R07; the `.ics` export still has no `VALARM`.
  - R43: **week-by-week comparison** on Progress (`compareWeeks`, with
    `trendGlyph` arrows).
  - R44: **weekly digest card** on Home (`weeklyDigest`).
  - R49: **milestones card** on Home (`milestones`).
  - R50: **rest-week summary** when 7 days have no activity (`restWeekSummary`).
- **Progress, data & backup (R56, R63, R65, R41, R52, R53, R54, R57, R59)**
  - R56: **roster refresh diff notice** — names added, removed or changed
    compared with the previous cached roster (`diffRoster` in `legends.ts`).
  - R63: **Export everything** — backup, CSVs, Markdown report and calendar
    downloaded one after another (`buildAllExports` in `exportAll.ts`).
  - R65: **repair log** in Settings → Data showing what repair-on-load fixed
    this session (`bootRepairs`; memory only, nothing new stored).
  - R41 remainder: **small multiples** — one 14-day line per area
    (`dimensionTrendSeries`, `allDimensionTrends` in `habits.ts`; `SmallMultiples`
    in `charts.tsx`).
  - R52 remainder: two more authored guides — *Building a warm-up* and
    *Reviewing a loss* (seven guides in total: four `community`, three
    `authored`).
  - R53: **Library search** across articles, guides and file types
    (`searchContent` in `packages/content`).
  - R54: **"Try it in Train"** buttons on guide sections (`GuideSection.drillIds`).
  - R57: **glossary** extended by 20 training terms in Help (43 in total).
  - R59: **provenance badges** on Library entry cards (`ProvenanceBadge`).
- **Print (R60, R79)** — `packages/core/src/print.ts` (`buildPracticeSheet`,
  `buildGuidePrintText`, `printableText`) and `apps/web/src/shared/print.tsx`:
  a printable weekly practice sheet on Progress and *Print this guide* in
  Help; the print-only block goes through the browser's print dialog, nothing
  is uploaded or saved.
- **Accessibility, themes & controls (R71–R80)**
  - R71: **font size** — Compact / Comfortable / Large (`settings.fontSize`,
    `data-font-size`).
  - R72: **high-contrast theme** (`contrast`, fifth `data-theme` token block).
  - R73: **keyboard navigation** pass with visible focus rings on charts,
    calendar cells (focusable, `aria-current` on today) and tabs.
  - R74: **data-table fallbacks** under the Elo graph and rhythm strip
    (`<details>` tables with screen-reader captions).
  - R75: **reduced-motion coverage** for line draw-in and view transitions.
  - R76: **▲ / ▼ glyphs** beside the Elo green/red cues (charts, legends,
    deltas, milestones).
  - R77: **focus-visible outlines** on calendar day cells and reminder
    checkboxes.
  - R78: **plain-language mode** (`settings.plainLanguage`, `pickPlain`).
  - R80: **larger tap targets** on the phone tab bar (`settings.largeTargets`,
    `data-large-targets`).
- **Navigation, help & workflow (R90–R99)**
  - R90: **keyboard shortcut remapping** in Settings → Shortcuts
    (`SHORTCUT_DEFS`, `resolveShortcuts`, `shortcutForPressed` in `appmeta.ts`;
    single-character overrides, defaults unchanged, reset button).
  - R92: **"What's new" card** on Home (`WHATS_NEW`, `whatsNewFor`,
    `seenWhatsNew`), linking to Help.
  - R93 remainder: inline **`?` links** (`HelpLink`) beside the remaining
    complex controls (Progress rhythm chart and Elo data, Settings → Data,
    Library).
  - R95: FAQ note linking to the repository's issue form — a plain link the
    player presses.
  - R96: **first-visit tours** per view (`TOURS`, `GuidedTour` in `tour.tsx`),
    dismissible, shown once per device.
  - R97: **network table** in Help → Data & privacy — the four existing
    explicit-press request shapes with where each button lives.
  - R99: **`?` shortcut sheet** overlay anywhere in Forge, ignoring keys typed
    in inputs.
  - R23 remainder: a one-click *Add to \<date\>* button on the *From your
    notes* drill suggestions in Review pins the drill to that day's plan — it
    edits the plan only on the player's press (`addDrillToWeek` in `plan.ts`),
    and a pin can be removed from the weekly calendar.

### Changed

- Replay-note sidecar and notes bundle: version 2 (optional marker `endSec`);
  v1 files still import. Ranked-set CSV gains trailing `archetype`; reminders
  CSV gains trailing `drill_id`; the drill-log CSV column set is unchanged.
  The sidecar stub manifest (`services/sidecar-python/sidecar.py`) now reports
  `sidecarVersion: 2` to match the core format.
- Settings: Appearance gains font size; the motion card gains plain-language,
  larger-targets and chime toggles; Data gains *Export everything* and the
  repair log; new *Shortcuts* card and the high-contrast theme.
- Help: seven guides, 20 new glossary terms (43 in total), the network table, print and
  "Try it in Train" controls, the global shortcut list and the `.15` entry in
  "Recently added"; §FAQ updated for the chime.
- Content data changed (drill variants, two guides, section drill links), so
  `CONTENT_VERSION` moved with the release. No state-schema change.
- `docs/remaining-backlog.md`, `docs/recommendations.md`, `docs/roadmap.md`,
  `README.md`, `AGENTS.md` and `docs/content-policy.md` updated for the
  release.

### Verification

- `npm run check` — PASS: web typecheck, core typecheck, Vitest 480 tests in 32
  files, production Vite build.
- `node scripts/write-file-types-doc.mjs --check` and
  `node scripts/write-signatures-doc.mjs --check` — PASS.
- `python services/sidecar-python/extractor.py --selftest` — PASS (8 checks,
  synthetic 64×48 PPM frames); `python services/sidecar-python/sidecar.py
  --manifest` — PASS (prints the stub manifest).
- `git diff --check` — clean.
- Relative link check — PASS (see `docs/roadmap.md` for the counts).
- `npm run typecheck -w @sage-forge/content` — FAIL on the pre-existing
  Node-type errors in `content.test.ts` (not part of `npm run check`).
- In-app browser against `npm run dev` (25 Dec 2026, synthetic state, automated
  tab hidden, so interactions were scripted DOM clicks and synthetic key
  events) — PASS: What's new card and tours recorded in state; `?` sheet, Esc
  and digit-key view switching; Contrast theme, Large font, plain-language,
  larger-targets, reduce-motion and chime toggles, then back to defaults;
  shortcut remap to `q` took effect and *Reset to defaults* restored `?`;
  *Export everything* announced 10 files; Progress small multiples, week
  comparison table (6 rows) and calendar pin/skip/remove pin; a ranked session
  with two losses fired the stopping-rule warning, ended on the loss rule and
  showed "Rule fired at set 2"; checklist, scrim log and season archive saved;
  a ranged replay note (1:30–1:45) saved, Review suggested *Plan before you
  drift* and *Add to 26 Dec* pinned it; Library *Search everything* returned 3
  guide hits for "warm-up" (including *Building a warm-up*); a guide's *Try it
  in Train* opened the `Dash lines — warm-up` variant in Train; a rotation
  template saved; Help showed 43 glossary terms, 7 *Print this guide* buttons
  and the network table; a corrupted saved state showed the boot banner and 7
  repair-log entries with the profile kept. Console errors/warnings 0 after
  reload; `fetch`/`xhr` 0; app storage key only `sage-forge.state` (schema 3).
  The one error seen mid-run was the Vite HMR WebSocket when the dev server hit
  its background time limit and was restarted; it did not recur.
- In-app browser screenshots and pointer clicks — NOT RUN (hidden tab:
  `NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`; pointer clicks did not land). NOT RUN
  there as well: the chime's audio output, the print dialog, video playback and
  the Replay viewer, file pickers (backup restore, sidecar import) and the Lab
  readers and signature inspector.

## 3.0.0-remake.14 — 2026-12-25

Follow-through pass under ADR 0010: the signature inspector becomes a data
table with header probes for 13 formats, and the register items that had been
waiting on the `.13` contracts ship — iCalendar export, week-plan sharing, the
whole-notes bundle with bulk import, reminders and goals CSV, the backup
checksum shown for comparison, Help search, the authoring checklist and a
shell-only offline web build. No state-schema change; `.replay` decoding,
video frame decoding, damage OCR and any new dependency stay closed.

### Added

- **ADR 0010 — signature inspection, local share formats and the offline shell**
  (`docs/decisions/0010-signature-inspection-and-share-formats.md`; amends
  ADR 0009 items 3–4). ADR index and amendment notes updated.
- **Data-driven signature table** (`packages/content/data/file-signatures.json`,
  exported as `FILE_SIGNATURES`, `SIGNATURE_FAMILIES`, `SIGNATURE_POLICY` in
  `packages/content`): 40 signatures in 10 families — 34 `inspect-header` and 6
  `refuse-run` (ELF, Mach-O, PE, PEM, pickle, WASM). `packages/content/test/content.test.ts`
  pins the table invariants and the exact refused set.
- **Core inspector expansion** (`packages/core/src/fileSignatures.ts`):
  `detectFileSignature` / `knownSignatures` / `inspectLeadingBytes` work from
  the table; `crc32c` and `maskedCrc32c` back the TFRecord heuristic;
  `extensionMismatch` reports a hint that disagrees; `TEXT_KINDS` lists 21 text
  kinds with PEM and shebang scripts refused (`classifyTextHead`,
  `isRefusedTextKind`).
- **Bounded header probes** (`packages/core/src/headerProbes.ts`,
  `probeHeader`, `HEADER_PROBE_IDS`): 13 formats — AVI (via `probeAvi`), MP4,
  WebM, FLV, PNG, JPEG, WebP, BMP, TIFF, WAV, FLAC, Ogg, MP3 — return header
  fields only (dimensions, frame rate, duration, sample rate, channels, bits,
  codec id) with notes on what could not be read; nothing is decoded, stored or
  sent. Lab file reader updated to show them.
- **iCalendar export** (`packages/core/src/ics.ts`, R34): `buildCalendarIcs`
  writes `text/calendar` (CRLF, folded at 75 octets, escaped TEXT) with plan
  days as all-day `TRANSPARENT` events (default 14, clamped 1–60) and reminders
  as floating local-time events (weekly `RRULE`), **no `VALARM`**, export only.
  Settings → Data gains *Calendar (.ics)*.
- **Week-plan sharing** (`packages/core/src/planshare.ts`, R39, R100):
  `buildPlanShare`, `buildPlanShareJson`, `parsePlanShare`, `planShareText`;
  format `sage-forge-week-plan` v1 holding dates, weekday, focus area and drill
  ids only (max 31 days, 20 ids per day); unknown ids skipped and reported,
  empty days dropped, duplicate dates skipped with a warning; future versions
  refused. Progress → Weekly calendar gains *Share this week* (read-only text
  summary with *Copy text*, plan download) and a read-only preview of a picked
  plan file that never touches saved state.
- **Whole-notes bundle and bulk import** (`packages/core/src/replays.ts`, R25,
  R67): format `sage-forge-replay-notes` v1 (`buildNoteBundle`, `parseNoteBundle`,
  2000-note cap, per-note validation, duplicate ids refused, future versions
  refused). Review gains *Export all notes* and a multi-file import that accepts
  sidecars or bundles, keeps existing notes, replaces a note with the same id
  and lists per-file errors.
- **Reminders and goals CSV** (`packages/core/src/reports.ts`, R48):
  `reminderRows` / `buildRemindersCsv` and `goalRows` / `buildGoalsCsv` (status
  `met` / `missed` / `in progress` at export time, with the existing CSV
  quoting and formula prefix). Settings → Data gains *Reminders (.csv)* and
  *Goals (.csv)*.
- **Backup checksum for comparison** (R68): `BackupSummary.checksum` in
  `previewBackup` (additive); the *Export backup* confirmation names the
  checksum and the restore preview shows the value from the file.
- **Help search** (`apps/web/src/features/Help.tsx`, R94): an on-device
  *Search this page* box over the Help page, every guide section and the FAQ —
  every typed word must match; hits show the section, a snippet and a jump link
  that opens the section or FAQ answer; Clear restores the page. Help copy
  updated for the `.14` features.
- **Authoring checklist** (`docs/content-authoring-checklist.md`, R58).
- **Generated signature page** (`docs/file-signatures.md`,
  `scripts/signatures-doc.{mjs,d.mts}`, `scripts/write-signatures-doc.mjs`
  with `--check`); `content.test.ts` fails if the page drifts from the table.
- **Installable offline shell** (`apps/web/public/manifest.webmanifest`,
  `apps/web/public/sw.js`, `apps/web/public/icons/icon.svg` plus `icon-192.png`
  and `icon-512.png` generated by `scripts/gen-app-icon.mjs`, R87): registered
  in `apps/web/src/main.tsx` for production builds over http(s) only. The
  worker caches same-origin GET shell responses with a network-first navigation
  fallback, cleans old `sage-forge-shell-*` caches on activate, never
  intercepts or caches `api.brawlhalla.com`, and has no push, sync or analytics
  code.
- **Exhaustive remaining backlog** (`docs/remaining-backlog.md`): every open
  register item and plan idea classified as buildable now (56), owner-gated
  (12) or closed by rule, with what the owner needs to provide.

### Changed

- File-type registry: `.ics` added as `export` (114 extensions, 4 export; the
  JSON and CSV notes were updated too) and `docs/file-types.md` regenerated;
  counts in `docs/content-policy.md` and `content.test.ts` follow.
- `docs/content-policy.md` gained the signature inspection policy section;
  `docs/roadmap.md`, `README.md`, `AGENTS.md`, `docs/MEASUREMENT_PIPELINE.md`,
  `docs/BIFROST_INTEGRATION.md`, `docs/plans/README.md` and
  `docs/recommendations.md` (R25, R34, R39, R48, R58, R67, R68, R87, R94, R100
  marked shipped; `.14` paragraph added) were updated.
- Content data changed (signature table, file-type registry), so
  `CONTENT_VERSION` moved with the release. No state-schema change.

### Verification

- `npm run check` — PASS: web typecheck, core typecheck, Vitest 436 tests in 31
  files, production Vite build.
- `node scripts/write-file-types-doc.mjs --check` and
  `node scripts/write-signatures-doc.mjs --check` — PASS.
- `python services/sidecar-python/extractor.py --selftest` — PASS (8 checks,
  synthetic 64×48 PPM frames).
- `git diff --check` — clean.
- Relative link check — PASS: 208 relative links in 42 Markdown files, 0 broken.
- `npm run typecheck -w @sage-forge/content` — FAIL on the pre-existing
  Node-type errors in `content.test.ts` (not part of `npm run check`).
- In-app browser run — NOT RUN: the browser tool was not connected in this
  session; the `.14` UI paths are covered by typecheck, build and the pure core
  tests only.

## 3.0.0-remake.13 — 2026-12-25

Build-out pass: the plan-archive items that were waiting on an ADR were built in
one batch — a Forge-owned simulator and training-parity layer (ADR 0008) and
user-provided file contracts for Bifrost exports, header probing, file
signatures and an offline extractor prototype (ADR 0009). `.replay` decoding,
video frame decoding, damage OCR and any new dependency stay closed.

### Added

- **ADR 0008 — Forge-owned simulator and Track B training parity**
  (`docs/decisions/0008-forge-simulator-and-training-parity.md`):
  - `packages/core/src/fg.ts` — Track B schemas (`forge.fg-input-sequence.v1`,
    opponent profiles, dummy scripts, `forge.fg-trial.v1`, drill packs, frame
    meter) and a strict numpad parser (`parseNumpad`, `formatNumpad`,
    `sequenceToFrames`, `notationToFrames`).
  - `packages/core/src/mechanics.ts` — versioned move records
    (`forge.fg-move-record.v1`) with evidence `model` | `training-mode-observed`,
    `forgeModelMoveset()` for Forge's own `forge-trainee` actor (four moves,
    provenance marks them as placeholders, not Brawlhalla data),
    `frameMeterFromRecords`, and a change queue (`forge.fg-mechanics-change.v1`,
    `applyMechanicsChange`, `rejectMechanicsChange`) that only applies
    `training-mode-observed` changes with a written procedure.
  - `packages/core/src/sim.ts` — pure, deterministic 60 Hz platform-fighter
    simulator on one authored stage (`FORGE_STAGE`): run, double jump, dash,
    dodge, four trainee moves, hitstun/hitstop, blocking, stocks, blast zones
    and respawn; events; JSON-clonable state.
  - `packages/core/src/training.ts` — seeded RNG (`stepRng`), dummy guard
    behaviours, recorded slots, position presets, save states
    (`forge.fg-lab-snapshot.v1`), trial runner, ghosts and scripted sparring
    partners.
  - **Lab** view (`apps/web/src/features/Lab.tsx`, `IconLab`, nav entry, Help
    row, styles): shape-drawn arena, keyboard and on-screen controls, step /
    play / reset, HUD and input history, start presets, dummy guard and
    playback slots, notation entry, model-labelled frame meter, three built-in
    trials, and a pick-a-file reader card. Session-only — nothing is written to
    `localStorage` and the state schema is unchanged.
  - 59 tests in `packages/core/test/{fg,mechanics,sim,training}.test.ts`.
- **ADR 0009 — user-provided file contracts**
  (`docs/decisions/0009-user-provided-file-contracts.md`, narrowly amending
  ADRs 0004/0005/0006; dated update notes added to those three):
  - `packages/core/src/bifrost.ts` — `parseBifrostStats`,
    `parseBifrostNotesIndex`, `parseBifrostFrameLog` (candidates only, `admitted:
    false`) and `probeAvi` (RIFF/AVI header timing and dimensions, no frames),
    each bounded and provenance-stamped.
  - `packages/core/src/fileSignatures.ts` — `detectFileSignature` (24 signatures;
    six refused by name), `knownSignatures`, `classifyTextHead`, `looksLikeText`.
  - `services/sidecar-python/extractor.py` — stdlib-only, by-hand prototype
    (`0.1.0-prototype`): PPM P6 decode, colour-mask segmentation, box fitting,
    centroid tracking, damage-change self-check, `--selftest` (8 checks on
    synthetic frames) and a stubbed damage-readout OCR.
  - `services/sidecar-python/sidecar.py` manifest now lists the prototype and
    keeps `"status": "stub"`; folder README updated.
  - 16 tests in `packages/core/test/{bifrost,fileSignatures}.test.ts`.
- Docs: `docs/FORGE_SIMULATOR.md`, `docs/BIFROST_INTEGRATION.md`,
  `docs/MEASUREMENT_PIPELINE.md`.

### Changed

- `docs/decisions/README.md` index (ADRs 0008 and 0009 added, amendment notes);
  `docs/plans/README.md` statuses (client plan, unblock roadmap, file hub and
  parity, Bifrost bridge, AI and coaching); `docs/recommendations.md` note on
  plan-archive items built outside the register; `docs/roadmap.md` (Lab row,
  sidecar row, docs row, test count, open work, out-of-scope wording, pass
  note); `README.md`, `AGENTS.md`, `docs/content-policy.md`; version pins and
  `CONTENT_VERSION` moved to `3.0.0-remake.13` (content data itself unchanged).
- Help FAQ answer on frame data now says the Lab runs on labelled model
  placeholders for Forge's own trainee.

### Verification

- `npm run check` — PASS: core + web typecheck, **368 tests in 28 files**, Vite
  production build.
- `python services/sidecar-python/extractor.py --selftest` — PASS: 8 checks on
  synthetic 64×48 PPM frames; `--manifest` and `sidecar.py --manifest` printed
  valid JSON.
- `node "$TEMP/linkcheck.mjs" .` — PASS: 161 relative links in 38 Markdown
  files, 0 broken; `node scripts/write-file-types-doc.mjs --check` — PASS.
- In-app browser, Lab view (25 Dec 2026, automated tab hidden): nav entry and
  all cards rendered; Step ×5 reached `Frame 5`; a held `d` key produced
  right-arrow input chips; `99Q` was rejected ("Unknown button “Q” at position
  2"); `236P` stepped 3 frames (`↓`, `→↓`, `→L`); the built-in *Close-range
  light* trial passed; Reset returned to `Frame 0`; synthetic stats JSON,
  frame log, `MZ` file (refused) and AVI header (1280×720, 300 frames, 30.00
  fps, 10.0 s) were read correctly; `localStorage` length stayed 991.
  **Not** observed: the 60 fps Play rate (the hidden tab throttled the timer to
  about one frame per second), a screenshot
  (`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`), the native file picker, and any real
  Bifrost export or AVI file.
- `npm run typecheck -w @sage-forge/content` — FAIL as before (pre-existing
  Node-type errors in `packages/content/test/content.test.ts`; not part of
  `npm run check`).

### Not done / waiting on the owner

- Real `.replay` / `.bhreplay` decoding, video frame decoding, damage OCR and
  any vision dependency (`opencv-python` etc.) — closed or unbuilt; each needs
  a decision or approval (ADR 0009).
- A real Bifrost export, real AVI file and a real capture session to confirm
  the importer shapes and exercise the extractor beyond synthetic frames.
- No mechanics record has been promoted to `training-mode-observed`.

## 3.0.0-remake.12 — 2026-12-24

First pass built from the compatible-in-principle items in `docs/plans/`; items
that need an ADR change (replay decoding, frame extraction, a Forge simulator,
Bifrost importers, sidecar work) stay on paper.

### Added

- **Patterns in your log** (Progress, register items R45 and R46) — a new card
  from `packages/core/src/habits.ts`:
  - `timeOfDayPatterns` groups the player's own logged drills and ranked sets
    by local time of day (Morning 05:00–11:59, Afternoon 12:00–16:59, Evening
    17:00–21:59, Night 22:00–04:59) with counts and ranked win rate per bucket.
  - `practiceOutcomeHint` compares ranked sets per week in weeks with logged
    drills against weeks with ranked sets and no drills, over the last eight
    Monday–Sunday weeks; it returns nothing until there are at least two of each
    week type, and the UI words it as a hint from the log, not evidence of cause.
  - Empty state "Nothing to compare yet"; 11 tests in
    `packages/core/test/habits.test.ts`.
- **From your review notes** (Train, register item R23) — `practiceSuggestions`
  in `packages/core/src/habits.ts` reads replay notes edited in the last 30
  days, takes the area from the note's first tag or its markers (`recovery`,
  `neutral`, `decision` → composure), and suggests a matching drill (tier 1,
  then tier 2, then any in the area) from a next action or the first mistake
  marker. Up to three, newest note first, one per drill; Train lists them with
  an *Open* button and nothing opens or is logged until it is pressed.
- **Fifth practice guide** in Help (register item R52, unblock roadmap phase
  P2): *Checking a move yourself: a Training Mode observation procedure*
  (`authored`, `packages/content/data/guides.json`) — why measure it yourself,
  a repeatable setup, stepping through one run with frame step, repeating three
  runs, where to record the result, and what the procedure cannot tell you.
  Patch-independent method; bundles no frame numbers, damage values or
  true-combo claims.
- **Generated file-type capability page** (`docs/file-types.md`, plans archive
  item 9): rendered from `packages/content/data/file-types.json` by
  `scripts/file-types-doc.mjs` and `scripts/write-file-types-doc.mjs`
  (`--check` exits 1 when stale). Lists all 113 extensions in 12 categories with
  support level, counts and meaning.

### Changed

- Content tests: guides test now expects at least five guides, asserts the
  observation guide's `authored` status and that it carries no numeric frame
  claims; a new test runs `renderFileTypesDoc` and fails if `docs/file-types.md`,
  the support labels or the registry disagree.
- Help copy: guides intro and "Recently added" list the fifth guide, the
  Patterns card and the Train suggestions; Train and Progress entries in "what
  each view does" describe them; "Next up" no longer promises guided review
  templates.
- `CONTENT_VERSION`, `CONTENT_PATCH_SCOPE`, `docs/content-policy.md` (bundle
  table, registry page link), `docs/roadmap.md`, `docs/recommendations.md`
  (R23, R45, R46, R52), `docs/decisions/0007` (dated update note),
  `docs/plans/README.md` (index statuses), `README.md` and `AGENTS.md` (293
  tests in 22 files).
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.12`. Schema v3 and state format unchanged.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 293 Vitest tests in 22 files,
  production Vite build.
- `node scripts/write-file-types-doc.mjs --check` — PASS: "docs/file-types.md
  matches the registry." (113 types in 12 categories).
- In-app browser against `npm run dev` — PASS with a synthetic log: Progress
  showed *Patterns in your log* with Morning 2 drills / 1 set / 100%, Afternoon
  1 / 1 / 100%, Evening 1 / 5 / 80%, Night 0 / 0 / — and the hint "Across 4
  Monday–Sunday weeks ... averaged 1.0 ranked sets ... 2.5 (2 weeks against 2
  weeks)"; with an empty log it showed "Nothing to compare yet". Train listed
  two suggestions under *From your review notes* (next action in "Ranked loss
  vs aggressive opener", mistake marker in "Neutral reset note") and pressing
  *Open* opened the *Plan before you drift* drill runner; with an empty log the
  block was absent. Help rendered "5 guides · 33 sections", five guide articles
  and the observation guide with its Forge-authored badge and six sections;
  About showed Version `3.0.0-remake.12`. Screenshot NOT RUN (tab hidden; the
  screenshot call failed).
- Relative links — PASS: one-off script, 123 relative links in 33 Markdown
  files, 0 broken.
- `git diff --check` — PASS.
- `npm run typecheck -w @sage-forge/content` — FAIL on pre-existing Node-type
  errors in `packages/content/test/content.test.ts` (`node:fs`, `node:url`,
  `URL`, `import.meta.url`; the package tsconfig has no Node types); the added
  test produced no error. Not part of `npm run check`.
- Desktop shell runtime — NOT RUN locally (no Rust toolchain); CI runs
  `cargo check` only.

## 3.0.0-remake.11 — 2026-12-24

### Added

- **Two more practice guides in Help** (register item R52), in the same typed
  format in `packages/content/data/guides.json`:
  - *Screen and controls: set up your practice space* (`community`) — the five
    camera modes and the community pick, visibility settings, default control
    presets, gameplay toggles, display/launch options worth testing, and a
    composite starting point. Built from the Brawlhalla Wiki Settings and
    Controls pages (read 24 Dec 2026) and community posts; says "check your
    current menu", states that no measured pro-pick data exists, and lists no
    launch option that disables anti-cheat.
  - *Session structure: how long to practise and how to progress* (`authored`) —
    session lengths for about 20 / 35 / 60 minutes, the deliberate-practice
    cycle (define, isolate, execute, measure, adjust, transfer), four
    progression gates, five training targets and a worked 35-minute example.
    Forge's own words, method-level only: no numeric balance or design values
    from the Wukong manual, no legend- or weapon-specific text.

### Changed

- Guide tests in `packages/content/test/content.test.ts` now accept `authored` or
  `community` for a guide (never `verified`), assert the setup guide's source,
  menu caveat and "no measured data" limitation, and keep the weapon/legend
  example ban.
- Help copy: the guides intro reads badges per guide instead of calling all of
  them community; the balance-patch FAQ separates patch-independent content from
  the menu-based setup guide; "Recently added" lists the two guides. About
  shows the guide count from content.
- `CONTENT_PATCH_SCOPE` and the content-policy bundle table now list practice
  guides; `docs/roadmap.md`, `docs/recommendations.md` (R52 in part),
  `docs/decisions/0007` (dated update note) and `README.md` updated.
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.11`. Schema v3 unchanged.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 281 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` — PASS: Help rendered 4 guide articles
  and 27 sections ("4 guides · 27 sections"); the new cards showed badges
  "Community knowledge" (Screen and controls, 7 sections, 4 tables) and
  "Forge-authored" (Session structure, 6 sections, 2 tables); section anchor
  targets, the updated patch FAQ answer and the "Recently added" entries were
  present; About showed "4 Guides". Screenshot NOT RUN (tab hidden, no visible
  surface). The 8-column presets table scrolls horizontally inside its wrapper
  (617 px content in a 606 px box, `overflow-x: auto`).
- Relative links — PASS: one-off script, 113 relative links in 32 Markdown
  files, 0 broken.
- `git diff --check` — PASS.
- Desktop shell runtime — NOT RUN locally (no Rust toolchain); CI runs
  `cargo check` only.

## 3.0.0-remake.10 — 2026-12-24

### Added

- **Plans archive** (`docs/plans/`): a README index and six reference documents
  written from earlier planning — `client-plan.md` (hybrid real-game/Forge
  client, vision pipeline, safe Bifrost feature map), `unblock-roadmap.md`
  (v17 limitation triage, phases P0–P5), `file-hub-and-parity.md` (Track A
  registry, Track B `fg-*` schemas), `bifrost-bridge.md` (user-provided exports
  as inputs), `ai-and-coaching.md` (what an AI can and cannot do from a
  recording) and `ranked-next-steps.md` (11 ranked items). Every document
  carries a status — compatible in principle, needs an ADR change, legacy only
  or closed by rule — and nothing in it is adopted or promised.
- **Research archive** (`docs/research/`): a README index with the evidence
  labels and six notes — `guides-catalogue.md` (Steam guide sweep and what a
  catalogue would store), `pro-settings-and-controls.md`,
  `patch-11-02-meta.md` (official changes direction-only, plus the 14–15 Dec
  hotfix and the tier-list landscape), `camera-research.md`,
  `wukong-manual-notes.md` (owner-supplied manual, not in the repository) and
  `external-repos-triage.md` (14-repo first pass and second scan). Numeric
  balance and design values were deliberately not copied; nothing in the
  archive is bundled content.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.10`. Content data, schema v3 and UI code are unchanged.
- `README.md`, `AGENTS.md` and `docs/roadmap.md` index the two archives and say
  they are background reference, not rules or content.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 281 Vitest tests in 21 files,
  production Vite build.
- Relative links — PASS: one-off script, 113 relative links in 32 Markdown
  files, 0 broken.
- `git diff --check` — PASS.
- In-app browser — NOT RUN (documentation-only change; no UI or content data
  touched).
- Desktop shell runtime — NOT RUN locally (no Rust toolchain); CI runs
  `cargo check` only.

## 3.0.0-remake.9 — 2026-12-24

### Added

- **Replay-note search and filters** (register item R27) — Review's notes list
  now has a search box plus area and last-edited filters. Every word of the
  query must match the title, replay file name, summary, next action or a
  marker's text (case-insensitive); the area filter keeps notes tagged with that
  area, and *Last 7 days* / *Last 30 days* filter on when the note was last
  edited. The card title reads "N of M replay notes" while a filter is active,
  *Clear filters* resets all three, and a search with no matches shows a plain
  empty state. Area tags now appear as pills on each note. `filterReplayNotes`
  is pure core logic with unit tests; Help copy for Review updated.
- **Next-session focus from the last event debrief** (register item R18) — when
  the newest event debrief wrote a next action, Ranked's session start form
  shows it in a banner naming the event and its date, with a *Use as intention*
  button that fills the intention field (trimmed to the 160-character limit).
  `latestEventFocus` in core picks the newest debrief that wrote one, with unit
  tests.
- **Stored size and per-section clear in Settings** (register items R64, R66) —
  the Data card now shows how much space the saved state takes ("Stored size:
  2.2 KB (the JSON saved on this device)") and adds *Clear one part*: pick one of
  nine sections (training, check-ins, ranked sessions & sets, replay notes,
  bot-gate attempts, reminders, event debriefs, goals, tracked players & ladder
  cache) and confirm with a second click. Only that section is emptied; the
  player card, settings and every other section stay. `storageBytes` and
  `clearSection` are pure core helpers with unit tests, and `formatBytes` has
  web unit tests.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.9`. Content data and schema v3 are unchanged.
- `docs/roadmap.md`, `docs/recommendations.md` (R18, R27, R64, R66 shipped),
  `README.md`, `AGENTS.md` and the Help copy describe the new controls; test
  counts updated and the Help FAQ now has 16 questions.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 281 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` with a synthetic state (3 replay notes,
  1 event with a next action, 1 tracked player, 1 ranked session) — PASS:
  Review search `spacing` → 1 of 3, multi-word `gap EDGE` (marker text +
  summary) → 1 of 3, `zzz` → 0 with "No notes match these filters", *Clear
  filters* restored 3; area Neutral → 2, Recovery + 7 days → 0 with the empty
  state, Recovery + 30 days → 1. Ranked showed "From your last event debrief
  (Friday Night Brawl #12, 22 Dec)" and *Use as intention* filled the intention
  field (button then disabled as "Set as your intention"); starting the session
  carried it as the active intention and ending it logged it in Recent
  sessions. Settings showed "Stored size: 2.2 KB"; clearing Replay notes armed
  as "Clear replay notes? Click again", and confirming emptied the notes while
  the event, ranked session, tracked player, player card and settings stayed
  (size 1.2 KB). Clearing Event debriefs removed the Ranked banner and kept the
  rest. The 4-second auto-disarm itself was not waited out; arm and confirm
  were clicked in one script.
- Desktop shell runtime — NOT RUN locally (no Rust toolchain).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.8 — 2026-12-24

### Added

- **Elo graph range selector** (register item R42) — Home's ranked profile card
  and Progress's Elo block now have *7 days* / *30 days* / *All* buttons for the
  Elo trend. `eloTrend` in core takes an optional `{ now, range }` window and
  keeps the latest earlier sync as the starting baseline so the window's first
  move still reads as a gain or drop; gains, drops and the summary line follow
  the selected range. Default is All; changing the range is view-only (nothing
  is re-fetched or saved), and a range with fewer than two rated syncs shows a
  note pointing back to All. Covered by new core tests; Help FAQ, README and
  roadmap updated.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.8`. Content data and schema v3 are unchanged.
- `docs/roadmap.md`, `docs/recommendations.md` (R42 shipped), `README.md` and
  the Help FAQ describe the range selector; test counts updated.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 273 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` with a synthetic 7-sync history for a
  fixture player (60, 40, 20, 10, 3, 1 days ago and just now; 1500 → 1630) —
  PASS on Home and Progress: All drew 7 points (+130, 5 gains, 1 drop), 30 days
  drew 6 (+110, 4 gains, 1 drop, baseline 1520), 7 days drew 4 (+90, 3 gains,
  0 drops, baseline 1540); `aria-pressed` followed the active button, and the
  summary and chart aria-label named the range. With only the two 40–60-day-old
  syncs left, 7 days showed the "Fewer than two rated syncs…" note and no line,
  while All still drew both points (+20).
- Desktop shell runtime — NOT RUN locally (no Rust toolchain).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.7 — 2026-12-24

### Added

- **Backup preview before restore** (register item R62) — choosing a backup
  under Settings → Data → *Restore from file* first verifies it and shows a
  preview: file name, export date, app version and counts of training sessions,
  drill results, check-ins, ranked sessions, ranked sets, replay notes, bot
  attempts, reminders, event debriefs, goals, tracked players and stats syncs.
  Older-schema files say they will be migrated; damaged, tampered or
  newer-version files show the same error a restore would raise and no preview.
  Nothing is replaced until *Restore this backup* is pressed; *Cancel* leaves
  the stored data untouched. `previewBackup` in core shares its parsing with
  `restoreFromText` and is covered by unit tests.
- **History on the restore card** — the Settings player-card form now re-syncs
  when a restore changes the stored profile, so the old draft cannot overwrite
  restored values.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.7`. Content data and schema v3 are unchanged.
- `docs/roadmap.md`, `docs/recommendations.md` (R62 shipped), `README.md`,
  Help FAQ and the Settings copy describe the preview flow; `README.md` and
  `AGENTS.md` test counts updated.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 272 Vitest tests in 21 files,
  production Vite build.
- In-app browser against `npm run dev` (Settings → Data, synthetic backup built
  from the stored state) — PASS for: valid backup shows export date, version and
  counts while stored data is unchanged; *Cancel* closes the preview with data
  untouched; *Restore this backup* replaces the state, shows the restored notice
  and updates the player-card tag; a tampered file and a schema-99 file fail
  with their error and no preview; a schema-v1 file shows the migration note
  with zero counts. The native OS file picker itself was not driven (the file
  was assigned programmatically to the input).
- Desktop shell runtime — NOT RUN locally (no Rust toolchain).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.6 — 2026-12-24

### Added

- **Train drill picker search and filters** (register item R08) — search the 20
  drills by title, summary, step or success criteria (every word must match,
  case-insensitive), narrow by area and tier, and *Surprise me* draws a random
  drill from the matching set. No match shows a plain empty state and disables
  *Surprise me*; *Clear filters* resets to all drills. `filterDrills` is pure
  core logic with unit tests; Help copy for Train updated.
- **Replay viewer browser verification** — second verification record in ADR
  0004: A–B loop wrap during live playback, −1 frame step after a pause, a
  marker added from the playhead and saved to the replay note, and a local file
  opened through the file input, all on the bundled sample clip in the in-app
  browser against `npm run dev`. The desktop webview CSP path is still NOT RUN
  (no Rust toolchain here); the earlier preview record is unchanged.

### Changed

- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.6`. Content data is unchanged (version bumped with the
  release; schema stays v3).
- `docs/roadmap.md` reflects the finished replay viewer check and the new Train
  picker; `docs/recommendations.md` R08 marked shipped; `README.md` and
  `AGENTS.md` test counts updated.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 268 Vitest tests in 21 files,
  production Vite build.
- In-app browser, Replay viewer on the sample clip — PASS for: A–B loop wraps
  during playback (A = 1.0 s, B = 1.6 s; e.g. 1.748 → 1.036 s, never paused),
  −1 frame after pausing (−0.0167 s, the 1/60 s fallback because the automated
  tab was hidden and `requestVideoFrameCallback` gave no samples), marker at
  2.0 s saved to the note, local file input opened the sample (8.008 s,
  640×360). Native OS picker dialog and the measured rvfc interval in the
  hidden tab NOT RUN.
- In-app browser, Train — PASS: 20 drills; `dash` → 5 matches; `dash` + Tier 2
  → 2; `zzz` → 0 with empty state and *Surprise me* disabled; *Clear filters*
  → 20; *Surprise me* under `dash` picked Whiff watch then Soft landings and
  opened each.
- Desktop shell runtime (window, installer, localStorage under
  `forge.sage.desktop`) — NOT RUN locally (no `cargo`/`rustc` on this machine).
- Relative links in Markdown — PASS: one-off script, see the roadmap.

## 3.0.0-remake.5 — 2026-12-24

First recorded entry; the earlier `3.0.0-remake.1`–`.4` iterations were not
logged here.

### Added

- **Local-first core** — one `localStorage` key (`sage-forge.state`, schema v3)
  with ordered v1 → v2 → v3 migrations, repair-on-load, a blocked screen for
  newer or unreadable data, and checksummed backup/restore.
- **Views** — Home (ranked mini-profile, tier banner, Elo trend line), Train
  (20 authored drills, scoring, timers, drill log, *Surprise me*), Ranked
  (session and set logging, opponent observations, stopping rule, event
  debriefs), Tracker (Brawlhalla v1 API lookup by player ID, up to 12 tracked
  players, cached 1v1/2v2/3v3/solo 2v2 ladders, filters, CSV export, power
  rankings), Review (replay notes with `.forge.json` sidecar export/import),
  Replays (local video playback, frame step, marker rail, session-only A–B
  loop, bundled synthetic sample clip), Progress (Elo graph, rating stats,
  dimensions, goals, Monday-first calendar, in-app reminders), Library
  (provenance-first articles, legend roster with official portraits, legend
  cards with PNG export, compare and roll), Help (six-step loop, 22-term
  glossary, shortcuts, 15-question FAQ, two community practice guides),
  Settings (stats sync, legend refresh, exports, backup/restore, reduce
  motion, four themes), About.
- **Content** — 20 drills, 5 bot gates, 8 library articles, 2 practice guides,
  49 legends, 14 weapons (12 API-confirmed, 2 community tags), 113 file types,
  each with provenance. Content version `3.0.0-remake.5`.
- **Desktop shell** — Tauri 2 wrapper in `apps/desktop` (no custom commands,
  `core:default` only, CSP restricted to `https://api.brawlhalla.com` plus the
  app's own assets). `cargo check` passes in CI; the window has not been
  launched yet.
- **Sidecar contract** — stdlib-only Python stub in `services/sidecar-python`
  printing a JSON capability manifest (`--manifest`); not started by the app.
- **Repo plumbing** — GitHub Actions `CI` (`.github/workflows/ci.yml`: web
  check on Node 20 and Tauri `cargo check`), `AGENTS.md`, `CHANGELOG.md`,
  `.editorconfig`, `.gitattributes` (LF text, binary media), `docs/recommendations.md`,
  `scripts/verify-roster.mjs`.

### Changed

- The v3 remake lives at the repository root; the earlier PowerShell/FastAPI
  v17 application is kept on the `legacy/v17-app` branch.
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.5` (previously `.1` in the manifests, `.3` for
  `APP_VERSION`, `.5` for content, `3.0.0` for Tauri).
- Documentation corrected to match the code: content version in
  `docs/content-policy.md`, ADR 0006 status with a dated update note, the
  live-API note in `docs/roadmap.md`, and register rows R81, R88, R89 and R98.
  The README gained a documentation index and a versioning section.
- The initials unit test (`apps/web/src/shared/format.test.ts`) uses neutral
  sample names instead of a player tag.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 263 Vitest tests in 21 files,
  production Vite build.
- `node scripts/verify-roster.mjs` — PASS against the live API and CMS: 49/49
  legends matched on name, weapon pair and base stats; 49/49 portraits
  byte-identical.
- GitHub Actions CI — first run 51596359394 and run 51597260139 passed both
  jobs (`web`, `desktop`).
- Preview browser smoke — PASS: 11 views rendered in the preview browser (Home,
  Train, Ranked, Tracker, Review, Replays, Progress, Library, Help, Settings,
  About) and the Replay viewer decoded and played the bundled sample clip. The
  desktop window and browser-side live API calls were NOT RUN; see
  [`docs/roadmap.md`](docs/roadmap.md) for the unverified parts.
- Relative links in Markdown — PASS: one-off script, 60 links in 18 files,
  0 broken.
