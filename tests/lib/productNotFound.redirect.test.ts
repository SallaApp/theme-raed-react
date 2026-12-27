import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  notFound,
  type AnyRedirect,
} from '@tanstack/react-router';
import { createRouter } from '@salla.sa/twilight-theme-engine/tanstack';
import { redirectHomeIfNotFound } from '../../app/lib/productNotFound';
import ar from '../../locales/ar.json';

/** The `Location` the engine's own router answers with, for a missing product opened at `url`. */
function locationFor(url: string, locale: string, env?: Record<string, unknown>): string | null {
  // How the engine names the store that is the root of every address on this host.
  vi.stubGlobal('__SALLA_RUNTIME_ENV__', env);
  const root = createRootRoute();
  const layout = createRoute({ getParentRoute: () => root, path: '/{-$locale}' });
  const home = createRoute({ getParentRoute: () => layout, path: '/' });
  const product = createRoute({ getParentRoute: () => layout, path: '/$slug/p{$id}' });
  const router = createRouter(root.addChildren([layout.addChildren([home, product])]), {
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  let thrown: unknown;
  vi.stubGlobal('window', undefined);
  try {
    redirectHomeIfNotFound(notFound(), { locale });
  } catch (error) {
    thrown = error;
  } finally {
    vi.unstubAllGlobals();
  }
  return router.resolveRedirect(thrown as AnyRedirect).headers.get('Location');
}

// TD-18333: the redirect dropped the store, and `salla.sa/ar` is not a store's home.
describe('where a missing product sends a full page load', () => {
  const read = (location: string | null) => {
    const { pathname, searchParams } = new URL(location ?? '', 'https://host.test');
    return { pathname, danger: searchParams.get('danger') };
  };

  it('is the home of the store on a shared host (salla.sa/<store>)', () => {
    const location = locationFor('/hno.qa/-/p1', 'ar', {
      storeBase: 'hno.qa',
      storeBaseFollowsLocale: true,
    });
    expect(read(location)).toEqual({ pathname: '/hno.qa', danger: ar['pages.products.not_found'] });
  });

  it('is the home of the store on the preview host', () => {
    const location = locationFor('/mtgr-alaatr-2/en/-/p1', 'en', { storeBase: 'mtgr-alaatr-2' });
    expect(read(location)).toEqual({ pathname: '/mtgr-alaatr-2/en', danger: 'Page not found' });
  });

  it("is the locale's home on a store's own domain", () => {
    expect(read(locationFor('/en/-/p1', 'en'))).toEqual({
      pathname: '/en',
      danger: 'Page not found',
    });
  });
});
