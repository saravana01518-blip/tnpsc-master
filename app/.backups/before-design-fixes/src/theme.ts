/**
 * Brand tokens, read straight off the prototype (TNPSC Quiz v2.dc.html).
 *
 * Deep navy is the structural colour, flame orange the single accent for
 * progress and action, white cards on a cool grey ground. Poppins over
 * Noto Sans Tamil.
 */

export const NAVY = '#1B3A72';
export const NAVY_2 = '#2B4E8F';
export const ORANGE = '#F0912D';
export const GREEN = '#1E9E62';
export const RED = '#D64545';

export const SANS = 'Poppins, system-ui, sans-serif';
export const TAMIL = '"Noto Sans Tamil", Poppins, system-ui, sans-serif';

/** The prototype swapped these wholesale between light and dark. */
export const LIGHT = {
  pageBg: '#F4F6FB',
  cardBg: '#ffffff',
  cardBorder: '#E4EAF5',
  hairline: '#F0F3F9',
  chipBg: '#EEF2FA',
  fieldBg: '#F7F9FC',
  trackBg: '#F4F6FB',
  text: '#101828',
  muted1: '#667085',
  muted2: '#7C8AA6',
  muted3: '#93A3C2',
  navyInk: NAVY,
  navy2Ink: NAVY_2,
  // Text on a navyInk fill. White on light navy; in dark mode navyInk turns
  // pale blue, where white text fell to 2.1:1 contrast.
  onNavy: '#FFFFFF',
  errorBg: '#FEF1F1'
};

export const DARK: typeof LIGHT = {
  pageBg: '#0F1626',
  cardBg: '#1B2436',
  cardBorder: '#2C3A54',
  hairline: '#26324A',
  chipBg: '#232F46',
  fieldBg: '#1B2436',
  trackBg: '#26324A',
  text: '#EEF2FA',
  muted1: '#AEB9CE',
  muted2: '#8E9BB5',
  muted3: '#7C8AA0',
  navyInk: '#8FB3EE',
  navy2Ink: '#9DBBEE',
  onNavy: '#0F1626',
  errorBg: 'rgba(214,69,69,0.14)'
};

export type Palette = typeof LIGHT;

/** Applies the palette as CSS custom properties on <html>. */
export function applyPalette(dark: boolean) {
  const palette = dark ? DARK : LIGHT;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(palette)) {
    root.style.setProperty(`--tm-${kebab(key)}`, value);
  }
  root.style.setProperty('color-scheme', dark ? 'dark' : 'light');
}

// Capitals only. Hyphenating digits too turned muted1 into --tm-muted-1 while
// every component reads --tm-muted1, so those never received the dark values
// and secondary text kept its light-mode grey in dark mode.
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
