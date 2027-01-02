import { useEffect, type ReactNode, type Ref } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, waitFor, fireEvent, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { resetWishlistStore } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { ProductGallery } from '../../../app/components/product/ProductGallery';

// The merchant settings each test sees. `vi.hoisted` shares them with the hoisted
// `vi.mock` factory; `beforeEach` empties them.
const settings = vi.hoisted<Record<string, unknown>>(() => ({}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings } }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

// The web component never upgrades in jsdom; report it laid out, as Swiper's afterInit does.
vi.mock('@salla.sa/twilight-components-react/slider', () => ({
  // `ref` and `id` reach the element, as the real wrapper forwards them to `<salla-slider>`.
  SallaSlider: ({
    children,
    onAfterInit,
    ref,
    id,
  }: {
    children?: ReactNode;
    onAfterInit?: () => void;
    ref?: Ref<HTMLDivElement>;
    id?: string;
  }) => {
    useEffect(() => onAfterInit?.(), [onAfterInit]);
    return (
      <div ref={ref} id={id}>
        {children}
      </div>
    );
  },
}));

const cardPreview = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  getProductPreview: () => cardPreview.current,
}));

vi.mock('@salla.sa/twilight-components-react/social-share', () => ({
  SallaSocialShare: () => null,
}));

const product = {
  id: 90173339,
  name: 'Course',
  images: [
    { id: 1, url: 'https://cdn.test/a.webp', video_url: null, video_type: null, type: 'image' },
    {
      id: 2,
      url: 'https://img.youtube.com/vi/Breu1_lrOaY/mqdefault.jpg',
      video_url: 'https://youtu.be/Breu1_lrOaY',
      video_type: 'youtube',
      type: 'video',
    },
    {
      id: 3,
      url: 'https://cdn.test/clip.mp4',
      video_url: 'https://cdn.test/clip.mp4',
      video_type: 'video',
      type: 'video',
    },
  ],
} as unknown as Product;

const slides = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLAnchorElement>('a[data-fslightbox]'),
];

beforeEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  cardPreview.current = undefined;
  (window as unknown as { salla: unknown }).salla = {
    event: { on: vi.fn(), off: vi.fn() },
    storage: { get: vi.fn(() => []) },
    wishlist: { event: { onAdded: vi.fn(), onRemoved: vi.fn() } },
  };
});

describe('ProductGallery media', () => {
  it('tells fsLightbox which slide is an image, a YouTube video or an uploaded video', () => {
    const { container } = render(<ProductGallery product={product} />);

    expect(slides(container).map((a) => a.dataset.type)).toEqual(['image', 'youtube', 'video']);
    // A video no longer opens its file in a new tab, which downloads an uploaded one.
    expect(slides(container).some((a) => a.target === '_blank')).toBe(false);
  });

  it("names each slide by its photo's alt text, or the product name when it has none", () => {
    const described = {
      ...product,
      images: [
        { ...product.images[0], alt: 'Front' },
        { ...product.images[0], id: 4, url: 'https://cdn.test/b.webp', alt: 'Size chart' },
        { ...product.images[0], id: 5, url: 'https://cdn.test/c.webp', alt: '' },
      ],
    } as unknown as Product;
    const { container } = render(<ProductGallery product={described} />);

    const [front, chart, plain] = slides(container);
    expect(within(container).getAllByRole('link', { name: 'Front' })).toContain(front);
    expect(within(container).getAllByRole('link', { name: 'Size chart' })).toContain(chart);
    expect(within(container).getAllByRole('link', { name: 'Course' })).toContain(plain);
  });

  it("opens a video with no type as YouTube, as Twig's gallery does", () => {
    const untyped = {
      ...product,
      images: [{ ...product.images[1], video_type: null }],
    } as unknown as Product;
    const { container } = render(<ProductGallery product={untyped} />);

    expect(slides(container)[0].dataset.type).toBe('youtube');
  });

  it('opens every image and video of the product in one lightbox', async () => {
    const { container } = render(<ProductGallery product={product} />);
    await waitFor(() => expect(window.refreshFsLightbox).toBeTypeOf('function'));

    fireEvent.click(slides(container)[2]);

    await waitFor(() => expect(document.querySelector('.fslightbox-container')).toBeTruthy());
  });

  it('still opens the lightbox on a slide that rendered again after fsLightbox took it', async () => {
    const { container } = render(<ProductGallery product={product} />);
    await waitFor(() => expect(window.refreshFsLightbox).toBeTypeOf('function'));
    await act(async () => {});
    // Each image loading renders its slide again.
    container.querySelectorAll('a[data-fslightbox] img').forEach((img) => fireEvent.load(img));
    document.querySelectorAll('.fslightbox-container').forEach((box) => box.remove());

    expect(fireEvent.click(slides(container)[0])).toBe(false);

    await waitFor(() => expect(document.querySelector('.fslightbox-container')).toBeTruthy());
  });

  // SP-25708: the href is the bare file, where content protection doesn't run.
  it('never follows a slide to its file, even when fsLightbox did not take the slide', async () => {
    const { container } = render(<ProductGallery product={product} />);
    await waitFor(() => expect(window.refreshFsLightbox).toBeTypeOf('function'));
    await act(async () => {});

    for (const slide of slides(container)) {
      slide.onclick = null;
      // `false`: the default action, leaving for the file, was prevented.
      expect(fireEvent.click(slide)).toBe(false);
    }
  });
});

