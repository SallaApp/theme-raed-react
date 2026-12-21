import type { HomeComponentData } from '@salla.sa/twilight-theme-engine/types';

/**
 * The product page (PDP) as an ordered list of sections.
 *
 * Each section is one theme component (`app/components/product/sections/`). Where it
 * sits on the page is fixed by its key ({@link PDP_SECTION_AREAS}); the order inside
 * an area comes from what the merchant saved in the theme editor, over the theme's
 * defaults ({@link DEFAULT_PDP_SECTIONS}).
 */

/** The page hook the theme editor saves the product page's sections at. */
export const PDP_SECTIONS_HOOK = 'product.single.sections';

/** `twilight.json` path prefix of a product page section: `product.summary`. */
const PATH_PREFIX = 'product.';

export const PDP_SECTION_KEYS = [
  'gallery',
  'summary',
  'installments',
  'savings',
  'purchase',
  'delivery',
  'details',
  'offers',
  'reviews',
  'related',
] as const;

export type PdpSectionKey = (typeof PDP_SECTION_KEYS)[number];

/**
 * Where a section draws: the gallery column, the info column next to it (desktop) or
 * under it (phones), or the full page width below both.
 */
export type PdpArea = 'gallery' | 'info' | 'full';

export const PDP_SECTION_AREAS: Record<PdpSectionKey, PdpArea> = {
  gallery: 'gallery',
  summary: 'info',
  installments: 'info',
  savings: 'info',
  purchase: 'info',
  delivery: 'info',
  details: 'full',
  offers: 'full',
  reviews: 'full',
  related: 'full',
};

/** The page as designed, when the merchant saved nothing. */
export const DEFAULT_PDP_SECTIONS: readonly PdpSectionKey[] = PDP_SECTION_KEYS;

/** One section to draw: its key, its editor id (once saved) and its fields. */
export interface PdpSection {
  key: PdpSectionKey;
  area: PdpArea;
  /** The editor's id for it (row id, or the uuid of one not saved yet); none for a default. */
  id?: string;
  /** The section's own fields, as the theme editor saved them. Empty for a default. */
  config: Record<string, unknown>;
  /**
   * The merchant switched it off: it draws nothing, but keeps its place in the list, so
   * the page's hooks (which sit at fixed places) stay where they are.
   */
  hidden?: true;
}

const isSectionKey = (value: string): value is PdpSectionKey =>
  (PDP_SECTION_KEYS as readonly string[]).includes(value);

/** The section key a saved block stands for: `product.summary` → `summary`. */
export function sectionKeyOf(block: Pick<HomeComponentData, 'path'>): PdpSectionKey | null {
  const path = typeof block.path === 'string' ? block.path : '';
  const key = path.startsWith(PATH_PREFIX) ? path.slice(PATH_PREFIX.length) : path;
  return isSectionKey(key) ? key : null;
}

/** The editor's id for a saved block, as the live editor addresses it. */
function editorIdOf(block: HomeComponentData): string | undefined {
  const id = block.id ?? block.key;
  return id == null || id === '' ? undefined : String(id);
}

/** A saved block the merchant switched off. Absent means shown. */
const isHidden = (block: HomeComponentData) =>
  block.is_visible === false || block.is_visible === 0 || block.is_visible === '0';

/** A block's own fields: everything but what says which block it is. */
function configOf(block: HomeComponentData): Record<string, unknown> {
  const {
    path: _path,
    key: _key,
    id: _id,
    is_visible: _visible,
    channel_visibility: _channels,
    ...config
  } = block;
  return config;
}

/**
 * The sections to draw, in page order, from what the merchant saved (`saved`, the
 * blocks at {@link PDP_SECTIONS_HOOK}) over the theme defaults.
 *
 * - A saved section keeps its saved place and fields; one switched off stays in the
 *   list, marked `hidden`, and draws nothing.
 * - A section the merchant never saved keeps its default place: right after the
 *   section that comes before it by default (or first, when none does).
 * - A block that is no section of this theme, or a second copy of one, is skipped.
 *
 * Areas are drawn apart, so the list is only an order *within* each area.
 */
export function resolvePdpSections(saved: readonly HomeComponentData[] = []): PdpSection[] {
  const order: PdpSectionKey[] = [];
  const byKey = new Map<PdpSectionKey, HomeComponentData>();

  saved.forEach((block) => {
    const key = sectionKeyOf(block);
    if (!key || byKey.has(key)) return;
    byKey.set(key, block);
    order.push(key);
  });

  DEFAULT_PDP_SECTIONS.forEach((key, at) => {
    if (byKey.has(key)) return;
    // After the nearest section that comes before it by default and is placed already.
    const before = DEFAULT_PDP_SECTIONS.slice(0, at)
      .reverse()
      .find((prev) => order.includes(prev));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, key);
  });

  return order.flatMap((key): PdpSection[] => {
    const block = byKey.get(key);
    return [
      {
        key,
        area: PDP_SECTION_AREAS[key],
        id: block ? editorIdOf(block) : undefined,
        config: block ? configOf(block) : {},
        ...(block && isHidden(block) ? { hidden: true as const } : {}),
      },
    ];
  });
}

/** The sections of one area, in order, the switched off ones included. */
export const sectionsIn = (sections: readonly PdpSection[], area: PdpArea) =>
  sections.filter((section) => section.area === area);

/** The sections to draw: the ones the merchant left on. */
export const shownSections = (sections: readonly PdpSection[]) =>
  sections.filter((section) => !section.hidden);

/**
 * The section whose default place a section sits in, per area: the default order
 * fixes the places, the saved order only decides which section fills each.
 */
export const defaultSlotsIn = (area: PdpArea): PdpSectionKey[] =>
  DEFAULT_PDP_SECTIONS.filter((key) => PDP_SECTION_AREAS[key] === area);

/** The `pdp_layout` theme setting: the page as it was (the default), or the sectioned page. */
export type PdpLayout = 'sections' | 'classic';

/** Reads `pdp_layout` the way a dropdown setting arrives: a string or `[{ value }]`. */
export function pdpLayoutOf(setting: unknown): PdpLayout {
  const value = Array.isArray(setting)
    ? (setting[0] as { value?: unknown } | undefined)?.value
    : setting;
  return value === 'sections' ? 'sections' : 'classic';
}
