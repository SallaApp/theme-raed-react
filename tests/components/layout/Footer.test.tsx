import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Footer } from '../../../app/components/layout/Footer';

const state = {
  store: {} as Record<string, unknown>,
  theme: { settings: {} as Record<string, unknown> },
  footerMenu: [] as unknown[],
  /** Makes `ImageModal` suspend, as the engine's lazy one does until its code loads. */
  modalPending: false,
};

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: state.store, theme: state.theme }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'en', t: (_k: string, fb?: string) => fb ?? _k }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ fallback }: { fallback?: unknown }) => <>{fallback as never}</>,
  useIsClient: () => true,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ children }: { children?: unknown }) => <a>{children as never}</a>,
  Image: () => <img alt="" />,
}));
vi.mock('@salla.sa/twilight-theme-engine/modal', () => ({
  ImageModal: () => {
    if (state.modalPending) throw new Promise(() => {});
    return null;
  },
}));
vi.mock('@salla.sa/twilight-theme-engine/layout', () => ({ MadeWithSalla: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/api/menu', () => ({
  menu: { footer: async () => state.footerMenu },
}));
vi.mock('@salla.sa/twilight-components-react/apps-icons', () => ({ SallaAppsIcons: () => null }));
vi.mock('@salla.sa/twilight-components-react/contacts', () => ({
  SallaContacts: ({ isHeader, contacts }: { isHeader?: boolean; contacts?: object }) => (
    <div
      data-testid={isHeader ? 'contacts-row' : 'contacts-list'}
      data-contacts={JSON.stringify(contacts)}
    />
  ),
}));
vi.mock('@salla.sa/twilight-components-react/social', () => ({ SallaSocial: () => null }));
vi.mock('@salla.sa/twilight-components-react/menu', () => ({
  SallaMenu: () => <ul data-testid="footer-menu" />,
}));
vi.mock('@salla.sa/twilight-components-react/trust-badges', () => ({
  SallaTrustBadges: () => null,
}));
vi.mock('@salla.sa/twilight-components-react/payments', () => ({ SallaPayments: () => null }));

function renderFooter(inSheet = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Footer inSheet={inSheet} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  state.store = { name: 'Acme', contacts: { whatsapp: '+966500000000', email: 'a@b.c' } };
  state.theme = { settings: {} };
  state.footerMenu = [{ id: 1, title: 'About', url: '/about' }];
  state.modalPending = false;
});