describe('ProductGallery image fit', () => {
  // Every slide image and the server-rendered poster.
  const fitClasses = (container: HTMLElement) =>
    [...container.querySelectorAll('img')]
      .filter((img) => img.alt !== '' || img.closest('.product-gallery__poster'))
      .map((img) => [...img.classList].filter((c) => c.startsWith('object-')).join(' '));

  it("contains the images when the merchant never saved the setting, as twilight.json's default", () => {
    const { container } = render(<ProductGallery product={product} />);

    expect(fitClasses(container).length).toBeGreaterThan(0);
    expect(new Set(fitClasses(container))).toEqual(new Set(['object-contain']));
  });

  it.each([
    ['a string', 'cover'],
    ['a dropdown value', [{ value: 'cover' }]],
  ])('covers the images when the setting arrives as %s', (_shape, value) => {
    settings.slider_background_size = value;
    const { container } = render(<ProductGallery product={product} />);

    expect(new Set(fitClasses(container))).toEqual(new Set(['object-cover']));
  });

  it('server-renders the poster contained, without the Image default cover', () => {
    settings.slider_background_size = [{ value: 'contain' }];
    const html = renderToString(<ProductGallery product={product} />);
    const poster = html.match(/product-gallery__poster[^]*?<img[^>]*class="([^"]*)"/)?.[1];

    expect(poster?.split(' ')).toContain('object-contain');
    expect(poster?.split(' ')).not.toContain('object-cover');
  });
});

