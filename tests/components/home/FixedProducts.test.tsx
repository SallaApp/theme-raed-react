import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { FixedProducts } from '../../../app/components/home/FixedProducts';
import { blockProductsQuery } from '../../../app/lib/firstBlockProducts';

const listMock = vi.fn();

const cardLayout = { value: 'vertical' as 'vertical' | 'horizontal' };
vi.mock('../../../app/hooks/useProductCardLayout', () => ({
  useProductCardLayout: () => cardLayout.value,
}));

const themeSettings: { vertical_fixed_products?: boolean } = {};
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings: themeSettings } }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    queries: {
      list: (params: Record<string, unknown>) => ({
        queryKey: ['products', 'list', params],
        queryFn: () => listMock(params),
      }),
    },
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children }: { to: string; children?: unknown }) => (
    <a href={to}>{children as never}</a>
  ),
}));

vi.mock('@salla.sa/twilight-components-react', () => ({
  ProductCardSkeleton: () => <div className="s-product-card-vertical" />,
  Pulse: () => <span />,
}));

vi.mock('../../../app/components/product', () => ({
  ProductCard: ({
    product,
    layout,
  }: {
    product: { id: number; name?: string };
    layout?: string;
  }) => (
    <div data-testid={`home-fixed-products-card-${product.id}`} data-layout={layout}>
      {product.name}
    </div>
  ),
}));

const products = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `P${index + 1}` }));

/** The rendered product cards, in order. */
const cards = (container: HTMLElement) =>
  container.querySelectorAll('[data-testid^="home-fixed-products-card-"]');

function renderBlock(data: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <FixedProducts data={{ products: { source: 'latest' }, ...data }} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  listMock.mockReset();
  cardLayout.value = 'vertical';
  delete themeSettings.vertical_fixed_products;
});

