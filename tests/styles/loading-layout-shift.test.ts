// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';

const stylesDir = fileURLToPath(new URL('../../app/styles/04-components/', import.meta.url));

const compiled = (file: string) => sass.compile(`${stylesDir}${file}`).css.replace(/\s+/g, ' ');

describe('layout shift while loading', () => {
  it('hides the desktop filters placeholder on phones only', () => {
    expect(compiled('product-list.scss')).toContain(
      '@media (max-width: 767px) { .s-catalog-grid .s-skeleton-filters { display: none; } }'
    );
  });

  it('holds the height of the products slider cards while they load', () => {
    // Read as source: this file uses global mixins and does not compile alone.
    const source = readFileSync(`${stylesDir}home-blocks.scss`, 'utf8').replace(/\s+/g, ' ');
    expect(source).toContain("&[aria-busy='true'] .s-product-card-content { min-height: 13.5rem; }");
  });

  it("drops the renderer's guessed height once a fixed banner is in the page", () => {
    // The guess (350px) is about twice a phone banner's height; given up at hydration, it
    // pulled up everything below the banner (CLS 0.28 to 0.37 on live stores).
    const source = readFileSync(`${stylesDir}home-blocks.scss`, 'utf8').replace(/\s+/g, ' ');
    expect(source).toMatch(
      /\.s-block--fixed-banner:has\(\.banner--fixed\) \{ min-height: 0 !important;/
    );
  });

  it('gives a fixed banner placeholder the 4:1 shape of the unloaded banner', () => {
    const source = readFileSync(`${stylesDir}home-blocks.scss`, 'utf8').replace(/\s+/g, ' ');
    expect(source).toMatch(
      /\.s-block--fixed-banner:has\(\.s-skeleton-slider\) \{ min-height: 0 !important;.*?aspect-ratio: 4 \/ 1;/
    );
  });
});