describe('ProductGallery first image', () => {
  it('server-renders the first image over the slider, ahead of the app JS', () => {
    const html = renderToString(<ProductGallery product={product} />);

    expect(html).toContain('class="product-gallery__poster"');
    expect(html).toMatch(
      /product-gallery__poster[^]*?src="https:\/\/cdn\.test\/a\.webp"[^>]*fetchPriority="high"/
    );
  });

  it('re-inserts the slider it holds a ref to on the next frame, in the same place', async () => {
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });

    try {
      const { container } = render(<ProductGallery product={product} />);
      const slider = container.querySelector(`#details-slider-${product.id}`)!;
      const parent = slider.parentElement!;
      const next = slider.nextSibling;
      const removeChild = vi.spyOn(parent, 'removeChild');
      const insertBefore = vi.spyOn(parent, 'insertBefore');

      act(() => frames.splice(0).forEach((callback) => callback(0)));

      expect(removeChild).toHaveBeenCalledWith(slider);
      expect(insertBefore).toHaveBeenCalledWith(slider, next);
      expect(slider.parentElement).toBe(parent);
      expect(slider.nextSibling).toBe(next);
      // Let the poster's async hide finish inside the test.
      await waitFor(() => expect(container.querySelector('.product-gallery__poster')).toBeNull());
    } finally {
      raf.mockRestore();
    }
  });

  it('drops the copy once the slider is laid out', async () => {
    const { container } = render(<ProductGallery product={product} />);

    await waitFor(() => expect(container.querySelector('.product-gallery__poster')).toBeNull());
  });

  it("keeps the copy until the slide's own image can be shown", async () => {
    let decoded = () => {};
    const decode = vi.fn(() => new Promise<void>((resolve) => (decoded = resolve)));
    HTMLImageElement.prototype.decode = decode;
    try {
      const { container } = render(<ProductGallery product={product} />);
      await act(async () => {});
      expect(decode.mock.contexts[0]).toBe(container.querySelector('a.swiper-slide img'));
      expect(container.querySelector('.product-gallery__poster')).not.toBeNull();

      await act(async () => decoded());
      expect(container.querySelector('.product-gallery__poster')).toBeNull();
    } finally {
      delete (HTMLImageElement.prototype as Partial<HTMLImageElement>).decode;
    }
  });

  it("shows the tapped card's photo behind the copy while the gallery's size loads", async () => {
    cardPreview.current = { image: { url: 'https://cdn.test/a-thumbnail.webp' } };
    HTMLImageElement.prototype.decode = () => new Promise(() => {});
    try {
      const { container } = render(<ProductGallery product={product} />);
      const poster = container.querySelector<HTMLElement>('.product-gallery__poster');
      expect(poster?.style.backgroundImage).toContain('https://cdn.test/a-thumbnail.webp');
      expect(poster?.style.backgroundSize).toBe('contain');
    } finally {
      delete (HTMLImageElement.prototype as Partial<HTMLImageElement>).decode;
    }
  });

  it("leaves the card's photo out of the server's HTML", () => {
    cardPreview.current = { image: { url: 'https://cdn.test/a-thumbnail.webp' } };
    expect(renderToString(<ProductGallery product={product} />)).not.toContain('a-thumbnail');
  });

  it('renders no copy and sizes for the model when the first item is 3D', () => {
    const model = {
      ...product,
      images: [{ ...product.images[0], three_d_image_url: 'https://cdn.test/a.glb' }],
    } as unknown as Product;

    const html = renderToString(<ProductGallery product={model} />);
    expect(html).not.toContain('product-gallery__poster');
    // Its skeleton reserves the model's height instead of a square.
    expect(html).toContain('product-gallery--model');
  });
});

describe('ProductGallery in the Salla app', () => {
  // legacyGalleryMedia: sent when the SDK has no openGallery or it declines; the video link in `url`.
  const legacyMedia = [
    { url: 'https://cdn.test/a.webp', type: 'image' },
    { url: 'https://youtu.be/Breu1_lrOaY', type: 'video' },
    { url: 'https://cdn.test/clip.mp4', type: 'video' },
  ];
  const dispatch = vi.fn();

  const inApp = (mobile: Record<string, unknown> = {}) => {
    const sdk = (window as unknown as { salla: Record<string, unknown> }).salla;
    sdk.event = { on: vi.fn(), off: vi.fn(), dispatch };
    sdk.mobile = { isEnabled: () => true, openBrowser: vi.fn(), ...mobile };
  };

  beforeEach(() => dispatch.mockClear());

  it('opens the native gallery through salla.mobile.openGallery on the tapped item', () => {
    const openGallery = vi.fn(() => true);
    inApp({ openGallery });
    const model = {
      ...product,
      images: [
        ...product.images,
        { id: 4, url: 'https://cdn.test/poster.jpg', three_d_image_url: 'https://cdn.test/a.glb' },
      ],
    } as unknown as Product;
    const { container } = render(<ProductGallery product={model} />);

    expect(fireEvent.click(slides(container)[1])).toBe(false);
    expect(openGallery).toHaveBeenLastCalledWith(model.images, model.images[1]);

    fireEvent.click(container.querySelector('model-viewer')!);
    expect(openGallery).toHaveBeenLastCalledWith(model.images, model.images[3]);
    expect(dispatch).not.toHaveBeenCalledWith('mobile::gallery.open', expect.anything());
  });

  it('sends the legacy payload when openGallery declines inside the app', () => {
    const openGallery = vi.fn(() => false);
    inApp({ openGallery });
    const { container } = render(<ProductGallery product={product} />);

    expect(fireEvent.click(slides(container)[1])).toBe(false);
    expect(openGallery).toHaveBeenCalledWith(product.images, product.images[1]);
    expect(dispatch).toHaveBeenCalledWith('mobile::gallery.open', { images: legacyMedia });
  });

  it('sends the legacy payload when the SDK has no openGallery', () => {
    inApp();
    const { container } = render(<ProductGallery product={product} />);

    expect(fireEvent.click(slides(container)[1])).toBe(false);
    expect(dispatch).toHaveBeenCalledWith('mobile::gallery.open', { images: legacyMedia });
  });
});

