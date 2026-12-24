import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { useLocation } from '@salla.sa/twilight-theme-engine/providers';

/** Blurs the focused element when it is inside `root`, so `:focus-within` lets go. */
function blurInside(root: Element | null) {
  const active = document.activeElement;
  if (root && active instanceof HTMLElement && root.contains(active)) active.blur();
}

/**
 * Closes a hover menu's panels once one of its links is followed.
 *
 * The header menu's panels open on `:hover` and `:focus-within`, so after a
 * click the new page opened with the panel still showing: the pointer was
 * still over it and the link kept focus, and only a click elsewhere closed it.
 * On a click that follows one of its links in this tab (even to the current
 * page; not a new-tab click) and on every route change, the menu is
 * `dismissed`, which hides every panel (`.is-dismissed` in header.scss), and
 * the link is blurred. They open again when the pointer
 * moves onto a top-level item (`.s-menu-root-level`) from outside it, or when
 * focus moves into the menu (keyboard). Not on the pointer leaving the menu:
 * hiding the panel under the pointer is itself a leave, and would reopen it.
 *
 * Escape dismisses the menu too, so a panel opened by hover or focus can be
 * closed without moving away from it (WCAG 1.4.13). Focus inside a panel goes
 * back to its top-level item's link first, so it isn't left on a hidden link.
 * The next key or focus move opens the panels again.
 *
 * `ref` is the menu's root element: spread `menuProps` on it, and add
 * `is-dismissed` to the menu's class while `dismissed`.
 */
export function useDismissOnNavigate(ref: RefObject<HTMLElement | null>) {
  const { pathname, searchStr } = useLocation();
  const route = `${pathname}${searchStr ?? ''}`;
  const [dismissed, setDismissed] = useState(false);
  const lastRoute = useRef(route);

  useEffect(() => {
    if (lastRoute.current === route) return;
    lastRoute.current = route;
    setDismissed(true);
    blurInside(ref.current);
  }, [route, ref]);

  const reopen = () => setDismissed(false);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') {
      reopen();
      return;
    }
    const target = event.target as Element;
    if (target.closest('.s-menu-sub-menu')) {
      target
        .closest('.s-menu-root-level')
        ?.querySelector<HTMLElement>(':scope > a')
        ?.focus();
    }
    setDismissed(true);
  };

  const onPointerOver = (event: PointerEvent) => {
    if (!dismissed) return;
    const target = event.target as Element;
    if (target.closest('.s-menu-sub-menu')) return;
    const item = target.closest('.s-menu-root-level');
    // Moving between the parts of one item (its link, its label) isn't arriving at it.
    const from = event.relatedTarget as Node | null;
    if (!item || (from && item.contains(from))) return;
    reopen();
  };

  return {
    dismissed,
    menuProps: {
      onClickCapture: (event: MouseEvent) => {
        // Only a click that opens the link here: not one that opens it in a
        // new tab or window (a modifier key, `target="_blank"`), where this
        // page stays and so should its panel.
        const newTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (newTab || event.button !== 0) return;
        // A real link; not the "More" item, which only opens its panel.
        const link = (event.target as Element).closest('a[href]');
        if (!link || link.getAttribute('role') === 'button') return;
        if (link.getAttribute('target') === '_blank') return;
        setDismissed(true);
        blurInside(ref.current);
      },
      onPointerOver,
      onFocus: reopen,
      onKeyDown,
    },
  };
}
