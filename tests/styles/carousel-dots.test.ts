// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const homeBlocks = fileURLToPath(
  new URL('../../app/styles/04-components/home-blocks.scss', import.meta.url)
);

/** The `.carousel-dots { … &__dot { … } }` rule, read from source: home-blocks.scss only compiles inside app.scss. */
function dotRule(): string {
  const source = readFileSync(homeBlocks, 'utf8');
  const block = source.slice(source.indexOf('.carousel-dots {'));
  const dot = block.slice(block.indexOf('&__dot {'));
  return dot.slice(0, dot.indexOf('\n\n')).replace(/\s+/g, ' ');
}

describe('carousel dots', () => {
  it('sit 6px apart: each button wraps its pill with 3px either side, not a 24px-wide box', () => {
    const rule = dotRule();
    expect(rule).toContain('px-[3px]');
    expect(rule).not.toMatch(/\bw-6\b/);
    expect(rule).not.toMatch(/\bmin-w-6\b/);
  });

  it('keep a 24px-tall tap row', () => {
    expect(dotRule()).toMatch(/\bh-6\b/);
  });
});
