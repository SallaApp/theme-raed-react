import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PDP_SECTIONS,
  pdpLayoutOf,
  resolvePdpSections,
  sectionKeyOf,
  sectionsIn,
  shownSections,
} from '../../app/lib/pdpSections';

const keys = (sections: { key: string }[]) => sections.map((section) => section.key);

describe('resolvePdpSections', () => {
  it('draws the theme defaults when the merchant saved nothing', () => {
    const sections = resolvePdpSections([]);
    expect(keys(sections)).toEqual([...DEFAULT_PDP_SECTIONS]);
    expect(sections.every((section) => section.id === undefined)).toBe(true);
    expect(sections.every((section) => Object.keys(section.config).length === 0)).toBe(true);
  });

  it('keeps the saved order and puts sections never saved in their default place', () => {
    const sections = resolvePdpSections([
      { path: 'product.purchase', id: 11 },
      { path: 'product.summary', id: 12 },
      { path: 'product.related', id: 13 },
      { path: 'product.reviews', id: 14 },
    ]);
    const info = keys(sectionsIn(sections, 'info'));
    // `installments` and `savings` follow `summary`, `delivery` follows `purchase`, as they do by default.
    expect(info).toEqual(['purchase', 'delivery', 'summary', 'installments', 'savings']);
    expect(keys(sectionsIn(sections, 'full'))).toEqual(['details', 'offers', 'related', 'reviews']);
  });

  it('keeps a section the merchant switched off in its place, marked hidden', () => {
    const sections = resolvePdpSections([
      { path: 'product.offers', is_visible: false },
      { path: 'product.reviews', is_visible: '0' },
    ]);
    expect(keys(sections)).toEqual([...DEFAULT_PDP_SECTIONS]);
    expect(sections.filter((section) => section.hidden).map((section) => section.key)).toEqual(['offers', 'reviews']);
    expect(keys(shownSections(sections))).not.toContain('offers');
    expect(keys(shownSections(sections))).toContain('related');
  });

  it('passes a saved section its fields and editor id, without what names the block', () => {
    const summary = resolvePdpSections([
      { path: 'product.summary', id: 'a1b2', is_visible: true, show_brand: false, title: 'x' },
    ]).find((section) => section.key === 'summary');
    expect(summary).toEqual({
      key: 'summary',
      area: 'info',
      id: 'a1b2',
      config: { show_brand: false, title: 'x' },
    });
  });

  it('skips blocks that are no section of this theme, and second copies', () => {
    const sections = resolvePdpSections([
      { path: 'home.youtube' },
      { path: 'product.unknown' },
      { path: 'product.summary', id: 1 },
      { path: 'product.summary', id: 2 },
    ]);
    expect(keys(sections)).toEqual([...DEFAULT_PDP_SECTIONS]);
    expect(sections.find((section) => section.key === 'summary')?.id).toBe('1');
  });
});

describe('sectionKeyOf', () => {
  it('reads the key from the block path, with or without the `product.` prefix', () => {
    expect(sectionKeyOf({ path: 'product.gallery' })).toBe('gallery');
    expect(sectionKeyOf({ path: 'gallery' })).toBe('gallery');
    expect(sectionKeyOf({ path: 'home.gallery-x' })).toBeNull();
  });
});

describe('pdpLayoutOf', () => {
  it('defaults to the page as it was', () => {
    expect(pdpLayoutOf(undefined)).toBe('classic');
    expect(pdpLayoutOf('')).toBe('classic');
    expect(pdpLayoutOf('anything else')).toBe('classic');
  });

  it('reads the sectioned page as a string or a dropdown selection', () => {
    expect(pdpLayoutOf('sections')).toBe('sections');
    expect(pdpLayoutOf([{ value: 'sections' }])).toBe('sections');
    expect(pdpLayoutOf('classic')).toBe('classic');
    expect(pdpLayoutOf([{ value: 'classic' }])).toBe('classic');
  });
});