describe('ProductGallery wishlist button', () => {
  const heart = (container: HTMLElement) =>
    container.querySelector('.product-gallery__bar-btn.btn--wishlist');

  it('tells screen readers whether the product is saved, through the pressed state', async () => {
    resetWishlistStore();
    const { container, unmount } = render(<ProductGallery product={product} />);
    await waitFor(() => expect(heart(container)?.getAttribute('aria-pressed')).toBe('false'));
    unmount();

    resetWishlistStore();
    (window as unknown as { salla: { storage: { get: () => number[] } } }).salla.storage.get = () => [
      product.id as number,
    ];
    const saved = render(<ProductGallery product={product} />);
    await waitFor(() => expect(heart(saved.container)?.getAttribute('aria-pressed')).toBe('true'));
  });
});

describe('ProductGallery image size (RI-27485)', () => {
  const sallaProduct = {
    ...product,
    images: [
      {
        id: 1,
        url: 'https://cdn.salla.sa/gzxGK/photo-1000x1000.jpg',
        video_url: null,
        video_type: null,
        type: 'image',
      },
    ],
  } as unknown as Product;

  it('serves the main image through the CDN, with dimensions and a srcset up to 1600px', () => {
    const { container } = render(<ProductGallery product={sallaProduct} />);
    const img = container.querySelector<HTMLImageElement>('a[data-fslightbox] img');

    expect(img?.getAttribute('src')).toContain('/cdn-cgi/image/');
    expect(img?.getAttribute('width')).toBe('800');
    expect(img?.getAttribute('height')).toBe('800');
    expect(img?.getAttribute('srcset')).toContain('width=1600');
    expect(img?.getAttribute('sizes')).toBeTruthy();
  });

  it('gives the server-rendered poster the same CDN URL and dimensions', () => {
    const html = renderToString(<ProductGallery product={sallaProduct} />);
    const poster = html.match(/product-gallery__poster[^]*?<img([^>]*)>/)?.[1] ?? '';

    expect(poster).toContain('/cdn-cgi/image/');
    expect(poster).toContain('width="800"');
    expect(poster).toContain('height="800"');
  });

  it('sizes the thumbnails too', () => {
    const { container } = render(<ProductGallery product={sallaProduct} />);
    const thumb = container.querySelector<HTMLImageElement>('.slide--one-fourth img');

    // One image has no thumb row; the test below uses a second image.
    expect(thumb).toBeNull();
    const two = {
      ...sallaProduct,
      images: [
        ...(sallaProduct.images as unknown[]),
        { id: 2, url: 'https://cdn.salla.sa/gzxGK/b-1000x1000.jpg', video_url: null, video_type: null, type: 'image' },
      ],
    } as unknown as Product;
    const { container: c2 } = render(<ProductGallery product={two} />);
    const t = c2.querySelector<HTMLImageElement>('.slide--one-fourth img');
    expect(t?.getAttribute('src')).toContain('/cdn-cgi/image/');
    expect(t?.getAttribute('width')).toBe('160');
  });
});
