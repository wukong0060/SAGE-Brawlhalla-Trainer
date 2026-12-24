import { LEGEND_CARD_HEIGHT, LEGEND_CARD_WIDTH, type LegendRecord } from '@sage-forge/core';
import { WEAPON_ICON_IDS } from '@sage-forge/content';
import { legendPortraitSrc } from './legend';
import { weaponIconSrc } from './weapon';
import { drawLegendCard, type CardImages } from './legendCardDraw';

/**
 * Draws a game-style legend card (portrait, weapon icons, stat bars) onto a
 * canvas and returns it as a PNG blob. Everything is drawn from the artwork
 * already bundled in this app — no network, no third-party library. The
 * drawing itself lives in legendCardDraw.ts so it can be checked outside a
 * browser.
 */

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderLegendCardPng(legend: LegendRecord): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = LEGEND_CARD_WIDTH;
  canvas.height = LEGEND_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the card (no 2D canvas).');

  const images: CardImages = { portrait: await loadImage(legendPortraitSrc(legend.id)), weapons: {} };
  for (const id of legend.weaponIds.slice(0, 2)) {
    if ((WEAPON_ICON_IDS as readonly string[]).includes(id)) {
      images.weapons[id] = await loadImage(weaponIconSrc(id));
    }
  }

  drawLegendCard(ctx, legend, images);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The card image could not be created on this device.'));
    }, 'image/png');
  });
}
