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
// Green and red follow the theme (see correct / wrong below): the brand
// shades were 3.4:1 and 4.4:1 against white, and too dark on the dark cards.
export const GREEN = 'var(--tm-correct)';
export const RED = 'var(--tm-wrong)';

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
  // All three greys clear 4.5:1 on the page and card backgrounds; the old
  // muted2 / muted3 measured 3.5 and 2.5.
  muted1: '#55627C',
  muted2: '#5F6B85',
  muted3: '#66728C',
  navyInk: NAVY,
  navy2Ink: NAVY_2,
  // Text on a navyInk fill. White on light navy; in dark mode navyInk turns
  // pale blue, where white text fell to 2.1:1 contrast.
  onNavy: '#FFFFFF',
  // Orange as text. Brand orange on white is 2.4:1, so text uses a deeper
  // shade of it; fills keep the brand orange.
  orangeInk: '#A8530E',
  // Text on an orange fill. White on brand orange is 2.4:1; near-black is 7.6.
  onOrange: '#0F1626',
  correct: '#17804F',
  wrong: '#C03535',
  // Text on a correct / wrong fill.
  onStatus: '#FFFFFF',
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
  muted1: '#B4BED2',
  muted2: '#A3AEC5',
  muted3: '#8E9BB5',
  navyInk: '#8FB3EE',
  navy2Ink: '#9DBBEE',
  onNavy: '#0F1626',
  orangeInk: '#F0912D',
  onOrange: '#0F1626',
  correct: '#3CC486',
  wrong: '#F07171',
  onStatus: '#0F1626',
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
