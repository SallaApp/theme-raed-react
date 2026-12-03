import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isRedirect, notFound } from '@tanstack/react-router';

const { toastError, engineRedirect, find, findBySku } = vi.hoisted(() => ({
  toastError: vi.fn(),
  find: vi.fn(),
  findBySku: vi.fn(),
  engineRedirect: vi.fn((path: string, opts?: { replace?: boolean }) => {
    throw { engineRedirect: path, replace: opts?.replace };
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/toast', () => ({ toast: { error: toastError } }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({ redirect: engineRedirect }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({ product: { find, findBySku } }));

/** What the API client throws for an HTTP error status. */
const httpError = (status: number) => Object.assign(new Error(String(status)), { response: { status } });

import {
  PAGE_NOT_FOUND_KEY,
  isProductGone,
  pageNotFoundMessage,
  redirectHomeIfNotFound,
} from '../../app/lib/productNotFound';
import ar from '../../locales/ar.json';
import en from '../../locales/en.json';

async function thrown(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected a throw');
}

describe('pageNotFoundMessage', () => {
  it('is translated in both locale files', () => {
    expect((ar as Record<string, string>)[PAGE_NOT_FOUND_KEY]).toBeTruthy();
    expect((en as Record<string, string>)[PAGE_NOT_FOUND_KEY]).toBe('Page not found');
  });

  it('reads the locale, then the fallback locale, then English text', () => {
    const theme = { 'ar.trans': { [PAGE_NOT_FOUND_KEY]: 'AR' }, 'en.trans': { [PAGE_NOT_FOUND_KEY]: 'EN' } };
    expect(pageNotFoundMessage('en', theme)).toBe('EN');
    expect(pageNotFoundMessage(undefined, theme)).toBe('AR');
    expect(pageNotFoundMessage('fr', theme)).toBe('AR');
    expect(pageNotFoundMessage('en', {})).toBe('Page not found');
  });
});

describe('isProductGone', () => {
  beforeEach(() => {
    find.mockReset();
    findBySku.mockReset();
  });

  it('is gone when the API answers 410 (deleted)', async () => {
    find.mockRejectedValue(httpError(410));
    expect(await isProductGone('123')).toBe(true);
    expect(find).toHaveBeenCalledWith('123');
  });

  it('is not gone when the API answers 404 (hidden) or any other error', async () => {
    find.mockRejectedValueOnce(httpError(404));
    expect(await isProductGone('123')).toBe(false);
    find.mockRejectedValueOnce(new Error('network'));
    expect(await isProductGone('123')).toBe(false);
  });

  it('is not gone when the product loads after all', async () => {
    find.mockResolvedValue({ id: 123 });
    expect(await isProductGone('123')).toBe(false);
  });

  it('asks by id for `~p{id}` and by SKU for `~{sku}`', async () => {
    find.mockRejectedValue(httpError(410));
    findBySku.mockRejectedValue(httpError(404));
    expect(await isProductGone('~p123')).toBe(true);
    expect(find).toHaveBeenCalledWith('123');
    expect(await isProductGone('~AB12')).toBe(false);
    expect(findBySku).toHaveBeenCalledWith('AB12');
  });

  it('is gone, without asking, for an id that cannot name a product', async () => {
    expect(await isProductGone('php_info.html')).toBe(true);
    expect(await isProductGone('9'.repeat(19))).toBe(true);
    expect(find).not.toHaveBeenCalled();
    expect(findBySku).not.toHaveBeenCalled();
  });
});

describe('redirectHomeIfNotFound', () => {
  beforeEach(() => {
    toastError.mockClear();
    engineRedirect.mockClear();
    find.mockReset();
    // Hidden unless a test says otherwise.
    find.mockRejectedValue(httpError(404));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('rethrows any error that is not a not-found', async () => {
    const error = new Error('500');
    expect(await thrown(() => redirectHomeIfNotFound(error, { id: '1', locale: 'en' }))).toBe(error);
    expect(toastError).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });

  it('does nothing visible on a hover preload', async () => {
    const error = notFound();
    expect(await thrown(() => redirectHomeIfNotFound(error, { id: '1', locale: 'en', preload: true }))).toBe(error);
    expect(toastError).not.toHaveBeenCalled();
    expect(engineRedirect).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });

  it('rethrows the not-found for a deleted product, so it gets the 404 page', async () => {
    find.mockRejectedValue(httpError(410));
    const error = notFound();
    expect(await thrown(() => redirectHomeIfNotFound(error, { id: '1', locale: 'en' }))).toBe(error);
    expect(toastError).not.toHaveBeenCalled();
    expect(engineRedirect).not.toHaveBeenCalled();
  });

  it('in the browser, toasts and replaces the URL with the home page for a hidden product', async () => {
    const result = await thrown(() => redirectHomeIfNotFound(notFound(), { id: '1', locale: 'en' }));
    expect(toastError).toHaveBeenCalledWith('Page not found');
    expect(result).toEqual({ engineRedirect: '/en', replace: true });
  });

  it('uses the fallback locale when the URL has none', async () => {
    await thrown(() => redirectHomeIfNotFound(notFound(), { id: '1' }));
    expect(engineRedirect).toHaveBeenCalledWith('/ar', { replace: true });
  });

  it('on the server, redirects home with the message in ?danger= for the Toaster', async () => {
    vi.stubGlobal('window', undefined);
    const result = await thrown(() => redirectHomeIfNotFound(notFound(), { id: '1', locale: 'en' }));
    expect(isRedirect(result)).toBe(true);
    expect((result as { options: { href?: string } }).options.href).toBe('/en?danger=Page%20not%20found');
    expect(toastError).not.toHaveBeenCalled();
  });
});
