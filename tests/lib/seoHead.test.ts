/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { HeadDescriptor } from '@salla.sa/twilight-theme-engine/utils/head';
import type { ProductPageProps } from '@salla.sa/twilight-theme-engine/routes/product';

const withHeadMock = vi.hoisted(() =>
  vi.fn(
    (
      _route: { head: (ctx: unknown, data: unknown) => HeadDescriptor },
      extend?: (result: HeadDescriptor, ctx: unknown, data: unknown) => HeadDescriptor
    ) => {
      return (ctx: { loaderData?: unknown; settings?: unknown }) => {
        const context = { settings: ctx.settings };
        const result = _route.head(context, ctx.loaderData);
        return extend ? extend(result, context, ctx.loaderData) : result;
      };
    }
  )
);

vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({
  withHead: withHeadMock,
}));

import {
  applyThemeTitleSuffix,
  extendProductHead,
  plainTextSnippet,
  rewriteOrganizationName,
  withStoreOrganizationName,
  withStoreSuffix,
  withThemeHead,
  productSeoDescription,
  productSeoTitle,
} from '../../app/lib/seoHead';

describe('plainTextSnippet', () => {
  it('replaces tags with spaces so adjacent text does not glue', () => {
    expect(plainTextSnippet('<p>SVS STORE</p><p>صُممت</p>')).toBe('SVS STORE صُممت');
  });

  it('decodes basic entities and collapses whitespace', () => {
    expect(plainTextSnippet('A&nbsp;&amp;&nbsp;B<br/>C')).toBe('A & B C');
  });

  it('strips entity-encoded markup and stray angle brackets', () => {
    expect(
      plainTextSnippet('&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; ok')
    ).toBe('alert(1) ok');
    expect(plainTextSnippet('5 &gt; 3')).toBe('5 3');
  });

  it('keeps the text between an encoded < and > that are not a tag', () => {
    expect(plainTextSnippet('<p>Fits screens &lt; 7 inch and loads &gt; 2 kg</p>')).toBe(
      'Fits screens 7 inch and loads 2 kg'
    );
    expect(plainTextSnippet('<p>السعر &lt; 100 ريال والوزن &gt; 2 كجم</p>')).toBe(
      'السعر 100 ريال والوزن 2 كجم'
    );
  });

  it('still strips a tag with attributes, a comment and a closing tag', () => {
    expect(
      plainTextSnippet('<p class="x">A</p><!-- note -->&lt;img src=x onerror=alert(1)&gt;B')
    ).toBe('A B');
  });

  it('cuts at a word boundary without trailing punctuation', () => {
    const text = 'one two three four five six seven eight nine ten eleven twelve';
    const snippet = plainTextSnippet(text, 20);
    expect(snippet.length).toBeLessThanOrEqual(20);
    expect(snippet.endsWith(' ')).toBe(false);
    expect(snippet).toBe('one two three four');
  });

  it('returns empty for missing html', () => {
    expect(plainTextSnippet(undefined)).toBe('');
    expect(plainTextSnippet(null)).toBe('');
    expect(plainTextSnippet('')).toBe('');
  });
});

describe('withStoreSuffix', () => {
  it('appends the store name when missing', () => {
    expect(withStoreSuffix('Product', 'SVS STORE')).toBe('Product - SVS STORE');
  });

  it('does not duplicate a store name already present', () => {
    expect(withStoreSuffix('Product - SVS STORE', 'SVS STORE')).toBe('Product - SVS STORE');
    expect(withStoreSuffix('product - svs store', 'SVS STORE')).toBe('product - svs store');
  });

  it('returns the trimmed title when store name is empty', () => {
    expect(withStoreSuffix('  Product  ', '')).toBe('Product');
  });
});

describe('applyThemeTitleSuffix', () => {
  it('suffixes with store.name and disables engine appendStoreTitle', () => {
    const result = applyThemeTitleSuffix(
      { title: 'Cart', openGraph: { title: 'Cart' }, twitter: { title: 'Cart' } },
      { name: 'SVS STORE', meta: { title: 'سلفة تمارا - SVS STORE' } }
    );
    expect(result).toEqual({
      title: 'Cart - SVS STORE',
      appendStoreTitle: false,
      openGraph: { title: 'Cart - SVS STORE' },
      twitter: { title: 'Cart - SVS STORE' },
    });
  });

  it('leaves titles that already contain the store name', () => {
    const result = applyThemeTitleSuffix(
      { title: 'سلفة تمارا - SVS STORE' },
      { name: 'SVS STORE', meta: { title: 'سلفة تمارا - SVS STORE' } }
    );
    expect(result.title).toBe('سلفة تمارا - SVS STORE');
    expect(result.appendStoreTitle).toBe(false);
  });

  it('respects appendStoreTitle: false', () => {
    const descriptor = { title: 'Product | SVS STORE', appendStoreTitle: false as const };
    expect(applyThemeTitleSuffix(descriptor, { name: 'SVS STORE' })).toBe(descriptor);
  });

  it('does not overwrite a distinct og/twitter title', () => {
    const result = applyThemeTitleSuffix(
      { title: 'Page', openGraph: { title: 'Share title' }, twitter: { title: 'Tweet title' } },
      { name: 'Store' }
    );
    expect(result.openGraph?.title).toBe('Share title');
    expect(result.twitter?.title).toBe('Tweet title');
    expect(result.title).toBe('Page - Store');
  });
});

