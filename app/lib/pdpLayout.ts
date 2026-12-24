/** The `pdp_layout` theme setting: the page as it was (the default), or the new design. */
export type PdpLayout = 'new' | 'classic';

/** Reads `pdp_layout` the way a dropdown setting arrives: a string or `[{ value }]`. */
export function pdpLayoutOf(setting: unknown): PdpLayout {
  const value = Array.isArray(setting)
    ? (setting[0] as { value?: unknown } | undefined)?.value
    : setting;
  return value === 'new' ? 'new' : 'classic';
}
