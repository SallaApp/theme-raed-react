import { getCdnImageUrl } from '@salla.sa/twilight-theme-engine/utils/cdn-image';

/**
 * Real image dimensions for the server's HTML. The store API doesn't give them, but Salla's
 * CDN does, on a separate request. That request never holds up a page: the server only reads
 * sizes it has already saved, and looks up the missing ones after the response, for the next
 * visitor. An image's URL changes with its content, so a saved size stays right.
 */
export interface ImageSize {
  width: number;
  height: number;
}

const CACHE_NAME = 'image-sizes';
/** The longest a page waits for saved sizes. Reading them normally takes a few milliseconds. */
const READ_BUDGET_MS = 50;
const LOOKUP_TIMEOUT_MS = 5000;
const FOUND_TTL_S = 30 * 24 * 60 * 60;
/** An image the CDN can't measure is asked about again after this, not on every page view. */
const MISSING_TTL_S = 60 * 60;
const MEMORY_LIMIT = 1000;

/** This server instance's copy, in front of the data centre's cache. Sizes are the same for every store. */
const memory = new Map<string, ImageSize>();
/** When each running lookup began, so page views at the same moment share one. */
const pending = new Map<string, number>();

function remember(url: string, size: ImageSize) {
  if (memory.size >= MEMORY_LIMIT) memory.delete(memory.keys().next().value!);
  memory.set(url, size);
}

/** The CDN address that answers with the image's dimensions, or undefined off Salla's CDN. */
export function imageInfoUrl(src: unknown): string | undefined {
  if (typeof src !== 'string') return undefined;
  const resized = getCdnImageUrl(src, { width: 1 });
  if (!resized || resized === src) return undefined;
  return resized.replace(/\/cdn-cgi\/image\/[^/]+\//, '/cdn-cgi/image/format=json/');
}

function toSize(info: unknown): ImageSize | undefined {
  const { width, height } = (info ?? {}) as Partial<ImageSize>;
  return typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0
    ? { width, height }
    : undefined;
}

/** Runs `work` after the response is sent, without the server stopping it half way. */
async function inBackground(work: Promise<unknown>) {
  const settled = work.catch(() => undefined);
  try {
    const { waitUntil } = await import('cloudflare:workers');
    waitUntil(settled);
  } catch {
    // Not on Cloudflare: the work simply carries on.
  }
}

async function lookUp(cache: Cache, url: string) {
  // One that never finished (the server was stopped) doesn't block the next try for good.
  if (Date.now() - (pending.get(url) ?? 0) < 2 * LOOKUP_TIMEOUT_MS) return;
  pending.set(url, Date.now());
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) }).catch(
      () => undefined
    );
    const size = response?.ok
      ? toSize(await response.json().catch(() => undefined))
      : undefined;
    if (size) remember(url, size);
    await cache.put(
      url,
      Response.json(size ?? {}, {
        headers: { 'Cache-Control': `public, max-age=${size ? FOUND_TTL_S : MISSING_TTL_S}` },
      })
    );
  } finally {
    pending.delete(url);
  }
}

/**
 * The saved sizes of `sources`, by source. Whatever isn't saved yet is left out and looked up
 * in the background. Server only: in the browser it answers with nothing.
 */
export async function savedImageSizes(sources: unknown[]): Promise<Map<string, ImageSize>> {
  const sizes = new Map<string, ImageSize>();
  if (!import.meta.env.SSR || typeof caches === 'undefined') return sizes;

  const wanted = new Map<string, string>();
  for (const src of sources) {
    const url = imageInfoUrl(src);
    if (url) wanted.set(src as string, url);
  }
  const unread = [...new Set(wanted.values())].filter((url) => !memory.has(url));

  if (unread.length) {
    const read = (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        unread.map(async (url) => {
          const saved = await cache.match(url);
          if (!saved) return inBackground(lookUp(cache, url));
          const size = toSize(await saved.json());
          if (size) remember(url, size);
        })
      );
    })().catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      read,
      new Promise((resolve) => {
        timer = setTimeout(resolve, READ_BUDGET_MS);
      }),
    ]);
    clearTimeout(timer);
  }

  for (const [src, url] of wanted) {
    const size = memory.get(url);
    if (size) sizes.set(src, size);
  }
  return sizes;
}
