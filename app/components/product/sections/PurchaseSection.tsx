import { SallaQuickOrder } from '@salla.sa/twilight-components-react/quick-order';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { PageBlocks } from '@salla.sa/twilight-theme-engine/home';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { AddToCartForm } from '../AddToCartForm';
import type { PdpSectionProps } from './types';

/** Options, quantity and the buy buttons (the phone's sticky bar is part of the form). */
export function PurchaseSection({ product, scope }: PdpSectionProps) {
  const { theme } = useTwilight();
  return (
    <>
      <HookSlot name="product:single.form.start" />
      <AddToCartForm product={product} stickyAddToCart={theme.settings.sticky_add_to_cart !== false} />
      <HookSlot name="product:single.form.end" />
      {/* Twig renders this hook and its merchant blocks after the form */}
      <HookSlot name="product:single.description.end" context={{ product }} />
      <PageBlocks hook="product:single.description.end" scope={scope} />
      <SallaQuickOrder className="mt-5 md:-mb-2 block" />
    </>
  );
}
