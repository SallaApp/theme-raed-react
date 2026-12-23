import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { FixedBanner } from '../../../app/components/home/FixedBanner';

// The engine's own `Image`, so the CDN URLs under test are the real ones.
vi.mock('@salla.sa/twilight-theme-engine/common', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Link: ({ to, children, ...rest }: { to: string; children?: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const url = 'https://cdn.salla.sa/store/banner.jpg';
const smallUrl = 'https://cdn.salla.sa/store/banner-small.jpg';

const banner = (data: Parameters<typeof FixedBanner>[0]['data']) => {
  const { container } = render(<FixedBanner data={data} />);
  return {
    container,
    img: container.querySelector('img') as HTMLImageElement,
    source: container.querySelector('source'),
  };
};

describe('FixedBanner', () => {
  it('asks the CDN for resized copies, by width alone so nothing is cropped', () => {
    const { img } = banner({ image: { url } });
    const srcset = img.getAttribute('srcset')!.split(', ');
    expect(srcset.map((entry) => entry.split(' ')[1])).toEqual([
      '480w',
      '768w',
      '1200w',
      '1920w',
      '2560w',
    ]);
    expect(srcset[0]).toContain('/cdn-cgi/image/fit=scale-down,');
    expect(img.getAttribute('src')).toContain('width=1200/');
    expect(`${img.getAttribute('src')} ${img.getAttribute('srcset')}`).not.toContain('height=');
    expect(img.getAttribute('sizes')).toBeTruthy();
  });

  it('gives phones the small image, resized too', () => {
    const { source } = banner({ image: { url, small_url: smallUrl } });
    expect(source?.getAttribute('media')).toBe('(max-width: 767px)');
    expect(source?.getAttribute('srcset')).toContain('width=480/store/banner-small.jpg 480w');
    expect(source?.getAttribute('srcset')).not.toContain('height=');
  });

  it('has no mobile source without a small image', () => {
    expect(banner({ image: { url } }).source).toBeNull();
  });

  it('loads eagerly, at high priority, when the renderer says so', () => {
    const { img } = banner({ image: { url }, priority: true });
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });

  it('loads lazily otherwise', () => {
    const { img } = banner({ image: { url } });
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.hasAttribute('fetchpriority')).toBe(false);
  });

  it('keeps the engine block’s link, label, alt text and look', () => {
    const { container, img } = banner({ image: { url }, url: '/sale', title: 'Sale' });
    const link = container.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/sale');
    expect(link.getAttribute('aria-label')).toBe('Banner Sale');
    expect(link.className).toBe('banner banner--fixed overflow-hidden');
    expect(img.getAttribute('alt')).toBe('Sale');
    expect(img.getAttribute('width')).toBe('1200');
    expect(img.getAttribute('height')).toBe('300');
    expect(img.style.objectFit).toBe('contain');
  });

  it('holds the image’s real shape when the server knows it', () => {
    const { img } = banner({ image: { url, size: { width: 1826, height: 297 } } });
    expect(img.getAttribute('width')).toBe('1200');
    expect(img.getAttribute('height')).toBe('195');
    expect(img.getAttribute('src')).toContain('width=1200/');
    expect(Number(img.style.getPropertyValue('--banner-phone-ratio'))).toBeCloseTo(1826 / 297);
  });

  it('gives phones the small image’s shape, never the large one’s', () => {
    const size = { width: 1440, height: 774 };
    const phoneRatio = (small_size?: { width: number; height: number }) =>
      banner({ image: { url, small_url: smallUrl, size, small_size } }).img.style.getPropertyValue(
        '--banner-phone-ratio'
      );
    expect(Number(phoneRatio({ width: 750, height: 900 }))).toBeCloseTo(750 / 900);
    expect(phoneRatio()).toBe('');
  });

  it('leaves an image that is not on the CDN as it is', () => {
    const { img, source } = banner({
      image: { url: 'https://example.com/a.jpg', small_url: 'https://example.com/b.jpg' },
    });
    expect(img.getAttribute('src')).toBe('https://example.com/a.jpg');
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(source?.getAttribute('srcset')).toBe('https://example.com/b.jpg');
  });

  it('renders nothing without an image', () => {
    expect(banner({ image: { url: '' } }).container.firstChild).toBeNull();
    expect(banner({}).container.firstChild).toBeNull();
  });
});
