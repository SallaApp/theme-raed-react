import { isNotFound, redirect as routerRedirect } from '@tanstack/react-router';
import { FALLBACK_LOCALE } from '@salla.sa/twilight-theme-engine/i18n';
import { redirect } from '@salla.sa/twilight-theme-engine/providers';
import { product } from '@salla.sa/twilight-theme-engine/api/product';
import { toast } from '@salla.sa/twilight-theme-engine/toast';
import themeTranslations from 'virtual:twilight/theme-translations';

/** Toast text when a product is hidden; in `locales/{ar,en}.json`. */
export const PAGE_NOT_FOUND_KEY = 'pages.products.not_found';
const PAGE_NOT_FOUND_FALLBACK = 'Page not found';

/** The bundled theme translations (`virtual:twilight/theme-translations`): `{ 'ar.trans': {...}, 'en.trans': {...} }`. */
type ThemeTranslations = Record<string, Record<string, string>>;

/**
 * The not-found toast text in `locale`. A loader runs outside React, so it
 * can't use `useTranslation`; it reads the theme's own locale files instead.
 */
export function pageNotFoundMessage(
  locale: string | undefined,
  theme: ThemeTranslations = themeTranslations
): string {
  return (
    theme[`${locale || FALLBACK_LOCALE}.trans`]?.[PAGE_NOT_FOUND_KEY] ??
    theme[`${FALLBACK_LOCALE}.trans`]?.[PAGE_NOT_FOUND_KEY] ??
    PAGE_NOT_FOUND_FALLBACK
  );
}

/** A product id (1 to 18 digits), or a SKU-link id (`~p{id}` or `~{sku}`) the router hands over. */
const PRODUCT_ID = /^\d{1,18}$/;
const KEY_ID = /^~p(\d{1,18})$/;
const SKU_ID = /^~([0-9a-zA-Z]+)$/;

/** The HTTP status the API answered a product lookup with, or `undefined` if it answered none. */
function statusOf(error: unknown): number | undefined {
  const status = (error as { response?: { status?: unknown } } | null)?.response?.status;
  return typeof status === 'number' ? status : undefined;
}

/**
 * Whether the product at route id `id` is deleted (or never existed), not just hidden.
 *
 * The engine's `notFound()` drops the API's status, so the product is asked for again. The Store
 * API answers a product it can't find (deleted, or another store's) with **410**
 * (`ModelNotFoundException`), and one it finds but won't show (hidden, out of scope) with **404**
 * (`CheckProductInScopeMiddleware`). An id that can't name a product never reached the API: gone.
 */
export async function isProductGone(id: string): Promise<boolean> {
  const byId = PRODUCT_ID.exec(id)?.[0] ?? KEY_ID.exec(id)?.[1];
  const sku = byId === undefined ? SKU_ID.exec(id)?.[1] : undefined;
  if (byId === undefined && sku === undefined) return true;
  try {
    await (byId !== undefined ? product.find(byId) : product.findBySku(sku as string));
    return false;
  } catch (error) {
    return statusOf(error) === 410;
  }
}

/**
 * Call from a loader's `catch`. A deleted product (the API answers 410, so the engine throws
 * `notFound()`) is rethrown, so it gets the 404 page and a `404` status. A hidden one (the API
 * answers 404) sends the customer to the home page with a "Page not found" toast. Any other
 * error is rethrown untouched.
 *
 * - On the server (a full page load) the message rides on `?danger=`: the
 *   engine's Toaster shows it once when it mounts, then strips it from the URL.
 * - In the browser (in-app navigation) the Toaster is already mounted and no
 *   longer reads `?danger=`, so the toast is shown directly.
 * - A hover preload rethrows: no toast and no redirect until the customer
 *   actually opens the link.
 */
export async function redirectHomeIfNotFound(
  error: unknown,
  { id, locale, preload }: { id: string; locale?: string; preload?: boolean }
): Promise<never> {
  if (preload || !isNotFound(error)) throw error;
  if (await isProductGone(id)) throw error;

  const home = `/${locale || FALLBACK_LOCALE}`;
  const message = pageNotFoundMessage(locale);

  if (typeof window === 'undefined') {
    throw routerRedirect({ href: `${home}?danger=${encodeURIComponent(message)}` });
  }

  toast.error(message);
  // Replace, so Back doesn't land on the missing product and bounce home again.
  return redirect(home, { replace: true });
}
