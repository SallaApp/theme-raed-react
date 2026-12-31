// @vitest-environment node
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll } from 'vitest';
import postcss, { type AcceptedPlugin, type AtRule, type Root, type Rule } from 'postcss';
import * as sass from 'sass';
import tailwindcss from 'tailwindcss';

const root = fileURLToPath(new URL('../../', import.meta.url));
const file = path.join(root, 'app/styles/critical-header.scss');
const purge = createRequire(import.meta.url)(
  path.join(root, 'app/styles/critical-header.purge.cjs')
) as () => AcceptedPlugin;

/** Set by the store's own settings, outside this sheet. */
const PAGE_VARIABLES = ['--font-ar', '--menu-columns', '--panel-max'];

/** What the header can use of a sheet. `from` stays the header's, so the purge step runs on any sheet. */
async function forHeader(sheet: string) {
  const compiled = sass.compile(sheet, { silenceDeprecations: ['import'], style: 'compressed' }).css;
  return postcss([tailwindcss() as AcceptedPlugin, purge()]).process(compiled, { from: file });
}

/** Every `selector { property }` with the media query it sits in. */
function declarations(root: Root) {
  const found = new Set<string>();
  root.walkDecls((decl) => {
    const rule = decl.parent as Rule;
    if (rule.type !== 'rule') return;
    const parent = rule.parent as AtRule | Root;
    const media = parent.type === 'atrule' ? `@${parent.name} ${parent.params} ` : '';
    for (const selector of rule.selectors) found.add(`${media}${selector} { ${decl.prop} }`);
  });
  return found;
}

/** In the full sheet only: these don't change the header. */
const NOT_THE_HEADER = [
  // Hidden in the header (header.scss).
  /^\.s-skeleton-search \{/,
  // The end of the page, above the bottom bar.
  /\.app-inner \{ padding-bottom \}$/,
  /^:root \{ --flow-safe-bottom \}$/,
  /^model-viewer/,
];

let css = '';
let header: Root;
let home: Root;
beforeAll(async () => {
  const [own, full] = await Promise.all([
    forHeader(file),
    forHeader(path.join(root, 'app/styles/critical.scss')),
  ]);
  header = own.root as Root;
  home = full.root as Root;
  css = own.css.replace(/\s*([{}:;,])\s*/g, '$1').replace(/\s+/g, ' ');
}, 60_000);

describe("the home header's inline CSS", () => {
  it('stays small enough for the <h1> to start in the first 50 KB of the page', () => {
    // AI agents read only the start of a page. Before raising this, see what the header gained.
    // This CSS is not minified: 22 KB here is 18 KB in the page.
    expect(css.length / 1024).toBeLessThan(23);
  });

  it('keeps what the header needs before the rest of the CSS arrives', () => {
    for (const rule of [
      '.site-header__bar-inner{',
      '.site-header__topnav{',
      '.site-header__brand img{',
      '.sr-only{',
      '.flex-col{',
      '.site-header .s-skeleton-search{',
      '--gray-100:',
      // For the web components and the engine.
      '--s-radius:',
      '--color-text:',
    ]) {
      expect(css, rule).toContain(rule);
    }
  });

  it('has every rule of the full first-paint sheet that the header can use', () => {
    // One missing here would change the header when the full sheet arrives, a moment later.
    const own = declarations(header);
    const missing = [...declarations(home)].filter(
      (rule) => !own.has(rule) && !NOT_THE_HEADER.some((known) => known.test(rule))
    );
    expect(missing).toEqual([]);
  });

  it('leaves out the blocks under the header, and the menu drawer until it opens', () => {
    expect(css).not.toMatch(/\.s-block--|\.swiper|\.s-product-card|\.site-nav-drawer/);
  });

  it('leaves out what the first paint does not need', () => {
    expect(css).not.toMatch(/transition(-[a-z]+)?:/);
    expect(css).not.toContain('--tw-text-opacity');
  });

  it('declares every variable it reads without a fallback, except the ones the page sets', () => {
    const declared = new Set([...css.matchAll(/(--[\w-]+):/g)].map(([, name]) => name));
    const missing = [...css.matchAll(/var\((--[\w-]+)\)/g)]
      .map(([, name]) => name!)
      .filter((name) => !declared.has(name));
    expect([...new Set(missing)].sort()).toEqual(PAGE_VARIABLES);
  });
});
