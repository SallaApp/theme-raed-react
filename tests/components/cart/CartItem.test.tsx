import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type { CartItem as CartItemType } from '@salla.sa/twilight-theme-engine/types';
import type { UseCartItemRemovalOptions } from '@salla.sa/twilight-theme-engine/cart';
import { CartItem } from '../../../app/components/cart/CartItem';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const userState = { isLoggedIn: false };

vi.mock('@salla.sa/twilight-theme-engine/hooks/useUser', () => ({
  useUser: () => userState,
}));

// The remove → move-to-wishlist flow itself is the engine's (tested there); this file covers the wiring.
const removal = vi.hoisted(() => ({
  requestRemove: vi.fn(),
  options: undefined as undefined | UseCartItemRemovalOptions,
}));

vi.mock('@salla.sa/twilight-theme-engine/cart', () => ({
  useCartItemRemoval: (_item: CartItemType, options: UseCartItemRemovalOptions) => {
    removal.options = options;
    return { requestRemove: removal.requestRemove, prompt: <div data-testid="removal-prompt" /> };
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({ format: (amount: unknown) => String(amount) }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children }: { to: string; children?: unknown }) => (
    <a href={to}>{children as never}</a>
  ),
  Image: ({ alt }: { alt?: string }) => <img alt={alt} />,
}));

const item = {
  id: 1,
  product_id: 2,
  product_name: 'Product',
  product_image: '',
  url: '/p2',
  quantity: 1,
  price: 10,
  product_price: 10,
  total: 10,
  is_available: true,
  weight_label: '2 kg',
} as unknown as CartItemType;

describe('CartItem weight', () => {
  it("labels the weight with Twig's pages.products.weight key", () => {
    render(<CartItem item={item} />);
    expect(screen.getByText(/pages\.products\.weight/)).toBeTruthy();
    expect(screen.getByText('2 kg')).toBeTruthy();
  });
});

describe('CartItem quantity', () => {
  const updateItem = vi.fn(() => Promise.resolve());
  let originalSalla: unknown;

  beforeEach(() => {
    vi.useFakeTimers();
    originalSalla = (window as { salla?: unknown }).salla;
    (window as { salla?: unknown }).salla = { cart: { updateItem } };
  });

  afterEach(() => {
    vi.useRealTimers();
    (window as { salla?: unknown }).salla = originalSalla;
    updateItem.mockClear();
  });

  function renderWithOption(value: string) {
    const { container } = render(<CartItem item={item} />);
    const form = container.querySelector('form')!;
    const option = document.createElement('input');
    option.name = 'options[7]';
    option.required = true;
    option.value = value;
    form.appendChild(option);
    fireEvent.click(screen.getByLabelText('common.elements.increase_quantity'));
    act(() => void vi.advanceTimersByTime(400));
  }

  it("posts the whole item form, so the item's options go with the new quantity", () => {
    renderWithOption('Red');
    expect(updateItem).toHaveBeenCalledOnce();
    const payload = (updateItem.mock.calls[0] as unknown[])[0] as FormData;
    expect(payload.get('id')).toBe('1');
    expect(payload.get('quantity')).toBe('2');
    expect(payload.get('options[7]')).toBe('Red');
  });

  it('keeps the quantity in the item form, so an option change does not reset it to 1', () => {
    const { container } = render(<CartItem item={{ ...item, quantity: 3 }} />);
    expect(new FormData(container.querySelector('form')!).get('quantity')).toBe('3');
  });

  it('keeps the quantity and sends nothing while a required option is empty', async () => {
    renderWithOption('');
    await act(async () => {});
    expect(updateItem).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>('pages.products.quantity').value).toBe('1');
  });

  const sentQuantities = () =>
    updateItem.mock.calls.map((call) => ((call as unknown[])[0] as FormData).get('quantity'));

  it('waits for a number when the box is cleared, instead of sending 1 and turning 5 into 15', async () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '' } });
    act(() => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('');
    expect(updateItem).not.toHaveBeenCalled();

    fireEvent.change(box, { target: { value: '5' } });
    await act(async () => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('5');
    expect(sentQuantities()).toEqual(['5']);
  });

  it('treats a lone 0 like an empty box', async () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '0' } });
    act(() => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('0');
    expect(updateItem).not.toHaveBeenCalled();

    fireEvent.change(box, { target: { value: '04' } });
    await act(async () => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('4');
    expect(sentQuantities()).toEqual(['4']);
  });

  it('puts the quantity back when the box is left empty', () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '' } });
    fireEvent.blur(box);
    act(() => void vi.advanceTimersByTime(400));

    expect(box.value).toBe('3');
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('shows the quantity again when + is pressed on a cleared box', async () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '' } });
    fireEvent.click(screen.getByLabelText('common.elements.increase_quantity'));
    await act(async () => void vi.advanceTimersByTime(400));

    expect(box.value).toBe('4');
    expect(sentQuantities()).toEqual(['4']);
  });

  it('sends nothing when 12 is cleared one digit at a time, and puts 12 back on blur', async () => {
    render(<CartItem item={{ ...item, quantity: 12 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '1' } });
    fireEvent.change(box, { target: { value: '' } });
    await act(async () => void vi.advanceTimersByTime(400));
    expect(updateItem).not.toHaveBeenCalled();

    fireEvent.blur(box);
    expect(box.value).toBe('12');
  });
});