describe('withThemeHead', () => {
  beforeEach(() => withHeadMock.mockClear());

  it('runs the caller extend, then applies the theme title suffix', () => {
    const route = {
      head: () => ({ title: 'Orders' }) as HeadDescriptor,
    };
    const head = withThemeHead(route, (result) => ({ ...result, description: 'desc' }));
    const out = head({
      loaderData: {},
      settings: { store: { name: 'SVS STORE', meta: { title: 'Home SEO - SVS STORE' } } },
    }) as HeadDescriptor;

    expect(out.description).toBe('desc');
    expect(out.title).toBe('Orders - SVS STORE');
    expect(out.appendStoreTitle).toBe(false);
  });
});

describe('product SEO head', () => {
  const product = {
    name: 'Watch',
    description: '<p>Body&nbsp;copy</p><p>more</p>',
    metadata: {
      title: 'Watch - SVS STORE',
      description: '<p>Merchant SEO</p> description here',
    },
  };

  it('prefers the merchant SEO description', () => {
    expect(productSeoDescription(product)).toBe('Merchant SEO description here');
  });

  it('falls back to a cleaned product description', () => {
    expect(productSeoDescription({ name: 'Watch', description: product.description })).toBe(
      'Body copy more'
    );
  });

  it('builds a title without duplicating the store name', () => {
    expect(productSeoTitle(product, 'SVS STORE')).toBe('Watch - SVS STORE');
    expect(productSeoTitle({ name: 'Watch' }, 'SVS STORE')).toBe('Watch - SVS STORE');
  });

  it('extendProductHead rewrites description, titles and Product JSON-LD', () => {
    const result = extendProductHead(
      {
        title: 'Watch | SVS STORE',
        description: 'old',
        appendStoreTitle: false,
        openGraph: { title: 'old', description: 'old' },
        twitter: { title: 'old', description: 'old' },
        jsonLd: { '@type': 'Product', name: 'Watch', description: 'old' },
      },
      { settings: { store: { name: 'SVS STORE' } } },
      { product, page: {} } as unknown as ProductPageProps
    );

    expect(result.description).toBe('Merchant SEO description here');
    expect(result.title).toBe('Watch - SVS STORE');
    expect(result.openGraph?.description).toBe('Merchant SEO description here');
    expect(result.twitter?.description).toBe('Merchant SEO description here');
    expect(result.jsonLd).toMatchObject({
      '@type': 'Product',
      description: 'Merchant SEO description here',
    });
    expect(result.appendStoreTitle).toBe(false);
  });
});

describe('Organization JSON-LD rewrite', () => {
  it('rewrites Organization name on an object and inside an array', () => {
    expect(
      rewriteOrganizationName(
        { '@type': 'Organization', name: 'Home SEO - SVS STORE' },
        'SVS STORE'
      )
    ).toEqual({ '@type': 'Organization', name: 'SVS STORE' });

    expect(
      rewriteOrganizationName(
        [{ '@type': 'Organization', name: 'Wrong' }, { '@type': 'WebPage', name: 'Page' }],
        'SVS STORE'
      )
    ).toEqual([
      { '@type': 'Organization', name: 'SVS STORE' },
      { '@type': 'WebPage', name: 'Page' },
    ]);
  });

  it('rewrites ld+json scripts and falls back to og:site_name', () => {
    const head = withStoreOrganizationName({
      meta: [{ property: 'og:site_name', content: 'SVS STORE' }],
      scripts: [
        {
          type: 'application/ld+json',
          children: JSON.stringify({
            '@type': 'Organization',
            name: 'سلفة تمارا وتابي | كاش - SVS STORE',
          }),
        },
        { type: 'module', children: 'console.log(1)' },
      ],
    });

    const org = JSON.parse(String(head.scripts?.[0]?.children));
    expect(org.name).toBe('SVS STORE');
    expect(head.scripts?.[1]).toEqual({ type: 'module', children: 'console.log(1)' });
  });
});
