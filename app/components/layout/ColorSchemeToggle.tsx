import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { MoonIcon, SunIcon } from '../icons';
import { setShopperScheme, useColorScheme } from '../../hooks/useColorScheme';

/** Whether the page is dark right now, `system` resolved against the device. */
function pageIsDark(): boolean {
  const scheme = document.documentElement.getAttribute('data-color-scheme');
  if (scheme === 'system') return window.matchMedia('(prefers-color-scheme: dark)').matches;
  return scheme === 'dark';
}

/**
 * Header sun/moon button, shown when the merchant turns on `dark_mode_toggle`.
 * Flips the page to the other scheme and remembers it for this shopper (cookie).
 * The icon follows the page through `dark:` classes, so it is right on the first
 * paint, before hydration, and under `system` on either kind of device.
 */
export function ColorSchemeToggle() {
  const { t } = useTranslation();
  const { toggleEnabled } = useColorScheme();
  if (!toggleEnabled) return null;

  return (
    <button
      type="button"
      className="header-action site-header__color-scheme"
      aria-label={t('blocks.header.color_scheme', 'Switch between light and dark mode')}
      onClick={() => setShopperScheme(pageIsDark() ? 'light' : 'dark')}
    >
      <MoonIcon className="dark:hidden" aria-hidden="true" />
      <SunIcon className="hidden dark:block" aria-hidden="true" />
    </button>
  );
}
