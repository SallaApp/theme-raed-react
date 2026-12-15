import { describe, it, expect } from 'vitest';
import type { Category, Page } from '@salla.sa/twilight-theme-engine/types';
import { findCategoryAncestors, withCategoryAncestors } from '../../app/lib/categoryBreadcrumbs';

// The shape `GET /categories` sends (store 1281575537, trimmed).
const leaf: Category = {
  id: 'XWZKjD',
  id_: 1237162181,
  name: 'عمر 3-4',
  url: 'https://store.test/ar/عمر-3-4/c1237162181',
  sub_categories: [],
  items: null,
};
const child: Category = {
  id: 'veRGWl',
  id_: 27698413,
  name: 'تعليم الأطفال',
  url: 'https://store.test/ar/تعليم-الأطفال/c27698413',
  sub_categories: [leaf],
  items: null,
};
const root: Category = {
  id: 'ZWGoWo',
  id_: 115352930,
  name: 'التعلم و مهارات الحياة',
  url: 'https://store.test/ar/التعلم-و-مهارات-الحياة/c115352930',
  sub_categories: [child],
  items: [child],
};
const other: Category = { id: 'abc', id_: 1, name: 'Other', url: 'https://store.test/ar/other/c1' };
const tree = [other, root];

const home = { name: 'الرئيسية', url: '/' };
const pageFor = (category: Category): Page => ({
  slug: 'product.index',
  id: String(category.id_),
  title: category.name,
  breadcrumbs: [home, { name: category.name, url: category.url }],
});

describe('findCategoryAncestors', () => {
  it('finds the parents of a sub-category by its numeric id, root first', () => {
    expect(findCategoryAncestors(tree, '27698413')).toEqual([root]);
    expect(findCategoryAncestors(tree, 1237162181)).toEqual([root, child]);
  });

  it('also matches the hashed id', () => {
    expect(findCategoryAncestors(tree, 'XWZKjD')).toEqual([root, child]);
  });

  it('walks `items` when `sub_categories` is missing', () => {
    const viaItems = { ...root, sub_categories: undefined, items: [child] };
    expect(findCategoryAncestors([viaItems], '27698413')).toEqual([viaItems]);
  });

  it('is empty for a root, an unknown id, or no tree', () => {
    expect(findCategoryAncestors(tree, '115352930')).toEqual([]);
    expect(findCategoryAncestors(tree, '999')).toEqual([]);
    expect(findCategoryAncestors(undefined, '27698413')).toEqual([]);
    expect(findCategoryAncestors(null, '27698413')).toEqual([]);
    expect(findCategoryAncestors(tree, undefined)).toEqual([]);
    expect(findCategoryAncestors(tree, '')).toEqual([]);
  });

  it('skips null nodes and does not loop on a cycle', () => {
    const a: Category = { id: 'a', id_: 10, name: 'A', url: '/a' };
    const b: Category = { id: 'b', id_: 11, name: 'B', url: '/b', sub_categories: [a] };
    a.sub_categories = [b];
    expect(findCategoryAncestors([null as unknown as Category, a], '404')).toEqual([]);
  });
});

describe('withCategoryAncestors', () => {
  it('puts the parents between Home and the category', () => {
    const page = pageFor(leaf);
    expect(withCategoryAncestors(page, [root, child]).breadcrumbs).toEqual([
      home,
      { name: root.name, url: root.url },
      { name: child.name, url: child.url },
      { name: leaf.name, url: leaf.url },
    ]);
  });

  it('returns the same page when there are no parents', () => {
    const page = pageFor(root);
    expect(withCategoryAncestors(page, [])).toBe(page);
  });

  it('leaves a trail that is not Home › Category alone', () => {
    const none: Page = { slug: 'product.index', title: 'x' };
    const long: Page = { ...pageFor(leaf), breadcrumbs: [home, home, home] };
    expect(withCategoryAncestors(none, [root])).toBe(none);
    expect(withCategoryAncestors(long, [root])).toBe(long);
  });

  it('drops parents without a name or url', () => {
    const page = pageFor(child);
    const broken = { ...root, url: '' };
    expect(withCategoryAncestors(page, [broken])).toBe(page);
  });
});
