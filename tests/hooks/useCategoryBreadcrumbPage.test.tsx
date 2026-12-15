import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Category, Page } from '@salla.sa/twilight-theme-engine/types';
import type { ProductListLoaderData } from '@salla.sa/twilight-theme-engine/routes/product-listing';

const list = vi.fn<() => Promise<Category[]>>();

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: {
    queries: {
      list: () => ({ queryKey: ['categories', 'list'], queryFn: () => list() }),
    },
  },
}));

import { useCategoryBreadcrumbPage } from '../../app/hooks/useCategoryBreadcrumbPage';

const child: Category = { id: 'veRGWl', id_: 27698413, name: 'تعليم الأطفال', url: '/c27698413' };
const root: Category = {
  id: 'ZWGoWo',
  id_: 115352930,
  name: 'التعلم و مهارات الحياة',
  url: '/c115352930',
  sub_categories: [child],
};

const home = { name: 'Home', url: '/' };
const page: Page = {
  slug: 'product.index',
  id: '27698413',
  title: child.name,
  breadcrumbs: [home, { name: child.name, url: child.url }],
};
const categorySource: ProductListLoaderData['source'] = { type: 'categories', value: '27698413' };

function setup(source: ProductListLoaderData['source'], enabled = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useCategoryBreadcrumbPage(page, source, enabled), { wrapper });
  /** Resolves once the tree query has settled with `status`. */
  const settled = (status: 'success' | 'error') =>
    waitFor(() => expect(client.getQueryState(['categories', 'list'])?.status).toBe(status));
  return { ...hook, settled };
}

beforeEach(() => {
  list.mockReset();
});

describe('useCategoryBreadcrumbPage', () => {
  it('adds the parents once the category tree loads, and is the loader page until then', async () => {
    let resolve!: (tree: Category[]) => void;
    list.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = setup(categorySource);

    expect(result.current).toBe(page);

    resolve([root]);
    await waitFor(() =>
      expect(result.current.breadcrumbs).toEqual([
        home,
        { name: root.name, url: root.url },
        { name: child.name, url: child.url },
      ])
    );
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('keeps the loader page when the tree request fails', async () => {
    list.mockRejectedValue(new Error('down'));
    const { result, settled } = setup(categorySource);

    await settled('error');
    expect(result.current).toBe(page);
  });

  it('keeps the loader page for a root category', async () => {
    list.mockResolvedValue([root]);
    const { result, settled } = setup({ type: 'categories', value: '115352930' });

    await settled('success');
    expect(result.current).toBe(page);
  });

  it('fetches nothing on a listing that is not a category', () => {
    const { result } = setup({ type: 'search', value: 'shoes' });
    expect(result.current).toBe(page);
    expect(list).not.toHaveBeenCalled();
  });

  it('fetches nothing when the breadcrumbs are off', () => {
    const { result } = setup(categorySource, false);
    expect(result.current).toBe(page);
    expect(list).not.toHaveBeenCalled();
  });
});
