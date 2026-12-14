import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

// Only the module under test, not the whole barrel and everything it re-exports.
vi.mock('../../../app/components/product', async () => ({
  ProductCard: (await vi.importActual<typeof import('../../../app/components/product/ProductCard')>(
    '../../../app/components/product/ProductCard'
  )).ProductCard,
}));

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    list: vi.fn().mockResolvedValue({ items: [{ id: 1, name: 'Product 1' }], next: null }),
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/product', () => ({
  ProductCard: ({ product }: { product: { id: number; name: string } }) => (
    <div data-testid="product-card">{product.name}</div>
  ),
}));

vi.mock('@salla.sa/twilight-components-react', () => ({
  ProductsSliderSkeleton: () => <div data-testid="products-slider-skeleton" />,
  SallaProductsSlider: ({
    loader,
    children,
    blockTitle,
    sliderProps,
    displayAllUrl,
  }: Record<string, unknown>) => {
    const [items, setItems] = React.useState<unknown[]>([]);
    React.useEffect(() => {
      (loader as () => Promise<{ items: unknown[] }>)().then((result) => {
        setItems(result.items);
      });
    }, [loader]);
    return (
      <div
        data-testid="salla-products-slider"
        data-block-title={blockTitle ?? ''}
        data-slider-id={(sliderProps as Record<string, unknown>)?.id ?? ''}
        data-display-all-url={displayAllUrl ?? ''}
        data-display-all-title={(sliderProps as Record<string, unknown>)?.displayAllTitle ?? ''}
      >
        {items.map((item, index) =>
          (children as (item: unknown, index: number) => React.ReactNode)(item, index)
        )}
      </div>
    );
  },
}));

import { SliderProductsWithHeader } from '../../../app/components/home/SliderProductsWithHeader';

describe('SliderProductsWithHeader', () => {
  const mockData = {
    background: 'bg.jpg',
    title: 'Featured Products',
    description: 'Check out our best products',
    display_all_url: '/products',
    products: { source: 'latest' as const },
  };

  it('renders slider-bg with background image', () => {
    const { container } = render(<SliderProductsWithHeader data={mockData} />);
    const sliderBg = container.querySelector('.slider-bg');
    expect(sliderBg?.getAttribute('style')).toContain('background-image');
    expect(sliderBg?.getAttribute('style')).toContain('bg.jpg');
  });

  it('renders title', () => {
    const { container } = render(<SliderProductsWithHeader data={mockData} />);
    const title = container.querySelector('h3');
    expect(title?.textContent).toBe('Featured Products');
  });

  it('renders description', () => {
    const { container } = render(<SliderProductsWithHeader data={mockData} />);
    const desc = container.querySelector('.line-clamp-2');
    expect(desc?.textContent).toBe('Check out our best products');
  });

  it('renders SallaProductsSlider with correct slider id', async () => {
    const { container } = render(<SliderProductsWithHeader data={{ ...mockData, position: 1 }} />);
    const slider = container.querySelector('[data-testid="salla-products-slider"]');
    expect(slider).toBeTruthy();
    expect(slider?.getAttribute('data-slider-id')).toBe('slider-with-bg-1');
  });

  it('labels the display-all link through the theme translations, not the slider\'s English default', () => {
    const { container } = render(<SliderProductsWithHeader data={mockData} />);
    const slider = container.querySelector('[data-testid="salla-products-slider"]');
    expect(slider?.getAttribute('data-display-all-title')).toBe('View All');
  });

  it('renders with source from products config', async () => {
    const { product } = await import('@salla.sa/twilight-theme-engine/api/product');
    render(
      <SliderProductsWithHeader data={{ ...mockData, products: { source: 'best_selling' } }} />
    );
    expect(product.list).toHaveBeenCalledWith(expect.objectContaining({ source: 'best_selling' }));
  });

  it.each([
    ['no products field', undefined],
    ['an empty product list', []],
    ['a source config with no source', { source: '' }],
  ])('keeps the header but not the slider with %s', (_case, products) => {
    const { container } = render(<SliderProductsWithHeader data={{ ...mockData, products }} />);
    expect(container.querySelector('.slider-bg')?.getAttribute('style')).toContain('bg.jpg');
    expect(container.querySelector('h3')?.textContent).toBe('Featured Products');
    expect(container.querySelector('.line-clamp-2')?.textContent).toBe(
      'Check out our best products'
    );
    expect(container.querySelector('[data-testid="salla-products-slider"]')).toBeNull();
    expect(container.querySelector('.-mt-62')).toBeNull();
  });

  it.each([
    ['a background', { background: 'bg.jpg' }],
    ['a title', { title: 'Featured Products' }],
    ['a description', { description: 'Check out our best products' }],
  ])('keeps the header with only %s and no products', (_case, data) => {
    const { container } = render(<SliderProductsWithHeader data={data} />);
    expect(container.querySelector('.slider-bg')).toBeTruthy();
  });

  it('returns null with no products and nothing to show in the header', () => {
    const { container } = render(<SliderProductsWithHeader data={{}} />);
    expect(container.firstChild).toBeNull();
  });
});
