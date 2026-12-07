import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, cleanup, fireEvent, act } from '@testing-library/react';
import { ColorSchemeToggle } from '../../../app/components/layout/ColorSchemeToggle';
import { renderHook } from '@testing-library/react';
import { useColorScheme, useIsDark } from '../../../app/hooks/useColorScheme';
import {
  effectiveScheme,
  readShopperScheme,
  shopperSchemeScript,
  SHOPPER_SCHEME_COOKIE,
} from '../../../app/lib/colorScheme';

let settings: Record<string, unknown> = {};

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings } }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
}));

function clearCookie() {
  document.cookie = `${SHOPPER_SCHEME_COOKIE}=; path=/; max-age=0`;
}

beforeEach(() => {
  clearCookie();
  document.documentElement.removeAttribute('data-color-scheme');
});

afterEach(() => {
  cleanup();
  settings = {};
});

describe('shopper choice helpers', () => {
  it('reads the choice from a cookie string, ignoring other cookies and values', () => {
    expect(readShopperScheme(`a=1; ${SHOPPER_SCHEME_COOKIE}=dark; b=2`)).toBe('dark');
    expect(readShopperScheme(`${SHOPPER_SCHEME_COOKIE}=light`)).toBe('light');
    expect(readShopperScheme(`${SHOPPER_SCHEME_COOKIE}=system`)).toBeNull();
    expect(readShopperScheme(`x${SHOPPER_SCHEME_COOKIE}=dark`)).toBeNull();
    expect(readShopperScheme('')).toBeNull();
  });

  it("uses the shopper's choice unless the merchant turned the toggle off", () => {
    expect(effectiveScheme('light', 'dark', true)).toBe('dark');
    expect(effectiveScheme('light', 'dark', false)).toBe('light');
    expect(effectiveScheme('system', null, true)).toBe('system');
  });

  it('the <head> script applies the saved choice to <html> and the meta before paint', () => {
    document.head.innerHTML = '<meta name="color-scheme" content="light">';
    document.documentElement.setAttribute('data-color-scheme', 'light');
    document.cookie = `${SHOPPER_SCHEME_COOKIE}=dark; path=/`;

    new Function(shopperSchemeScript())();

    expect(document.documentElement.getAttribute('data-color-scheme')).toBe('dark');
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('dark');
  });

  it('the <head> script leaves the merchant scheme alone when nothing is saved', () => {
    document.documentElement.setAttribute('data-color-scheme', 'system');
    new Function(shopperSchemeScript())();
    expect(document.documentElement.getAttribute('data-color-scheme')).toBe('system');
  });
});

describe('ColorSchemeToggle', () => {
  it('shows by default, before the merchant has saved the setting', () => {
    settings = { dark_mode: 'light' };
    const { container } = render(<ColorSchemeToggle />);
    expect(container.querySelector('button')).not.toBeNull();
  });

  it('renders nothing when the merchant turns it off', () => {
    settings = { dark_mode: 'dark', dark_mode_toggle: false };
    const { container } = render(<ColorSchemeToggle />);
    expect(container.innerHTML).toBe('');
  });

  it('shows the moon in light mode and the sun in dark mode, by CSS', () => {
    settings = { dark_mode_toggle: true };
    const { container } = render(<ColorSchemeToggle />);
    const [moon, sun] = container.querySelectorAll('svg');
    expect(moon.getAttribute('class')).toBe('dark:hidden');
    expect(sun.getAttribute('class')).toBe('hidden dark:block');
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Switch between light and dark mode'
    );
  });

  it('flips a light page to dark and back, saving the choice', () => {
    settings = { dark_mode: 'light', dark_mode_toggle: true };
    document.documentElement.setAttribute('data-color-scheme', 'light');
    const { getByRole } = render(<ColorSchemeToggle />);
    const hook = renderHook(() => useColorScheme());

    fireEvent.click(getByRole('button'));
    expect(readShopperScheme(document.cookie)).toBe('dark');
    expect(hook.result.current.scheme).toBe('dark');

    act(() => document.documentElement.setAttribute('data-color-scheme', 'dark'));
    fireEvent.click(getByRole('button'));
    expect(readShopperScheme(document.cookie)).toBe('light');
    expect(hook.result.current.scheme).toBe('light');
  });

  it('under system, flips away from what the device shows', () => {
    settings = { dark_mode: 'system', dark_mode_toggle: true };
    document.documentElement.setAttribute('data-color-scheme', 'system');
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal('matchMedia', matchMedia);
    const { getByRole } = render(<ColorSchemeToggle />);

    fireEvent.click(getByRole('button'));
    expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(readShopperScheme(document.cookie)).toBe('light');
    vi.unstubAllGlobals();
  });
});

describe('useIsDark', () => {
  afterEach(() => vi.unstubAllGlobals());

  function device(dark: boolean) {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: dark,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    );
  }

  it('is dark for `dark`, and for `system` only on a dark device', () => {
    device(true);
    expect(renderHook(() => useIsDark('dark')).result.current).toBe(true);
    expect(renderHook(() => useIsDark('system')).result.current).toBe(true);
    expect(renderHook(() => useIsDark('light')).result.current).toBe(false);

    device(false);
    expect(renderHook(() => useIsDark('system')).result.current).toBe(false);
    expect(renderHook(() => useIsDark('dark')).result.current).toBe(true);
  });
});