describe('FixedProducts', () => {
  it('asks for and shows as many products as the block limit, past 4', async () => {
    listMock.mockResolvedValue({ items: products(8) });
    const { container } = renderBlock({ limit: 8 });
    await waitFor(() => expect(cards(container)).toHaveLength(8));
    expect(cards(container)[7].getAttribute('data-testid')).toBe('home-fixed-products-card-8');
    expect(listMock).toHaveBeenCalledWith(expect.objectContaining({ perPage: 8 }));
  });

  it('never shows more than the limit, even when the API sends more', async () => {
    listMock.mockResolvedValue({ items: products(12) });
    const { container } = renderBlock({ limit: '8' });
    await waitFor(() => expect(cards(container)).toHaveLength(8));
  });

  it('shows what the API returns when the block has no limit', async () => {
    listMock.mockResolvedValue({ items: products(6) });
    const { container } = renderBlock({});
    await waitFor(() => expect(cards(container)).toHaveLength(6));
    expect(listMock).toHaveBeenCalledWith(expect.objectContaining({ perPage: undefined }));
  });

  it('drops "View All" when a latest block came back short of its limit', async () => {
    listMock.mockResolvedValue({ items: products(2) });
    const { container, queryByText } = renderBlock({
      limit: 4,
      title: 'Latest',
      display_all_url: '/latest-products',
    });
    await waitFor(() => expect(cards(container)).toHaveLength(2));
    expect(queryByText('View All')).toBeNull();
  });

  it('keeps "View All" when a latest block filled its limit', async () => {
    listMock.mockResolvedValue({ items: products(4) });
    const { findByText } = renderBlock({
      limit: 4,
      title: 'Latest',
      display_all_url: '/latest-products',
    });
    expect(await findByText('View All')).toBeTruthy();
  });

  it('keeps "View All" on other sources, however few products came back', async () => {
    listMock.mockResolvedValue({ items: products(2) });
    const { findByText } = renderBlock({
      products: { source: 'categories', source_value: [1] },
      limit: 4,
      title: 'Dresses',
      display_all_url: '/dresses',
    });
    expect(await findByText('View All')).toBeTruthy();
  });

  it('uses horizontal cards when the store layout is horizontal', async () => {
    cardLayout.value = 'horizontal';
    listMock.mockResolvedValue({ items: products(2) });
    const { container } = renderBlock({ isVertical: true });
    await waitFor(() => expect(cards(container)).toHaveLength(2));
    expect(cards(container)[0].getAttribute('data-layout')).toBe('horizontal');
    expect(container.querySelector('.s-products-list-horizontal-cards')).toBeTruthy();
  });

  it("keeps a block's own horizontal choice under the vertical store layout", async () => {
    listMock.mockResolvedValue({ items: products(2) });
    const { container } = renderBlock({ isVertical: false });
    await waitFor(() => expect(cards(container)).toHaveLength(2));
    expect(cards(container)[0].getAttribute('data-layout')).toBe('horizontal');
  });

  it('uses horizontal cards when vertical_fixed_products is off', async () => {
    themeSettings.vertical_fixed_products = false;
    listMock.mockResolvedValue({ items: products(2) });
    const { container } = renderBlock({});
    await waitFor(() => expect(cards(container)).toHaveLength(2));
    expect(cards(container)[0].getAttribute('data-layout')).toBe('horizontal');
    expect(container.querySelector('.s-products-list-horizontal-cards')).toBeTruthy();
  });

  it.each([true, undefined])(
    'uses vertical cards when vertical_fixed_products is %s',
    async (setting) => {
      if (setting !== undefined) themeSettings.vertical_fixed_products = setting;
      listMock.mockResolvedValue({ items: products(2) });
      const { container } = renderBlock({});
      await waitFor(() => expect(cards(container)).toHaveLength(2));
      expect(cards(container)[0].getAttribute('data-layout')).toBe('vertical');
      expect(container.querySelector('.s-products-list-vertical-cards')).toBeTruthy();
    }
  );

  it.each([
    [false, true, 'horizontal'],
    [true, false, 'vertical'],
  ] as const)(
    "follows vertical_fixed_products %s over the API's isVertical %s, as Twig Raed does",
    async (setting, isVertical, layout) => {
      themeSettings.vertical_fixed_products = setting;
      listMock.mockResolvedValue({ items: products(2) });
      const { container } = renderBlock({ isVertical });
      await waitFor(() => expect(cards(container)).toHaveLength(2));
      expect(cards(container)[0].getAttribute('data-layout')).toBe(layout);
    }
  );

  it('lets the store-wide horizontal layout beat vertical_fixed_products', async () => {
    cardLayout.value = 'horizontal';
    themeSettings.vertical_fixed_products = true;
    listMock.mockResolvedValue({ items: products(2) });
    const { container } = renderBlock({});
    await waitFor(() => expect(cards(container)).toHaveLength(2));
    expect(cards(container)[0].getAttribute('data-layout')).toBe('horizontal');
  });

  it("renders one row on the server, and the whole list in the browser from the server's answer", async () => {
    const data = { products: { source: 'latest' as const, source_value: null }, limit: 8 };
    listMock.mockResolvedValue({ items: products(8), next: null });
    const server = new QueryClient();
    await server.prefetchQuery(blockProductsQuery(data));

    const html = document.createElement('div');
    html.innerHTML = renderToString(
      <QueryClientProvider client={server}>
        <FixedProducts data={data} />
      </QueryClientProvider>
    );
    expect(cards(html)).toHaveLength(5);
    expect(html.querySelectorAll('.s-product-card-vertical')).toHaveLength(3);

    const browser = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    const { container } = render(
      <QueryClientProvider client={browser}>
        <HydrationBoundary state={dehydrate(server)}>
          <FixedProducts data={data} />
        </HydrationBoundary>
      </QueryClientProvider>
    );
    await waitFor(() => expect(cards(container)).toHaveLength(8));
    expect(listMock).toHaveBeenCalledTimes(1);
  });

  describe('while the products load', () => {
    /** The placeholder's cards of one layout. */
    const placeholders = (container: HTMLElement, layout: string) =>
      container.querySelectorAll(`.s-fixed-products-loading .s-product-card-${layout}`);

    beforeEach(() => {
      listMock.mockReturnValue(new Promise(() => {}));
    });

    it('holds room for as many cards as the block limit, under its title', () => {
      const { container, getByText } = renderBlock({ limit: '8', title: 'Building' });
      expect(placeholders(container, 'vertical')).toHaveLength(8);
      expect(container.querySelector('.s-products-list-vertical-cards')).toBeTruthy();
      expect(getByText('Building')).toBeTruthy();
    });

    it('uses horizontal cards when the products will', () => {
      themeSettings.vertical_fixed_products = false;
      const { container } = renderBlock({ limit: 12 });
      expect(placeholders(container, 'horizontal')).toHaveLength(12);
      expect(placeholders(container, 'vertical')).toHaveLength(0);
      expect(container.querySelector('.s-products-list-horizontal-cards')).toBeTruthy();
    });

    it('holds room for 4 cards when the block has no limit', () => {
      const { container } = renderBlock({});
      expect(placeholders(container, 'vertical')).toHaveLength(4);
    });
  });
});
