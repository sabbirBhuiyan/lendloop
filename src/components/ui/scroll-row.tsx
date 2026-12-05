'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

const ACTIVE = '[aria-pressed="true"], [aria-current="page"]';
/** Room left beside the current tab, so it never sits under the fade. */
const EDGE = 40;

/**
 * Wraps a sideways-scrolling tab row. When it overflows, arrow buttons
 * appear at the ends for mouse users (touch and trackpads swipe), and the
 * current tab is scrolled into view whenever it changes.
 */
export function ScrollRow({
  rowRef,
  activeKey,
  children,
}: {
  rowRef: RefObject<HTMLElement | null>;
  activeKey: unknown;
  children: ReactNode;
}) {
  const [edges, setEdges] = useState({ start: false, end: false });
  // Until the person scrolls it themselves, the current tab is kept in view.
  const isRevealPending = useRef(true);

  const reveal = useCallback(
    (behavior: ScrollBehavior) => {
      const row = rowRef.current;
      const tab = row?.querySelector<HTMLElement>(ACTIVE);
      if (!row || !tab) return;
      const start = tab.offsetLeft - EDGE;
      const end = tab.offsetLeft + tab.offsetWidth + EDGE;
      if (start < row.scrollLeft) row.scrollTo({ left: start, behavior });
      else if (end > row.scrollLeft + row.clientWidth) {
        row.scrollTo({ left: end - row.clientWidth, behavior });
      }
    },
    [rowRef],
  );

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const update = () =>
      setEdges({
        start: row.scrollLeft > 1,
        end: row.scrollLeft + row.clientWidth < row.scrollWidth - 1,
      });
    const stopRevealing = () => {
      isRevealPending.current = false;
    };
    update();
    row.addEventListener('scroll', update, { passive: true });
    row.addEventListener('pointerdown', stopRevealing);
    row.addEventListener('wheel', stopRevealing, { passive: true });
    // Tabs grow after mount (counts arrive) without the row resizing, so
    // watch them too, and re-place the current tab once they settle.
    const observer = new ResizeObserver(() => {
      update();
      if (isRevealPending.current) reveal('auto');
    });
    observer.observe(row);
    for (const tab of row.children) observer.observe(tab);
    return () => {
      row.removeEventListener('scroll', update);
      row.removeEventListener('pointerdown', stopRevealing);
      row.removeEventListener('wheel', stopRevealing);
      observer.disconnect();
    };
  }, [rowRef, reveal, activeKey]);

  useEffect(() => {
    isRevealPending.current = true;
    const isReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    reveal(isReduced ? 'auto' : 'smooth');
  }, [reveal, activeKey]);

  const nudge = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    isRevealPending.current = false;
    row.scrollBy({
      left: direction * row.clientWidth * 0.7,
      behavior: 'smooth',
    });
  };

  return (
    <div className="relative min-w-0">
      {children}
      {/* Pointer-only helpers: keyboard focus already scrolls the row. */}
      {edges.start ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className="btn btn-sm scroll-nudge scroll-nudge-start"
          onClick={() => nudge(-1)}
        >
          <ChevronLeft className="size-4" />
        </button>
      ) : null}
      {edges.end ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className="btn btn-sm scroll-nudge scroll-nudge-end"
          onClick={() => nudge(1)}
        >
          <ChevronRight className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
