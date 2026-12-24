import {
  LEGEND_CARD_HEIGHT,
  LEGEND_CARD_WIDTH,
  LEGEND_STAT_KEYS,
  LEGEND_STAT_LABELS,
  LEGEND_STAT_MAX,
  LEGEND_STAT_TOTAL,
  legendStatTotal,
  type LegendRecord,
  type LegendStatKey,
} from '@sage-forge/core';
import { getWeapon } from '@sage-forge/content';

/**
 * Pure canvas drawing for the game-style legend card (portrait, weapon icons,
 * stat bars). No DOM APIs beyond the 2D context, so the same function runs in
 * the browser (legendCard.ts) and in a Node check with a canvas shim
 * (scripts/render-legend-cards.mjs).
 */

export const LEGEND_CARD_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const STAT_SHORT: Record<LegendStatKey, string> = { strength: 'STR', dexterity: 'DEX', defense: 'DEF', speed: 'SPD' };

/** The subset of an image the card needs (DOM Image or a Node canvas image). */
export type CardImage = object;

export interface CardImages {
  portrait: CardImage | null;
  /** Weapon id → icon image (only weapons that have a bundled icon PNG). */
  weapons: Record<string, CardImage | null>;
}

export type CardContext = CanvasRenderingContext2D;

function imageSize(img: CardImage): { w: number; h: number } {
  const rec = img as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
  return { w: rec.naturalWidth ?? rec.width ?? 0, h: rec.naturalHeight ?? rec.height ?? 0 };
}

