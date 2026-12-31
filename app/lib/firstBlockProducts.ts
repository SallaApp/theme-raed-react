import type { QueryClient } from '@tanstack/react-query';
import { product, type ProductsListSource } from '@salla.sa/twilight-theme-engine/api/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { blockLimit } from './blockLimit';

/** The product settings of the blocks in {@link PRODUCT_BLOCKS}. */
export interface ProductsBlockSettings {
  products?: { source?: ProductsListSource; source_value?: number | number[] | null };
  limit?: number | string;
}

/** How long the page may wait for the products before it goes out without them. */
const MAX_WAIT_MS = 600;

/**
 * The product without what the cards don't read, about a third of what each one adds to the HTML:
 * its description, and the times its fields were synced (which `Product` doesn't list).
 */
function forCard(item: Product): Product {
  const card: Product & { synced_at?: unknown } = { ...item, description: '' };
  delete card.synced_at;
  return card;
}

/** The block's products query. The server and the block must build the same one to share its result. */
export function blockProductsQuery(data: ProductsBlockSettings) {
  return product.queries.list({
    source: data.products?.source as ProductsListSource,
    sourceValue: data.products?.source_value ?? undefined,
    perPage: blockLimit(data.limit),
  });
}

type HomeBlock = {
  path?: string;
  /** Set by {@link loadFirstBlockProducts}: the block's products are in the page. */
  has_server_products?: boolean;
};

/** Blocks that show one list of products, under the same settings. */
const PRODUCT_BLOCKS = ['products-slider', 'fixed-products'];

/**
 * How far down the page the first products block may be. The engine renders the first three blocks
 * on the server; the fourth only when its products are loaded ({@link rendersOnServer}).
 */
const SERVER_BLOCKS = 4;

/** `renderOnMount` of a products block: with its products in the page, it doesn't wait to be scrolled to. */
export const rendersOnServer = (block: HomeBlock): boolean => block.has_server_products === true;

/** The page's first block that shows products, when the server can render it. */
export function firstProductsBlock<T extends HomeBlock>(
  blocks: T[] | undefined
): (T & ProductsBlockSettings) | undefined {
  return blocks
    ?.slice(0, SERVER_BLOCKS)
    .find(
      (block: T & ProductsBlockSettings) =>
        block.path && PRODUCT_BLOCKS.includes(block.path) && block.products?.source
    );
}

/**
 * Loads the products of the home page's first products block on the server, so their names,
 * prices and pictures are in the HTML: AI agents run no JavaScript, and the largest picture on
 * the screen (LCP) would start loading only once it has run. Only one block, and never for longer
 * than {@link MAX_WAIT_MS}: past it, or when the request fails, the block loads its
 * products in the browser as every other block does.
 *
 * @returns the page's blocks, with that one marked when its products are loaded.
 */
export async function loadFirstBlockProducts<T extends HomeBlock>(
  blocks: T[],
  queryClient: QueryClient
): Promise<T[]> {
  const first = firstProductsBlock(blocks);
  if (!first) return blocks;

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
  if (timedOut) {
    queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
    return blocks;
  }
  // The browser gets this copy in the HTML. A product's own page loads its full details itself.
  queryClient.setQueryData(
    query.queryKey,
    (list) => list && { ...list, items: list.items.map(forCard) }
  );
  if (!queryClient.getQueryData(query.queryKey)?.items.length) return blocks;
  return blocks.map((block) => (block === first ? { ...block, has_server_products: true } : block));
}
