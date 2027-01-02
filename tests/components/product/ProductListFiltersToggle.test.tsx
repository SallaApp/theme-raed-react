import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';

// The store settings each test sees; `vi.hoisted` shares them with the hoisted mock.
const store = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useStore', () => ({ useStore: () => store }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/category/c1', searchStr: '' }),
  useTwilight: () => ({ theme: { settings: {} } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/utils', async () => {
  const sort = await import('@salla.sa/twilight-theme-engine/utils/sort-options');
  return { sortOptions: sort.sortOptions, onSallaEvent: () => () => {} };
});
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Breadcrumb: () => null,
  NoContent: () => null,
  ProductCardSkeleton: () => null,
  Image: () => null,
  RenderWhenVisible: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@salla.sa/twilight-components-react/filters', () => ({
  SallaFilters: ({ id }: { id?: string }) => <div id={id} data-testid="filters" />,
}));
vi.mock('@salla.sa/twilight-components-react', () => ({
  ReviewItemSkeleton: () => null,
  ItemsList: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({
  Testimonials: () => null,
  useReorderButtons: () => {},
}));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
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
vi.mock('../../../app/components/product/ProductCard', () => ({ ProductCard: () => null }));
vi.mock('../../../app/components/common', () => ({
  BlockHookSlot: () => null,
  BottomSheet: () => null,
}));
vi.mock('../../../app/hooks/useScrollDirection', () => ({ useScrollDirection: () => 'up' }));
vi.mock('../../../app/hooks/useCategoryBreadcrumbPage', () => ({
  useCategoryBreadcrumbPage: (page: unknown) => page,
}));

import { ProductListPage } from '../../../app/components/product/ProductListPage';

const renderList = () =>
  render(
    <ProductListPage
      {...({
        page: { title: 'Products' },
        source: { type: 'categories', value: '1' },
        query: { sort: 'ourSuggest', filters: true },
        products: [{ id: 1 }],
        pagination: { next: null },
        filters: [],
      } as never)}
    />
  );

const toggle = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('.s-catalog-toolbar__filters-toggle')!;

beforeEach(() => {
  localStorage.clear();
  store.settings = { product: { filters: true } };
});

describe('ProductListPage filters toggle', () => {
  // Its label already says what it does next ("Hide filters" / "Show filters").
  // aria-pressed on top made it read "Show filters, pressed" while the filters were hidden.
  it('names what it will do, with no pressed state that contradicts the name', () => {
    const { container, queryByTestId } = renderList();
    expect(toggle(container).textContent).toBe('Hide filters');
    expect(toggle(container).hasAttribute('aria-pressed')).toBe(false);
    expect(queryByTestId('filters')).not.toBeNull();

    fireEvent.click(toggle(container));

    expect(toggle(container).textContent).toBe('Show filters');
    expect(toggle(container).hasAttribute('aria-pressed')).toBe(false);
    expect(queryByTestId('filters')).toBeNull();
  });
});
