// @vitest-environment node
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));
const tailwindConfig = createRequire(import.meta.url)(`${themeRoot}tailwind.config.cjs`);

describe('trust badge logo', () => {
  // The component gives every logo a 55x55 box; the freelance certificate is 160x72.
  it('keeps its shape inside the square box', async () => {
    const { css } = sass.compile(`${themeRoot}app/styles/04-components/footer.scss`);
    const { root } = await postcss([
      tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] }),
    ]).process(css, { from: undefined });
    const decls: string[] = [];
    root.walkRules('.s-trust-badges-image', (rule) =>
      rule.walkDecls((d) => void decls.push(`${d.prop}: ${d.value}`))
    );
    expect(decls).toContain('object-fit: contain');
  });
});
