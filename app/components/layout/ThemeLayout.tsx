import { lazy, Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
// The `Core` export: plain `SallaSearch` mounts once it is seen, and a closed search modal never is.
import { SallaSearchCore as SallaSearch } from '@salla.sa/twilight-components-react/search';
import themeTranslations from 'virtual:twilight/theme-translations';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useUser } from '@salla.sa/twilight-theme-engine/hooks/useUser';
import { useDocumentClass } from '@salla.sa/twilight-theme-engine/hooks/useDocumentClass';
import { Footer } from './Footer';
import { Header } from './Header';
import { ImportantLinksSheet } from './ImportantLinksSheet';
import { MobileAccountSheet } from './MobileAccountSheet';
import { MobileBottomBar } from './MobileBottomBar';
import { MobilePageTitleBar } from './MobilePageTitleBar';
import { StorePalette } from './StorePalette';
import { FirstPaintStyle } from '../common/FirstPaintStyle';
import { fillComponentTranslations, type ComponentLang } from '../../lib/componentTranslations';
import { canSwitchScope } from '../../lib/storeSwitchers';
import { useColorScheme, useIsDark } from '../../hooks/useColorScheme';
import { useHydrated } from '../../hooks/useHydrated';
import { HOME_ROUTE_ID } from '../../lib/routeIds';
import homeCriticalCss from '../../styles/critical.scss?inline';

/**
 * Theme layout — passed to `<TwilightProvider layout={ThemeLayout}>` in
 * `app/routes/__root.tsx` to swap in the rebuilt {@link Header} and the same
 * global modals (offer / login / scopes) as the engine's `MasterLayout`, plus search.
 *
 * `Footer` is a fork of the engine's (`./Footer`, see `FORKS.md`) for its contacts
 * column; `Header` is theme-owned since it's deeply specific to this theme's
 * nav/search/account UI.
 */
const SallaLoginModal = lazy(() =>
  import('@salla.sa/twilight-components-react/login-modal').then((m) => ({
    default: m.SallaLoginModal,
  }))
);
const SallaScopes = lazy(() =>
  import('@salla.sa/twilight-components-react/scopes').then((m) => ({
    default: m.SallaScopes,
  }))
);
const SallaOfferModal = lazy(() =>
  import('@salla.sa/twilight-components-react/offer-modal').then((m) => ({
    default: m.SallaOfferModal,
  }))
);
const SallaLocalizationModal = lazy(() =>
  import('@salla.sa/twilight-components-react/localization-modal').then((m) => ({
    default: m.SallaLocalizationModal,
  }))
);

export interface ThemeLayoutProps {
  children: ReactNode;
}

const IMG_RATIOS = ['auto', 'square', 'landscape', 'portrait'] as const;
type ImgRatio = (typeof IMG_RATIOS)[number];

/**
 * Read the `product_card_img_ratio` dropdown setting (string, or `[{value}]`).
 * No value means `auto`, the old Twig card, so a store moving over keeps its look.
 */
function productImageRatio(raw: unknown): ImgRatio {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value =
    typeof first === 'string' ? first : (first as { value?: string } | undefined)?.value;
  return (IMG_RATIOS as readonly string[]).includes(value ?? '') ? (value as ImgRatio) : 'auto';
}

/** Whether the merchant's `squar_photo_bg_image_size` dropdown asks for cover. */
function squarePhotosCover(raw: unknown): boolean {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value =
    typeof first === 'string' ? first : (first as { value?: string } | undefined)?.value;
  return value === 'cover';
}

/**
 * The engine's shared modals ThemeLayout mounts globally, each gated on
 * whether the store actually needs it: search and the offer modal always, the
 * language / currency switcher only when the store has more than one of
 * either, the login modal only for a guest, scopes only when the store has
 * one. Split out from {@link ThemeLayout} itself so that component stays
 * about the page structure (header, footer, bottom bar, sheets) rather than
 * also carrying every modal's own gating condition.
 */
function GlobalModals() {
  const { store, currency } = useTwilight();
  const { locale } = useTranslation();
  const { isLoggedIn } = useUser();
  const showLocalization =
    !!store?.settings?.is_multilingual || !!store?.settings?.currencies_enabled;

  return (
    <>
      {/* Not in the header: the engine hides the header on pages the Salla app opens inside its
          own screens, and the bottom bar's Search tab still opens this modal there. */}
      <SallaSearch suppressHydrationWarning />

      <Suspense>
        <SallaOfferModal />
      </Suspense>

      {/* Language / currency switcher — the header nav's sticky footer buttons
          dispatch `localization::open`; mount the modal here since our Header
          replaces the engine one that normally hosts it. */}
      {showLocalization && (
        <Suspense>
          <SallaLocalizationModal
            language={locale}
            currency={currency?.code || 'SAR'}
            suppressHydrationWarning
          />
        </Suspense>
      )}

      {!isLoggedIn && (
        <Suspense>
          <SallaLoginModal
            isEmailAllowed={store?.settings?.auth?.email_allowed}
            isMobileAllowed={store?.settings?.auth?.mobile_allowed}
            suppressHydrationWarning
          />
        </Suspense>
      )}

      {canSwitchScope(store?.scope) && (
        <Suspense>
          <SallaScopes
            selection={store?.scope?.display_as === 'popup' ? 'mandatory' : 'optional'}
            suppressHydrationWarning
          />
        </Suspense>
      )}
    </>
  );
}

