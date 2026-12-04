'use client';

import { useAuth } from '@clerk/nextjs';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { LIMITS } from '@convex/lib/domain';
import { useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import { ImagePlus, RotateCcw, Star, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from 'react';

import { Photo } from '@/components/tool-photo';
import { preparePhoto, sendPhoto } from '@/lib/photo-upload';
import { appErrorOf, reportError } from '@/lib/report-error';
import { errorMessage } from '@/lib/use-perform';

/** A photo already on the listing, as the owner's own listings return it. */
export type SavedPhoto = {
  _id: Id<'toolPhotos'>;
  url: string;
  width: number;
  height: number;
};

type DraftPhoto = {
  key: string;
  /** The stored photo, or a local preview of a new one once it's prepared. */
  src: string | null;
  saved: SavedPhoto | null;
  photoId: Id<'toolPhotos'> | null;
  state: 'saved' | 'preparing' | 'uploading' | 'ready' | 'failed';
  error?: string;
  /** A failure another attempt could fix (the network, not the file). */
  canRetry?: boolean;
};

/** Files that could be photos. Some systems leave HEIC files untyped. */
const photoFiles = (files: Iterable<File>) =>
  Array.from(files).filter(
    (file) => file.type === '' || file.type.startsWith('image/'),
  );

/** Hand pasted photos to the draft; text pastes go through untouched. */
export function pastePhotos(event: ClipboardEvent, draft: PhotoDraft) {
  if (event.clipboardData.files.length === 0) return;
  event.preventDefault();
  draft.add(event.clipboardData.files);
}

export type PhotoDraft = ReturnType<typeof usePhotoDraft>;

/**
 * The photos being edited in the listing form. A new photo uploads as soon
 * as it's picked (prepared in the browser, then sent), so saving the form
 * doesn't wait for it. Uploads not saved to the listing are thrown away
 * when they're removed or the form closes; the server sweeps any that slip
 * through (a closed tab).
 */
export function usePhotoDraft(initial: SavedPhoto[]) {
  const { getToken, sessionClaims } = useAuth();
  const discard = useMutation(api.photos.discard);
  const [photos, setPhotos] = useState<DraftPhoto[]>(() =>
    initial.map((photo) => ({
      key: photo._id,
      src: photo.url,
      saved: photo,
      photoId: photo._id,
      state: 'saved',
    })),
  );
  /** Progress, for screen readers only: sighted users see the tiles. */
  const [status, setStatus] = useState('');
  /** Something the user needs to know (photos left out), shown and read. */
  const [notice, setNotice] = useState('');
  const files = useRef(new Map<string, File>());
  const isOpen = useRef(true);
  const isSaved = useRef(false);
  const removed = useRef(new Set<string>());
  const unsaved = useRef(new Set<Id<'toolPhotos'>>());
  const previews = useRef(new Set<string>());

  const throwAway = (photoId: Id<'toolPhotos'>) => {
    unsaved.current.delete(photoId);
    discard({ photoId }).catch(() => {
      // Best effort: the server sweeps unsaved uploads within the hour.
    });
  };

  useEffect(() => {
    isOpen.current = true;
    const pending = unsaved.current;
    const urls = previews.current;
    return () => {
      isOpen.current = false;
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
      if (!isSaved.current) {
        for (const photoId of pending) {
          discard({ photoId }).catch(() => {});
        }
      }
    };
  }, [discard]);

  const update = (key: string, patch: Partial<DraftPhoto>) =>
    setPhotos((current) =>
      current.map((photo) =>
        photo.key === key ? { ...photo, ...patch } : photo,
      ),
    );

  const upload = async (key: string, file: File) => {
    try {
      const prepared = await preparePhoto(file);
      const src = URL.createObjectURL(prepared);
      previews.current.add(src);
      update(key, { src, state: 'uploading' });
      // The same token the Convex client sends, got the same way: Clerk's
      // Convex integration issues it as the session token itself, older
      // setups through a "convex" JWT template.
      const token = await (sessionClaims?.aud === 'convex'
        ? getToken()
        : getToken({ template: 'convex' }));
      if (!token) {
        throw new ConvexError({
          code: 'UNAUTHENTICATED',
          message: 'Please sign in again.',
        });
      }
      const photoId = await sendPhoto(prepared, token);
      // Removed while it was uploading, or the form closed: not wanted.
      if (!isOpen.current || removed.current.has(key)) {
        discard({ photoId }).catch(() => {});
        return;
      }
      unsaved.current.add(photoId);
      files.current.delete(key);
      update(key, { photoId, state: 'ready' });
      setStatus('Photo added.');
    } catch (error: unknown) {
      const known = appErrorOf(error);
      if (!known) reportError(error, 'photo.upload');
      update(key, {
        state: 'failed',
        error: errorMessage(error),
        canRetry: !known || known.code === 'RATE_LIMITED',
      });
      setStatus(`A photo didn’t upload: ${errorMessage(error)}`);
    }
  };

  const add = (incoming: Iterable<File>) => {
    const dropped = Array.from(incoming);
    const picked = photoFiles(dropped);
    const room = Math.max(0, LIMITS.maxPhotosPerTool - photos.length);
    const accepted = picked.slice(0, room);
    const left = picked.length - accepted.length;
    if (picked.length === 0) {
      if (dropped.length > 0) setNotice('Only photos can be added here.');
      return;
    }
    if (accepted.length === 0) {
      setNotice(
        `A listing can have ${LIMITS.maxPhotosPerTool} photos. Remove one to add another.`,
      );
      return;
    }
    setNotice(
      left > 0
        ? `Only ${LIMITS.maxPhotosPerTool} photos fit, so ${left} ${left === 1 ? 'was' : 'were'} left out.`
        : '',
    );
    const added = accepted.map((file) => ({
      file,
      photo: {
        key: crypto.randomUUID(),
        src: null,
        saved: null,
        photoId: null,
        state: 'preparing',
      } satisfies DraftPhoto,
    }));
    setPhotos((current) => [...current, ...added.map(({ photo }) => photo)]);
    for (const { file, photo } of added) {
      files.current.set(photo.key, file);
      void upload(photo.key, file);
    }
    setStatus(
      accepted.length === 1
        ? 'Uploading a photo.'
        : `Uploading ${accepted.length} photos.`,
    );
  };

  const retry = (key: string) => {
    const file = files.current.get(key);
    if (!file) return;
    update(key, { state: 'preparing', error: undefined, canRetry: undefined });
    setStatus('Trying again.');
    void upload(key, file);
  };

  const remove = (key: string) => {
    const photo = photos.find((candidate) => candidate.key === key);
    removed.current.add(key);
    files.current.delete(key);
    setNotice('');
    setPhotos((current) =>
      current.filter((candidate) => candidate.key !== key),
    );
    // A saved photo goes when the listing is saved without it.
    if (photo?.state === 'ready' && photo.photoId) throwAway(photo.photoId);
    setStatus('Photo removed.');
  };

  const makeCover = (key: string) => {
    setPhotos((current) => {
      const photo = current.find((candidate) => candidate.key === key);
      return photo
        ? [photo, ...current.filter((candidate) => candidate !== photo)]
        : current;
    });
    setStatus('Cover changed.');
  };

  return {
    photos,
    status,
    notice,
    add,
    retry,
    remove,
    makeCover,
    isUploading: photos.some(
      (photo) => photo.state === 'preparing' || photo.state === 'uploading',
    ),
    hasFailed: photos.some((photo) => photo.state === 'failed'),
    photoIds: photos.flatMap((photo) =>
      photo.photoId && (photo.state === 'saved' || photo.state === 'ready')
        ? [photo.photoId]
        : [],
    ),
    /** Call once the listing is saved: its uploads are no longer throwaway. */
    markSaved: () => {
      isSaved.current = true;
    },
  };
}

export function PhotoPicker({ draft }: { draft: PhotoDraft }) {
  const hintId = useId();
  const noticeId = useId();
  const [isDragging, setIsDragging] = useState(false);
  // dragenter and dragleave fire for every child crossed: count them, so
  // the highlight doesn't flicker on the way across the tiles.
  const dragDepth = useRef(0);
  const isFull = draft.photos.length >= LIMITS.maxPhotosPerTool;
  const failure = draft.photos.find((photo) => photo.state === 'failed')?.error;

  const carriesFiles = (event: DragEvent) =>
    event.dataTransfer.types.includes('Files');

  return (
    <fieldset
      aria-describedby={`${hintId} ${noticeId}`}
      onDragEnter={(event) => {
        if (!carriesFiles(event)) return;
        dragDepth.current += 1;
        setIsDragging(true);
      }}
      onDragOver={(event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = isFull ? 'none' : 'copy';
      }}
      onDragLeave={(event) => {
        if (!carriesFiles(event)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDragging(false);
      }}
      onDrop={(event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        dragDepth.current = 0;
        setIsDragging(false);
        draft.add(event.dataTransfer.files);
      }}
    >
      <legend className="field-legend">
        Photos <span className="text-muted font-normal">(optional)</span>
      </legend>
      <ul className="photo-grid">
        {draft.photos.map((photo, index) => {
          const label = `Photo ${index + 1}`;
          const isBusy =
            photo.state === 'preparing' || photo.state === 'uploading';
          return (
            <li key={photo.key} className="photo-tile" data-state={photo.state}>
              {photo.saved ? (
                <Photo
                  photo={photo.saved}
                  alt={label}
                  sizes="(width < 40rem) 30vw, 10rem"
                />
              ) : photo.src ? (
                // A local preview (blob: URL) of a photo still on this device;
                // the image optimiser can't fetch those.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo.src}
                  alt={label}
                  className="photo-img"
                  data-loaded
                />
              ) : null}
              {index === 0 && photo.state !== 'failed' ? (
                <span className="photo-cover-tag">Cover</span>
              ) : null}
              {isBusy ? (
                <span className="photo-tile-busy">
                  <span
                    aria-hidden
                    className="size-5 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
                  />
                  <span className="visually-hidden">
                    Uploading {label.toLowerCase()}
                  </span>
                </span>
              ) : null}
              {photo.state === 'failed' ? (
                <span className="photo-tile-error">Didn’t upload</span>
              ) : null}
              <div className="photo-tile-actions">
                {photo.state === 'failed' && photo.canRetry ? (
                  <button
                    type="button"
                    className="photo-tile-button"
                    aria-label={`Try ${label.toLowerCase()} again`}
                    onClick={() => draft.retry(photo.key)}
                  >
                    <RotateCcw className="size-4" aria-hidden />
                  </button>
                ) : null}
                {index > 0 && !isBusy && photo.state !== 'failed' ? (
                  <button
                    type="button"
                    className="photo-tile-button"
                    aria-label={`Make ${label.toLowerCase()} the cover`}
                    onClick={() => draft.makeCover(photo.key)}
                  >
                    <Star className="size-4" aria-hidden />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="photo-tile-button"
                  aria-label={`Remove ${label.toLowerCase()}`}
                  onClick={() => draft.remove(photo.key)}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          );
        })}
        {isFull ? null : (
          <li>
            <label
              className="photo-add"
              data-dragging={isDragging || undefined}
            >
              <input
                type="file"
                accept="image/*"
                multiple
                className="visually-hidden"
                aria-describedby={hintId}
                onChange={(event) => {
                  if (event.target.files) draft.add(event.target.files);
                  // Picking the same file again should still add it.
                  event.target.value = '';
                }}
              />
              <ImagePlus className="size-5" aria-hidden />
              <span>
                {draft.photos.length === 0 ? 'Add photos' : 'Add another'}
              </span>
              <span className="photo-add-more">or drop them here</span>
            </label>
          </li>
        )}
      </ul>
      {failure ? <p className="field-error">{failure}</p> : null}
      <p id={noticeId} aria-live="polite" className="photo-notice">
        {draft.notice}
      </p>
      <p id={hintId} className="field-hint">
        Up to {LIMITS.maxPhotosPerTool}; the first is the cover. Photograph the
        tool, not your home: keep house numbers and faces out of shot. Location
        data is removed.
      </p>
      <p aria-live="polite" className="visually-hidden">
        {draft.status}
      </p>
    </fieldset>
  );
}
