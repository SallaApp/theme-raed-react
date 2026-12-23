import { describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { ProductListPage } from '../../../app/components/product/ProductListPage';

const navigation = vi.hoisted(() => ({ entry: 'category' }));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
    select({ location: { state: { __TSR_key: navigation.entry } } }),
}));
vi.mock('../../../app/lib/productsFetched', () => ({ dispatchProductsFetched: vi.fn() }));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useStore', () => ({
  useStore: () => ({ settings: { product: { filters: true } } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/category/c1', searchStr: '' }),
  useTwilight: () => ({ theme: { settings: { product_index_show_breadcrumbs: false } } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/utils', () => ({
  sortOptions: () => [],
  onSallaEvent: () => () => {},
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Breadcrumb: () => null,
  NoContent: () => null,
  ProductCardSkeleton: () => null,
  RenderWhenVisible: () => null,
}));
vi.mock('@salla.sa/twilight-components-react/filters', () => ({ SallaFilters: () => null }));
vi.mock('@salla.sa/twilight-components-react', () => ({
  ItemsList: ({
    loader,
    mode,
    items,
    children,
  }: {
    loader: () => Promise<unknown>;
    mode: string;
    items: unknown[];
    children: (items: unknown[]) => React.ReactNode;
  }) => {
    catalog.load = loader;
    return <div data-testid="items" data-mode={mode}>{children(items)}</div>;
  },
  ReviewItemSkeleton: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ useReorderButtons: () => {} }));
const catalog = vi.hoisted(() => ({ list: vi.fn(), load: async (): Promise<unknown> => null }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: catalog.list },
  parseNextPageToken: (cursor: string) => ({ cursor }),
}));
vi.mock('@salla.sa/twilight-theme-engine/routes/product-listing', () => ({
  useAppliedFilters: () => ({
    filters: null,
    page: null,
    lastPage: null,
    status: 'idle',
    retry: () => {},
  }),
}));
vi.mock('../../../app/components/product/ProductCard', () => ({
  ProductCard: ({ imagePriority }: { imagePriority?: boolean }) => (
    <div data-testid="product-list-card" data-priority={String(imagePriority)} />
  ),
}));
vi.mock('../../../app/components/product/BrandHeader', () => ({ BrandHeader: () => null }));
vi.mock('../../../app/components/product/CategoryTestimonials', () => ({
  CategoryTestimonials: () => null,
}));
vi.mock('../../../app/components/common', () => ({
  BlockHookSlot: () => null,
  BottomSheet: () => null,
}));
vi.mock('../../../app/hooks/useAppSafeAreaTop', () => ({ useAppSafeAreaTop: () => 0 }));
vi.mock('../../../app/hooks/useCategoryBreadcrumbPage', () => ({
  useCategoryBreadcrumbPage: () => ({}),
}));
vi.mock('../../../app/hooks/useProductCardLayout', () => ({
  useProductCardLayout: () => 'vertical',
}));
vi.mock('../../../app/hooks/useScrollDirection', () => ({ useScrollDirection: () => 'up' }));

const props = {
  page: { title: 'Category' },
  source: { type: 'categories', value: '1' },
  query: { sort: 'ourSuggest', filters: true },
  products: [{ id: 1 }, { id: 2 }, { id: 3 }],
  pagination: { next: null },
  filters: [],
} as unknown as Parameters<typeof ProductListPage>[0];

function renderCatalog(client = new QueryClient(), data = props) {
  return render(
    <QueryClientProvider client={client}>
      <ProductListPage {...data} />
    </QueryClientProvider>
  );
}

describe('ProductListPage', () => {
  it('loads the images of the first row eagerly, and no others', () => {
    const { getAllByTestId } = renderCatalog();
    expect(getAllByTestId('product-list-card').map((card) => card.dataset.priority)).toEqual([
      'true',
      'true',
      'false',
    ]);
  });

  it('marks the grid that holds the filters column, for the phone placeholder rule', () => {
    const { container } = renderCatalog();
    expect(container.querySelector('.s-catalog-grid')).toBeTruthy();
  });

  it('restores extra cards on the first render of Back and continues from the saved cursor', async () => {
    const client = new QueryClient();
    const data = { ...props, pagination: { next: 'second' } };
    const page = renderCatalog(client, data);
    catalog.list.mockResolvedValueOnce({ items: [{ id: 4 }], next: 'third' });
    await catalog.load();
    page.unmount();

    const back = renderCatalog(client, data);
    expect(back.getAllByTestId('product-list-card')).toHaveLength(4);
    catalog.list.mockResolvedValueOnce({ items: [{ id: 5 }], next: null });
    await catalog.load();
    expect(catalog.list).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: 'third' }));
    back.unmount();

    const end = renderCatalog(client, data);
    expect(end.getAllByTestId('product-list-card')).toHaveLength(5);
    expect(end.getByTestId('items').dataset.mode).toBe('static');
  });

  it('keeps a new visit and a changed first page independent of earlier loads', async () => {
    const client = new QueryClient();
    const data = { ...props, pagination: { next: 'second' } };
    const page = renderCatalog(client, data);
    catalog.list.mockResolvedValueOnce({ items: [{ id: 4 }], next: 'third' });
    await catalog.load();
    page.unmount();

    navigation.entry = 'new-visit';
    const fresh = renderCatalog(client, data);
    expect(fresh.getAllByTestId('product-list-card')).toHaveLength(3);
    fresh.unmount();
    navigation.entry = 'category';
    const sorted = renderCatalog(client, { ...data, query: { ...data.query, sort: 'price' } });
    expect(sorted.getAllByTestId('product-list-card')).toHaveLength(3);
    sorted.unmount();
    const changed = renderCatalog(client, { ...data, products: [...data.products].reverse() });
    expect(changed.getAllByTestId('product-list-card')).toHaveLength(3);
  });
});
