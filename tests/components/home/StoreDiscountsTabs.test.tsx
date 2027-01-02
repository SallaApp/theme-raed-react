import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import {
  StoreDiscountsTabs,
  storeTabsDisplay,
  storeTabsLimit,
} from '../../../app/components/home/StoreDiscountsTabs';

vi.mock('../../../app/hooks/useProductCardLayout', () => ({
  useProductCardLayout: () => 'vertical',
}));

vi.mock('../../../app/components/product', () => ({
  ProductCard: ({ product }: { product: { name?: string } }) => (
    <div data-testid="product-card">{product.name}</div>
  ),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

/** Products the API has on sale; each test sets it before rendering. */
const onSale = vi.hoisted(() => ({ items: [] as Array<{ id: number; name: string }> }));
const listMock = vi.hoisted(() => vi.fn());

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  parseNextPageToken: (token: string | null) => (token ? { page: Number(token) } : {}),
  product: {
    list: (...args: unknown[]) => listMock(...args),
    queries: {
      list: (params: unknown) => ({
        queryKey: ['products', params],
        queryFn: async () => ({ items: onSale.items, next: null }),
      }),
    },
  },
}));

interface ListProps {
  loader: () => Promise<unknown>;
  mode?: string;
  end?: ReactNode;
  children: (items: unknown[]) => ReactNode;
}

/** The props the block last gave its product list. */
const lastList = vi.hoisted(() => ({ props: null as ListProps | null }));

vi.mock('@salla.sa/twilight-components-react', () => ({
  ProductsListSkeleton: () => <div data-testid="list-skeleton" />,
  ProductCardSkeleton: () => <div data-testid="card-skeleton" />,
  SallaProductsList: (props: ListProps) => {
    lastList.props = props;
    return (
      <div data-testid="salla-products-list" data-mode={props.mode}>
        {props.children([
          { id: 1, name: 'P1' },
          { id: 2, name: 'P2' },
          { id: 3, name: 'P3' },
          { id: 4, name: 'P4' },
          { id: 5, name: 'P5' },
          { id: 6, name: 'P6' },
          { id: 7, name: 'P7' },
        ])}
        {props.end}
      </div>
    );
  },
}));

function renderBlock(data: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StoreDiscountsTabs data={data} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  listMock.mockReset().mockResolvedValue({ items: [], next: null });
  onSale.items = [];
  lastList.props = null;
});

describe('storeTabsDisplay / storeTabsLimit', () => {
  it.each([
    ['auto', 'auto'],
    [[{ value: 'auto' }], 'auto'],
    ['limited', 'limited'],
    [undefined, 'limited'],
    ['other', 'limited'],
  ])('display %j → %s', (raw, expected) => {
    expect(storeTabsDisplay(raw)).toBe(expected);
  });

  it.each([
    ['4', 4],
    [6, 6],
    [[{ value: '6' }], 6],
    ['5', 4],
    [undefined, 4],
  ])('limit %j → %d', (raw, expected) => {
    expect(storeTabsLimit(raw)).toBe(expected);
  });
});

describe('StoreDiscountsTabs', () => {
  it('shows only the store tab, with the latest products, when nothing is on sale', async () => {
    renderBlock({});
    expect(screen.getByRole('tab', { name: 'Store' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Latest products' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Discounts' })).toBeNull());
  });

  it('shows the discounts tab once a product is on sale, and switches to the offers source', async () => {
    onSale.items = [{ id: 9, name: 'Sale' }];
    renderBlock({});
    const discounts = await screen.findByRole('tab', { name: 'Discounts' });
    fireEvent.click(discounts);

    expect(discounts.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Discounted products' })).toBeTruthy();
    await lastList.props!.loader();
    expect(listMock).toHaveBeenLastCalledWith({ source: 'offers', perPage: 4 });
  });

  it('limited: loads the first page once and shows the chosen number of products', async () => {
    renderBlock({ display: 'limited', limit: [{ value: '6' }] });
    expect(screen.getByTestId('salla-products-list').getAttribute('data-mode')).toBe('once');
    expect(screen.getAllByTestId('product-card')).toHaveLength(6);
    expect(screen.queryByText('No more products to show')).toBeNull();

    await lastList.props!.loader();
    expect(listMock).toHaveBeenCalledWith({ source: 'latest', perPage: 6 });
  });

  it('auto-loading: loads page after page and says so at the end', async () => {
    renderBlock({ display: [{ value: 'auto' }], limit: '4' });
    expect(screen.getByTestId('salla-products-list').getAttribute('data-mode')).toBe('infinite');
    expect(screen.getAllByTestId('product-card')).toHaveLength(7);
    expect(screen.getByText('No more products to show')).toBeTruthy();

    listMock.mockResolvedValueOnce({ items: [], next: '2' });
    await lastList.props!.loader();
    expect(listMock).toHaveBeenLastCalledWith({ source: 'latest' });
    await lastList.props!.loader();
    expect(listMock).toHaveBeenLastCalledWith({ source: 'latest', page: 2 });
  });
});
