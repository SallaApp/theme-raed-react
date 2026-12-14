// @vitest-environment node
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';
import postcss, { type Root, type Rule } from 'postcss';
import tailwindcss from 'tailwindcss';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));
const tailwindConfig = createRequire(import.meta.url)(`${themeRoot}tailwind.config.cjs`);

async function compileHeader(): Promise<Root> {
  const { css } = sass.compile(`${themeRoot}app/styles/04-components/header.scss`);
  const result = await postcss([
    tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] }),
  ]).process(css, { from: undefined });
  return result.root;
}

function declsFor(root: Root, selector: string): Record<string, string> {
  const decls: Record<string, string> = {};
  root.walkRules((rule: Rule) => {
    if (rule.selectors.includes(selector)) rule.walkDecls((d) => (decls[d.prop] = d.value));
  });
  return decls;
}

describe('header wishlist icon', () => {
  it("steps aside when a store app has injected its own guest wishlist heart", async () => {
    const root = await compileHeader();
    expect(
      declsFor(
        root,
        '.site-header__actions:has([data-external-guest-wishlist-btn]) .site-header__wishlist'
      ).display
    ).toBe('none');
  });

  it('steps aside when a store app has injected its wishlist summary for a logged-in customer', async () => {
    const root = await compileHeader();
    expect(
      declsFor(root, '.site-header__actions:has(salla-wishlist-summary) .site-header__wishlist')
        .display
    ).toBe('none');
  });

  it('is hidden on phones, where the bottom bar has the wishlist', async () => {
    const root = await compileHeader();
    let hidden = false;
    root.walkAtRules('media', (media) => {
      if (!media.params.includes('max-width: 767px')) return;
      media.walkRules((rule) => {
        if (rule.selectors.includes('.header-action.site-header__wishlist')) {
          rule.walkDecls('display', (d) => (hidden ||= d.value === 'none'));
        }
      });
    });
    expect(hidden).toBe(true);
  });
});
