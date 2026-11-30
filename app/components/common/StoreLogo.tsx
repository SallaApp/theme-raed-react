import type { ComponentProps } from 'react';
import { Image } from '@salla.sa/twilight-theme-engine/common';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { logoDarkUrl, settingsColorScheme } from '../../lib/colorScheme';

export type StoreLogoProps = Omit<ComponentProps<typeof Image>, 'src'>;

/**
 * The store logo, or the merchant's `logo_dark` when the page is dark.
 *
 * - No dark logo, or `dark_mode` is light: the store logo, as before.
 * - `dark`: the dark logo only.
 * - `system`: the server can't know the device's scheme, so both render and CSS
 *   shows one (`dark:` follows `prefers-color-scheme` under `system`). The
 *   wrappers are `display: contents`, so rules on `… img` still reach the logo.
 */
export function StoreLogo(props: StoreLogoProps) {
  const { store, theme } = useTwilight();
  const scheme = settingsColorScheme(theme?.settings);
  const darkLogo = logoDarkUrl(theme?.settings);

  if (!darkLogo || scheme === 'light') return <Image src={store?.logo} {...props} />;
  if (scheme === 'dark') return <Image src={darkLogo} {...props} />;

  return (
    <>
      <span className="contents dark:hidden">
        <Image src={store?.logo} {...props} />
      </span>
      <span className="hidden dark:contents">
        <Image src={darkLogo} {...props} />
      </span>
    </>
  );
}
