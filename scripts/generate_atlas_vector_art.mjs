// Atlas vector art generator (v9.1.0) — produces the local artwork set for
// the Legend Atlas "Local vector art" mode: one deterministic, hand-authored
// SVG stand-in per legend. Zero third-party assets: every shape is generated
// here from the legend's own reference row (name hash → palette, weapons →
// crossed glyphs, stats → bar lengths). Output is committed under
// assets/img/atlas-vector/ and the atlas-ui toggle reads it from there.
//
// Honesty: each SVG carries the caption "generated stand-in · not official
// artwork" so the mode can never be mistaken for © Blue Mammoth Games /
// Ubisoft portraits.
//
// Usage: node scripts/generate_atlas_vector_art.mjs

import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ATLAS_LEGENDS } from "../src/atlas-legends-data.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT_DIR = path.join(ROOT, "assets", "img", "atlas-vector");

// 15 Brawlhalla weapons → abstract glyph builders on a 60x160 local canvas
// (drawn diagonally behind the silhouette). Original shapes only.
const WEAPON_GLYPHS = {
  Sword: `<rect x="26" y="18" width="8" height="98" rx="3"/><rect x="12" y="108" width="36" height="9" rx="4"/><rect x="24" y="117" width="12" height="26" rx="4"/>`,
  Greatsword: `<rect x="20" y="14" width="20" height="102" rx="6"/><rect x="6" y="110" width="48" height="10" rx="5"/><rect x="22" y="120" width="16" height="24" rx="5"/>`,
  Spear: `<rect x="27" y="30" width="6" height="120" rx="3"/><path d="M30 4 L40 30 L30 24 L20 30 Z"/>`,
  "Rocket Lance": `<rect x="22" y="34" width="16" height="88" rx="8"/><path d="M30 0 L44 36 L16 36 Z"/><path d="M12 44 L22 56 L12 68 Z"/><path d="M48 44 L38 56 L48 68 Z"/>`,
  Hammer: `<rect x="26" y="52" width="8" height="98" rx="4"/><rect x="6" y="18" width="48" height="36" rx="8"/>`,
  Axe: `<rect x="26" y="52" width="8" height="98" rx="4"/><path d="M30 14 C58 22 60 44 46 54 L30 50 Z"/><path d="M30 14 C2 22 0 44 14 54 L30 50 Z"/>`,
  Scythe: `<rect x="26" y="40" width="7" height="110" rx="3"/><path d="M30 34 C64 30 78 62 58 86 C74 60 62 42 30 44 Z"/>`,
  Bow: `<path d="M14 6 C58 44 58 106 14 148" fill="none" stroke-width="9" stroke-linecap="round"/><line x1="14" y1="6" x2="14" y2="148" stroke-width="4"/>`,
  Katars: `<rect x="14" y="30" width="9" height="84" rx="4"/><rect x="37" y="30" width="9" height="84" rx="4"/><rect x="10" y="112" width="17" height="10" rx="3"/><rect x="33" y="112" width="17" height="10" rx="3"/>`,
  Gauntlets: `<rect x="12" y="44" width="36" height="44" rx="14"/><rect x="20" y="88" width="20" height="34" rx="9"/><rect x="18" y="30" width="10" height="18" rx="4"/><rect x="32" y="30" width="10" height="18" rx="4"/>`,
  Blasters: `<rect x="8" y="56" width="44" height="14" rx="7"/><rect x="8" y="84" width="44" height="14" rx="7"/><rect x="44" y="52" width="12" height="10" rx="3"/><rect x="44" y="96" width="12" height="10" rx="3"/>`,
  Cannon: `<rect x="14" y="52" width="42" height="24" rx="12"/><circle cx="14" cy="64" r="14"/>`,
  Orb: `<circle cx="30" cy="64" r="24"/><ellipse cx="30" cy="64" rx="40" ry="13" fill="none" stroke-width="5"/>`,
  "Battle Boots": `<path d="M14 40 h18 v52 c0 6 4 10 12 12 h-34 c-6 -2 -8 -8 -8 -14 Z"/><path d="M36 40 h14 v46 c8 4 10 14 4 20 h-22 c6 -6 4 -14 -4 -18 Z"/>`,
};

