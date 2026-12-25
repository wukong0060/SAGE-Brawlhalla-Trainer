#!/usr/bin/env node
/**
 * Generates SAGE FORGE's desktop app icon (the amber shield mark on a dark tile).
 *
 *   node scripts/gen-app-icon.mjs
 *
 * Output:
 *   apps/desktop/src-tauri/icons/icon.png   (512×512 app icon source for `tauri icon`)
 *   apps/web/public/icons/icon-512.png      (PWA manifest icon)
 *   apps/web/public/icons/icon-192.png      (PWA manifest icon)
 *
 * No dependencies: a tiny analytic rasteriser + PNG encoder on top of node:zlib.
 * Rank banners and weapon icons in apps/web/public are official Brawlhalla
 * artwork (see README), not generated here.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------ */
/* PNG encoding                                                        */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ */
/* Colour helpers                                                      */
/* ------------------------------------------------------------------ */

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lighten = (c, t) => mix(c, [255, 255, 255], t);
const darken = (c, t) => mix(c, [10, 10, 16], t);

/* ------------------------------------------------------------------ */
/* Shapes: coordinates run x ∈ [-1, 1], y ∈ [-1, 1] (y grows down)     */
/* ------------------------------------------------------------------ */

const HW = 0.78; // shield half-width
const TOP = -0.88;
const SHOULDER = 0.18;
const TIP = 0.94;
const CORNER = 0.26;

/** Inside the shield? Also returns a rough signed margin (positive inside). */
function shield(x, y) {
  const ax = Math.abs(x);
  if (y < TOP || y > TIP) return -1;
  if (y <= SHOULDER) {
    const cy = TOP + CORNER;
    const cx = HW - CORNER;
    // Straight top edge, straight sides, rounded top corners.
    if (ax <= cx || y >= cy) return Math.min(HW - ax, y - TOP);
    const dx = ax - cx;
    const dy = y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    return Math.min(CORNER - d, y - TOP);
  }
  const t = (y - SHOULDER) / (TIP - SHOULDER);
  const half = HW * Math.pow(Math.max(0, 1 - t * t), 0.62);
  return half - ax;
}

function insideShield(x, y) {
  return shield(x, y) >= 0;
}

/** Inside the shield scaled about (cx, cy) — used for rims. */
function insideScaled(x, y, s, cx = 0, cy = 0.02) {
  return insideShield(cx + (x - cx) / s, cy + (y - cy) / s);
}

function insideRhombus(x, y, cx, cy, a, b) {
  return Math.abs(x - cx) / a + Math.abs(y - cy) / b <= 1;
}

