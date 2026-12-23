import type { HomeLoaderData } from '@salla.sa/twilight-theme-engine/routes/home';
import { savedImageSizes, type ImageSize } from './imageSizes';

type Blocks = HomeLoaderData['components'];
type Block = Blocks[number];

interface BannerImage {
  url?: unknown;
  small_url?: unknown;
}

const fixedBannerImage = (block: Block) =>
  block.path === 'fixed-banner' ? (block.image as BannerImage | null | undefined) : undefined;

/** Only the first banner: the photos slider takes its shape from that one. */
const firstSlide = (block: Block) =>
  block.path === 'photos-slider' && Array.isArray(block.items)
    ? (block.items[0] as { image?: unknown } | undefined)
    : undefined;

/**
 * Adds the banners' real dimensions to the home blocks, where the server has them saved:
 * `size` and `small_size` beside a fixed banner's `url` and `small_url`, and `first_size` on a
 * photos slider. Blocks without a saved size come back untouched.
 */
export async function withBannerSizes(blocks: Blocks): Promise<Blocks> {
  const sources = blocks.flatMap((block) => {
    const image = fixedBannerImage(block);
    return [image?.url, image?.small_url, firstSlide(block)?.image];
  });
  const sizes = await savedImageSizes(sources);
  if (!sizes.size) return blocks;

  const sizeOf = (src: unknown): ImageSize | undefined => sizes.get(src as string);
  return blocks.map((block) => {
    const image = fixedBannerImage(block);
    const size = sizeOf(image?.url);
    const smallSize = sizeOf(image?.small_url);
    const firstSize = sizeOf(firstSlide(block)?.image);
    if (size || smallSize) {
      return {
        ...block,
        image: {
          ...image,
          ...(size && { size }),
          ...(smallSize && { small_size: smallSize }),
        },
      } as Block;
    }
    return firstSize ? ({ ...block, first_size: firstSize } as unknown as Block) : block;
  });
}
