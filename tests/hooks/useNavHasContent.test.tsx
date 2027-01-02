import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const state = {
  store: {} as Record<string, unknown>,
  menu: { data: [] as { id: number; title: string; url: string }[], isSuccess: true },
};

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => state.menu,
}));
vi.mock('@salla.sa/twilight-theme-engine/api/menu', () => ({
  menu: { queries: { header: () => ({ queryKey: ['menu'] }) } },
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: state.store }),
}));
vi.mock('@salla.sa/twilight-theme-engine/native-app', () => ({ isNativeApp: () => false }));

import { useNavHasContent } from '../../app/hooks/useNavHasContent';

const hasContent = () => renderHook(() => useNavHasContent()).result.current;

beforeEach(() => {
  state.store = { settings: {} };
  state.menu = { data: [], isSuccess: true };
});

describe('useNavHasContent', () => {
  it('is true until the menu loads', () => {
    state.menu = { data: [], isSuccess: false };
    expect(hasContent()).toBe(true);
  });

  it('is false with an empty menu and no switchers', () => {
    expect(hasContent()).toBe(false);
  });

  it('is true when the menu has a titled item', () => {
    state.menu.data = [{ id: 1, title: 'Shoes', url: '/shoes' }];
    expect(hasContent()).toBe(true);
  });

  it('is true with a branch shoppers can switch', () => {
    state.store = { settings: {}, scope: { display_as: 'popup' } };
    expect(hasContent()).toBe(true);
  });

  // The drawer's footer has no branch trigger then, so it would open empty.
  it('is false when the market follows the visitor IP and nothing else shows', () => {
    state.store = { settings: {}, scope: { display_as: 'ip_address' } };
    expect(hasContent()).toBe(false);
  });

  it('is true with more than one language or currency', () => {
    state.store = { settings: { is_multilingual: true } };
    expect(hasContent()).toBe(true);
    state.store = { settings: { currencies_enabled: true } };
    expect(hasContent()).toBe(true);
  });
});
