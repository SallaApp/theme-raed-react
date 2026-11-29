// @vitest-environment node
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));
const tailwindConfig = createRequire(import.meta.url)(`${themeRoot}tailwind.config.cjs`);

async function declarations(selector: string): Promise<string[]> {
  const { css } = sass.compile(`${themeRoot}app/styles/04-components/product.scss`);
  const { root } = await postcss([
    tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] }),
  ]).process(css, { from: undefined });
  const decls: string[] = [];
  root.walkRules((rule) => {
    if (rule.selector.replace(/\s+/g, ' ') !== selector) return;
    rule.walkDecls((d) => void decls.push(`${d.prop}: ${d.value}`));
  });
  return decls;
}

describe('product card title', () => {
  // A name with one word wider than the card ran across the cards beside it.
  it('breaks a word longer than the card', async () => {
    expect(await declarations('.s-product-card .s-product-card-content-title')).toContain(
      'overflow-wrap: anywhere'
    );
  });
});