describe('CartItem delete', () => {
  const deleteItem = vi.fn(() => Promise.resolve());
  let originalSalla: unknown;

  beforeEach(() => {
    originalSalla = (window as { salla?: unknown }).salla;
    (window as { salla?: unknown }).salla = { cart: { deleteItem } };
  });

  afterEach(() => {
    (window as { salla?: unknown }).salla = originalSalla;
    deleteItem.mockReset();
    deleteItem.mockResolvedValue(undefined);
    removal.requestRemove.mockClear();
    userState.isLoggedIn = false;
  });

  const onDelete = () => act(async () => void (await removal.options!.onDelete()));

  // "Quantity +" / "Quantity -" read as "Quantity" with default punctuation, the
  // same as the box between them.
  it('names the + and - buttons for what they do, apart from the quantity box', () => {
    const { container } = render(<CartItem item={item} />);
    const name = (selector: string) => container.querySelector(selector)?.getAttribute('aria-label');
    expect(name('.s-quantity-input-increase-button')).toBe('common.elements.increase_quantity');
    expect(name('.s-quantity-input-decrease-button')).toBe('common.elements.decrease_quantity');
    expect(name('.s-quantity-input-input')).toBe('pages.products.quantity');
  });

  it('the trash button asks the engine to remove the item', () => {
    render(<CartItem item={item} />);
    fireEvent.click(screen.getByLabelText('common.elements.remove'));
    expect(removal.requestRemove).toHaveBeenCalledOnce();
    expect(deleteItem).not.toHaveBeenCalled();
  });

  it('renders the engine popup', () => {
    render(<CartItem item={item} />);
    expect(screen.getByTestId('removal-prompt')).toBeTruthy();
  });

  it('refetches through onMutated after a delete, keeping the row for the refetch to drop', async () => {
    const onMutated = vi.fn();
    const { container } = render(<CartItem item={item} onMutated={onMutated} />);
    await onDelete();
    expect(deleteItem).toHaveBeenCalledWith(1);
    expect(onMutated).toHaveBeenCalledOnce();
    expect(container.querySelector('#item-1')).toBeTruthy();
  });

  it('drops its own row after a delete when nothing refetches the cart', async () => {
    const { container } = render(<CartItem item={item} />);
    await onDelete();
    expect(deleteItem).toHaveBeenCalledWith(1);
    expect(container.querySelector('#item-1')).toBeNull();
  });

  it('rejects a failed delete, so the engine does not claim the item moved, and keeps the row usable', async () => {
    deleteItem.mockRejectedValueOnce(new Error('x'));
    const onMutated = vi.fn();
    const { container } = render(<CartItem item={item} onMutated={onMutated} />);
    await act(async () => {
      await expect(removal.options!.onDelete()).rejects.toThrow('x');
    });
    expect(onMutated).not.toHaveBeenCalled();
    expect(container.querySelector('#item-1')).toBeTruthy();
    expect(screen.getByLabelText<HTMLButtonElement>('common.elements.remove').disabled).toBe(false);
  });

  it('logged in: "-" at quantity 1 and typing 0 ask the engine to remove', () => {
    userState.isLoggedIn = true;
    render(<CartItem item={item} />);
    fireEvent.click(screen.getByLabelText('common.elements.decrease_quantity'));
    const box = screen.getByLabelText('pages.products.quantity');
    fireEvent.change(box, { target: { value: '0' } });
    fireEvent.blur(box);
    expect(removal.requestRemove).toHaveBeenCalledTimes(2);
  });

  it('guests: "-" at quantity 1 stays disabled', () => {
    render(<CartItem item={item} />);
    const minus = screen.getByLabelText<HTMLButtonElement>('common.elements.decrease_quantity');
    expect(minus.disabled).toBe(true);
    fireEvent.click(minus);
    expect(removal.requestRemove).not.toHaveBeenCalled();
  });

  it("gives the popup the theme's two buttons, wired to the engine actions", () => {
    render(<CartItem item={item} />);
    const moveToWishlist = vi.fn();
    const remove = vi.fn();
    render(<>{removal.options!.renderActions!({ moveToWishlist, remove })}</>);
    fireEvent.click(screen.getByText('pages.cart.move_to_wishlist'));
    fireEvent.click(screen.getByText('pages.cart.remove_item'));
    expect(moveToWishlist).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
  });
});
