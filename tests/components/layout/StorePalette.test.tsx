import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StorePalette } from '../../../app/components/layout/StorePalette';

const theme = { settings: {} as Record<string, unknown> };

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme }),
}));

describe('StorePalette', () => {
  beforeEach(() => {
    theme.settings = {};
  });

  it('writes nothing for a store without a colour scheme, or one at the theme colours', () => {
    const { container, rerender } = render(<StorePalette />);
    expect(container.innerHTML).toBe('');
    theme.settings = { color_scheme: { primary: '#6d8f50', background: '#ffffff', text: '#231f1e' } };
    rerender(<StorePalette />);
    expect(container.innerHTML).toBe('');
  });

  it("writes the scheme's palette, and follows a scheme changed while the page is open", () => {
    theme.settings = { color_scheme: { background: '#fff8f1', text: '#1c1917' } };
    const { rerender } = render(<StorePalette />);
    expect(screen.getByTestId('store-palette-style').textContent).toContain('--palette-page:255 248 241;');
    theme.settings = { color_scheme: { background: '#f2fbf9', text: '#06302c' } };
    rerender(<StorePalette />);
    expect(screen.getByTestId('store-palette-style').textContent).toContain('--palette-page:242 251 249;');
  });
});
