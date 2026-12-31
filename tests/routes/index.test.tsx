/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';
import { Home, homeSearch } from '@salla.sa/twilight-theme-engine/routes/home';

// The real `Home` module loads skeletons that the shared mock in `tests/setup.tsx` lacks.
vi.unmock('@salla.sa/twilight-components-react');
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => options,
}));
// The real `homeSearch`, so the test fails if the installed engine lacks it.
vi.mock('@salla.sa/twilight-theme-engine/routes/home', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Home: { loader: vi.fn(), Component: () => null },
}));
const loadFirstBlockProducts = vi.hoisted(() => vi.fn());
vi.mock('../../app/lib/firstBlockProducts', () => ({
  loadFirstBlockProducts,
  firstProductsBlock: () => undefined,
}));

type HomeRoute = {
  loaderDeps: (args: { search: object }) => object;
  loader: (args: { deps: object; params: { locale?: string }; context: object }) => unknown;
};

const route = async () =>
  (await import('../../app/routes/index')).Route as unknown as HomeRoute;

describe('home route', () => {
  it.each([
    ['an ordinary home address', {}, {}],
    ['a product card preview', { product_id: 123 }, { productId: '123' }],
  ])('passes the search of %s and the locale to the loader', async (_name, search, deps) => {
    const Route = await route();

    // The router reloads the page only when these deps change.
    expect(Route.loaderDeps).toBe(homeSearch.loaderDeps);
    expect(Route.loaderDeps({ search })).toEqual(deps);

    vi.mocked(Home.loader).mockResolvedValue({ components: [] } as never);
    await Route.loader({
      deps: Route.loaderDeps({ search }),
      params: { locale: 'en' },
      context: {},
    });
    expect(Home.loader).toHaveBeenLastCalledWith({ search: deps, locale: 'en' });
  });

  it("loads the first block's products on the server, and not again in the browser", async () => {
    const Route = await route();
    const data = { components: [{ path: 'products-slider' }] };
    const queryClient = {};
    vi.mocked(Home.loader).mockResolvedValue(data as never);
    const load = () => Route.loader({ deps: {}, params: {}, context: { queryClient } });

    const loaded = [{ path: 'products-slider', has_server_products: true }];
    loadFirstBlockProducts.mockReset().mockResolvedValue(loaded);
    expect(await load()).toEqual({ components: loaded });
    expect(loadFirstBlockProducts).toHaveBeenCalledExactlyOnceWith(data.components, queryClient);

    vi.stubGlobal('window', {});
    expect(await load()).toBe(data);
    vi.unstubAllGlobals();
    expect(loadFirstBlockProducts).toHaveBeenCalledTimes(1);
  });
});
