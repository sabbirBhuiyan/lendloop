'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { cx } from './primitives';

const ACTIVE = ':scope > [aria-current="page"], :scope > [aria-pressed="true"]';

/**
 * Slides one tangerine marker to the current tab of a row. The marker is a
 * strip as large as the whole row, clipped to the current tab's box, so a
 * move only changes clip-path: no layout and no re-render. Until it has
 * measured (or without script) each tab paints its own background.
 *
 * Usage: put the ref on a `relative` row, render <PillMarker /> as its first
 * child, and give each tab `pill-tab` plus aria-current or aria-pressed.
 * `activeKey` is anything that changes when the current tab does. `part`
 * narrows the marker to one element inside the current tab (the phone tab
 * bar puts it behind the icon only).
 */
export function usePillMarker<T extends HTMLElement>(
  activeKey: unknown,
  part?: string,
) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;

    const place = () => {
      const tab = row.querySelector<HTMLElement>(ACTIVE);
      const active =
        (part ? tab?.querySelector<HTMLElement>(part) : null) ?? tab;
      if (!active) {
        delete row.dataset.pill;
        return;
      }
      // Offsets up to the row; layout boxes, so transforms don't skew them.
      let top = 0;
      let left = 0;
      for (
        let node: HTMLElement | null = active;
        node && node !== row;
        node = node.offsetParent as HTMLElement | null
      ) {
        top += node.offsetTop;
        left += node.offsetLeft;
      }
      const width = row.scrollWidth;
      const height = row.scrollHeight;
      const { style } = row;
      style.setProperty('--pill-track-w', `${width}px`);
      style.setProperty('--pill-track-h', `${height}px`);
      style.setProperty('--pill-t', `${top}px`);
      style.setProperty('--pill-l', `${left}px`);
      style.setProperty('--pill-r', `${width - left - active.offsetWidth}px`);
      style.setProperty('--pill-b', `${height - top - active.offsetHeight}px`);
      if (!row.dataset.pill) {
        // Appear in place first; slide only on later moves.
        row.dataset.pill = 'placed';
        requestAnimationFrame(() => {
          if (row.dataset.pill) row.dataset.pill = 'live';
        });
      }
    };

    place();
    // Tabs change size when fonts load, the window resizes or a tab is added.
    const observer = new ResizeObserver(place);
    observer.observe(row);
    for (const tab of row.children) observer.observe(tab);
    return () => observer.disconnect();
  }, [activeKey, part]);

  return ref;
}

export function PillMarker() {
  return <span aria-hidden className="pill-marker" />;
}

/** A tab for a row with a PillMarker; aria-pressed marks the current one. */
export function PillTab({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={cx(
        'pill-tab relative inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-pill)] px-3 text-sm font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)] active:translate-y-px',
        !isActive && 'text-muted hover:bg-paper-3 hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}
