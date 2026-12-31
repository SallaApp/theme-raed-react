import type { QueryClient } from '@tanstack/react-query';
import { product, type ProductsListSource } from '@salla.sa/twilight-theme-engine/api/product';
import { blockLimit } from './blockLimit';

/** The product settings of the blocks in {@link PRODUCT_BLOCKS}. */
export interface ProductsBlockSettings {
  products?: { source?: ProductsListSource; source_value?: number | number[] | null };
  limit?: number | string;
}

/** How long the page may wait for the products before it goes out without them. */
const MAX_WAIT_MS = 600;

/** The block's products query. The server and the block must build the same one to share its result. */
export function blockProductsQuery(data: ProductsBlockSettings) {
  return product.queries.list({
    source: data.products?.source as ProductsListSource,
    sourceValue: data.products?.source_value ?? undefined,
    perPage: blockLimit(data.limit),
  });
}

type HomeBlock = { path?: string };

/** Blocks that show one list of products, under the same settings. */
const PRODUCT_BLOCKS = ['products-slider', 'fixed-products'];

/** The page's first block, when it shows products. */
export function firstProductsBlock(
  blocks: HomeBlock[] | undefined
): (HomeBlock & ProductsBlockSettings) | undefined {
  const first = blocks?.[0] as (HomeBlock & ProductsBlockSettings) | undefined;
  return first?.path && PRODUCT_BLOCKS.includes(first.path) && first.products?.source
    ? first
    : undefined;
}

/**
 * Loads the products of the home page's first block on the server, so their pictures
 * are in the HTML: otherwise the largest picture on the screen (LCP) starts loading
 * only once the page's JavaScript has run. Only the first block, and never for longer
 * than {@link MAX_WAIT_MS}: past it, or when the request fails, the block loads its
 * products in the browser as every other block does.
 */
export async function loadFirstBlockProducts(
  blocks: HomeBlock[] | undefined,
  queryClient: QueryClient
): Promise<void> {
  const first = firstProductsBlock(blocks);
  if (!first) return;

  const query = blockProductsQuery(first);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = await Promise.race([
    // Never rejects: a failed query is left for the browser to fetch.
    queryClient.prefetchQuery({ ...query, retry: false }).then(() => false),
    new Promise<true>((resolve) => {
      timer = setTimeout(() => resolve(true), MAX_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
  // Dropped, or the response would stay open until the answer came.
  if (timedOut) queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
}
