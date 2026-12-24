import { withHead } from '@salla.sa/twilight-theme-engine/tanstack';
import type { HeadDescriptor } from '@salla.sa/twilight-theme-engine/utils/head';
import type { ProductPageProps } from '@salla.sa/twilight-theme-engine/routes/product';

/** Merchant SEO fields on a product detail payload (engine types only list `title`). */
export type ProductSeoMetadata = {
  title?: string | null;
  description?: string | null;
};

/** Store fields the theme head helpers read from `withHead`'s context. */
type StoreLike = {
  name?: string | null;
  meta?: { title?: string | null } | null;
} | null
  | undefined;

/** Minimal head-context shape (avoids a non-public `twilight/context` import). */
export type ThemeHeadContext = {
  settings?: {
    store?: StoreLike;
  };
};

const BASIC_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
};

/**
 * Strip HTML to a plain SEO snippet: tags become spaces (so adjacent text does
 * not glue), basic entities decode, whitespace collapses, then cut at `max`
 * on a word boundary without a trailing punctuation/space tail.
 */
export function plainTextSnippet(html: string | null | undefined, max = 160): string {
  if (html == null || html === '') return '';

  // Decode before stripping, so entity-encoded markup (`&lt;script&gt;`) is
  // stripped too, then drop any stray `<` / `>`: the result lands in meta tags
  // and in an inline `application/ld+json` script, where `</script>` would
  // close the tag. Only what looks like a tag (`<` then a letter, `/` or `!`)
  // is stripped: text such as `&lt; 7 inch … &gt; 2 kg` keeps what is between.
  const decoded = String(html)
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;|&apos;/gi, (entity) => {
      return BASIC_ENTITIES[entity.toLowerCase()] ?? entity;
    })
    .replace(/<[a-z!/][^>]*>/gi, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (decoded.length <= max) return decoded;

  let cut = decoded.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > Math.floor(max / 2)) {
    cut = cut.slice(0, lastSpace);
  }
  return cut.replace(/[\s.,;:!?\-–—]+$/u, '').trim();
}

/**
 * Append ` - ${storeName}` when the title is non-empty and does not already
 * contain the store name (case-insensitive). Avoids "Name - STORE | STORE".
 */
export function withStoreSuffix(title: string, storeName: string): string {
  const trimmedTitle = title.trim();
  const trimmedStore = storeName.trim();
  if (!trimmedTitle || !trimmedStore) return trimmedTitle;
  if (trimmedTitle.toLowerCase().includes(trimmedStore.toLowerCase())) return trimmedTitle;
  return `${trimmedTitle} - ${trimmedStore}`;
}

/**
 * Theme title suffix: use `store.name` only (never `store.meta.title`), then
 * disable the engine's `appendStoreTitle` so it cannot re-append the homepage
 * SEO title. Mirrors the engine's og/twitter title update rules.
 */
export function applyThemeTitleSuffix(descriptor: HeadDescriptor, store: StoreLike): HeadDescriptor {
  // Caller already finished the title (product head, etc.).
  if (descriptor.appendStoreTitle === false) return descriptor;

  const storeName = store?.name?.trim() ?? '';
  const pageTitle = descriptor.title;
  if (!pageTitle || !storeName) {
    return { ...descriptor, appendStoreTitle: false };
  }

  const title = withStoreSuffix(pageTitle, storeName);
  if (title === pageTitle) {
    return { ...descriptor, appendStoreTitle: false };
  }

  const shareTitle = (current: string | undefined) =>
    !current || current === pageTitle ? title : current;

  return {
    ...descriptor,
    title,
    appendStoreTitle: false,
    openGraph: { ...descriptor.openGraph, title: shareTitle(descriptor.openGraph?.title) },
    twitter: { ...descriptor.twitter, title: shareTitle(descriptor.twitter?.title) },
  };
}

/**
 * Like engine `withHead`, but after the caller's `extend` the title suffix is
 * `store.name` only and `appendStoreTitle` is turned off.
 */
export function withThemeHead<T>(
  // `ctx: never` keeps engine route heads assignable (param contravariance) without
  // importing the non-public `TwilightContext` type.
  route: { head: (ctx: never, data: T) => HeadDescriptor },
  extend?: (result: HeadDescriptor, ctx: ThemeHeadContext, data: T) => HeadDescriptor
) {
  return withHead(route as Parameters<typeof withHead>[0], (result, ctx, data) => {
    const themeCtx = ctx as ThemeHeadContext;
    const afterCaller = extend ? extend(result, themeCtx, data as T) : result;
    return applyThemeTitleSuffix(afterCaller, themeCtx.settings?.store);
  });
}

