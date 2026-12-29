import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { EnhancedSquareBanners } from '../../../app/components/home/EnhancedSquareBanners';

// Mock the sub-path exports
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({
    to,
    children,
    className,
    'aria-label': ariaLabel,
    style,
  }: {
    to: string;
    children?: React.ReactNode;
    className?: string;
    'aria-label'?: string;
    style?: React.CSSProperties;
  }) => (
    <a href={to} className={className} aria-label={ariaLabel} style={style}>
      {children}
    </a>
  ),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

describe('EnhancedSquareBanners', () => {
  const mockBanners = [
    { image: 'banner1.jpg', url: '/url1', title: 'Banner 1', description: 'Desc 1' },
    { image: 'banner2.jpg', url: '/url2', title: 'Banner 2', description: 'Desc 2' },
    { image: 'banner3.jpg', url: '/url3' },
  ];

  it('renders banner items', () => {
    const { container } = render(<EnhancedSquareBanners data={{ banners: mockBanners }} />);
    const banners = container.querySelectorAll('.banner-entry');
    expect(banners.length).toBe(3);
  });

  it('with show_overlay on, overlays banners that have text only', () => {
    const { container } = render(
      <EnhancedSquareBanners
        data={{
          show_overlay: true,
          banners: [
            { image: 'a.jpg', url: '/a', title: 'Complete', description: 'Desc' },
            { image: 'b.jpg', url: '/b', title: 'Title only' },
            { image: 'c.jpg', url: '/c', description: 'Desc only' },
            { image: 'd.jpg', url: '/d' },
          ],
        }}
      />
    );
    const [complete, titleOnly, descriptionOnly, textless] = Array.from(
      container.querySelectorAll('.banner-entry')
    );
    expect(complete.className).toContain('has-overlay');
    expect(titleOnly.className).toContain('has-overlay');
    expect(descriptionOnly.className).toContain('has-overlay');
    expect(textless.className).not.toContain('has-overlay');
  });

  it.each([3, 5])('adds no overlay by default (%i banners)', (count) => {
    const banners = Array.from({ length: count }, (_, i) => ({
      image: `${i}.jpg`,
      title: `Title ${i}`,
      description: 'Desc',
    }));
    const { container } = render(<EnhancedSquareBanners data={{ banners }} />);
    expect(container.querySelector('.has-overlay, .enhanced-square-banner--overlay')).toBeNull();
  });

  // TD-18336: a fixed-page link comes with its kind and no url.
  it('links a banner set to the offers page, which has no url', () => {
    const { container } = render(
      <EnhancedSquareBanners
        data={{ banners: [{ image: 'b.jpg', title: 'Offers', url__type: 'offers_link' }] }}
      />
    );
    // One banner: the plain grid, not the five-banner mosaic.
    expect(container.querySelector('.banner-entry')?.getAttribute('href')).toBe('/offers');
  });

  it('renders banner title', () => {
    const { container } = render(<EnhancedSquareBanners data={{ banners: mockBanners }} />);
    const title = container.querySelector('.banner__title');
    expect(title?.textContent).toBe('Banner 1');
  });

  it('leaves no empty heading or paragraph on a banner with no text', () => {
    const { container } = render(<EnhancedSquareBanners data={{ banners: mockBanners }} />);
    const imageOnly = container.querySelectorAll('.banner-entry')[2];
    expect(imageOnly.querySelector('h3')).toBeNull();
    expect(imageOnly.querySelector('p')).toBeNull();
    expect(container.querySelectorAll('.banner-entry')[0].querySelector('h3')?.textContent).toBe(
      'Banner 1'
    );
  });

  it('uses h-lg-banner class for 3 or fewer banners', () => {
    const { container } = render(<EnhancedSquareBanners data={{ banners: mockBanners }} />);
    const banner = container.querySelector('.banner-entry');
    expect(banner?.className).toContain('h-lg-banner');
  });

  it('uses h-banner class for 4 banners', () => {
    const fourBanners = [...mockBanners, { image: 'banner4.jpg', url: '/url4' }];
    const { container } = render(<EnhancedSquareBanners data={{ banners: fourBanners }} />);
    const banner = container.querySelector('.banner-entry');
    expect(banner?.className).toContain('h-banner');
  });

  it('renders background image on link', () => {
    const { container } = render(<EnhancedSquareBanners data={{ banners: mockBanners }} />);
    const link = container.querySelector('.banner-entry');
    expect(link?.style.backgroundImage).toContain('banner1.jpg');
    expect(link?.className).toContain('bg-cover');
    expect(link?.className).toContain('bg-center');
  });

  it('returns null when no banners', () => {
    const { container } = render(<EnhancedSquareBanners data={{ banners: [] }} />);
    expect(container.firstChild).toBeNull();
  });

  it('names an untitled banner by its description, or "Discover now" when it has no text', () => {
    const { container } = render(
      <EnhancedSquareBanners
        data={{
          banners: [
            mockBanners[0],
            { image: 'banner2.jpg', url: '/url2', description: 'Desc 2' },
            mockBanners[2],
          ],
        }}
      />
    );
    const [titled, described, bare] = Array.from(container.querySelectorAll('.banner-entry'));
    expect(titled.getAttribute('aria-label')).toBe('Banner 1');
    // Its own text names it.
    expect(described.hasAttribute('aria-label')).toBe(false);
    expect(described.textContent).toContain('Desc 2');
    expect(bare.getAttribute('aria-label')).toBe('Discover now');
  });

  describe('with 5 banners', () => {
    const fiveBanners = [
      { image: 'tl.jpg', url: '/tl', title: 'TL', description: 'Top left' },
      { image: 'center.jpg', url: '/center', title: 'Center', description: 'Center banner' },
      { image: 'tr.jpg', url: '/tr', title: 'TR', description: 'Top right' },
      { image: 'bl.jpg', url: '/bl', title: 'BL', description: 'Bottom left' },
      { image: 'br.jpg', url: '/br', title: 'BR', description: 'Bottom right' },
    ];

    it('renders the hero mosaic instead of the plain grid', () => {
      const { container } = render(<EnhancedSquareBanners data={{ banners: fiveBanners }} />);
      expect(container.querySelector('.enhanced-square-banners-mosaic')).toBeTruthy();
      expect(container.querySelectorAll('.enhanced-square-banner').length).toBe(5);
      expect(container.querySelector('.banner-entry')).toBeNull();
    });

    it('hides the discover-now CTA by default', () => {
      const { container } = render(<EnhancedSquareBanners data={{ banners: fiveBanners }} />);
      expect(container.querySelector('.enhanced-square-banner__cta')).toBeNull();
    });

    it('renders title, description and a discover-now CTA when show_button is on', () => {
      const { container } = render(
        <EnhancedSquareBanners data={{ banners: fiveBanners, show_button: true }} />
      );
      const first = container.querySelector('.enhanced-square-banner');
      expect(first?.querySelector('.enhanced-square-banner__title')?.textContent).toBe('TL');
      expect(first?.querySelector('.enhanced-square-banner__description')?.textContent).toBe(
        'Top left'
      );
      expect(first?.querySelector('.enhanced-square-banner__cta')?.textContent).toBe(
        'Discover now'
      );
    });

    it('omits the CTA when a banner has no url, even with show_button on', () => {
      const noUrl = [...fiveBanners.slice(0, 4), { ...fiveBanners[4], url: undefined }];
      const { container } = render(
        <EnhancedSquareBanners data={{ banners: noUrl, show_button: true }} />
      );
      const last = container.querySelectorAll('.enhanced-square-banner')[4];
      expect(last.querySelector('.enhanced-square-banner__cta')).toBeNull();
    });

    it('with show_overlay on, overlays banners that have text only', () => {
      const banners = [
        fiveBanners[0],
        { ...fiveBanners[1], title: undefined, description: undefined },
        { ...fiveBanners[2], description: undefined },
        { ...fiveBanners[3], title: undefined },
        { image: 'br.jpg' },
      ];
      const { container } = render(
        <EnhancedSquareBanners data={{ banners, show_overlay: true }} />
      );
      const overlaid = Array.from(container.querySelectorAll('.enhanced-square-banner')).map(
        (banner) => banner.classList.contains('enhanced-square-banner--overlay')
      );
      // complete; textless; title only; description only; textless
      expect(overlaid).toEqual([true, false, true, true, false]);
    });

    it('names an untitled banner by its own text, or "Discover now" when it has none', () => {
      const untitled = [
        { ...fiveBanners[0], title: undefined },
        { image: 'center.jpg' },
        ...fiveBanners.slice(2),
      ];
      const { container } = render(<EnhancedSquareBanners data={{ banners: untitled }} />);
      const [described, bare, titled] = Array.from(
        container.querySelectorAll('.enhanced-square-banner')
      );
      // The description and the CTA name it.
      expect(described.hasAttribute('aria-label')).toBe(false);
      expect(described.textContent).toContain('Top left');
      expect(bare.getAttribute('aria-label')).toBe('Discover now');
      expect(titled.getAttribute('aria-label')).toBe('TR');
    });
  });
});
