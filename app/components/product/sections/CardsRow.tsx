import { type ReactNode, useRef } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

/** A heading with arrows over a row of cards that scrolls sideways. */
export function CardsRow({
  icon,
  title,
  children,
}: {
  icon: string;
  title: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const row = useRef<HTMLDivElement>(null);

  // `step` is in reading order: right-to-left pages scroll to negative offsets.
  const scroll = (step: 1 | -1) => {
    const element = row.current;
    if (!element) return;
    const direction = getComputedStyle(element).direction === 'rtl' ? -1 : 1;
    element.scrollBy?.({ left: step * direction * element.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <>
      <div className="pdp-row__head">
        <h2>
          <i className={icon} aria-hidden="true" />
          <span>{title}</span>
        </h2>
        <div className="pdp-row__arrows">
          <button type="button" onClick={() => scroll(-1)} aria-label={t('common.elements.previous')}>
            <i className="sicon-keyboard_arrow_right ltr:rotate-180" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label={t('common.elements.next')}>
            <i className="sicon-keyboard_arrow_left ltr:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="pdp-cards" ref={row}>
        {children}
      </div>
    </>
  );
}
