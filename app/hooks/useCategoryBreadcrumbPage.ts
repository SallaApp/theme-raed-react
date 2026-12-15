import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { category } from '@salla.sa/twilight-theme-engine/api/category';
import type { Page } from '@salla.sa/twilight-theme-engine/types';
import type { ProductListLoaderData } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import { findCategoryAncestors, withCategoryAncestors } from '../lib/categoryBreadcrumbs';

/**
 * The listing page to hand `<Breadcrumb>`. On a category page its trail gets
 * the category's parents (Home › Parent › Category, as Twig shows it); the
 * engine loader gives only Home › Category. The parents come from the store's
 * category tree, cached, and fetched only on a category page whose breadcrumbs
 * show. Until it arrives, when it fails, and on every other listing, the page
 * comes back as the loader built it.
 */
export function useCategoryBreadcrumbPage(
  page: Page,
  source: ProductListLoaderData['source'],
  enabled: boolean
): Page {
  const isCategoryPage = source.type === 'categories' && !!source.value;
  const { data: tree } = useQuery({
    ...category.queries.list(),
    enabled: enabled && isCategoryPage,
    staleTime: 5 * 60 * 1000,
  });
  return useMemo(
    () =>
      isCategoryPage && tree
        ? withCategoryAncestors(page, findCategoryAncestors(tree, source.value))
        : page,
    [isCategoryPage, page, tree, source.value]
  );
}
