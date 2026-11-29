import { useEffect, useEffectEvent, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { CloseIcon } from '../icons';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { useScrollLock } from '../../hooks/useScrollLock';

interface CenterModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Optional thumbnail beside the title. */
  image?: ReactNode;
  children: ReactNode;
}

/** Centered confirmation popup over a backdrop. Portalled to `<body>`. */
export function CenterModal({ open, onClose, title, description, image, children }: CenterModalProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  useScrollLock(open);
  useDialogFocus(ref, open);

  const onCloseEvent = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseEvent();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    // react-doctor-disable-next-line react-doctor/prefer-html-dialog
    <div
      className="fixed inset-0 z-[210] flex items-end justify-center md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-black/50" role="presentation" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className="relative w-full rounded-t-2xl bg-white p-6 pb-[max(1.5rem,var(--safe-bottom))] shadow-2xl md:max-w-xl md:rounded-2xl"
      >
        <span
          className="mx-auto mb-4 block h-1 w-10 rounded-full bg-gray-200 md:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start gap-4">
          {image}
          <div className="min-w-0 flex-1 pt-1">
            <h3 className="text-lg font-bold text-gray-900">{title}</h3>
            {description && <p className="mt-1 text-sm leading-6 text-gray-500">{description}</p>}
          </div>
          <button
            type="button"
            className="shrink-0 p-1 text-gray-900"
            aria-label={t('blocks.header.close', 'Close')}
            onClick={onClose}
          >
            <CloseIcon aria-hidden="true" />
          </button>
        </div>
        <div className="mt-6 flex flex-col gap-3">{children}</div>
      </div>
    </div>,
    document.body
  );
}
