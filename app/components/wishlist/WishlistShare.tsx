import { useCallback, useEffect, useRef, useState } from 'react';
import { SallaButton } from '@salla.sa/twilight-components-react/button';
// The eager (non-deferred) export: the share dialog is opened imperatively through a ref, and the
// deferred wrapper doesn't attach it until it has hydrated — a click before that would do nothing.
import { SallaSocialShareCore as SallaSocialShare } from '@salla.sa/twilight-components-react/social-share';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

type ShareResponse = { data?: { url?: string }; url?: string } | undefined;
type SocialShareElement = HTMLElement & {
  url?: string;
  refresh?: () => Promise<void>;
  open?: () => Promise<void>;
  close?: () => Promise<void>;
};

/**
 * Share state for the wishlist page: the "Share" dropdown (share the whole list / share
 * specific items), the selection used by "specific items", and the share request itself.
 * Mirrors what the SDK's `<salla-wishlist-actions>` does, but drives the page's own React
 * list — that component needs a sibling `<salla-products-list>`, which this page doesn't render.
 */
export function useWishlistShare() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  /** Ids of every product currently rendered (later cursor pages included), for "select all". */
  const loadedIdsRef = useRef<number[]>([]);
  const socialShareRef = useRef<SocialShareElement | null>(null);

  const share = useCallback(async (ids: number[], selectAll: boolean) => {
    if (!window.salla?.wishlist?.share) return;
    setSharing(true);
    try {
      const response = (await window.salla.wishlist.share(ids, selectAll)) as ShareResponse;
      const url = response?.data?.url || response?.url || '';
      if (!url) return;
      setShareUrl(url);
      const element = socialShareRef.current;
      if (element) {
        element.url = url;
        await element.refresh?.();
        await element.open?.();
      }
    } catch {
      // The SDK reports a failed share itself (notification); nothing to recover here.
    } finally {
      setSharing(false);
    }
  }, []);

  const shareAll = useCallback(() => {
    setMenuOpen(false);
    void share([], true);
  }, [share]);

  const shareSelected = useCallback(() => {
    if (selectedIds.length) void share(selectedIds, false);
  }, [share, selectedIds]);

  const startSelecting = useCallback(() => {
    setMenuOpen(false);
    setSelecting(true);
  }, []);

  const cancelSelecting = useCallback(() => {
    setSelecting(false);
    setSelectedIds([]);
    setShareUrl('');
    void socialShareRef.current?.close?.();
  }, []);

  const toggleSelected = useCallback((id: number) => {
    setShareUrl('');
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((existing) => existing !== id) : [...current, id]
    );
  }, []);

  const selectedIdsRef = useRef(selectedIds);
  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  const deselect = useCallback((id: number) => {
    if (!selectedIdsRef.current.includes(id)) return;
    // A link built for the old selection would still offer the removed product.
    setShareUrl('');
    const element = socialShareRef.current;
    if (element) {
      element.url = undefined;
      void element.close?.();
    }
    setSelectedIds((current) => current.filter((existing) => existing !== id));
  }, []);

  const toggleAll = useCallback(() => {
    setShareUrl('');
    setSelectedIds((current) =>
      current.length && current.length === loadedIdsRef.current.length
        ? []
        : [...loadedIdsRef.current]
    );
  }, []);

  return {
    menuOpen,
    setMenuOpen,
    selecting,
    selectedIds,
    sharing,
    shareUrl,
    loadedIdsRef,
    socialShareRef,
    shareAll,
    shareSelected,
    startSelecting,
    cancelSelecting,
    toggleSelected,
    toggleAll,
    deselect,
  };
}

export type WishlistShareState = ReturnType<typeof useWishlistShare>;

/** The bar above the wishlist: the "Share" dropdown, or — while picking products — the selection controls. */
export function WishlistShareBar({
  state,
  hasProducts,
}: {
  state: WishlistShareState;
  hasProducts: boolean;
}) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const { menuOpen, setMenuOpen } = state;

  // Close the dropdown on an outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, setMenuOpen]);

  const selectedCount = state.selectedIds.length;
  const allSelected = selectedCount > 0 && selectedCount === state.loadedIdsRef.current.length;

  return (
    <div ref={rootRef} className="s-wishlist-actions">
      <div className="s-wishlist-actions-bar flex items-center justify-end gap-3 mb-3">
        {state.selecting ? (
          <div className="s-wishlist-actions-selection flex items-center gap-3">
            <label className="s-wishlist-actions-select-all inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(input) => {
                  if (input) input.indeterminate = selectedCount > 0 && !allSelected;
                }}
                onChange={state.toggleAll}
              />
              {t('pages.wishlist.select_all', 'Select all')}
            </label>
            <SallaButton
              color="primary"
              disabled={selectedCount === 0 || state.sharing}
              onClick={state.shareSelected}
            >
              {t('pages.wishlist.share', 'Share')}
              {selectedCount > 0 ? ` (${selectedCount})` : ''}
            </SallaButton>
            <SallaButton fill="outline" color="light" onClick={state.cancelSelecting}>
              {t('common.elements.cancel', 'Cancel')}
            </SallaButton>
          </div>
        ) : (
          <div className="s-wishlist-actions-dropdown relative">
            <SallaButton
              color="primary"
              fill="outline"
              disabled={!hasProducts || state.sharing}
              aria-haspopup="true"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <span className="flex items-center justify-center gap-2">
                <i className="sicon-share-alt" aria-hidden="true" />
                {t('pages.wishlist.share', 'Share')}
                <i className="sicon-keyboard_arrow_down" aria-hidden="true" />
              </span>
            </SallaButton>
            {menuOpen && (
              <ul
                role="menu"
                className="s-wishlist-actions-menu absolute z-10 mt-2 min-w-48 rounded-md bg-white py-2 shadow-default rtl:right-0 ltr:left-0"
              >
                <li role="none">
                  <button
                    type="button"
                    role="menuitem"
                    className="s-wishlist-actions-item block w-full px-4 py-2 text-start text-sm text-gray-700 hover:bg-gray-50"
                    onClick={state.shareAll}
                  >
                    {t('pages.wishlist.share_all', 'Share the list')}
                  </button>
                </li>
                <li role="none">
                  <button
                    type="button"
                    role="menuitem"
                    className="s-wishlist-actions-item block w-full px-4 py-2 text-start text-sm text-gray-700 hover:bg-gray-50"
                    onClick={state.startSelecting}
                  >
                    {t('pages.wishlist.share_specific', 'Share specific items')}
                  </button>
                </li>
              </ul>
            )}
          </div>
        )}
      </div>
      {/* Same setup as the SDK's <salla-wishlist-actions>: the centered modal variant, opened by the
          dropdown rather than by the component's own round share button, so the default
          `widget` slot (that button) is replaced by an empty anchor. */}
      <SallaSocialShare
        ref={state.socialShareRef as never}
        url={state.shareUrl || undefined}
        mode="modal"
        modalTitle={t('pages.wishlist.share_list_title', 'Share wishlist')}
        className="s-wishlist-actions-social"
      >
        <span slot="widget" className="s-wishlist-actions-social-anchor" aria-hidden="true" />
      </SallaSocialShare>
    </div>
  );
}
