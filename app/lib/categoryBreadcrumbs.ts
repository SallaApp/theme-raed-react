import type { Breadcrumb, Category, Page } from '@salla.sa/twilight-theme-engine/types';

/** A category's children: the API sends them as `sub_categories`, mirrored in `items`. */
function childrenOf(category: Category): Category[] {
  if (Array.isArray(category.sub_categories) && category.sub_categories.length) {
    return category.sub_categories;
  }
  return Array.isArray(category.items) ? category.items : [];
}

/** True when `category` is the one the page shows: its numeric `id_` (from the `/c{id}` URL) or its hashed `id`. */
function isCategory(category: Category, id: string): boolean {
  return String(category.id_ ?? '') === id || String(category.id ?? '') === id;
}

/**
 * The parents of category `id` in the store's category tree, from the root
 * down, without the category itself. Empty for a root category, for one the
 * tree doesn't hold, and for anything that isn't a tree.
 */
export function findCategoryAncestors(
  tree: readonly Category[] | null | undefined,
  id: string | number | null | undefined
): Category[] {
  if (!Array.isArray(tree) || id === null || id === undefined || id === '') return [];
  const target = String(id);
  const seen = new Set<Category>();

  const walk = (nodes: readonly Category[], path: Category[]): Category[] | null => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object' || seen.has(node)) continue;
      seen.add(node);
      if (isCategory(node, target)) return path;
      const found = walk(childrenOf(node), [...path, node]);
      if (found) return found;
    }
    return null;
  };

  return walk(tree, []) ?? [];
}

/**
 * The page with the category's parents put between Home and the category in
 * its breadcrumbs, as Twig shows them: Home › Parent › Category. The engine's
 * category loader gives only Home › Category, because the category endpoint
 * names no parent. The page comes back unchanged when there are no parents to
 * add or the trail isn't the loader's Home › Category.
 */
export function withCategoryAncestors(page: Page, ancestors: readonly Category[]): Page {
  const crumbs = page.breadcrumbs;
  if (!ancestors.length || !Array.isArray(crumbs) || crumbs.length !== 2) return page;
  const parents: Breadcrumb[] = ancestors
    .filter((category) => category.name && category.url)
    .map((category) => ({ name: category.name, url: category.url }));
  if (!parents.length) return page;
  return { ...page, breadcrumbs: [crumbs[0], ...parents, crumbs[1]] };
}
