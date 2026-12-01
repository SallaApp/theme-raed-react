import { useSyncExternalStore } from 'react';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import {
  effectiveScheme,
  readShopperScheme,
  settingsColorScheme,
  shopperSchemeCookie,
  shopperToggleEnabled,
  type ColorScheme,
  type ShopperScheme,
} from '../lib/colorScheme';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const readCookie = () => readShopperScheme(document.cookie);
// The server can't see the cookie in the shell; the <head> script applies it.
const noChoiceOnServer = () => null;

/** Save the shopper's choice from the header toggle; every `useColorScheme` updates. */
export function setShopperScheme(scheme: ShopperScheme): void {
  document.cookie = shopperSchemeCookie(scheme);
  listeners.forEach((listener) => listener());
}

export interface ColorSchemeState {
  /** The merchant's `dark_mode` setting. */
  merchant: ColorScheme;
  /** Whether the merchant shows the header toggle (`dark_mode_toggle`). */
  toggleEnabled: boolean;
  /** The shopper's saved choice; null on the server, through hydration, or with none saved. */
  shopper: ShopperScheme | null;
  /** What the page shows. */
  scheme: ColorScheme;
}

/**
 * The page's colour scheme: the merchant's `dark_mode`, or the shopper's choice
 * from the header toggle when the merchant turned it on.
 */
export function useColorScheme(): ColorSchemeState {
  const { theme } = useTwilight();
  const merchant = settingsColorScheme(theme?.settings);
  const toggleEnabled = shopperToggleEnabled(theme?.settings);
  const shopper = useSyncExternalStore(subscribe, readCookie, noChoiceOnServer);
  return {
    merchant,
    toggleEnabled,
    shopper,
    scheme: effectiveScheme(merchant, shopper, toggleEnabled),
  };
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeToDevice(listener: () => void) {
  if (typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(DARK_QUERY);
  query.addEventListener?.('change', listener);
  return () => query.removeEventListener?.('change', listener);
}

const deviceIsDark = () => typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;

/**
 * Whether the page is dark right now: `dark`, or `system` on a device set to dark.
 * False on the server and through hydration.
 */
export function useIsDark(scheme: ColorScheme): boolean {
  const device = useSyncExternalStore(subscribeToDevice, deviceIsDark, () => false);
  return scheme === 'dark' || (scheme === 'system' && device);
}
