import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { paletteCss } from '../../lib/storePalette';

/**
 * The merchant's colour scheme (`color_scheme` setting) as the `--palette-*` values the light
 * colour tokens read. Rendered before the header so the first paint has it, and from the theme
 * settings so a scheme previewed in the store design studio shows without a reload.
 */
export function StorePalette() {
  const { theme } = useTwilight();
  const css = paletteCss(theme?.settings?.color_scheme);
  return css ? (
    <style data-store-palette data-testid="store-palette-style">
      {css}
    </style>
  ) : null;
}