/** Prefer the merchant SEO description; fall back to a cleaned product body. */
export function productSeoDescription(product: {
  description?: string | null;
  metadata?: ProductSeoMetadata | null;
}): string {
  const fromMeta = plainTextSnippet(product.metadata?.description);
  if (fromMeta) return fromMeta;
  return plainTextSnippet(product.description);
}

/** SEO / share title for a product: metadata title or name, then store suffix. */
export function productSeoTitle(
  product: { name?: string | null; metadata?: ProductSeoMetadata | null },
  storeName: string
): string {
  return withStoreSuffix(product.metadata?.title || product.name || '', storeName);
}

function patchProductJsonLdDescription(
  jsonLd: HeadDescriptor['jsonLd'],
  description: string
): HeadDescriptor['jsonLd'] {
  if (!jsonLd) return jsonLd;

  const patchNode = (node: Record<string, unknown>): Record<string, unknown> => {
    if (node['@type'] === 'Product') {
      return { ...node, description };
    }
    return node;
  };

  if (Array.isArray(jsonLd)) {
    return jsonLd.map(patchNode);
  }
  return patchNode(jsonLd);
}

/**
 * Product-route head extend: merchant SEO description/title, no duplicated
 * store name, JSON-LD Product `description` kept in sync.
 */
export function extendProductHead(
  result: HeadDescriptor,
  ctx: ThemeHeadContext,
  data: ProductPageProps
): HeadDescriptor {
  const product = data?.product;
  if (!product) return result;

  const storeName = ctx.settings?.store?.name ?? '';
  const description = productSeoDescription(product);
  const title = productSeoTitle(product, storeName);

  return {
    ...result,
    title,
    appendStoreTitle: false,
    description,
    openGraph: { ...result.openGraph, title, description },
    twitter: { ...result.twitter, title, description },
    jsonLd: patchProductJsonLdDescription(result.jsonLd, description),
  };
}

type HeadScript = {
  type?: string;
  children?: unknown;
  [key: string]: unknown;
};

type HeadMeta = {
  property?: string;
  content?: unknown;
  [key: string]: unknown;
};

export type AdaptedHeadResult = {
  scripts?: HeadScript[];
  meta?: HeadMeta[];
  [key: string]: unknown;
};

function siteNameFromMeta(meta: HeadMeta[] | undefined): string | undefined {
  const tag = meta?.find((entry) => entry.property === 'og:site_name');
  return typeof tag?.content === 'string' && tag.content.trim() ? tag.content.trim() : undefined;
}

function isOrganizationType(type: unknown): boolean {
  if (type === 'Organization') return true;
  return Array.isArray(type) && type.includes('Organization');
}

/** Rewrite any Organization node’s `name` (object, array, or nested). */
export function rewriteOrganizationName(node: unknown, storeName: string): unknown {
  if (node == null || typeof node !== 'object') return node;

  if (Array.isArray(node)) {
    let changed = false;
    const next = node.map((item) => {
      const rewritten = rewriteOrganizationName(item, storeName);
      if (rewritten !== item) changed = true;
      return rewritten;
    });
    return changed ? next : node;
  }

  const obj = node as Record<string, unknown>;
  let next: Record<string, unknown> | null = null;

  if (isOrganizationType(obj['@type']) && obj.name !== storeName) {
    next = { ...obj, name: storeName };
  }

  for (const [key, value] of Object.entries(obj)) {
    if (value && typeof value === 'object') {
      const rewritten = rewriteOrganizationName(value, storeName);
      if (rewritten !== value) {
        if (!next) next = { ...obj };
        next[key] = rewritten;
      }
    }
  }

  return next ?? obj;
}

/**
 * After the engine root head adapter: force Organization JSON-LD `name` to
 * `store.name` (engine uses `store.meta.title || store.name`).
 */
export function withStoreOrganizationName(
  headResult: AdaptedHeadResult,
  storeName?: string | null
): AdaptedHeadResult {
  const name = storeName?.trim() || siteNameFromMeta(headResult.meta);
  if (!name || !headResult.scripts?.length) return headResult;

  let changed = false;
  const scripts = headResult.scripts.map((script) => {
    if (script.type !== 'application/ld+json' || typeof script.children !== 'string') {
      return script;
    }
    try {
      const parsed = JSON.parse(script.children) as unknown;
      const rewritten = rewriteOrganizationName(parsed, name);
      if (rewritten === parsed) return script;
      changed = true;
      return { ...script, children: JSON.stringify(rewritten) };
    } catch {
      return script;
    }
  });

  return changed ? { ...headResult, scripts } : headResult;
}
