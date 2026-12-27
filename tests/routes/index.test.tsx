/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';
import { Home, homeSearch } from '@salla.sa/twilight-theme-engine/routes/home';

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => options,
}));
// The real `homeSearch`, so the test fails if the installed engine lacks it.
vi.mock('@salla.sa/twilight-theme-engine/routes/home', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Home: { loader: vi.fn(), Component: () => null },
}));

type HomeRoute = {
  loaderDeps: (args: { search: object }) => object;
  loader: (args: { deps: object; params: { locale?: string } }) => unknown;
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

    Route.loader({ deps: Route.loaderDeps({ search }), params: { locale: 'en' } });
    expect(Home.loader).toHaveBeenLastCalledWith({ search: deps, locale: 'en' });
  });
});
