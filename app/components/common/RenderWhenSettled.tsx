import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Nothing above has moved for this long: it has its final height. */
const QUIET_MS = 400;
/** Never hold the section back longer than this. */
const MAX_WAIT_MS = 4000;
const CHECK_MS = 100;

/** Parts that are still loading, or are themselves waiting to be shown. */
const LOADING_SELECTOR = [
  '[data-settling]',
  '.s-bought-together-skeleton',
  'salla-comments:not(.hydrated)',
  'salla-reviews-summary:not(.hydrated)',
].join(',');

/**
 * Mounts its children once the page above them has stopped changing height.
 *
 * Widgets such as the reviews draw a placeholder, disappear when they have nothing
 * to show, or come back taller. A section already on screen below them is pulled
 * up and pushed down each time (layout shift); one that appears afterwards is not.
 * Only for sections that are empty in the server's HTML anyway.
 */
export function RenderWhenSettled({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const marker = ref.current;
    const parent = marker?.parentElement;
    if (!marker || !parent) return;

    const startedAt = performance.now();
    let quietSince = startedAt;
    let lastOffset: number | null = null;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const offset = marker.getBoundingClientRect().top - parent.getBoundingClientRect().top;
      const loading = Array.from(parent.querySelectorAll(LOADING_SELECTOR)).some(
        (el) => el.compareDocumentPosition(marker) & Node.DOCUMENT_POSITION_FOLLOWING
      );
      if (loading || offset !== lastOffset) {
        lastOffset = offset;
        quietSince = now;
      }
      if (now - quietSince >= QUIET_MS || now - startedAt >= MAX_WAIT_MS) {
        window.clearInterval(timer);
        setSettled(true);
      }
    }, CHECK_MS);

    return () => window.clearInterval(timer);
  }, []);

  return settled ? <>{children}</> : <div ref={ref} data-settling="" aria-hidden="true" />;
}
