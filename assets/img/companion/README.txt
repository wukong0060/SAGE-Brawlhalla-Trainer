Hattori Companion mascot art — original Forge vector interpretations of
Brawlhalla's Hattori in the Forge Bifrost palette. NOT official artwork.
The official portrait (assets/img/atlas/hattori.webp) ships separately
with recorded provenance in docs/ASSET_SOURCES.json. Regenerate with:
  node scripts/generate_companion_art.mjs

Generated files:
 - hattori-idle.svg (2446 B)
 - hattori-attentive.svg (2439 B)
 - hattori-talking.svg (2519 B)
 - hattori-coaching.svg (2563 B)
 - hattori-celebrating.svg (2872 B)
 - hattori-napping.svg (2724 B)
 - hattori-alarmed.svg (2837 B)

v12.4.0 additions (original AI-generated interpretations, NOT official art):
 - hattori-companion-art.webp (33.2 KB) — chibi demon-fox samurai mascot,
   animated avatar in the Coach Workspace hero (src/coach-view.js/.css).
   Generated 2026-11-24 from a text prompt with the Forge image pipeline;
   provenance recorded in docs/ASSET_SOURCES.json (originalForgeArt).
 - The seven hattori-*.svg state files above remain the state-driven mascot
   art (see src/companion/mascot.js); the v12.4.0 motion layer in
   src/companion/companion.css animates them per state, reduced-motion aware.

v15.0.0 update (2026-11-26): the generated hattori-companion-art.webp avatar
and the companion-banner.webp banner are RETIRED from every UI surface per
the customer's no-AI-art directive. The coach avatar and hero band now use
official Brawlhalla assets (assets/img/atlas/hattori.webp portrait,
assets/img/hero/roster-group.webp banner). Both retired files stay archived
here with provenance in docs/ASSET_SOURCES.json; they render nowhere
(pinned by tests/companion-art-motion.test.js).
