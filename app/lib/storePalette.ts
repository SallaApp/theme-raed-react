/**
 * The merchant's colour scheme: the colours twilight.json declares under `identity.colors`, which
 * the store hands to the theme as the `color_scheme` setting (one hex value per colour id). They
 * become the `--palette-*` values the light colour tokens read (01-settings/global.scss); dark
 * mode keeps its own colours.
 */

/** The colours the theme draws with when a store sets none: a scheme left at them changes nothing. */
export const PALETTE_DEFAULTS = {
  background: '#ffffff',
  surface: '#ffffff',
  text: '#231f1e',
} as const;

type Rgb = [number, number, number];

function rgbOf(value: unknown): Rgb | null {
  if (typeof value !== 'string') return null;
  const hex = value.trim().replace(/^#/, '');
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (from: Rgb, to: Rgb, share: number): Rgb =>
  from.map((v, i) => Math.round(v + (to[i] - v) * share)) as Rgb;
const channels = (rgb: Rgb) => rgb.join(' ');
const hexOf = (rgb: Rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const same = (a: Rgb, b: Rgb) => a.every((v, i) => v === b[i]);

// How far each gray sits from the background towards the text, close to Tailwind's grays on white.
const GRAYS: [step: number, share: number][] = [
  [50, 0.02],
  [100, 0.05],
  [200, 0.1],
  [300, 0.18],
  [400, 0.35],
  [500, 0.5],
  [600, 0.62],
  [700, 0.75],
  [800, 0.85],
  [900, 0.93],
  [950, 0.97],
];

/**
 * The `--palette-*` custom properties for a `color_scheme` setting: the page, the surface (header,
 * cards, menus, popups), the text, and the lines, muted text and grays mixed from page and text.
 * None while all three are the defaults, so a store that never picked other colours keeps the
 * theme's exact look.
 */
export function paletteVars(scheme: unknown): Record<string, string> {
  const colors = scheme && typeof scheme === 'object' ? (scheme as Record<string, unknown>) : {};
  const fallbackPage = rgbOf(PALETTE_DEFAULTS.background) as Rgb;
  const fallbackSurface = rgbOf(PALETTE_DEFAULTS.surface) as Rgb;
  const fallbackInk = rgbOf(PALETTE_DEFAULTS.text) as Rgb;
  const page = rgbOf(colors.background) ?? fallbackPage;
  const surface = rgbOf(colors.surface) ?? fallbackSurface;
  const ink = rgbOf(colors.text) ?? fallbackInk;
  if (same(page, fallbackPage) && same(surface, fallbackSurface) && same(ink, fallbackInk)) return {};

  const vars: Record<string, string> = {
    '--palette-page': channels(page),
    '--palette-surface': channels(surface),
    '--palette-surface-alt': channels(mix(page, ink, 0.05)),
    '--palette-line': channels(mix(page, ink, 0.12)),
    '--palette-main': channels(ink),
    '--palette-main-hex': hexOf(ink),
    '--palette-muted': channels(mix(ink, page, 0.45)),
  };
  for (const [step, share] of GRAYS) vars[`--palette-gray-${step}`] = channels(mix(page, ink, share));
  return vars;
}

/** The stylesheet for a `color_scheme` setting, or '' when it changes nothing. */
export function paletteCss(scheme: unknown): string {
  const declarations = Object.entries(paletteVars(scheme))
    .map(([name, value]) => `${name}:${value};`)
    .join('');
  return declarations ? `:root{${declarations}}` : '';
}
