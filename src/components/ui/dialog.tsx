'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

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
      aria-describedby={description ? descriptionId : undefined}
      className="entry m-auto w-[calc(100%-2rem)] max-w-lg p-0"
    >
      {isOpen ? (
        <>
          <div className="entry-head">
            <h2
              id={titleId}
              className="text-paper font-body text-md font-medium tracking-normal"
            >
              {title}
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
          <div className="p-6">
            {description ? (
              <p id={descriptionId} className="mb-5">
                {description}
              </p>
            ) : null}
            {children}
          </div>
        </>
      ) : null}
    </dialog>
  );
}
