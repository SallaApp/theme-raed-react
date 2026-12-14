import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { StoreLogo } from '../../../app/components/common/StoreLogo';

let settings: Record<string, unknown> = {};

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { logo: 'https://cdn.test/logo.png' }, theme: { settings } }),
}));

// The engine Image adds CDN sizing; a plain <img> is enough to see which logo renders.
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: ({ src, alt }: { src?: string; alt: string }) => <img src={src} alt={alt} />,
}));

afterEach(() => {
  cleanup();
  settings = {};
});

function logos(container: HTMLElement) {
  return [...container.querySelectorAll('img')].map((img) => ({
    src: img.getAttribute('src'),
    wrapper: img.parentElement?.tagName === 'SPAN' ? img.parentElement.className : null,
  }));
}

describe('StoreLogo', () => {
  it('shows the store logo when there is no dark logo, whatever the mode', () => {
    settings = { dark_mode: 'dark' };
    const { container } = render(<StoreLogo alt="" />);
    expect(logos(container)).toEqual([{ src: 'https://cdn.test/logo.png', wrapper: null }]);
  });

  // With the shopper toggle off (it is on by default), the merchant's scheme decides.
  it('ignores the dark logo in light mode', () => {
    settings = { dark_mode: 'light', dark_mode_toggle: false, logo_dark: 'https://cdn.test/dark.png' };
    const { container } = render(<StoreLogo alt="" />);
    expect(logos(container)).toEqual([{ src: 'https://cdn.test/logo.png', wrapper: null }]);
  });

  it('shows only the dark logo in dark mode', () => {
    settings = {
      dark_mode: [{ value: 'dark' }],
      dark_mode_toggle: false,
      logo_dark: 'https://cdn.test/dark.png',
    };
    const { container } = render(<StoreLogo alt="" />);
    expect(logos(container)).toEqual([{ src: 'https://cdn.test/dark.png', wrapper: null }]);
  });

  it('renders both under system and lets CSS pick, as the server cannot know the device', () => {
    settings = { dark_mode: 'system', logo_dark: 'https://cdn.test/dark.png' };
    const { container } = render(<StoreLogo alt="" />);
    expect(logos(container)).toEqual([
      { src: 'https://cdn.test/logo.png', wrapper: 'contents dark:hidden' },
      { src: 'https://cdn.test/dark.png', wrapper: 'hidden dark:contents' },
    ]);
  });

  it('treats an empty image setting as none', () => {
    settings = { dark_mode: 'dark', logo_dark: '  ' };
    const { container } = render(<StoreLogo alt="" />);
    expect(logos(container)).toEqual([{ src: 'https://cdn.test/logo.png', wrapper: null }]);
  });
});

describe('StoreLogo with the shopper toggle', () => {
  it('renders both logos for CSS to pick, whatever the merchant scheme (toggle on by default)', () => {
    settings = { dark_mode: 'light', logo_dark: 'https://cdn.test/dark.png' };
    const { container } = render(<StoreLogo alt="" />);
    expect(logos(container).map((l) => l.wrapper)).toEqual([
      'contents dark:hidden',
      'hidden dark:contents',
    ]);
  });
});
