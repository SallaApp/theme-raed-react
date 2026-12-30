// @vitest-environment node
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll } from 'vitest';
import postcss, { type AcceptedPlugin } from 'postcss';
import * as sass from 'sass';
import tailwindcss from 'tailwindcss';

const root = fileURLToPath(new URL('../../', import.meta.url));
const file = path.join(root, 'app/styles/critical-header.scss');
const purge = createRequire(import.meta.url)(
  path.join(root, 'app/styles/critical-header.purge.cjs')
) as () => AcceptedPlugin;

let css = '';
beforeAll(async () => {
  const compiled = sass.compile(file, { silenceDeprecations: ['import'], style: 'compressed' }).css;
  const result = await postcss([tailwindcss() as AcceptedPlugin, purge()]).process(compiled, {
    from: file,
  });
  css = result.css.replace(/\s*([{}:;,])\s*/g, '$1').replace(/\s+/g, ' ');
}, 60_000);

describe("the home header's inline CSS", () => {
  it('stays small enough for the <h1> to start in the first 50 KB of the page', () => {
    // AI agents read only the start of a page. Before raising this, see what the header gained.
    // This CSS is not minified: 30 KB here is 25 KB in the page.
    expect(css.length / 1024).toBeLessThan(31);
  });

  it('keeps what the header needs before the rest of the CSS arrives', () => {
    for (const rule of [
      '.site-header__bar-inner{',
      '.site-header__topnav{',
      '.site-header__brand img{',
      '.sr-only{',
      '.flex-col{',
      '.site-nav-drawer{',
      '.site-header .s-skeleton-search{',
      '--gray-100:',
    ]) {
      expect(css, rule).toContain(rule);
    }
  });

  it('leaves out the blocks under the header', () => {
    expect(css).not.toMatch(/\.s-block--|\.swiper|\.s-product-card/);
  });
});
