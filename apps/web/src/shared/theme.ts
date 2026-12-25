import { DEFAULT_THEME, THEME_IDS, isThemeId, type ThemeId } from '@sage-forge/core';

/** Presentation data for each selectable theme. The colours themselves live in styles/tokens.css. */
export interface ThemeInfo {
  id: ThemeId;
  label: string;
  summary: string;
  /** Preview colours: page background, panel, accent. Only used for the picker swatch. */
  swatch: readonly [string, string, string];
  /** Colour of the chrome spine (sidebar / mobile bars), used for the browser theme-color meta. */
  themeColor: string;
  scheme: 'dark' | 'light';
}

export const THEMES: Record<ThemeId, ThemeInfo> = {
  midnight: { id: 'midnight', label: 'Midnight', summary: 'Dark navy with a cobalt accent.', swatch: ['#070b14', '#111a2b', '#6b8bff'], themeColor: '#05080f', scheme: 'dark' },
  noir: { id: 'noir', label: 'Noir', summary: 'Warm charcoal, copper accent, serif headings.', swatch: ['#0a0a0c', '#131318', '#e9a23b'], themeColor: '#08080a', scheme: 'dark' },
  arena: { id: 'arena', label: 'Arena', summary: 'Sharp game-like panels, ember-orange glow, uppercase headings.', swatch: ['#08090b', '#17181d', '#ff6a2b'], themeColor: '#060708', scheme: 'dark' },
  paper: { id: 'paper', label: 'Blueprint paper', summary: 'Light drafting paper with navy ink.', swatch: ['#e9eef4', '#ffffff', '#2445cf'], themeColor: '#0e1a2e', scheme: 'light' },
  contrast: { id: 'contrast', label: 'High contrast', summary: 'Black surfaces, white ink, yellow accent, stronger borders.', swatch: ['#000000', '#0b0b0b', '#ffd400'], themeColor: '#000000', scheme: 'dark' },
};

/** Picker order: the dark default first. */
export const THEME_ORDER: readonly ThemeId[] = THEME_IDS;

export { DEFAULT_THEME, isThemeId };

function setMeta(name: string, content: string): void {
  const el = document.head.querySelector(`meta[name="${name}"]`);
  if (el) el.setAttribute('content', content);
}

/** Mirror a theme onto <html data-theme> and the browser colour hints. */
export function applyTheme(id: ThemeId): void {
  const info = THEMES[id] ?? THEMES[DEFAULT_THEME];
  const root = document.documentElement;
  if (root.dataset.theme !== info.id) root.dataset.theme = info.id;
  root.style.colorScheme = info.scheme;
  setMeta('color-scheme', info.scheme);
  setMeta('theme-color', info.themeColor);
}
