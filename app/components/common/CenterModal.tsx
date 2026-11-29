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
  /** Optional thumbnail beside the title. */
  image?: ReactNode;
  children: ReactNode;
}

/** Centered confirmation popup over a backdrop. Portalled to `<body>`. */
export function CenterModal({ open, onClose, title, image, children }: CenterModalProps) {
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-black/50" role="presentation" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          {image}
          <div className="flex-1">
            <h3 className="text-base font-bold text-gray-900">{title}</h3>
          </div>
          <button
            type="button"
            className="p-1 text-gray-900"
            aria-label={t('blocks.header.close', 'Close')}
            onClick={onClose}
          >
            <CloseIcon aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
