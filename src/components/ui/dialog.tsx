'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

type Shown = { title: string; description?: string; children: ReactNode };

/** The close fade (--dur-micro) plus a frame of slack. */
const EXIT_MS = 200;

/**
 * Modal on the native <dialog>: the browser provides the focus trap,
 * Escape to close, the inert background and the top layer. Styled as
 * the notebook card: an ink head over a white page.
 */
export function Dialog({
  isOpen,
  onClose,
  title,
  description,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Parents clear their data as they close the dialog. Hold what was on
  // screen while it fades out, then unmount it, so the next open starts
  // with a fresh form.
  const [held, setHeld] = useState<Shown | null>(null);
  if (
    isOpen &&
    (held?.title !== title ||
      held.description !== description ||
      held.children !== children)
  ) {
    setHeld({ title, description, children });
  }
  useEffect(() => {
    if (isOpen) return;
    const timer = setTimeout(() => setHeld(null), EXIT_MS);
    return () => clearTimeout(timer);
  }, [isOpen]);
  const shown: Shown | null = isOpen ? { title, description, children } : held;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      aria-describedby={shown?.description ? descriptionId : undefined}
      // Capped to the viewport: the head stays put and the body scrolls, so a
      // tall form (the calendar on a phone) never hides its buttons.
      className="entry modal m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col p-0 open:flex"
    >
      {shown ? (
        <>
          <div className="entry-head shrink-0">
            <h2
              id={titleId}
              className="text-paper font-body text-md font-medium tracking-normal"
            >
              {shown.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="text-paper relative -mr-2 grid size-9 place-items-center rounded-[var(--radius-pill)] after:absolute after:-inset-1 after:content-['']"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-6">
            {shown.description ? (
              <p id={descriptionId} className="mb-5">
                {shown.description}
              </p>
            ) : null}
            {shown.children}
          </div>
        </>
      ) : null}
    </dialog>
  );
}
