// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const waitUntil = vi.hoisted(() => vi.fn());
vi.mock('cloudflare:workers', () => ({ waitUntil }));

const wide = 'https://cdn.salla.sa/store/wide.jpg';
const tall = 'https://cdn.files.salla.network/other/1/tall.webp';
const infoUrl = (src: string) => {
  const { origin, pathname } = new URL(src);
  return `${origin}/cdn-cgi/image/format=json${pathname}`;
};

let store: Map<string, Response>;
let fetchMock: ReturnType<typeof vi.fn>;
const cache = {
  match: vi.fn(async (url: string) => store.get(url)?.clone()),
  put: vi.fn(async (url: string, response: Response) => void store.set(url, response)),
};

/** A fresh server instance: nothing in memory, the data centre's cache as it was. */
async function server() {
  vi.resetModules();
  return import('../../app/lib/imageSizes');
}

const background = () => Promise.all(waitUntil.mock.calls.map(([work]) => work));

beforeEach(() => {
  store = new Map();
  vi.clearAllMocks();
  fetchMock = vi.fn(async () => Response.json({ width: 1826, height: 297 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('caches', { open: async () => cache });
  vi.stubEnv('SSR', true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('imageInfoUrl', () => {
  it('asks the CDN about the original image, whatever resizing its address carries', async () => {
    const { imageInfoUrl } = await server();
    expect(imageInfoUrl(wide)).toBe(infoUrl(wide));
    expect(imageInfoUrl(tall)).toBe(infoUrl(tall));
    expect(imageInfoUrl('https://cdn.salla.sa/cdn-cgi/image/width=400/store/wide.jpg')).toBe(
      infoUrl(wide)
    );
  });

  it('has no address for other hosts or for something that is not a URL', async () => {
    const { imageInfoUrl } = await server();
    for (const src of ['https://example.com/a.jpg', '/a.jpg', '', null, undefined, {}]) {
      expect(imageInfoUrl(src)).toBeUndefined();
    }
  });
});

describe('savedImageSizes', () => {
  it('doesn’t wait for an unknown size, and has it for the next page', async () => {
    let answer!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { savedImageSizes } = await server();

    expect((await savedImageSizes([wide])).size).toBe(0);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([infoUrl(wide)]);
    expect(waitUntil).toHaveBeenCalledTimes(1);

    answer(Response.json({ width: 1826, height: 297 }));
    await background();
    expect((await savedImageSizes([wide])).get(wide)).toEqual({ width: 1826, height: 297 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shares a saved size with other server instances, without asking the CDN again', async () => {
    await (await server()).savedImageSizes([wide]);
    await background();
    const sizes = await (await server()).savedImageSizes([wide]);
    expect(sizes.get(wide)).toEqual({ width: 1826, height: 297 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.get(infoUrl(wide))!.headers.get('cache-control')).toContain('max-age=2592000');
  });

  it('asks once for an image that is on the page twice, or on two pages at once', async () => {
    const { savedImageSizes } = await server();
    await Promise.all([savedImageSizes([wide, wide]), savedImageSizes([wide])]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an error', async () => new Response('no', { status: 404 })],
    ['no dimensions', async () => Response.json({ width: 0 })],
    ['something unreadable', async () => new Response('<html>')],
    ['a dropped connection', async () => Promise.reject(new Error('offline'))],
  ])('gives up for an hour when the CDN answers with %s', async (_, reply) => {
    fetchMock.mockImplementation(reply);
    const { savedImageSizes } = await server();
    await savedImageSizes([wide]);
    await background();
    expect((await savedImageSizes([wide])).size).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.get(infoUrl(wide))!.headers.get('cache-control')).toContain('max-age=3600');
  });

  it('goes on without sizes when the cache is slow or broken', async () => {
    const { savedImageSizes } = await server();
    cache.match.mockReturnValueOnce(new Promise(() => {}));
    const start = Date.now();
    expect((await savedImageSizes([wide])).size).toBe(0);
    expect(Date.now() - start).toBeLessThan(1000);

    cache.match.mockRejectedValueOnce(new Error('broken'));
    expect((await savedImageSizes([tall])).size).toBe(0);
  });

  it('does nothing in the browser', async () => {
    vi.stubEnv('SSR', false);
    const { savedImageSizes } = await server();
    expect((await savedImageSizes([wide])).size).toBe(0);
    expect(cache.match).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