function roundRect(ctx: CardContext, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

/** Shrink the font until the text fits the given width. */
function fitFont(ctx: CardContext, text: string, weight: number, start: number, min: number, maxWidth: number): number {
  let size = start;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${LEGEND_CARD_FONT}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

export function drawLegendCard(ctx: CardContext, legend: LegendRecord, images: CardImages): void {
  const W = LEGEND_CARD_WIDTH;
  const H = LEGEND_CARD_HEIGHT;

  /* Backdrop: deep navy gradient with a faint tactical grid. */
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b1020');
  bg.addColorStop(0.6, '#121a30');
  bg.addColorStop(1, '#1a2138');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(120, 150, 220, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  /* Ember glow behind the portrait. */
  const glow = ctx.createRadialGradient(770, 330, 20, 770, 330, 330);
  glow.addColorStop(0, 'rgba(255, 106, 43, 0.34)');
  glow.addColorStop(0.55, 'rgba(255, 106, 43, 0.10)');
  glow.addColorStop(1, 'rgba(255, 106, 43, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(380, 0, W - 380, H);

  /* Top accent bar. */
  const bar = ctx.createLinearGradient(0, 0, W, 0);
  bar.addColorStop(0, '#ff6a2b');
  bar.addColorStop(0.55, '#ff9a4d');
  bar.addColorStop(1, 'rgba(255, 154, 77, 0)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 6);

  /* Official portrait PNG, bottom-aligned on the right. */
  if (images.portrait) {
    const { w: pw, h: ph } = imageSize(images.portrait);
    if (pw > 0 && ph > 0) {
      const targetH = 470;
      const targetW = Math.round((pw / ph) * targetH);
      const px = Math.round(770 - targetW / 2);
      const py = H - targetH - 24;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 14;
      ctx.drawImage(images.portrait as CanvasImageSource, px, py, targetW, targetH);
      ctx.restore();
    }
  }

  const left = 56;
  const colWidth = 610;

  /* Eyebrow. */
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ff8a52';
  ctx.font = `700 14px ${LEGEND_CARD_FONT}`;
  ctx.fillText('SAGE FORGE  /  LEGEND CARD', left, 66);

  /* Name. */
  ctx.fillStyle = '#f2f5fb';
  const nameSize = fitFont(ctx, legend.name, 800, 64, 34, colWidth);
  ctx.font = `800 ${nameSize}px ${LEGEND_CARD_FONT}`;
  ctx.fillText(legend.name, left, 66 + 22 + nameSize * 0.82);

  /* Sub line. */
  let y = 66 + 22 + nameSize * 0.82 + 34;
  ctx.fillStyle = '#9aa6c0';
  ctx.font = `500 15px ${LEGEND_CARD_FONT}`;
  ctx.fillText(`Brawlhalla API legend #${legend.brawlhallaId}  ·  base stats on the in-game 0–${LEGEND_STAT_MAX} scale`, left, y);

  /* Weapons: icon tiles + names. */
  y += 34;
  const tile = 74;
  const iconIds = legend.weaponIds.slice(0, 2);
  for (let i = 0; i < iconIds.length; i += 1) {
    const id = iconIds[i]!;
    const wx = left + i * 250;
    roundRect(ctx, wx, y, tile, tile, 12);
    ctx.fillStyle = '#1a2340';
    ctx.fill();
    ctx.strokeStyle = '#33406a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const iconImg = images.weapons[id] ?? null;
    if (iconImg) ctx.drawImage(iconImg as CanvasImageSource, wx + 11, y + 11, 52, 52);
    ctx.fillStyle = '#eef2fa';
    const wname = getWeapon(id)?.name ?? id;
    const wSize = fitFont(ctx, wname, 700, 21, 14, 150);
    ctx.font = `700 ${wSize}px ${LEGEND_CARD_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(wname, wx + tile + 14, y + tile / 2 - 8);
    ctx.fillStyle = '#7f8ba6';
    ctx.font = `600 11px ${LEGEND_CARD_FONT}`;
    ctx.fillText(i === 0 ? 'WEAPON ONE' : 'WEAPON TWO', wx + tile + 14, y + tile / 2 + 14);
    ctx.textBaseline = 'alphabetic';
  }

  /* Stat bars: ten blocks per stat, game-style. */
  y += tile + 34;
  const blockW = 30;
  const blockH = 15;
  const blockGap = 4;
  const barX = left + 52;
  const numberX = barX + LEGEND_STAT_MAX * (blockW + blockGap) + 16;
  for (const key of LEGEND_STAT_KEYS) {
    const value = Math.max(0, Math.min(LEGEND_STAT_MAX, legend.stats[key]));
    ctx.fillStyle = '#c9d2e6';
    ctx.font = `700 15px ${LEGEND_CARD_FONT}`;
    ctx.fillText(STAT_SHORT[key], left, y + 13);
    for (let i = 0; i < LEGEND_STAT_MAX; i += 1) {
      const bx = barX + i * (blockW + blockGap);
      roundRect(ctx, bx, y, blockW, blockH, 3);
      ctx.fillStyle = i < value ? '#ff6a2b' : '#232c48';
      ctx.fill();
    }
    ctx.fillStyle = '#f2f5fb';
    ctx.font = `800 19px ${LEGEND_CARD_FONT}`;
    ctx.fillText(String(legend.stats[key]), numberX, y + 14);
    y += 34;
  }

  /* Total line. */
  const total = legendStatTotal(legend.stats);
  ctx.fillStyle = total === LEGEND_STAT_TOTAL ? '#8fd6a4' : '#9aa6c0';
  ctx.font = `600 13px ${LEGEND_CARD_FONT}`;
  ctx.fillText(
    `Total ${total} of ${LEGEND_STAT_TOTAL}  ·  ${LEGEND_STAT_LABELS.strength}, ${LEGEND_STAT_LABELS.dexterity}, ${LEGEND_STAT_LABELS.defense}, ${LEGEND_STAT_LABELS.speed}`,
    left,
    y + 2,
  );

  /* Footer fine print, wrapped inside the left column so the portrait never covers it. */
  ctx.fillStyle = '#6e7a95';
  ctx.font = `500 12px ${LEGEND_CARD_FONT}`;
  ctx.fillText('Values as published by the public Brawlhalla Developer API,', left, H - 68);
  ctx.fillText('bundled offline with SAGE FORGE.', left, H - 50);
  ctx.fillText('Legend artwork and weapon icons © Blue Mammoth Games.', left, H - 32);
  ctx.fillText('Not affiliated with or endorsed by Blue Mammoth Games or Ubisoft.', left, H - 14);
}
