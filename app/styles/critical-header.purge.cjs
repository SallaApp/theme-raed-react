// PostCSS step for critical-header.scss alone: keeps the rules the server's header can match, so
// the page's <h1> comes early in the HTML. critical.scss follows the header in the same response
// with every rule (FirstPaintStyle.tsx), so one dropped here is only a few kilobytes late.
const { readFileSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');

/** What the header shows before it is used. The menu drawer (HeaderNav.tsx) is not in the page until it opens. */
const SOURCES = [
  'app/components/layout/Header.tsx',
  'app/components/layout/HeaderMainMenu.tsx',
  'app/components/layout/HeaderTopnav.tsx',
  'app/components/layout/PageAdvertisements.tsx',
  'app/components/layout/ColorSchemeToggle.tsx',
  'app/components/common/StoreLogo.tsx',
];

/** Classes in the header's HTML that its source doesn't spell out. */
const RUNTIME_CLASSES = [
  // The layout's own wrapper around it (ThemeLayout.tsx).
  'app-inner',
  'flex-col',
  'min-h-full',
  'site-header--default',
  'site-header--lite',
  'site-header--home',
  'header-action--cart-empty',
  'object-cover',
  // The SDK's placeholders for the menus, the icons and the closed search.
  's-skeleton-wrapper',
  's-skeleton-pulse',
  's-skeleton-search',
  's-skeleton-circle-default',
  's-skeleton-menu-columns',
  'rounded-full',
  'rounded-md',
  'hidden',
];

/** Elements the header never prints, and states that need a visitor. */
const NEVER =
  /(^|[\s>+~,(])(input|select|textarea|table|progress|summary|optgroup|fieldset|legend|dialog|article|video|iframe|pre|code|kbd|samp|sub|sup|hr|abbr|h[2-6]|salla-[\w-]+)(?![\w-])|\[type=|\.(is-scrolled|is-open|is-stacked|loader|s-products-list|s-menu-products|site-header--product)|:(hover|focus|active|disabled|checked|focus-visible|focus-within)|::(-webkit|-moz|-ms|backdrop|placeholder|selection|file)/i;

const CLASS = /\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+)/gi;
// Values in brackets (`[src*='cdn.salla.sa']`) are not classes; Tailwind's escaped ones are.
const ATTRIBUTE = /(?<!\\)\[(?:"[^"]*"|'[^']*'|[^\]"'])*\]/g;
const ID = /#[\w-]+/;

// Tailwind writes a colour as `--tw-text-opacity:1` + `rgb(… / var(--tw-text-opacity,1))`.
const OPACITY = /\s*\/\s*var\((--tw-(?:text|bg|border)-opacity),\s*1\)/g;

/** Read by the Twilight web components and the engine, not by this sheet (01-settings/global.scss). */
const READ_ELSEWHERE = ['--s-radius', '--color-text'];

/** Drops what doesn't change the first paint: transitions, full opacity, variables nothing here reads. */
function slim(root) {
  root.walkDecls(/^(-webkit-)?transition/, (decl) => void decl.remove());
  root.walkRules((rule) => {
    const set = {};
    rule.each((node) => {
      if (node.type === 'decl') set[node.prop] = node.value.trim();
    });
    rule.walkDecls((decl) => {
      decl.value = decl.value.replace(OPACITY, (all, name) => (set[name] === '1' ? '' : all));
    });
  });
  // Again until nothing goes: one unused variable can be the only user of another.
  let dropped = true;
  while (dropped) {
    dropped = false;
    const css = root.toString();
    root.walkDecls(/^--/, (decl) => {
      if (READ_ELSEWHERE.includes(decl.prop)) return;
      if (css.includes(`var(${decl.prop})`) || css.includes(`var(${decl.prop},`)) return;
      decl.remove();
      dropped = true;
    });
  }
  root.walkRules((rule) => {
    if (!rule.nodes.length) rule.remove();
  });
}

const unescape = (name) =>
  name.replace(/\\([0-9a-f]{1,6}) ?|\\(.)/gi, (_, hex, char) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : char
  );

function headerWords() {
  const words = new Set(RUNTIME_CLASSES);
  for (const file of SOURCES) {
    for (const word of readFileSync(path.join(ROOT, file), 'utf8').split(/[\s'"`{}$?<>=;,]+/)) {
      if (word) words.add(word);
    }
  }
  return words;
}

/** Whether the server's header can match the selector. */
function printed(selector, words) {
  // This sheet is the home page's alone.
  if (selector.includes(':not(.site-header--home)')) return false;
  // Kept whole: `:not(.x)` and `:is(.dark *)` name classes that need not be there.
  const plain = selector.replace(/:(not|is|where|has)\((?:[^()]|\([^()]*\))*\)/g, '');
  // `:where(html[…]) :is([type=text], …)`: the form fields' colours.
  if (/:(is|where)\((input|select|textarea|\[type=)/.test(selector)) return false;
  if (NEVER.test(plain) || ID.test(plain)) return false;
  return [...plain.replace(ATTRIBUTE, '').matchAll(CLASS)].every(([, name]) =>
    words.has(unescape(name))
  );
}

module.exports = () => ({
  postcssPlugin: 'critical-header-purge',
  OnceExit(root) {
    if (!/critical-header\.scss(\?|$)/.test(root.source?.input.file ?? '')) return;
    const words = headerWords();
    root.walkRules((rule) => {
      if (/keyframes$/.test(rule.parent.name ?? '')) return;
      const kept = rule.selectors.filter((selector) => printed(selector, words));
      if (kept.length) rule.selectors = kept;
      else rule.remove();
    });
    slim(root);
    const css = [];
    root.walkDecls(/^animation/, (decl) => void css.push(decl.value));
    root.walkAtRules(/keyframes$/, (at) => {
      if (!css.some((value) => value.includes(at.params))) at.remove();
    });
    let emptied = true;
    while (emptied) {
      emptied = false;
      root.walkAtRules(/^(media|supports)$/, (at) => {
        if (at.nodes?.length) return;
        at.remove();
        emptied = true;
      });
    }
  },
});
module.exports.postcss = true;
