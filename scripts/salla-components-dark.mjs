// Generates app/styles/05-utilities/salla-components-dark.generated.scss: dark-mode
// overrides for the Salla web components (`<salla-*>`), whose CSS ships with
// literal colours and reads no colour token.
//
// Every rule in the installed components' CSS that paints a neutral colour (white,
// a grey, black) gets a copy, under a dark page, with that colour swapped for the
// theme token of the same lightness: `--theme-surface` for white backgrounds, the
// `--gray-*` scale (which flips in dark mode) for greys. Brand and status colours
// (primary, red, green, amber) are left alone. Light mode is untouched.
//
// It also covers the Salla Tailwind preset's `dark:` greys (skeletons, comment
// form, coupon card…), written for Tailwind's palette, which the flipped
// `--gray-*` scale would turn light.
//
//   pnpm gen:dark-components            write the file
//   pnpm gen:dark-components --check    exit 1 when it is out of date
//
// tests/styles/color-scheme.test.ts runs the check, so a component upgrade that
// changes their CSS fails the tests until the file is regenerated.
import { readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const themeRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = join(themeRoot, 'app/styles/05-utilities/salla-components-dark.generated.scss');

/**
 * Component classes the theme styles for dark mode itself (or renders, through the
 * engine, on the theme's tokens). A rule that names one is left out.
 */
export const HAND_STYLED = {
  's-search': 'salla-search-dark.scss',
  's-user-menu': 'user-menu.scss',
  's-list-tile-item': 'footer contacts: restyled onto the footer by the theme',
  's-payments-list-item': 'footer payment logos: restyled onto the footer by the theme',
  's-metadata-box': 'metadata.scss',
  's-social-share-list': "on the product gallery's share button (product.scss)",
  's-product-card-entry': 'the engine renders the product card on the theme tokens',
  's-product-card-wishlist-btn': 'part of the engine product card',
};

/** Tailwind's grays, the light values of the theme's `--gray-*` tokens. */
const GRAYS = [
  ['50', [249, 250, 251]],
  ['100', [243, 244, 246]],
  ['200', [229, 231, 235]],
  ['300', [209, 213, 219]],
  ['400', [156, 163, 175]],
  ['500', [107, 114, 128]],
  ['600', [75, 85, 99]],
  ['700', [55, 65, 81]],
  ['800', [31, 41, 55]],
  ['900', [17, 24, 39]],
  ['950', [3, 7, 18]],
];

const COLOR_PROPS = new Set([
  'color',
  'background-color',
  'background',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-inline-start-color',
  'border-inline-end-color',
  'outline-color',
  'fill',
  'stroke',
]);

/** The `--gray-*` tokens' dark values (global.scss, `dark-color-tokens`). */
const DARK_GRAYS = [
  ['50', [24, 26, 26]],
  ['100', [32, 34, 34]],
  ['200', [46, 49, 49]],
  ['300', [66, 70, 70]],
  ['400', [107, 112, 112]],
  ['500', [140, 145, 145]],
  ['600', [170, 175, 175]],
  ['700', [200, 204, 204]],
  ['800', [222, 225, 225]],
  ['900', [238, 240, 240]],
  ['950', [248, 249, 249]],
];

const lightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** The `--gray-*` step whose value in `scale` is closest in lightness to `L`. */
function nearestGray(scale, L) {
  let best = scale[0];
  for (const g of scale) {
    if (Math.abs(lightness(g[1]) - L) < Math.abs(lightness(best[1]) - L)) best = g;
  }
  return best[0];
}

/** `{ rgb, alpha }` for a plain colour value, or null for anything else. */
function parseColor(value) {
  const v = value.trim().toLowerCase();
  if (v === 'white') return { rgb: [255, 255, 255], alpha: null };
  if (v === 'black') return { rgb: [0, 0, 0], alpha: null };
  let m = v.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let hex = m[1];
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join('');
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const alpha = hex.length === 8 ? String(+(parseInt(hex.slice(6), 16) / 255).toFixed(3)) : null;
    return { rgb, alpha };
  }
  m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[/,]\s*(.+?))?\s*\)$/);
  if (m) return { rgb: [+m[1], +m[2], +m[3]], alpha: m[4] ?? null };
  return null;
}

/** A literal alpha below 1 (not a `var(--tw-*-opacity, 1)`). */
const translucent = (alpha) => alpha != null && !alpha.startsWith('var(') && parseFloat(alpha) < 1;

