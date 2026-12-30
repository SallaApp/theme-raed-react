/**
 * Whether the theme shows its enhanced add-to-cart popup (`AddProductToast`).
 *
 * On unless the merchant turned it off: `twilight.json` ships `enable_add_product_toast`
 * as `"value": true`, and a store that never saved its settings sends no value at all
 * (as Twig Raed's `theme.settings.get('enable_add_product_toast', true)`).
 *
 * The engine's plain "added" toast must follow the same rule, or a store without the
 * saved setting gets both (the engine only hides its toast when the setting is `true`).
 */
export function showsAddProductToast(settings: unknown): boolean {
  const value = (settings as { enable_add_product_toast?: unknown } | null | undefined)
    ?.enable_add_product_toast;
  return value !== false;
}
