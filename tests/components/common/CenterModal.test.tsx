import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CenterModal } from '../../../app/components/common/CenterModal';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const setup = (open = true) => {
  const onClose = vi.fn();
  render(
    <CenterModal open={open} onClose={onClose} title="T" description="D" image={<img alt="p" />}>
      <button>act</button>
    </CenterModal>
  );
  return onClose;
};

describe('CenterModal', () => {
  it('renders nothing while closed', () => {
    setup(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders title, description, image and children', () => {
    setup();
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('T');
    expect(screen.getByText('D')).toBeTruthy();
    expect(screen.getByAltText('p')).toBeTruthy();
    expect(screen.getByText('act')).toBeTruthy();
  });

  it('closes from the X, the backdrop and Escape', () => {
    const onClose = setup();
    fireEvent.click(screen.getByLabelText('blocks.header.close'));
    fireEvent.click(screen.getByRole('presentation'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