export function ThemeLayout({ children }: ThemeLayoutProps) {
  const { theme } = useTwilight();
  // Owned here so the header's nav drawer and the mobile bottom bar's Categories
  // tab drive the same slide-in panel.
  const [navOpen, setNavOpen] = useState(false);
  // The mobile bottom bar's My Account tab opens this sheet (the customer's
  // links, settings, contacts and the footer widgets, which the page footer
  // doesn't show on mobile).
  const [accountOpen, setAccountOpen] = useState(false);
  // Its own "Important links" row opens this one in turn -- a second
  // full-screen sheet for the footer menu, not a drill-in within the first.
  const [importantLinksOpen, setImportantLinksOpen] = useState(false);

  // Close every sheet/drawer on any route change — a bottom-bar tab (Home,
  // Cart) or a link inside one of them navigates without touching their own
  // state, so they would otherwise stay open over the new page.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isHomePage = useRouterState({
    select: (s) => s.matches.some((match) => match.routeId === HOME_ROUTE_ID),
  });
  useEffect(() => {
    setNavOpen(false);
    setAccountOpen(false);
    setImportantLinksOpen(false);
  }, [pathname]);

  // Fill the web components' strings the store's pack lacks from the theme's
  // locale files, each time a pack loads (`subscribe` also runs at once when one already has).
  useEffect(() => {
    const lang = window.salla?.lang as
      | (ComponentLang & { subscribe?: (fn: () => void) => () => void })
      | undefined;
    if (typeof lang?.subscribe !== 'function' || typeof lang.add !== 'function') return;
    return lang.subscribe(() => fillComponentTranslations(lang, themeTranslations));
  }, []);

  // `__root.tsx` renders the scheme on <html> for the first paint (the merchant's
  // `dark_mode`, then the shopper's saved toggle choice from its <head> script).
  // This keeps it in step with live changes: the theme editor's preview and the
  // toggle. Not until hydrated when the toggle is on: through hydration the cookie
  // reads as unset, and writing the merchant's value would undo the <head> script.
  // A dark page also gets the `dark` class: Salla's login modal reads it to show
  // its sign-in iframe dark, and a few Salla components carry `.dark` styles.
  const { scheme, toggleEnabled } = useColorScheme();
  const isDark = useIsDark(scheme);
  const hydrated = useHydrated();
  useDocumentClass({
    html:
      !toggleEnabled || hydrated
        ? { 'data-color-scheme': scheme, ...(isDark ? { class: 'dark' } : {}) }
        : {},
  });

  const imgRatio = productImageRatio(theme?.settings?.product_card_img_ratio);
  const squarePhotos = squarePhotosCover(theme?.settings?.squar_photo_bg_image_size)
    ? ' square-photos--cover'
    : '';

  return (
    <>
      <div
        className={`app-inner flex flex-col min-h-full product-card-img--${imgRatio}${squarePhotos}`}
        suppressHydrationWarning
      >
        <StorePalette />
        <Header navOpen={navOpen} onNavOpenChange={setNavOpen} />
        {isHomePage && <FirstPaintStyle css={import.meta.env.SSR ? homeCriticalCss : ''} />}
        <MobilePageTitleBar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        {/* Not in a Suspense boundary, so the footer hydrates with the page. App snippets run
            once the SDK is ready, which can be before a boundary hydrates, and some insert next
            to `.store-footer` (a "recently viewed" section on agran): inside a boundary still
            waiting, React found their nodes, failed to hydrate (React #418) and dropped them. */}
        <Footer />
        <MobileBottomBar
          navOpen={navOpen}
          onOpenNav={() => setNavOpen(true)}
          onCloseNav={() => setNavOpen(false)}
          accountOpen={accountOpen}
          onAccountOpenChange={setAccountOpen}
          secondSheetOpen={importantLinksOpen}
          onCloseSecondSheet={() => setImportantLinksOpen(false)}
        />
      </div>

      <MobileAccountSheet
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onOpenImportantLinks={() => {
          setAccountOpen(false);
          setImportantLinksOpen(true);
        }}
      />

      <ImportantLinksSheet open={importantLinksOpen} onClose={() => setImportantLinksOpen(false)} />

      <GlobalModals />
    </>
  );
}