describe('Footer', () => {
  // The tax certificate's modal is lazy. Its own boundary keeps the footer from waiting on it,
  // now that the footer hydrates with the page instead of in a boundary of its own.
  it('renders while the tax certificate modal is still loading', () => {
    state.store = {
      ...state.store,
      settings: { tax: { number: '300000000000003', certificate: 'https://cdn.test/c.png' } },
    };
    state.modalPending = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const html = renderToString(
      <QueryClientProvider client={client}>
        <Footer />
      </QueryClientProvider>
    );

    expect(html).toContain('store-footer');
    expect(html).toContain('300000000000003');
  });

  describe('around New Year', () => {
    let host: HTMLDivElement;
    let root: ReturnType<typeof hydrateRoot> | undefined;
    afterEach(() => {
      act(() => root?.unmount());
      root = undefined;
      host.remove();
      vi.useRealTimers();
    });

    // The edge renders in UTC; at 01:00 on Jan 1 in Riyadh it is still Dec 31 there.
    // A cached page from last year does the same. (Dates far from midnight, so the
    // machine's own time zone doesn't matter.)
    it("hydrates when the server's clock is still in last year and the shopper's is not", async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      const tree = () => (
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <Footer />
        </QueryClientProvider>
      );
      vi.setSystemTime(new Date('2026-07-01T12:00:00Z'));
      const html = renderToString(tree());
      expect(html).toContain('2026');

      vi.setSystemTime(new Date('2027-07-01T12:00:00Z'));
      host = document.createElement('div');
      host.innerHTML = html;
      document.body.appendChild(host);
      const onRecoverableError = vi.fn();
      await act(async () => {
        root = hydrateRoot(host, tree(), { onRecoverableError });
      });

      expect(onRecoverableError).not.toHaveBeenCalled();
    });
  });

  it('shows the old SBC badge, linked to the certificate page, for a KSA store without a seal token', () => {
    state.store = { ...state.store, store_country: 'SA', settings: { certificate: { id: '0000346368' } } };
    renderFooter();

    const sbc = screen.getAllByTestId('store-footer-sbc')[0];
    expect(sbc.getAttribute('href')).toBe('https://eauthenticate.saudibusiness.gov.sa/certificate-details/0000346368');
    // The logo is 192x146 in a 56x40 box: fitted, not stretched.
    expect(sbc.querySelector('img')?.className).toContain('object-contain');
  });

  it('reads its column headings as level 2, so none skips a level', () => {
    renderFooter();
    const headings = screen.getAllByRole('heading');
    expect(headings.length).toBeGreaterThan(0);
    for (const heading of headings) expect(heading.getAttribute('aria-level')).toBe('2');
  });

  it('keeps faded text at 90% or more, the least that reads on the light footer', () => {
    state.store = {
      ...state.store,
      description: 'Handmade goods',
      store_country: 'SA',
      settings: { certificate: { id: '1' }, tax: { number: '3' } },
    };
    const { container } = renderFooter();
    const faded = [...container.querySelectorAll('[class*="opacity-"]')].flatMap(
      (el) => el.className.match(/(?<![:\w-])opacity-\d+/g) ?? []
    );
    expect(faded).toHaveLength(3);
    expect(new Set(faded)).toEqual(new Set(['opacity-90']));
  });

  it('drops the old SBC badge when the store has the new SBC seal token', () => {
    state.store = {
      ...state.store,
      store_country: 'SA',
      settings: { certificate: { id: '0000346368', token: 'ZTE4ck9aMVhSY1pKellaTkU5QnlEQT09' } },
    };
    renderFooter();

    expect(screen.queryByTestId('store-footer-sbc')).toBeNull();
  });

  it.each(['AE', 'EG', undefined])('drops the SBC badge for a store registered outside KSA (store_country: %s)', (country) => {
    state.store = { ...state.store, store_country: country, settings: { certificate: { id: '0000346368' } } };
    renderFooter();

    expect(screen.queryByTestId('store-footer-sbc')).toBeNull();
  });

  it('lists the store contacts in their own column, not under the description', () => {
    renderFooter();
    expect(screen.getByText('Contact us')).toBeTruthy();
    expect(screen.getByTestId('contacts-list')).toBeTruthy();
    expect(screen.queryByTestId('contacts-row')).toBeNull();
  });

  it('shows the Telegram name, not the web address it was saved as', () => {
    state.store = { name: 'Acme', contacts: { telegram: 'https://t.me/acme', email: 'a@b.c' } };
    renderFooter();
    const contacts = JSON.parse(screen.getByTestId('contacts-list').dataset.contacts!);
    expect(contacts).toEqual({ telegram: 'acme', email: 'a@b.c' });
  });

  it('drops the contacts column when the store has no contacts', () => {
    state.store = { name: 'Acme', contacts: {} };
    renderFooter();
    expect(screen.queryByText('Contact us')).toBeNull();
  });

  it('leaves the contacts column out of the account sheet', () => {
    renderFooter(true);
    expect(screen.queryByTestId('contacts-list')).toBeNull();
  });

  it('keeps the important links column when the footer menu has links', async () => {
    renderFooter();
    await waitFor(() => expect(screen.getByText('Important links')).toBeTruthy());
    expect(screen.getByTestId('footer-menu')).toBeTruthy();
  });

  it('drops the important links heading when the footer menu is empty', async () => {
    state.footerMenu = [];
    renderFooter();
    await waitFor(() => expect(screen.queryByText('Important links')).toBeNull());
  });

  it('keeps the compact contacts row in the centered layout', () => {
    state.theme = { settings: { footer_layout: 'centered' } };
    renderFooter();
    expect(screen.getByTestId('contacts-row')).toBeTruthy();
  });

  it('hides on mobile by default, its widgets being in the account sheet', () => {
    const { container } = renderFooter();
    expect(container.querySelector('footer')?.className).not.toContain('store-footer--on-mobile');
  });

  it('marks itself to show on mobile with footer_show_on_mobile', () => {
    state.theme = { settings: { footer_show_on_mobile: true } };
    const { container } = renderFooter();
    expect(container.querySelector('footer')?.className).toContain('store-footer--on-mobile');
  });

  it('never marks the account sheet copy to show on mobile', () => {
    state.theme = { settings: { footer_show_on_mobile: true } };
    const { container } = renderFooter(true);
    expect(container.querySelector('.store-footer')?.className).not.toContain('store-footer--on-mobile');
  });
});
