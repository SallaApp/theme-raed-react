import { useStore } from '@salla.sa/twilight-theme-engine/hooks/useStore';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

/**
 * The image text of a home banner the merchant gave no text: the store's name and the slide's
 * number. The image is often all its link holds, so it can't be left empty.
 */
export function useSlideAlt(): (index: number) => string {
  const store = useStore();
  const { t } = useTranslation();
  return (index) =>
    [store?.name, `${t('blocks.home.slider_page', 'Slide')} ${index + 1}`]
      .filter(Boolean)
      .join(' - ');
}
