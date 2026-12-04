'use client';

import { X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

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
  const closeRef = useRef<HTMLButtonElement>(null);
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
    if (isOpen && !dialog.open) {
      dialog.showModal();
      // React's autoFocus fires while the dialog is still closed, so the
      // field to start in is marked data-autofocus; else the dialog itself.
      const start = dialog.querySelector<HTMLElement>('[data-autofocus]');
      if (start) start.focus();
      else if (document.activeElement === closeRef.current) dialog.focus();
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);
  useKeyboardInset(ref, isOpen);

  // A click on the backdrop closes it, unless a form inside has been used.
  const isPressOutside = useRef(false);
  const isTouched = useRef(false);
  useEffect(() => {
    if (isOpen) isTouched.current = false;
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      // React passes a nested dialog's close event up to this one (the
      // full-screen photos open over a dialog): only our own counts.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onPointerDown={(event) => {
        isPressOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const isOutside =
          isPressOutside.current && event.target === event.currentTarget;
        isPressOutside.current = false;
        if (isOutside && !isTouched.current) onClose();
      }}
      onInputCapture={() => {
        isTouched.current = true;
      }}
      onClickCapture={(event) => {
        if ((event.target as Element).closest('form')) isTouched.current = true;
      }}
      aria-labelledby={titleId}
      aria-describedby={shown?.description ? descriptionId : undefined}
      // Capped to the viewport: the head stays put and the body scrolls, so a
      // tall form (the calendar on a phone) never hides its buttons. On a
      // phone it is a sheet from the bottom edge, its actions (the
      // .dialog-actions row) pinned under the thumb, and it rides up above
      // the on-screen keyboard (--keyboard-inset).
      className="entry modal m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col p-0 open:flex max-sm:mb-[var(--keyboard-inset,0px)] max-sm:max-h-[calc(100dvh-1.5rem-var(--keyboard-inset,0px))] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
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
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="text-paper relative -mr-2 grid size-9 place-items-center rounded-[var(--radius-pill)] after:absolute after:-inset-1 after:content-['']"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {/* Scroll padding: a field scrolled into view clears the pinned
              actions row on a phone. */}
          <div className="min-h-0 overflow-y-auto overscroll-contain p-6 max-sm:scroll-pb-24 max-sm:has-[.dialog-actions]:pb-0">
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

/**
 * iOS Safari keeps the page at full height when the keyboard opens and
 * draws the keyboard over its bottom, so a bottom sheet would hide its own
 * buttons and the field being typed in. While the dialog is open this
 * measures what the keyboard covers (the layout viewport below the visual
 * one) into --keyboard-inset, which lifts and shortens the sheet, and keeps
 * the focused field in view. Android resizes the page instead (see the
 * viewport's interactiveWidget), so there the inset stays 0.
 */
function useKeyboardInset(
  ref: RefObject<HTMLDialogElement | null>,
  isOpen: boolean,
) {
  useEffect(() => {
    const dialog = ref.current;
    const viewport = window.visualViewport;
    if (!isOpen || !dialog || !viewport) return;

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // Pinch zoom also shrinks the visual viewport; that's not a keyboard.
        const covered =
          viewport.scale > 1.01
            ? 0
            : window.innerHeight - viewport.height - viewport.offsetTop;
        const inset = Math.max(0, Math.round(covered));
        dialog.style.setProperty('--keyboard-inset', `${inset}px`);
        const field = document.activeElement;
        if (
          inset > 0 &&
          field instanceof HTMLElement &&
          dialog.contains(field)
        ) {
          field.scrollIntoView({ block: 'nearest' });
        }
      });
    };

    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      dialog.style.removeProperty('--keyboard-inset');
    };
  }, [ref, isOpen]);
}
