import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { PDP_SECTION_COMPONENTS } from '../../app/components/product/sections';
import { DEFAULT_PDP_SECTIONS, sectionKeyOf } from '../../app/lib/pdpSections';

// The section components are imported for their keys only, so the real library will do.
vi.mock('@salla.sa/twilight-components-react', async (importOriginal) => importOriginal());

interface ManifestComponent {
  key: string;
  path: string;
  is_default?: boolean;
  fields?: unknown[];
}

const { components } = JSON.parse(
  readFileSync(resolve(process.cwd(), 'twilight.json'), 'utf8')
) as { components: ManifestComponent[] };

const sections = components.filter((component) => component.path.startsWith('product.'));

/**
 * The product page sections the theme editor lists are the `product.*` components in
 * twilight.json, in this order. Each must be one the page draws, or the merchant gets
 * a section that does nothing.
 */
describe('twilight.json product page sections', () => {
  it('declares every section the page draws, in the page order', () => {
    const drawn = DEFAULT_PDP_SECTIONS.filter((key) => PDP_SECTION_COMPONENTS[key]);

    expect(sections.map((section) => sectionKeyOf(section))).toEqual(drawn);
  });

  it('keeps sections out of the home page defaults', () => {
    expect(sections.every((section) => !section.is_default)).toBe(true);
  });

  it('gives each section a uuid of its own', () => {
    const keys = components.map((component) => component.key);

    expect(new Set(keys).size).toBe(keys.length);
    for (const section of sections) {
      expect(section.key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(section.fields?.length).toBeGreaterThan(0);
    }
  });
});