function insideRoundRect(x, y, half, top, bottom, r) {
  if (x < -half || x > half || y < top || y > bottom) return false;
  const cx = half - r;
  const cy = top + r;
  if (Math.abs(x) <= cx || y >= cy) return true;
  const dx = Math.abs(x) - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

/* ------------------------------------------------------------------ */
/* Shield shading                                                      */
/* ------------------------------------------------------------------ */

function crestSample(x, y, color, opts) {
  const { valhallan = false, scale = 1 } = opts;
  // Outer soft glow in the tier colour.
  const m = shield(x, y);
  if (m < 0) {
    const g = 1 - Math.min(1, -m / 0.075);
    if (g > 0) return [...lighten(color, 0.25), 0.2 * g * g];
    return [0, 0, 0, 0];
  }
  if (!insideScaled(x, y, scale, 0, 0.02)) {
    // Outside the scaled crest (only used for the smaller icon crest).
    const g = 1 - Math.min(1, -m / 0.075);
    return g > 0 ? [...lighten(color, 0.25), 0.2 * g * g] : [0, 0, 0, 0];
  }

  const s = (x, yy) => [0 + (x - 0) / scale, 0.02 + (yy - 0.02) / scale];
  const [sx, sy] = s(x, y);

  // Vertical gradient: lit top → deep bottom, plus a diagonal sheen.
  const g = clamp01((sy + 0.88) / 1.82);
  let rgb = mix(lighten(color, 0.42), darken(color, 0.4), Math.pow(g, 1.15));
  const sheen = clamp01(1 - Math.abs(sx * 0.55 + sy * 0.85 + 0.15) / 0.16);
  rgb = lighten(rgb, 0.22 * sheen * (1 - g * 0.6));
  const spot = Math.max(0, 1 - Math.hypot(sx + 0.28, sy + 0.52) / 0.55);
  rgb = lighten(rgb, 0.2 * spot * spot);

  // Dark outer edge for definition.
  if (!insideScaled(x, y, scale * 0.94, 0, 0.02)) rgb = mix(rgb, darken(color, 0.72), 0.55);
  // Bright inner rim.
  else if (!insideScaled(x, y, scale * 0.86, 0, 0.02)) {
    rgb = g < 0.55 ? lighten(rgb, 0.42 * (1 - g)) : darken(rgb, 0.18);
  }

  // Emblem: a diamond ring (plus three stars for Valhallan).
  const emblemTop = valhallan ? 0.02 : -0.05;
  const emblemB = valhallan ? 0.34 : 0.4;
  const inOuter = insideRhombus(sx, sy, 0, emblemTop, 0.3, emblemB);
  const inHole = insideRhombus(sx, sy, 0, emblemTop, 0.135, emblemB * 0.55);
  let inEmblem = inOuter && !inHole;
  if (valhallan) {
    for (const px of [-0.21, 0, 0.21]) {
      if (insideRhombus(sx, sy, px, px === 0 ? -0.6 : -0.53, 0.075, 0.1)) inEmblem = true;
    }
  }
  if (inEmblem) {
    const eg = clamp01((sy - (emblemTop - emblemB)) / (2 * emblemB));
    const white = mix([255, 255, 255], lighten(color, 0.8), 0.35 + eg * 0.35);
    rgb = mix(rgb, white, 0.95);
  }
  return [rgb[0], rgb[1], rgb[2], 1];
}

/* ------------------------------------------------------------------ */
/* Rasterise                                                           */
/* ------------------------------------------------------------------ */

function renderIcon(SIZE = 512) {
  const SS = 3;
  const bgTop = hex('#23232e');
  const bgBottom = hex('#101016');
  const amber = hex('#e9a23b');
  const out = new Uint8Array(SIZE * SIZE * 4);
  for (let py = 0; py < SIZE; py += 1) {
    for (let px = 0; px < SIZE; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const u = (px + (sx + 0.5) / SS) / SIZE;
          const v = (py + (sy + 0.5) / SS) / SIZE;
          const x = u * 2 - 1;
          const y = v * 2 - 1;
          let cr = 0;
          let cg = 0;
          let cb = 0;
          let ca = 0;
          // Rounded-square tile.
          if (insideRoundRect(u - 0.5, v - 0.5, 0.46, -0.46, 0.46, 0.2)) {
            const bg = mix(bgTop, bgBottom, clamp01(v));
            const glow = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.42) / 0.55);
            [cr, cg, cb] = lighten(bg, 0.16 * glow * glow);
            ca = 1;
            // Amber crest at 0.62 scale, centred a touch above the tile centre.
            const cx = (x - 0) / 0.62;
            const cy = (y + 0.05) / 0.62;
            const [sr, sg, sb, sa] = crestSample(cx, cy, amber, {});
            if (sa > 0) {
              cr = sr * sa + cr * (1 - sa);
              cg = sg * sa + cg * (1 - sa);
              cb = sb * sa + cb * (1 - sa);
              ca = Math.min(1, ca + sa);
            }
          }
          r += cr * ca;
          g += cg * ca;
          b += cb * ca;
          a += ca;
        }
      }
      const n = SS * SS;
      const alpha = a / n;
      const i = (py * SIZE + px) * 4;
      if (alpha > 0) {
        out[i] = Math.round(clamp01(r / a / 255) * 255);
        out[i + 1] = Math.round(clamp01(g / a / 255) * 255);
        out[i + 2] = Math.round(clamp01(b / a / 255) * 255);
        out[i + 3] = Math.round(clamp01(alpha) * 255);
      }
    }
  }
  return { size: SIZE, data: out };
}

/* ------------------------------------------------------------------ */
/* Write file                                                          */
/* ------------------------------------------------------------------ */

const iconsDir = join(ROOT, 'apps/desktop/src-tauri/icons');
const webIconsDir = join(ROOT, 'apps/web/public/icons');
mkdirSync(iconsDir, { recursive: true });
mkdirSync(webIconsDir, { recursive: true });
for (const [file, size] of [
  [join(iconsDir, 'icon.png'), 512],
  [join(webIconsDir, 'icon-512.png'), 512],
  [join(webIconsDir, 'icon-192.png'), 192],
]) {
  const icon = renderIcon(size);
  writeFileSync(file, encodePng(icon.size, icon.size, icon.data));
  console.log(`wrote ${file}`);
}
