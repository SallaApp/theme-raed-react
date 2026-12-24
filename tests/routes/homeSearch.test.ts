import { describe, it, expect, vi, afterEach } from 'vitest';
import { Home } from '@salla.sa/twilight-theme-engine/routes/home';
import { Route } from '../../app/routes/index';

// The setup file stubs only the exports the other tests use; the engine's home module needs the rest at import.
vi.mock('@salla.sa/twilight-components-react', async (importOriginal) => importOriginal());

type Deps = { productId?: string };
const loaderDeps = Route.options.loaderDeps as (ctx: { search: object }) => Deps;
const loader = Route.options.loader as unknown as (ctx: {
  deps: Deps;
  params: { locale?: string };
}) => Promise<unknown>;

describe('home route search', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([{}, { product_id: '' }, { product_id: 'shoes' }, { utm_source: 'ad' }])(
    'has no loader deps for %o',
    (search) => {
      expect(loaderDeps({ search })).toEqual({});
    }
  );

  it('changes the loader deps when only ?product_id= changes, so the page reloads', () => {
    // The router parses `?product_id=123` as a number.
    expect(loaderDeps({ search: { product_id: 123 } })).toEqual({ productId: '123' });
    expect(loaderDeps({ search: { product_id: '456' } })).toEqual({ productId: '456' });
  });

  it('passes the deps and the locale to the engine loader', async () => {
    const data = { locale: 'en', components: [], page: { slug: 'index' } };
    const spy = vi.spyOn(Home, 'loader').mockResolvedValue(data);
    const deps = loaderDeps({ search: { product_id: 123 } });

    await expect(loader({ deps, params: { locale: 'en' } })).resolves.toBe(data);
    expect(spy).toHaveBeenCalledWith({ search: { productId: '123' }, locale: 'en' });
  });
});