function hashName(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function legendPalette(name) {
  const hue = hashName(name) % 360;
  const complementary = (hue + 150) % 360;
  return {
    hue,
    bgTop: `hsl(${hue} 55% 17%)`,
    bgBottom: `hsl(${complementary} 48% 9%)`,
    glow: `hsl(${hue} 85% 62%)`,
    silhouette: `hsl(${hue} 30% 8%)`,
    rim: `hsl(${hue} 80% 55%)`,
    weapon: `hsl(${complementary} 45% 30%)`,
    weaponRim: `hsl(${complementary} 70% 58%)`,
  };
}

function weaponGlyphPair(weapons, palette) {
  const glyphs = (weapons ?? []).slice(0, 2).map((weapon) => WEAPON_GLYPHS[weapon]).filter(Boolean);
  const drawn = glyphs.length ? glyphs : [WEAPON_GLYPHS.Sword, WEAPON_GLYPHS.Hammer];
  const left = `<g transform="translate(52 96) rotate(-38 30 80) scale(0.62)" fill="${palette.weaponRim}" stroke="${palette.weapon}" stroke-width="4">${drawn[0]}</g>`;
  const right = `<g transform="translate(128 96) rotate(38 30 80) scale(0.62)" fill="${palette.weaponRim}" stroke="${palette.weapon}" stroke-width="4">${drawn[1] ?? drawn[0]}</g>`;
  return left + right;
}

function statBars(legend, palette) {
  // The published stat table becomes four short bars — data the row already carries.
  const stats = [
    ["STR", legend.stats.strength],
    ["DEX", legend.stats.dexterity],
    ["DEF", legend.stats.defense],
    ["SPD", legend.stats.speed],
  ];
  return stats.map(([label, value], index) => {
    const y = 352 + index * 16;
    const filled = Math.round((value / 10) * 66);
    return `<text x="24" y="${y + 8}" fill="${palette.glow}" font-family="monospace" font-size="9">${label}</text>` +
      `<rect x="46" y="${y + 2}" width="66" height="6" rx="3" fill="${palette.silhouette}" stroke="${palette.rim}" stroke-width="0.6"/>` +
      `<rect x="46" y="${y + 2}" width="${filled}" height="6" rx="3" fill="${palette.glow}" opacity="0.85"/>`;
  }).join("");
}

function legendVectorSvg(legend) {
  const palette = legendPalette(legend.name);
  const initials = legend.name.slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 440" width="320" height="440" role="img" aria-label="${legend.name} — generated vector stand-in, not official artwork">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${palette.bgTop}"/>
      <stop offset="1" stop-color="${palette.bgBottom}"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.5" cy="0.42" r="0.6">
      <stop offset="0" stop-color="${palette.glow}" stop-opacity="0.5"/>
      <stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="320" height="440" fill="url(#bg)"/>
  <circle cx="160" cy="184" r="140" fill="url(#halo)"/>
  ${weaponGlyphPair(legend.weapons, palette)}
  <g fill="${palette.silhouette}" stroke="${palette.rim}" stroke-width="3">
    <circle cx="160" cy="150" r="52"/>
    <path d="M84 316 C84 240 118 210 160 210 C202 210 236 240 236 316 Z"/>
  </g>
  <circle cx="160" cy="150" r="52" fill="none" stroke="${palette.glow}" stroke-width="1.6" opacity="0.65"/>
  <text x="160" y="330" text-anchor="middle" fill="${palette.glow}" font-family="monospace" font-size="44" font-weight="bold" letter-spacing="6">${initials}</text>
  ${statBars(legend, palette)}
  <text x="160" y="356" text-anchor="middle" fill="${palette.rim}" font-family="monospace" font-size="13">${legend.name.toUpperCase()} · ${(legend.weapons ?? []).join(" + ").toUpperCase()}</text>
  <rect x="0" y="416" width="320" height="24" fill="${palette.silhouette}"/>
  <text x="160" y="432" text-anchor="middle" fill="${palette.glow}" font-family="monospace" font-size="9">FORGE VECTOR · generated stand-in · not official artwork</text>
</svg>
`;
}

mkdirSync(OUT_DIR, { recursive: true });
let written = 0;
for (const legend of ATLAS_LEGENDS) {
  const svg = legendVectorSvg(legend);
  const out = path.join(OUT_DIR, `${legend.id}.svg`);
  writeFileSync(out, svg, "utf8");
  written += 1;
}
console.log(`Wrote ${written} vector stand-ins to ${OUT_DIR}`);
if (ATLAS_LEGENDS.length !== written) {
  console.error("Legend count mismatch — refusing to finish.");
  process.exit(1);
}
