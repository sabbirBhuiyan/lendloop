'use client';

import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  FULL_SCREEN_SIZES,
  GALLERY_SIZES,
  Photo,
  preloadPhoto,
  type ToolPhoto,
} from './tool-photo';
import { Button } from './ui/primitives';

/*
 * The big views of a listing's photos: the gallery in the photo viewer and
 * the full-screen view. Split from tool-photo.tsx so a page loads this only
 * when someone opens a listing's photos.
 */

/**
 * A listing's photos, one at a time: swipe on a phone, arrows or the
 * keyboard elsewhere. Each is shown whole, letterboxed on paper; tapping
 * one opens it full screen.
 */
export function PhotoGallery({
  photos,
  name,
}: {
  photos: ToolPhoto[];
  name: string;
}) {
  const count = photos.length;
  const { trackRef, index, go, shouldLoad, prime } = useSlides(count);
  const [fullAt, setFullAt] = useState<number | null>(null);

  return (
    <section
      aria-label={`Photos of the ${name}`}
      aria-roledescription="carousel"
      className="photo-gallery"
    >
      <div ref={trackRef} className="photo-gallery-track">
        {photos.map((photo, slide) => (
          <figure key={photo.url} className="photo-gallery-slide">
            <button
              type="button"
              className="photo-open"
              aria-label={`${name}, photo ${slide + 1} of ${count}. View full screen`}
              onClick={() => setFullAt(slide)}
              // On a wide screen the full-screen copy is bigger: fetch it
              // as the pointer arrives. (On a phone it's the same file.)
              onPointerEnter={() => preloadPhoto(photo, FULL_SCREEN_SIZES)}
            >
              {shouldLoad(slide) ? (
                <Photo
                  photo={photo}
                  alt=""
                  sizes={GALLERY_SIZES}
                  className="object-contain"
                  isLarge
                  isUrgent={slide === 0}
                  onLoad={slide === 0 ? prime : undefined}
                />
              ) : null}
              <span aria-hidden className="photo-open-hint">
                <Maximize2 className="size-4" />
              </span>
            </button>
          </figure>
        ))}
      </div>
      {count > 1 ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <Button
            variant="quiet"
            aria-label="Previous photo"
            disabled={index === 0}
            onClick={() => go(index - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <p aria-live="polite" className="num text-sm">
            {index + 1} of {count}
          </p>
          <Button
            variant="quiet"
            aria-label="Next photo"
            disabled={index === count - 1}
            onClick={() => go(index + 1)}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      ) : null}
      {fullAt === null ? null : (
        <PhotoLightbox
          photos={photos}
          name={name}
          start={fullAt}
          // Back in the gallery on the photo last seen full screen, with
          // focus on it (the browser would return it to the one tapped).
          onClose={(last) => {
            setFullAt(null);
            go(last, { isInstant: true });
            trackRef.current?.children[last]
              ?.querySelector<HTMLElement>('button')
              ?.focus({ preventScroll: true });
          }}
        />
      )}
    </section>
  );
}

/**
 * The photos full screen, on dark: swipe between them on a phone, arrows
 * or the keyboard elsewhere; Escape or the close button to leave. Mounted
 * only while open. A modal <dialog>, so it sits above the dialog it was
 * opened from, traps focus, and gives focus back on close.
 */
export function PhotoLightbox({
  photos,
  name,
  start,
  onClose,
}: {
  photos: ToolPhoto[];
  name: string;
  start: number;
  onClose: (last: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const count = photos.length;
  const { trackRef, index, go, shouldLoad, prime } = useSlides(count, start);
  const last = useRef(start);
  useEffect(() => {
    last.current = index;
  }, [index]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Open on the photo that was tapped, without travelling there.
    trackRef.current?.scrollTo({
      left: start * trackRef.current.clientWidth,
    });
    // No cleanup: unmounting removes the dialog, which takes it out of the
    // top layer. Closing it here would fire a close event (and, with
    // effects run twice in development, shut it as it opens).
  }, [start, trackRef]);

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={`Photos of the ${name}`}
      onClose={(event) => {
        // Ours alone: the dialog it opened over mustn't close with it.
        event.stopPropagation();
        onClose(last.current);
      }}
      // A click on the photo would move focus off the controls (and out of
      // reach of the arrow keys); keep it where it is.
      onMouseDown={(event) => {
        if (!(event.target as Element).closest('button')) {
          event.preventDefault();
        }
      }}
    >
      {/* The bar first: the dialog gives focus to its close button. */}
      <div className="lightbox-bar">
        <p aria-live="polite" className="num">
          {count > 1 ? `${index + 1} of ${count}` : ''}
        </p>
        <button
          type="button"
          className="lightbox-button"
          aria-label="Close full screen"
          onClick={() => ref.current?.close()}
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div ref={trackRef} className="lightbox-track">
        {photos.map((photo, slide) => (
          <figure key={photo.url} className="lightbox-slide">
            {shouldLoad(slide) ? (
              <Photo
                photo={photo}
                alt={`${name}, photo ${slide + 1} of ${count}`}
                sizes={FULL_SCREEN_SIZES}
                className="object-contain"
                isLarge
                isUrgent={slide === start}
                onLoad={slide === start ? prime : undefined}
              />
            ) : null}
          </figure>
        ))}
      </div>
      {count > 1 ? (
        <>
          <button
            type="button"
            className="lightbox-button lightbox-prev"
            aria-label="Previous photo"
            disabled={index === 0}
            onClick={() => go(index - 1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className="lightbox-button lightbox-next"
            aria-label="Next photo"
            disabled={index === count - 1}
            onClick={() => go(index + 1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </>
      ) : null}
    </dialog>
  );
}

/**
 * A horizontal track of slides that snap: which one is showing, and a way
 * to show another. The arrow keys page through it when focus is in the
 * same dialog as the track (so with the full-screen view open over the
 * gallery, only the one on top moves).
 *
 * Photos load in turn: the one opened first, alone, so it arrives as fast
 * as the connection allows; the rest once it's in, ready before anyone
 * swipes (or straight away, for one swiped to sooner).
 */
function useSlides(count: number, start = 0) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);
  const [isPrimed, setIsPrimed] = useState(false);
  const shouldLoad = (slide: number) =>
    isPrimed || slide === start || slide === index;
  const prime = () => setIsPrimed(true);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setIndex(slideOf(track)));
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (count < 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const track = trackRef.current;
      const step =
        event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!track || step === 0 || event.defaultPrevented) return;
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('dialog') !== track.closest('dialog')) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      const next = showSlide(track, slideOf(track) + step, count);
      // Focus was on a slide: follow to the one now showing, so Enter
      // opens the photo in view.
      if (track.contains(event.target)) {
        track.children[next]
          ?.querySelector<HTMLElement>('button')
          ?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [count]);

  const go = (next: number, options?: { isInstant?: boolean }) => {
    if (trackRef.current) {
      showSlide(trackRef.current, next, count, options?.isInstant);
    }
  };

  return { trackRef, index, go, shouldLoad, prime };
}

const slideOf = (track: HTMLElement) =>
  Math.round(track.scrollLeft / Math.max(1, track.clientWidth));

/** Scroll to a slide (clamped to the ends) and say which one it is. */
function showSlide(
  track: HTMLElement,
  slide: number,
  count: number,
  isInstant = false,
): number {
  const target = Math.min(count - 1, Math.max(0, slide));
  const isReduced = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  track.scrollTo({
    left: target * track.clientWidth,
    behavior: isInstant || isReduced ? 'instant' : 'smooth',
  });
  return target;
}

const isTyping = (target: Element) =>
  target.closest('input, textarea, select, [contenteditable="true"]') !== null;
