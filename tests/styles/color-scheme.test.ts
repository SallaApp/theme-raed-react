// @vitest-environment node
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';
import postcss, { type Root } from 'postcss';
import tailwindcss from 'tailwindcss';
import { colorScheme, colorSchemeMeta } from '../../app/lib/colorScheme';
import { PALETTE_DEFAULTS } from '../../app/lib/storePalette';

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
  it("keep Tailwind's own grays in light mode, unless the merchant's colour scheme sets others", () => {
    const root = declsFor(globalTokens(), ':root');
    expect(root['--gray-100']).toBe('var(--palette-gray-100, 243 244 246)');
    expect(root['--gray-900']).toBe('var(--palette-gray-900, 17 24 39)');
    expect(root['--theme-surface']).toBe('var(--palette-surface, 255 255 255)');
    expect(root['--main-text-color']).toBe('var(--palette-main-hex, #231f1e)');
    expect(root['--theme-footer']).toBe('var(--palette-surface-alt, 244 247 242)');
  });

  it("fall back to the colour scheme defaults the palette code starts from", () => {
    const root = declsFor(globalTokens(), ':root');
    const fallback = (value: string) => value.match(/var\(--palette-[\w-]+, ([\d ]+)\)/)?.[1];
    const channels = (hex: string) =>
      [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(' ');
    expect(fallback(root['--theme-page'])).toBe(channels(PALETTE_DEFAULTS.background));
    expect(fallback(root['--theme-surface'])).toBe(channels(PALETTE_DEFAULTS.surface));
    expect(fallback(root['--theme-main'])).toBe(channels(PALETTE_DEFAULTS.text));
  });

  it('let dark mode win over the colour scheme mapping, imported before its overrides', () => {
    const app = readFileSync(`${themeRoot}app/styles/app.scss`, 'utf8');
    const palette = app.indexOf("@import './05-utilities/store-palette';");
    expect(palette).toBeGreaterThan(-1);
    expect(palette).toBeLessThan(app.indexOf("@import './05-utilities/salla-components-dark.generated';"));
  });

  it('paint the scheme on components only in light mode', () => {
    const source = readFileSync(`${themeRoot}app/styles/05-utilities/store-palette.scss`, 'utf8');
    const { css } = sass.compileString(`$form-fields: "input";\n${source}`);
    const gated: string[] = [];
    postcss.parse(css).walkRules((rule) => {
      if (!rule.selector.includes('data-store-palette')) return;
      const media = rule.parent?.type === 'atrule' ? (rule.parent as { params: string }).params : '';
      rule.selectors.forEach((selector) =>
        gated.push(selector.includes('data-color-scheme=system') ? `${media} system` : selector),
      );
    });
    expect(gated.length).toBeGreaterThan(0);
    gated.forEach((selector) =>
      expect(selector).toMatch(/data-color-scheme=light|^\(prefers-color-scheme: light\) system$/),
    );
  });

  it('paint the page colour from the first paint on home and product', () => {
    // Home's two sheets, critical.scss and critical-header.scss, share critical-root.scss.
    ['critical.scss', 'critical-header.scss'].forEach((file) => {
      const css = readFileSync(`${themeRoot}app/styles/${file}`, 'utf8');
      expect(css).toContain("@import './critical-root';");
    });
    ['critical-root.scss', 'critical-product.scss'].forEach((file) => {
      const css = readFileSync(`${themeRoot}app/styles/${file}`, 'utf8');
      expect(css).toMatch(/\.app-inner \{\s*@apply bg-page;\s*\}/);
    });
  });

  it('flip the grays when the merchant picks dark', () => {
    const dark = declsFor(globalTokens(), 'html[data-color-scheme=dark]');
    expect(dark['color-scheme']).toBe('dark');
    // gray-100 becomes a dark tone and gray-900 a light one.
    expect(dark['--gray-100']).toBe('32 34 34');
    expect(dark['--gray-900']).toBe('238 240 240');
    expect(dark['--theme-surface']).toBe('29 31 31');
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
      'rgb(var(--theme-page))'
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
      expect(css).toContain(`var(--theme-${name})`);
    }
  });

  it('makes `bg-white` the surface colour, the engine\'s included, but keeps white text white', async () => {
    const css = await utilities('bg-white text-white border-white bg-[#fff]');
    expect(css).toMatch(/\.bg-white \{[^}]*rgb\(var\(--theme-surface\)/);
    expect(css).toMatch(/\.text-white \{[^}]*rgb\(255 255 255/);
    expect(css).toMatch(/\.border-white \{[^}]*rgb\(255 255 255/);
    // A fixed white for what must stay white (a brand logo's backdrop).
    expect(css).toMatch(/\.bg-\\\[\\#fff\\\] \{[^}]*rgb\(255 255 255/);
  });

  it('makes sale-price text (`text-red-800`) a token that lightens in dark, but keeps `bg-red-800` badges fixed', async () => {
    const css = await utilities('text-red-800 bg-red-800');
    expect(css).toMatch(/\.text-red-800 \{[^}]*rgb\(var\(--theme-sale\)/);
    expect(css).toMatch(/\.bg-red-800 \{[^}]*rgb\(153 27 27/);
    expect(declsFor(globalTokens(), ':root')['--theme-sale']).toBe('153 27 27');
    expect(declsFor(globalTokens(), 'html[data-color-scheme=dark]')['--theme-sale']).toBe('248 113 113');
  });

  it('applies `dark:` for dark, and for system only on a dark device', async () => {
    const css = await utilities('dark:bg-surface');
    expect(css).toContain(':is([data-color-scheme="dark"] *)');
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\)\s*\{\s*\.dark\\:bg-surface:is\(\[data-color-scheme="system"\] \*\)/
    );
  });
});

describe('dark primary colour', () => {
  it('swaps with its reverse on <body> in dark mode, only for a store marked color-mode-dark', () => {
    const { css } = sass.compile(`${themeRoot}app/styles/01-settings/global.scss`);
    expect(css).toMatch(
      /html \{\s*--theme-brand: var\(--color-primary\);\s*--theme-brand-reverse: var\(--color-primary-reverse\);/
    );
    const swap =
      /--color-primary: var\(--theme-brand-reverse\);\s*--color-primary-reverse: var\(--theme-brand\);/;
    const dark = css.slice(css.indexOf("html[data-color-scheme=dark] body.color-mode-dark {"));
    expect(css).toContain('html[data-color-scheme=dark] body.color-mode-dark {');
    expect(dark).toMatch(swap);
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\s*html\[data-color-scheme=system\] body\.color-mode-dark \{\s*--color-primary: var\(--theme-brand-reverse\)/
    );
  });

  it("draws the engine's white-on-primary in the reverse colour once swapped", () => {
    const decls = declsFor(globalTokens(), 'html[data-color-scheme=dark] body.color-mode-dark .bg-primary.text-white');
    expect(decls.color).toBe('var(--color-primary-reverse)');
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

  it('unticked checkboxes and radios take the surface colour; ticked keep their fill', () => {
    const { css } = sass.compile(`${themeRoot}app/styles/01-settings/global.scss`);
    const rule = css.match(
      /:where\(html\[data-color-scheme=dark\]\) :is\(\[type=checkbox\]:not\(:checked\), \[type=radio\]:not\(:checked\)\) \{\s*background-color: rgb\(var\(--theme-surface\)\);/
    );
    expect(rule).not.toBeNull();
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\s*:where\(html\[data-color-scheme=system\]\) :is\(\[type=checkbox\]:not\(:checked\)/
    );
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

describe('Salla web components in dark mode', () => {
  function compileWithGlobal(file: string): Root {
    const { css } = sass.compileString(
      `@import '01-settings/global';\n@import '${file}';`,
      { loadPaths: [`${themeRoot}app/styles`], silenceDeprecations: ['import'] }
    );
    return postcss.parse(css);
  }

  const generatedPath = `${themeRoot}app/styles/05-utilities/salla-components-dark.generated.scss`;

  it('the generated overrides match the installed components (run pnpm gen:dark-components)', async () => {
    const { generate } = await import('../../scripts/salla-components-dark.mjs');
    expect(readFileSync(generatedPath, 'utf8')).toBe(generate());
  });

  it('only ever applies under a dark page, so light mode is the components\' own CSS', () => {
    const root = postcss.parse(readFileSync(generatedPath, 'utf8'));
    root.walkRules((rule) => {
      for (const selector of rule.selectors) {
        const scheme = selector.match(/^html(?::where\()?\[data-color-scheme='(dark|system)'\]\)? /)?.[1];
        expect(scheme, selector).toBeDefined();
        if (scheme === 'system') {
          expect((rule.parent as { params?: string }).params).toContain('(prefers-color-scheme: dark)');
        }
      }
    });
  });

  it('turns white component surfaces dark and greys onto the flipping scale', () => {
    const root = postcss.parse(readFileSync(generatedPath, 'utf8'));
    const testimonial = declsFor(root, "html:where([data-color-scheme='dark']) .s-reviews-testimonial");
    expect(testimonial['background-color']).toBe(
      'rgb(var(--theme-surface) / var(--tw-bg-opacity, 1))'
    );
    const control = declsFor(root, "html:where([data-color-scheme='dark']) .s-form-control");
    expect(control['border-color']).toMatch(/^rgb\(var\(--gray-\d+\)/);
  });

  it("puts the Salla preset's dark: greys (Tailwind's palette) on the flipped scale", () => {
    const root = postcss.parse(readFileSync(generatedPath, 'utf8'));
    // The preset's `dark:bg-gray-700` skeleton: the dark step as dark as Tailwind's gray-700,
    // under the full prefix (0,2,1) to beat the preset's own `.x:is([data-color-scheme=dark] *)` (0,2,0).
    const pulse = declsFor(root, "html[data-color-scheme='dark'] .s-skeleton-pulse");
    expect(pulse['background-color']).toBe('rgb(var(--gray-300))');
    // `dark:!bg-gray-600`, the important modifier: the override is !important too.
    let starImportant = false;
    root.walkRules((rule) => {
      if (rule.selectors.includes("html[data-color-scheme='dark'] .s-skeleton-review-star")) {
        rule.walkDecls('background-color', (d) => {
          starImportant = d.value === 'rgb(var(--gray-300))' && d.important;
        });
      }
    });
    expect(starImportant).toBe(true);
  });

  it('loses to a theme rule that restyles a component class with one more class', () => {
    // `html:where(…) .x` is 0,1,1: above the component's own `.x` (0,1,0), below a
    // theme rule like `.s-block--main-links .slide--cat-entry` (0,2,0).
    const css = readFileSync(generatedPath, 'utf8');
    // No Tailwind utility either: the theme's `@apply bg-white` would copy a dark
    // `.bg-white` rule onto its own selector (how the main-links tiles got a square).
    expect(css).not.toMatch(/\) \.(bg|text|border)-[\w-]+\b/);
  });

  it('leaves hand-styled components to their own dark styles', () => {
    const css = readFileSync(generatedPath, 'utf8');
    expect(css).not.toMatch(/\.s-search-input\b/);
    expect(css).not.toMatch(/\.s-user-menu-dropdown-item\b/);
  });

  it("sets the components' own surface tokens as full colours, only in dark mode", () => {
    const tokens = globalTokens();
    // Components read `var(--color-surface, #fff)`: unset in light mode keeps their default.
    expect(declsFor(tokens, ':root')['--color-surface']).toBeUndefined();
    const dark = declsFor(tokens, 'html[data-color-scheme=dark]');
    expect(dark['--color-surface']).toBe('rgb(var(--theme-surface))');
    expect(dark['--color-surface-secondary']).toBe('rgb(var(--gray-100))');
  });

  it('gives the search modal dark styles', () => {
    const root = compileWithGlobal('05-utilities/salla-search-dark');
    const input = declsFor(root, 'html[data-color-scheme=dark] .s-search-input');
    expect(input['background-color']).toBe('rgb(var(--theme-surface))');
    const system = declsFor(
      root,
      'html[data-color-scheme=system] .s-search-results',
      '(prefers-color-scheme: dark)'
    );
    expect(system['background-color']).toBe('rgb(var(--theme-surface))');
  });
});
