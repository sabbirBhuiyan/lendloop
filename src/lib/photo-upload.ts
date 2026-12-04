import type { Id } from '@convex/_generated/dataModel';
import { LIMITS } from '@convex/lib/domain';
import { isAppErrorData } from '@convex/lib/errors';
import { ConvexError } from 'convex/values';

import { publicEnv } from './env';

/**
 * Long edge after resizing: the most the server accepts. Sharp full screen
 * on a laptop or a phone, at a fraction of a camera original's size.
 */
const LONG_EDGE = LIMITS.photoMaxSide;
/** Tried in turn until the photo fits the upload cap (the first nearly always does). */
const QUALITIES = [0.86, 0.78, 0.7];
/** Refuse before decoding: a file this big is not a phone photo. */
const MAX_INPUT_BYTES = 40_000_000;

/** A refusal worded for the user; shown as-is and not reported as a bug. */
const problem = (message: string) =>
  new ConvexError({ code: 'VALIDATION', message });

/**
 * Shrink a picked photo to at most 1600 px and re-encode it (WebP, or JPEG
 * where the browser can't write WebP). Re-encoding drops the camera's
 * metadata, GPS included, before anything leaves the device, and applies
 * the EXIF rotation so the photo is upright. The server strips metadata
 * again regardless: this is for speed and privacy, not trust.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  if (file.size > MAX_INPUT_BYTES) {
    throw problem('That file is too big for a photo.');
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // iPhone photos, when they arrive as files rather than through the
    // phone's own picker (which converts them), are HEIC: most desktop
    // browsers can't open them.
    const isHeic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
    throw problem(
      isHeic
        ? 'This browser can’t open iPhone HEIC photos. Add it from the phone, or save it as a JPEG first.'
        : 'This file can’t be read as a photo here. Try a JPEG, PNG or WebP.',
    );
  }
  try {
    const { width, height } = bitmap;
    if (Math.min(width, height) < LIMITS.photoMinSide) {
      throw problem(
        `Use a photo at least ${LIMITS.photoMinSide} pixels on each side.`,
      );
    }
    const scale = Math.min(1, LONG_EDGE / Math.max(width, height));
    const canvas = drawScaled(
      bitmap,
      Math.round(width * scale),
      Math.round(height * scale),
    );
    // WebP where the browser can write it (Safari quietly hands back a PNG
    // instead), JPEG otherwise.
    const probe = await encode(canvas, 'image/webp', QUALITIES[0]!);
    const type = probe.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    let photo = type === 'image/webp' ? probe : null;
    for (const quality of QUALITIES) {
      photo ??= await encode(canvas, type, quality);
      if (photo.size <= LIMITS.photoMaxBytes) return photo;
      photo = null;
    }
    throw problem('That photo is too detailed to upload. Try another.');
  } finally {
    bitmap.close();
  }
}

type Canvas = OffscreenCanvas | HTMLCanvasElement;

function drawScaled(
  bitmap: ImageBitmap,
  width: number,
  height: number,
): Canvas {
  const canvas: Canvas =
    typeof OffscreenCanvas === 'undefined'
      ? Object.assign(document.createElement('canvas'), { width, height })
      : new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d') as
    OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!context) throw problem('This browser can’t prepare photos.');
  // Transparent areas become white rather than black once saved as JPEG.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

async function encode(
  canvas: Canvas,
  type: string,
  quality: number,
): Promise<Blob> {
  if ('convertToBlob' in canvas)
    return await canvas.convertToBlob({ type, quality });
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(problem('The photo couldn’t be prepared.')),
      type,
      quality,
    ),
  );
}

/**
 * Post a prepared photo to the Convex HTTP action, signed in with the same
 * token the Convex client uses. Resolves to the unsaved photo's id, which
 * the listing form sends with the rest of the listing.
 */
export async function sendPhoto(
  photo: Blob,
  token: string,
  signal?: AbortSignal,
): Promise<Id<'toolPhotos'>> {
  const response = await fetch(`${publicEnv.convexSiteUrl}/photos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': photo.type },
    body: photo,
    signal,
  });
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body && typeof body === 'object' && 'photoId' in body) {
    return body.photoId as Id<'toolPhotos'>;
  }
  const error =
    body && typeof body === 'object' && 'error' in body ? body.error : null;
  // Expected refusals carry an app error code and a message for the user;
  // anything else is unexpected and surfaces as a generic failure.
  if (isAppErrorData(error) && (error.code as string) !== 'INTERNAL') {
    throw new ConvexError(error);
  }
  throw new Error(`Photo upload failed with status ${response.status}`);
}
