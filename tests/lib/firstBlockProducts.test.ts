import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { blockProductsQuery, loadFirstBlockProducts } from '../../app/lib/firstBlockProducts';

const list = vi.fn();

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    queries: {
      list: (params: object) => ({
        queryKey: ['products', 'list', params],
        queryFn: () => list(params),
      }),
    },
  },
}));

const slider = {
  path: 'products-slider',
  products: { source: 'latest' as const, source_value: null },
  limit: '8',
};
const answer = { items: [{ id: 1 }], next: null };

let client: QueryClient;
const cached = (block = slider) => client.getQueryData(blockProductsQuery(block).queryKey);

beforeEach(() => {
  list.mockReset().mockResolvedValue(answer);
  client = new QueryClient();
});
afterEach(() => vi.useRealTimers());

describe('loadFirstBlockProducts', () => {
  it("caches the products of a first products slider under the block's own query", async () => {
    await loadFirstBlockProducts([slider], client);
    expect(list).toHaveBeenCalledExactlyOnceWith({
      source: 'latest',
      sourceValue: undefined,
      perPage: 8,
    });
    expect(cached()).toEqual(answer);
  });

  it('does the same for a first fixed products grid', async () => {
    const grid = { ...slider, path: 'fixed-products' };
    await loadFirstBlockProducts([grid, slider], client);
    expect(list).toHaveBeenCalledTimes(1);
    expect(cached(grid)).toEqual(answer);
  });

  it('asks for nothing when the first block has no products of its own', async () => {
    await loadFirstBlockProducts([{ path: 'fixed-banner' }, slider], client);
    await loadFirstBlockProducts([{ path: 'products-slider' }], client);
    await loadFirstBlockProducts([], client);
    await loadFirstBlockProducts(undefined, client);
    expect(list).not.toHaveBeenCalled();
  });

  it('lets the page go out when the request fails, without trying again', async () => {
    list.mockRejectedValue(new Error('down'));
    await expect(loadFirstBlockProducts([slider], client)).resolves.toBeUndefined();
    expect(list).toHaveBeenCalledTimes(1);
    expect(cached()).toBeUndefined();
  });

  it('stops waiting after 600ms and leaves the block to the browser', async () => {
    vi.useFakeTimers();
    list.mockReturnValue(new Promise(() => {}));
    let done = false;
    const loading = loadFirstBlockProducts([slider], client).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(599);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await loading;
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
});