/** The token value replacing a neutral colour for `prop`, or null to leave it. */
function darkValue(prop, value) {
  const important = /!important\s*$/i.test(value);
  const raw = value.replace(/\s*!important\s*$/i, '');
  const color = parseColor(raw);
  if (!color) return null;
  const { rgb, alpha } = color;
  if (Math.max(...rgb) - Math.min(...rgb) > 30) return null; // a hue: brand or status colour

  const isBackground = prop === 'background' || prop === 'background-color';
  const L = lightness(rgb);
  let token;
  if (L >= 252) {
    // White: a surface behind content becomes the dark surface. White text, icons
    // and see-through white (on a photo or a coloured badge) stay white.
    if (translucent(alpha)) return null;
    if (isBackground || prop.startsWith('border') || prop === 'outline-color') token = 'theme-surface';
    else return null;
  } else if (isBackground || prop.startsWith('border') || prop === 'outline-color' ? L < 128 : L > 160) {
    // A dark background or border, or light text or icon, in the component's
    // light design is deliberate: a dark bar, a scrim, text on a photo. It stays.
    return null;
  } else {
    // The grey of the same lightness; flips with the --gray-* tokens.
    token = `gray-${nearestGray(GRAYS, L)}`;
  }
  const out = alpha ? `rgb(var(--${token}) / ${alpha})` : `rgb(var(--${token}))`;
  return important ? `${out} !important` : out;
}

/** The CSS strings Stencil inlines in each component module (`const xCss = "…"`). */
function componentCss(dir) {
  const sheets = [];
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.js')) continue;
    const source = readFileSync(join(dir, file), 'utf8');
    for (const m of source.matchAll(/const \w+Css = ("(?:[^"\\]|\\.)*");/g)) {
      sheets.push({ file, css: JSON.parse(m[1]) });
    }
  }
  return sheets;
}

// `dark:!bg-gray-600` is Tailwind's important modifier: the override is !important too.
const DARK_UTILITY = /(?:^|\s)dark:(!?)(bg|text|border)-gray-(\d+)(?=\s|$)/g;
const UTILITY_PROP = { bg: 'background-color', text: 'color', border: 'border-color' };

/**
 * The Salla Tailwind preset (in tailwind.config.cjs `plugins`) gives some
 * component classes `dark:` greys written for Tailwind's own palette, where
 * `gray-700` is dark. The theme's grays flip in dark mode, so those come out
 * light. Each becomes the dark token as light as the preset meant.
 * Returns `[selector, declarations]` pairs.
 */
function presetDarkUtilities() {
  const preset = realpathSync(join(themeRoot, 'node_modules/@salla.sa/twilight-tailwind-theme'));
  const applies = []; // [selector, @apply string]
  const walk = (node, selector) => {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('@apply')) applies.push([selector, key.slice(7)]);
      else if (value && typeof value === 'object') {
        const next = !selector ? key : key.includes('&') ? key.replace(/&/g, selector) : `${selector} ${key}`;
        walk(value, next);
      }
    }
  };
  walk(JSON.parse(readFileSync(join(preset, 'utilities-v2.json'), 'utf8')), '');
  const globals = readFileSync(join(preset, 'global-utilities.js'), 'utf8');
  for (const m of globals.matchAll(/'([^']+)':\s*\{\s*'@apply ([^']+)'/g)) applies.push([m[1], m[2]]);

  const out = [];
  for (const [selector, apply] of applies) {
    const allImportant = /!important/.test(apply);
    const decls = [...apply.matchAll(DARK_UTILITY)].map(([, bang, kind, step]) => {
      const important = allImportant || bang ? ' !important' : '';
      const meant = GRAYS.find(([s]) => s === step)?.[1];
      if (!meant) return null;
      return `${UTILITY_PROP[kind]}: rgb(var(--gray-${nearestGray(DARK_GRAYS, lightness(meant))}))${important}`;
    });
    if (decls.length && decls.every(Boolean)) out.push([selector, decls.join('; ')]);
  }
  return out;
}

const handStyled = (selector) =>
  Object.keys(HAND_STYLED).some((c) => new RegExp(`\\.${c}(?![\\w-])|\\.${c}-`).test(selector));

/** Selectors that can take the dark prefix: not the document itself or a shadow host. */
const prefixable = (s) => !/^(html|:root|body|:host)\b/.test(s) && !s.includes('::slotted');

/**
 * Tailwind colour utilities some component CSS carries (`.bg-white`, `.text-gray-700`).
 * The theme's own Tailwind already makes those follow dark mode, and a dark rule
 * naming one would be copied by every `@apply` of it in the theme's SCSS onto
 * that rule's selector (Tailwind carries compound rules over), overriding the
 * theme's own choices. Left out.
 */
