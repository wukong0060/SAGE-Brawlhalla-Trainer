#!/usr/bin/env node
/**
 * Generates the Hattori Companion mascot art — seven original Forge vector
 * states (idle, attentive, talking, coaching, celebrating, napping, alarmed).
 *
 * These are ORIGINAL vector interpretations of Brawlhalla's Hattori drawn in
 * the Forge Bifrost palette — they are NOT official artwork and every file
 * embeds a caption saying so. Zero third-party assets are downloaded; the
 * generator only writes local SVG files next to the official portrait that
 * ships separately with its own recorded provenance (docs/ASSET_SOURCES.json).
 *
 * Usage: node scripts/generate_companion_art.mjs
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "assets", "img", "companion");
const CAPTION = "original Forge interpretation · not official artwork";

const PALETTE = Object.freeze({
  body: "#1A2130",
  bodyEdge: "rgba(0,229,255,0.38)",
  mask: "#10141F",
  horn: "#FF3B5C",
  hornEdge: "rgba(255,59,92,0.55)",
  ember: "#FFB800",
  emberDim: "rgba(255,184,0,0.35)",
  cyan: "#00E5FF",
  cyanDim: "rgba(0,229,255,0.30)",
  violet: "#A78BFA",
  cloth: "#232B3E",
  clothEdge: "rgba(167,139,250,0.30)",
  text: "#93A2BC"
});

/** Shared oni-ninja silhouette. `pose` swaps a few drawn groups. */
function mascot({ horns = "up", eyes = "calm", mouth = "closed", arms = "rest", extras = [], glow = PALETTE.cyanDim, captionY = 196 }) {
  const hornPaths = {
    up: `<path d="M64 40 L54 16 L62 34 Z" fill="${PALETTE.horn}"/><path d="M96 40 L106 16 L98 34 Z" fill="${PALETTE.horn}"/>`,
    flare: `<path d="M62 40 L42 10 L60 32 Z" fill="${PALETTE.horn}"/><path d="M98 40 L118 10 L100 32 Z" fill="${PALETTE.horn}"/><path d="M64 38 L50 22 L62 33 Z" fill="${PALETTE.ember}" opacity="0.7"/><path d="M96 38 L110 22 L98 33 Z" fill="${PALETTE.ember}" opacity="0.7"/>`,
    sleep: `<path d="M64 42 L58 24 L63 36 Z" fill="${PALETTE.horn}" opacity="0.75"/><path d="M96 42 L102 24 L97 36 Z" fill="${PALETTE.horn}" opacity="0.75"/>`
  };
  const eyeSets = {
    calm: `<ellipse cx="66" cy="62" rx="6" ry="3.2" fill="${PALETTE.cyan}"/><ellipse cx="94" cy="62" rx="6" ry="3.2" fill="${PALETTE.cyan}"/>`,
    sharp: `<path d="M58 60 L74 63 L60 66 Z" fill="${PALETTE.cyan}"/><path d="M102 60 L86 63 L100 66 Z" fill="${PALETTE.cyan}"/>`,
    wide: `<circle cx="66" cy="62" r="4.6" fill="${PALETTE.cyan}"/><circle cx="94" cy="62" r="4.6" fill="${PALETTE.cyan}"/>`,
    happy: `<path d="M60 63 Q66 57 72 63" stroke="${PALETTE.cyan}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M88 63 Q94 57 100 63" stroke="${PALETTE.cyan}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    closed: `<path d="M60 62 Q66 66 72 62" stroke="${PALETTE.text}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M88 62 Q94 66 100 62" stroke="${PALETTE.text}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
  };
  const mouths = {
    closed: `<path d="M74 78 Q80 81 86 78" stroke="${PALETTE.text}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    open: `<ellipse cx="80" cy="79" rx="6" ry="4" fill="${PALETTE.mask}" stroke="${PALETTE.hornEdge}"/><path d="M75 77 L80 83 L85 77" stroke="${PALETTE.text}" stroke-width="1.6" fill="none"/>`,
    smile: `<path d="M72 76 Q80 84 88 76" stroke="${PALETTE.text}" stroke-width="2" fill="none" stroke-linecap="round"/>`
  };
  const armSets = {
    rest: `<path d="M44 108 Q38 126 46 140" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M116 108 Q122 126 114 140" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    point: `<path d="M44 108 Q38 126 46 140" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M114 106 L146 84" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="150" cy="81" r="6" fill="${PALETTE.ember}"/>`,
    up: `<path d="M46 106 L34 74" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M114 106 L128 72" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="130" cy="66" r="7" fill="${PALETTE.ember}"/><circle cx="130" cy="66" r="12" fill="${PALETTE.emberDim}"/>`,
    crossed: `<path d="M46 116 Q80 128 114 116" stroke="${PALETTE.bodyEdge}" stroke-width="9" fill="none" stroke-linecap="round"/>`
  };
  const extraLayers = extras.join("\n    ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 210" width="160" height="210" role="img" aria-label="Hattori companion mascot — ${CAPTION}">
  <title>Hattori companion (${CAPTION})</title>
  <defs>
    <radialGradient id="aura" cx="50%" cy="42%" r="55%">
      <stop offset="0%" stop-color="${PALETTE.cyan}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="${PALETTE.cyan}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="80" cy="88" r="72" fill="url(#aura)"/>
  <g>
    <!-- oni horns -->
    <g stroke="${PALETTE.hornEdge}" stroke-width="1.4" stroke-linejoin="round">${hornPaths[horns]}</g>
    <!-- head -->
    <path d="M56 44 Q80 34 104 44 L106 74 Q100 92 80 92 Q60 92 54 74 Z" fill="${PALETTE.mask}" stroke="${PALETTE.bodyEdge}" stroke-width="1.6"/>
    <!-- oni mask crest -->
    <path d="M62 50 L80 44 L98 50 L94 58 L80 54 L66 58 Z" fill="${PALETTE.cloth}" stroke="${PALETTE.clothEdge}"/>
    <g>${eyeSets[eyes]}</g>
    <g>${mouths[mouth]}</g>
    <!-- scarf / fire cloth -->
    <path d="M60 92 Q80 102 100 92 L96 118 Q80 126 64 118 Z" fill="${PALETTE.cloth}" stroke="${PALETTE.clothEdge}"/>
    <path d="M64 118 Q70 138 62 152" stroke="${PALETTE.ember}" stroke-width="3" fill="none" opacity="0.65" stroke-linecap="round"/>
    <!-- torso -->
    <path d="M62 94 Q80 88 98 94 L104 150 Q80 160 56 150 Z" fill="${PALETTE.body}" stroke="${PALETTE.bodyEdge}" stroke-width="1.6"/>
    <!-- forge sigil -->
    <path d="M80 112 L88 126 L80 140 L72 126 Z" fill="none" stroke="${PALETTE.ember}" stroke-width="2"/>
    <circle cx="80" cy="126" r="3" fill="${PALETTE.emberDim}"/>
    ${armSets[arms]}
    ${extraLayers}
  </g>
  <text x="80" y="${captionY}" text-anchor="middle" font-family="monospace" font-size="7.5" fill="${PALETTE.text}">${CAPTION}</text>
</svg>
`;
}

const STATES = Object.freeze({
  "hattori-idle": mascot({
    horns: "up", eyes: "calm", mouth: "closed", arms: "rest",
    extras: [`<path d="M118 60 Q126 54 122 46" stroke="${PALETTE.ember}" stroke-width="2.4" fill="none" opacity="0.7" stroke-linecap="round"/>`]
  }),
  "hattori-attentive": mascot({
    horns: "up", eyes: "wide", mouth: "closed", arms: "crossed",
    extras: [`<circle cx="80" cy="88" r="40" fill="none" stroke="${PALETTE.cyan}" stroke-width="1.4" opacity="0.5" stroke-dasharray="6 7"><animateTransform attributeName="transform" type="rotate" from="0 80 88" to="360 80 88" dur="9s" repeatCount="indefinite"/></circle>`]
  }),
  "hattori-talking": mascot({
    horns: "up", eyes: "calm", mouth: "open", arms: "crossed",
    extras: [`<circle cx="122" cy="44" r="3.4" fill="${PALETTE.cyan}"/><circle cx="132" cy="36" r="4.6" fill="${PALETTE.cyanDim}" stroke="${PALETTE.cyan}" stroke-width="1.2"/><circle cx="142" cy="26" r="5.8" fill="${PALETTE.cyanDim}" stroke="${PALETTE.cyan}" stroke-width="1.2"/>`]
  }),
  "hattori-coaching": mascot({
    horns: "up", eyes: "sharp", mouth: "open", arms: "point",
    extras: [`<rect x="132" y="88" width="4" height="52" rx="2" fill="${PALETTE.violet}" opacity="0.85"/><path d="M136 88 L136 70 L152 79 Z" fill="${PALETTE.violet}" opacity="0.9"/>`]
  }),
  "hattori-celebrating": mascot({
    horns: "flare", eyes: "happy", mouth: "smile", arms: "up",
    extras: [`<circle cx="34" cy="52" r="3" fill="${PALETTE.ember}"/><circle cx="142" cy="46" r="3.6" fill="${PALETTE.ember}"/><circle cx="122" cy="30" r="2.6" fill="${PALETTE.cyan}"/><path d="M24 96 Q34 88 44 96" stroke="${PALETTE.ember}" stroke-width="2" fill="none" opacity="0.6"/>`]
  }),
  "hattori-napping": mascot({
    horns: "sleep", eyes: "closed", mouth: "closed", arms: "rest",
    extras: [`<text x="118" y="46" font-family="monospace" font-size="13" fill="${PALETTE.violet}">z</text><text x="128" y="34" font-family="monospace" font-size="10" fill="${PALETTE.violet}" opacity="0.8">z</text><text x="136" y="24" font-family="monospace" font-size="8" fill="${PALETTE.violet}" opacity="0.6">z</text>`]
  }),
  "hattori-alarmed": mascot({
    horns: "flare", eyes: "wide", mouth: "open", arms: "up",
    extras: [`<circle cx="80" cy="88" r="46" fill="none" stroke="${PALETTE.horn}" stroke-width="2" opacity="0.75"><animate attributeName="opacity" values="0.75;0.25;0.75" dur="1.6s" repeatCount="indefinite"/></circle><path d="M80 16 L84 26 L76 26 Z" fill="${PALETTE.ember}"/>`]
  })
});

const README_LINES = [
  "Hattori Companion mascot art — original Forge vector interpretations of",
  "Brawlhalla's Hattori in the Forge Bifrost palette. NOT official artwork.",
  "The official portrait (assets/img/atlas/hattori.webp) ships separately",
  "with recorded provenance in docs/ASSET_SOURCES.json. Regenerate with:",
  "  node scripts/generate_companion_art.mjs"
];

await mkdir(OUT_DIR, { recursive: true });
const written = [];
for (const [name, svg] of Object.entries(STATES)) {
  const file = path.join(OUT_DIR, `${name}.svg`);
  await writeFile(file, svg, "utf8");
  written.push(`${name}.svg (${Buffer.byteLength(svg, "utf8")} B)`);
}
await writeFile(path.join(OUT_DIR, "README.txt"), `${README_LINES.join("\n")}\n\nGenerated files:\n${written.map((w) => ` - ${w}`).join("\n")}\n`, "utf8");
console.log(`Wrote ${written.length} mascot SVGs + README to assets/img/companion/`);
for (const line of written) console.log(` - ${line}`);
