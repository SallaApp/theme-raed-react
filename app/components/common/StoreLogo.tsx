import type { ComponentProps } from 'react';
import { Image } from '@salla.sa/twilight-theme-engine/common';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { logoDarkUrl, settingsColorScheme, shopperToggleEnabled } from '../../lib/colorScheme';

export type StoreLogoProps = Omit<ComponentProps<typeof Image>, 'src'>;

/**
 * The store logo, or the merchant's `logo_dark` when the page is dark.
 *
 * - No dark logo, or `dark_mode` is light: the store logo, as before.
 * - `dark`: the dark logo only.
 * - `system`, or the shopper's toggle is on: the server can't know which scheme
 *   the page ends up in, so both render and CSS shows one (`dark:` follows the
 *   page's scheme). The wrappers are `display: contents`, so rules on `… img`
 *   still reach the logo.
 */
export function StoreLogo(props: StoreLogoProps) {
  const { store, theme } = useTwilight();
  const scheme = settingsColorScheme(theme?.settings);
  const darkLogo = logoDarkUrl(theme?.settings);
  // With the shopper's toggle on, the page can be either scheme whatever the
  // merchant chose, and the server can't see the choice: let CSS pick.
  const shopperCanSwitch = shopperToggleEnabled(theme?.settings);

  if (!darkLogo) return <Image src={store?.logo} {...props} />;
  if (!shopperCanSwitch && scheme === 'light') return <Image src={store?.logo} {...props} />;
  if (!shopperCanSwitch && scheme === 'dark') return <Image src={darkLogo} {...props} />;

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
