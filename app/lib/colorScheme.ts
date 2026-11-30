export type ColorScheme = 'light' | 'dark' | 'system';

/**
 * Read the `dark_mode` dropdown setting (a string, or `[{ value }]`).
 * Anything unknown or missing is `light`, so a store that never set it renders
 * exactly as before.
 */
export function colorScheme(raw: unknown): ColorScheme {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value =
    typeof first === 'string' ? first : (first as { value?: string } | undefined)?.value;
  return value === 'dark' || value === 'system' ? value : 'light';
}

/** The `dark_mode` setting from the theme's settings object, which the engine's types don't list. */
export function settingsColorScheme(settings: object | undefined): ColorScheme {
  return colorScheme((settings as { dark_mode?: unknown } | undefined)?.dark_mode);
}

/** The merchant's `logo_dark` image URL, or undefined when they set none. */
export function logoDarkUrl(settings: object | undefined): string | undefined {
  const value = (settings as { logo_dark?: unknown } | undefined)?.logo_dark;
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/**
 * The `<meta name="color-scheme">` value for a scheme. It tells the browser
 * which canvas, scrollbars and form controls to paint before the stylesheet
 * loads, so a dark page does not flash white.
 */
export function colorSchemeMeta(scheme: ColorScheme): string {
  return scheme === 'system' ? 'light dark' : scheme;
}

/** The shopper's own choice from the header toggle: a fixed scheme, or none. */
export type ShopperScheme = 'light' | 'dark';

/** Cookie holding the shopper's choice, a year, for every page of the store. */
export const SHOPPER_SCHEME_COOKIE = 'theme_color_scheme';
const SHOPPER_SCHEME_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Whether the header toggle (`dark_mode_toggle`) shows. On by default: a store
 * that hasn't saved the setting yet has it on, until the merchant turns it off.
 */
export function shopperToggleEnabled(settings: object | undefined): boolean {
  return (settings as { dark_mode_toggle?: unknown } | undefined)?.dark_mode_toggle !== false;
}

/** The shopper's choice in a `document.cookie` string, or null. */
export function readShopperScheme(cookie: string): ShopperScheme | null {
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${SHOPPER_SCHEME_COOKIE}=(light|dark)(?:;|$)`));
  return match ? (match[1] as ShopperScheme) : null;
}

/** The `Set-Cookie`-style string `document.cookie` takes to save a choice. */
export function shopperSchemeCookie(scheme: ShopperScheme): string {
  return `${SHOPPER_SCHEME_COOKIE}=${scheme}; path=/; max-age=${SHOPPER_SCHEME_MAX_AGE}; SameSite=Lax`;
}

/** What the page shows: the shopper's choice when the toggle is on, else the merchant's. */
export function effectiveScheme(
  merchant: ColorScheme,
  shopper: ShopperScheme | null,
  toggleEnabled: boolean
): ColorScheme {
  return toggleEnabled && shopper ? shopper : merchant;
}

/**
 * Inline `<head>` script for the toggle: applies the shopper's saved choice to
 * <html> and the color-scheme meta before the first paint. The server renders
 * the merchant's setting and cannot read the cookie in the shell, so without
 * this a shopper who chose dark would see the light page flash first.
 */
export function shopperSchemeScript(): string {
  return (
    `(function(d){try{var m=d.cookie.match(/(?:^|;\\s*)${SHOPPER_SCHEME_COOKIE}=(light|dark)(?:;|$)/);` +
    `if(!m)return;d.documentElement.setAttribute('data-color-scheme',m[1]);` +
    `var t=d.querySelector('meta[name="color-scheme"]');if(t)t.setAttribute('content',m[1]);` +
    `}catch(e){}})(document);`
  );
}
