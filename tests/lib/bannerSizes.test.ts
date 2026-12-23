import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withBannerSizes } from '../../app/lib/bannerSizes';

const savedImageSizes = vi.hoisted(() => vi.fn());
vi.mock('../../app/lib/imageSizes', () => ({ savedImageSizes }));

type Blocks = Parameters<typeof withBannerSizes>[0];

const fixed = { path: 'fixed-banner', image: { url: 'wide', small_url: 'tall' }, title: 'Sale' };
const slider = { path: 'photos-slider', items: [{ image: 'first' }, { image: 'second' }] };
const other = { path: 'main-links', image: { url: 'wide' } };
const run = (blocks: unknown[]) => withBannerSizes(blocks as Blocks);

const wide = { width: 1826, height: 297 };
const tall = { width: 750, height: 900 };

beforeEach(() => savedImageSizes.mockReset().mockResolvedValue(new Map()));

describe('withBannerSizes', () => {
  it('adds each banner’s own size, and leaves other blocks alone', async () => {
    savedImageSizes.mockResolvedValue(
      new Map([
        ['wide', wide],
        ['tall', tall],
        ['first', wide],
      ])
    );
    expect(await run([fixed, slider, other])).toEqual([
      { ...fixed, image: { ...fixed.image, size: wide, small_size: tall } },
      { ...slider, first_size: wide },
      other,
    ]);
  });

  it('adds only the sizes that are saved', async () => {
    savedImageSizes.mockResolvedValue(new Map([['tall', tall]]));
    expect(await run([fixed, slider])).toEqual([
      { ...fixed, image: { ...fixed.image, small_size: tall } },
      slider,
    ]);
  });

  it('returns the same blocks when nothing is saved', async () => {
    const blocks = [fixed, slider];
    expect(await run(blocks)).toBe(blocks);
  });

  it('looks up only the slider’s first banner', async () => {
    await run([slider]);
    const asked = savedImageSizes.mock.calls[0][0].filter(Boolean);
    expect(asked).toEqual(['first']);
  });

  it('copes with blocks that have no image or items', async () => {
    const blocks = [
      { path: 'fixed-banner' },
      { path: 'fixed-banner', image: null },
      { path: 'photos-slider', items: [] },
      { path: 'photos-slider' },
      { path: 'photos-slider', items: [{ image: null }] },
    ];
    expect(await run(blocks)).toBe(blocks);
  });
});
