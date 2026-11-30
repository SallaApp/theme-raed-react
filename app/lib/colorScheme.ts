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
