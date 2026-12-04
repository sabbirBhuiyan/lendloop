'use client';

import type { ToolCategory } from '@convex/lib/domain';
import dynamic from 'next/dynamic';
import Image, { getImageProps } from 'next/image';
import { useState } from 'react';
import { preload } from 'react-dom';

import { ToolIcon } from './category-icon';
import { cx } from './ui/primitives';

export type ToolPhoto = { url: string; width: number; height: number };

/** Image quality for photos shown large; small ones use Next's default 75. */
const LARGE_QUALITY = 85;
/** How big the gallery and the full-screen view show a photo. */
export const GALLERY_SIZES = '(width < 40rem) 100vw, 32rem';
export const FULL_SCREEN_SIZES = '100vw';

// Loaded the first time it's wanted, not with the page.
const PhotoLightbox = dynamic(
  () => import('./photo-gallery').then((module) => module.PhotoLightbox),
  { ssr: false },
);

/**
 * Start fetching a photo at the size it's about to be shown, the moment
 * someone reaches for it (hovers, focuses or touches what opens it), so it
 * is there when the view opens. The browser matches it to the <img> by its
 * srcset and sizes; asking twice costs nothing.
 */
export function preloadPhoto(photo: ToolPhoto | undefined, sizes: string) {
  if (!photo) return;
  const { props } = getImageProps({
    src: photo.url,
    alt: '',
    fill: true,
    sizes,
    quality: LARGE_QUALITY,
  });
  preload(props.src, {
    as: 'image',
    imageSrcSet: props.srcSet,
    imageSizes: props.sizes,
    fetchPriority: 'high',
  });
}

/** Warm the gallery code too (it's split out of the page). */
export const preloadGallery = () => void import('./photo-gallery');

/**
 * A listing photo, resized by Next's image optimiser to the size it's shown
 * at. It sits on a paper ground and fades in once loaded, so a slow
 * connection shows a calm placeholder rather than a half-drawn image.
 */
export function Photo({
  photo,
  alt,
  sizes,
  className,
  isLarge = false,
  isUrgent = false,
  onLoad,
}: {
  photo: ToolPhoto;
  alt: string;
  sizes: string;
  className?: string;
  /**
   * Shown big (a gallery slide): sharper, and loaded straight away rather
   * than when scrolled near, since the next slide waits off to the side.
   */
  isLarge?: boolean;
  /** The one photo being opened: ahead of everything else on the wire. */
  isUrgent?: boolean;
  onLoad?: () => void;
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <Image
      src={photo.url}
      alt={alt}
      fill
      sizes={sizes}
      quality={isLarge ? LARGE_QUALITY : undefined}
      loading={isLarge ? 'eager' : 'lazy'}
      fetchPriority={isUrgent ? 'high' : undefined}
      className={cx('photo-img', className)}
      data-loaded={isLoaded || undefined}
      onLoad={() => {
        setIsLoaded(true);
        onLoad?.();
      }}
    />
  );
}

/**
 * The listing's cover photo, or its tool glyph when it has none. With
 * `onOpen`, the cover is a button that opens the photos; `onIntent` fires
 * as someone reaches for it, to get things ready.
 */
export function ToolCover({
  name,
  category,
  photos,
  onOpen,
  onIntent,
}: {
  name: string;
  category: ToolCategory;
  photos: ToolPhoto[];
  onOpen?: () => void;
  onIntent?: () => void;
}) {
  const cover = photos[0];
  if (!cover) return <ToolIcon category={category} name={name} isPhotoSize />;
  const thumb = (
    <span className="tool-thumb">
      <Photo photo={cover} alt="" sizes="48px" />
      {photos.length > 1 ? (
        <span aria-hidden className="tool-thumb-count num">
          {photos.length}
        </span>
      ) : null}
    </span>
  );
  if (!onOpen) return thumb;
  return (
    <button
      type="button"
      className="tool-thumb-button"
      onClick={onOpen}
      onPointerEnter={onIntent}
      onPointerDown={onIntent}
      onFocus={onIntent}
      aria-label={
        photos.length === 1
          ? `See the photo of the ${name}`
          : `See the ${photos.length} photos of the ${name}`
      }
    >
      {thumb}
    </button>
  );
}

/**
 * A small row of a listing's photos, to recognise the thing at a glance.
 * Each opens full screen.
 */
export function PhotoStrip({
  photos,
  name,
}: {
  photos: ToolPhoto[];
  name: string;
}) {
  const [fullAt, setFullAt] = useState<number | null>(null);
  return (
    <>
      <ul aria-label={`Photos of the ${name}`} className="photo-strip">
        {photos.map((photo, index) => (
          <li key={photo.url} className="photo-strip-item">
            <button
              type="button"
              className="photo-open"
              aria-label={`View photo ${index + 1} of ${photos.length} full screen`}
              onClick={() => setFullAt(index)}
              onPointerEnter={() => {
                preloadGallery();
                preloadPhoto(photo, FULL_SCREEN_SIZES);
              }}
              onFocus={() => preloadGallery()}
            >
              <Photo photo={photo} alt="" sizes="88px" />
            </button>
          </li>
        ))}
      </ul>
      {fullAt === null ? null : (
        <PhotoLightbox
          photos={photos}
          name={name}
          start={fullAt}
          onClose={() => setFullAt(null)}
        />
      )}
    </>
  );
}
