// @vitest-environment node
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';
import postcss, { type Root } from 'postcss';
import tailwindcss from 'tailwindcss';
import { colorScheme, colorSchemeMeta } from '../../app/lib/colorScheme';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));
const tailwindConfig = createRequire(import.meta.url)(`${themeRoot}tailwind.config.cjs`);

/** global.scss compiled. Sass drops the quotes in `[data-color-scheme='dark']`. */
function globalTokens(): Root {
  const { css } = sass.compile(`${themeRoot}app/styles/01-settings/global.scss`);
  return postcss.parse(css);
}

/** Declarations of the rules for exactly `selector`, optionally only inside `@media <media>`. */
function declsFor(root: Root, selector: string, media?: string): Record<string, string> {
  const decls: Record<string, string> = {};
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return;
    const parent = rule.parent;
    const inMedia = parent?.type === 'atrule' ? (parent as { params: string }).params : undefined;
    if (inMedia !== media) return;
    rule.walkDecls((decl) => {
      decls[decl.prop] = decl.value;
    });
  });
  return decls;
}

async function utilities(raw: string): Promise<string> {
  const result = await postcss([
    tailwindcss({ ...tailwindConfig, content: [{ raw }], corePlugins: { preflight: false } }),
  ]).process('@tailwind utilities;', { from: undefined });
  return result.css;
}

describe('dark_mode setting', () => {
  it('reads the dropdown as a string or as [{ value }]', () => {
    expect(colorScheme('dark')).toBe('dark');
    expect(colorScheme([{ value: 'system' }])).toBe('system');
    expect(colorScheme([{ value: 'light', label: 'فاتح' }])).toBe('light');
  });

  it('is light when unset or unknown, so existing stores do not change', () => {
    expect(colorScheme(undefined)).toBe('light');
    expect(colorScheme(null)).toBe('light');
    expect(colorScheme([])).toBe('light');
    expect(colorScheme('sepia')).toBe('light');
  });

  it('tells the browser which canvas to paint before the CSS loads', () => {
    expect(colorSchemeMeta('light')).toBe('light');
    expect(colorSchemeMeta('dark')).toBe('dark');
    expect(colorSchemeMeta('system')).toBe('light dark');
  });
});

describe('colour tokens', () => {
  it("keep Tailwind's own grays in light mode", () => {
    const root = declsFor(globalTokens(), ':root');
    expect(root['--gray-100']).toBe('243 244 246');
    expect(root['--gray-900']).toBe('17 24 39');
    expect(root['--color-surface']).toBe('255 255 255');
  });

  it('flip the grays when the merchant picks dark', () => {
    const dark = declsFor(globalTokens(), 'html[data-color-scheme=dark]');
    expect(dark['color-scheme']).toBe('dark');
    // gray-100 becomes a dark tone and gray-900 a light one.
    expect(dark['--gray-100']).toBe('32 34 34');
    expect(dark['--gray-900']).toBe('238 240 240');
    expect(dark['--color-surface']).toBe('29 31 31');
  });

  it('follow the device only under `system`', () => {
    const system = declsFor(
      globalTokens(),
      'html[data-color-scheme=system]',
      '(prefers-color-scheme: dark)'
    );
    expect(system['--gray-100']).toBe('32 34 34');
    // Outside the media query `system` sets nothing: a light device sees the light theme.
    expect(declsFor(globalTokens(), 'html[data-color-scheme=system]')).toEqual({});
  });

  it('only paint the body in dark, leaving light mode untouched', () => {
    const tokens = globalTokens();
    expect(declsFor(tokens, 'body')).toEqual({});
    expect(declsFor(tokens, 'html[data-color-scheme=dark] body')['background-color']).toBe(
      'rgb(var(--color-page))'
    );
  });
});

describe('Tailwind', () => {
  it('compiles gray utilities to the tokens, opacity modifiers included', async () => {
    const css = await utilities('bg-gray-100 text-gray-700/50');
    expect(css).toContain('rgb(var(--gray-100) / var(--tw-bg-opacity, 1))');
    expect(css).toContain('rgb(var(--gray-700) / 0.5)');
  });

  it('adds semantic colours for new code', async () => {
    const css = await utilities('bg-surface bg-surface-alt text-main text-muted border-line bg-page');
    for (const name of ['surface', 'surface-alt', 'main', 'muted', 'line', 'page']) {
      expect(css).toContain(`var(--color-${name})`);
    }
  });

  it('makes `bg-white` the surface colour, the engine\'s included, but keeps white text white', async () => {
    const css = await utilities('bg-white text-white border-white bg-[#fff]');
    expect(css).toMatch(/\.bg-white \{[^}]*rgb\(var\(--color-surface\)/);
    expect(css).toMatch(/\.text-white \{[^}]*rgb\(255 255 255/);
    expect(css).toMatch(/\.border-white \{[^}]*rgb\(255 255 255/);
    // A fixed white for what must stay white (a brand logo's backdrop).
    expect(css).toMatch(/\.bg-\\\[\\#fff\\\] \{[^}]*rgb\(255 255 255/);
  });

  it('applies `dark:` for dark, and for system only on a dark device', async () => {
    const css = await utilities('dark:bg-surface');
    expect(css).toContain(':is([data-color-scheme="dark"] *)');
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\)\s*\{\s*\.dark\\:bg-surface:is\(\[data-color-scheme="system"\] \*\)/
    );
  });
});

describe('form fields', () => {
  it('take the surface colour in dark mode, below utilities', async () => {
    const { css } = sass.compile(`${themeRoot}app/styles/01-settings/global.scss`);
    const result = await postcss([
      tailwindcss({ ...tailwindConfig, content: [{ raw: 'bg-gray-50' }] }),
    ]).process(`@tailwind base;\n${css}\n@tailwind utilities;`, { from: undefined });
    const out = result.css;

    const forms = out.indexOf('input:where([type=\'text\'])');
    const dark = out.indexOf(':where(html[data-color-scheme=dark]) :is(');
    const utility = out.indexOf('.bg-gray-50');
    // After the forms plugin's white, before the utilities, so `bg-gray-50` on a field still wins.
    expect(forms).toBeGreaterThan(-1);
    expect(dark).toBeGreaterThan(forms);
    expect(utility).toBeGreaterThan(dark);
  });
});

describe('migrated styles', () => {
  // Files moved onto the colour tokens. A raw white here paints a white box in
  // dark mode; use `bg-surface` (white in light mode) instead.
  const migrated = [
    '04-components/header.scss',
    '04-components/menus.scss',
    '04-components/mobile-account-sheet.scss',
    '04-components/mobile-page-title.scss',
    '04-components/mobile-bottom-bar.scss',
  ];

  it.each(migrated)('%s has no hard-coded white surface', (file) => {
    const source = readFileSync(`${themeRoot}app/styles/${file}`, 'utf8');
    expect(source).not.toMatch(/\bbg-white\b/);
    expect(source).not.toMatch(/background(-color)?:\s*(#fff\b|#ffffff\b|white\b)/i);
  });
});