const UTILITY_CLASS = /\.(?:bg|text|border|fill|stroke|from|via|to|ring|divide|outline|placeholder)-[\w[\]#/.%-]+/;
const namesUtility = (s) => UTILITY_CLASS.test(s);

export function generate() {
  const react = realpathSync(join(themeRoot, 'node_modules/@salla.sa/twilight-components-react'));
  const dir = join(dirname(react), 'twilight-components', 'dist', 'esm');
  const blocks = new Map(); // media ('' for none) -> Map(declarations -> Set(selectors))

  for (const { css } of componentCss(dir)) {
    let root;
    try {
      root = postcss.parse(css);
    } catch {
      continue;
    }
    root.walkRules((rule) => {
      const parent = rule.parent;
      let media = '';
      if (parent.type === 'atrule') {
        if (parent.name !== 'media' || parent.parent.type !== 'root') return;
        media = parent.params;
      } else if (parent.type !== 'root') return;

      const decls = [];
      rule.each((node) => {
        if (node.type !== 'decl' || !COLOR_PROPS.has(node.prop)) return;
        const dark = darkValue(node.prop, node.important ? `${node.value} !important` : node.value);
        if (dark) decls.push(`${node.prop}: ${dark}`);
      });
      if (!decls.length) return;

      const selectors = rule.selectors.filter((s) => prefixable(s) && !handStyled(s) && !namesUtility(s));
      if (!selectors.length) return;
      const key = decls.join('; ');
      if (!blocks.has(media)) blocks.set(media, new Map());
      const byDecls = blocks.get(media);
      if (!byDecls.has(key)) byDecls.set(key, new Set());
      selectors.forEach((s) => byDecls.get(key).add(s));
    });
  }

  // The preset's own `dark:` rules are `.x:is([data-color-scheme=dark] *)`
  // (0,2,0), so their overrides take the full `html[data-color-scheme=…]` prefix
  // (0,2,1) to beat them; `html:where(…)` alone would lose.
  const preset = new Map(); // declarations -> Set(selectors)
  for (const [selector, decls] of presetDarkUtilities()) {
    if (!preset.has(decls)) preset.set(decls, new Set());
    preset.get(decls).add(selector);
  }

  const ruleText = (scheme, selectors, decls, indent, strong = false) => {
    const prefix = strong ? `html[data-color-scheme='${scheme}']` : `html:where([data-color-scheme='${scheme}'])`;
    const sel = [...selectors]
      .sort()
      .map((s) => `${indent}${prefix} ${s}`)
      .join(',\n');
    const body = decls
      .split('; ')
      .map((d) => `${indent}  ${d};`)
      .join('\n');
    return `${sel} {\n${body}\n${indent}}`;
  };

  const out = [
    `/* GENERATED by scripts/salla-components-dark.mjs — do not edit; run
   \`pnpm gen:dark-components\` after upgrading @salla.sa/twilight-components.

   Salla web components in dark mode: each neutral colour their CSS hard-codes,
   swapped for the theme token of the same lightness under a dark page (the
   setting, or the device under \`system\`), and the Salla Tailwind preset's
   \`dark:\` greys (meant for Tailwind's palette) put on the flipped scale.
   Hand-styled components and Tailwind utilities are left out: see the script.

   \`html:where(…)\` adds only an element to the component rule's specificity:
   enough to beat it, not a theme rule that restyles the same class with one
   more class, so the theme's choice wins. The preset overrides use the full
   \`html[data-color-scheme=…]\` prefix to beat the preset's own \`dark:\` rules. */`,
  ];
  const medias = [...blocks.keys()].sort();
  for (const scheme of ['dark', 'system']) {
    for (const media of medias) {
      const rules = [...blocks.get(media).entries()].sort(([a], [b]) => (a < b ? -1 : 1));
      const conditions = [scheme === 'system' ? '(prefers-color-scheme: dark)' : '', media].filter(Boolean);
      const indent = conditions.length ? '  ' : '';
      const text = rules.map(([decls, sels]) => ruleText(scheme, sels, decls, indent)).join('\n\n');
      out.push(conditions.length ? `@media ${conditions.join(' and ')} {\n${text}\n}` : text);
    }
    const presetRules = [...preset.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
    const indent = scheme === 'system' ? '  ' : '';
    const text = presetRules.map(([decls, sels]) => ruleText(scheme, sels, decls, indent, true)).join('\n\n');
    out.push(scheme === 'system' ? `@media (prefers-color-scheme: dark) {\n${text}\n}` : text);
  }
  return `${out.join('\n\n')}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const css = generate();
  if (process.argv.includes('--check')) {
    const current = readFileSync(OUTPUT, 'utf8');
    if (current !== css) {
      console.error('salla-components-dark.generated.scss is out of date: run pnpm gen:dark-components');
      process.exit(1);
    }
  } else {
    writeFileSync(OUTPUT, css);
    console.log(`wrote ${OUTPUT} (${(css.length / 1024).toFixed(1)} KB)`);
  }
}
