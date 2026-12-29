import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductListPage } from '../../../app/components/product/ProductListPage';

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
    items,
    initialNextCursor,
    children,
  }: {
    items: unknown[];
    initialNextCursor?: string | null;
    children: (items: unknown[]) => React.ReactNode;
  }) => (
    <div data-testid="items-list" data-next={String(initialNextCursor)}>
      {children(items)}
    </div>
  ),
  ReviewItemSkeleton: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ useReorderButtons: () => {} }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: (next?: string | null) => ({
    cursor: next?.match(/[?&]cursor=([^&]+)/)?.[1],
  }),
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

describe('ProductListPage', () => {
  it('loads the images of the first row eagerly, and no others', () => {
    const { getAllByTestId } = render(<ProductListPage {...props} />);
    expect(getAllByTestId('product-list-card').map((card) => card.dataset.priority)).toEqual([
      'true',
      'true',
      'false',
    ]);
  });

  it('marks the grid that holds the filters column, for the phone placeholder rule', () => {
    const { container } = render(<ProductListPage {...props} />);
    expect(container.querySelector('.s-catalog-grid')).toBeTruthy();
  });

  // The loader pages by the cursor only: `?page=2` would show the first page again (PES-25413).
  it('links the next page by its cursor, not by its number', () => {
    const next = 'https://api.example.com/products?source=categories&cursor=abc&page=2';
    const { getByTestId, rerender } = render(<ProductListPage {...props} pagination={{ next }} />);
    expect(getByTestId('items-list').dataset.next).toBe('abc');

    rerender(<ProductListPage {...props} />);
    expect(getByTestId('items-list').dataset.next).toBe('null');
  });
});
