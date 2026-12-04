import type { Doc, Id } from '../_generated/dataModel';
import { env, type MutationCtx, type QueryCtx } from '../_generated/server';
import { LIMITS } from './domain';
import { appError } from './errors';

/** A listing's photos, cover first. */
export async function photosOfTool(
  ctx: QueryCtx,
  toolId: Id<'tools'>,
): Promise<Doc<'toolPhotos'>[]> {
  const photos = await ctx.db
    .query('toolPhotos')
    .withIndex('by_tool', (q) => q.eq('toolId', toolId))
    .take(LIMITS.maxPhotosPerTool);
  return photos.sort((a, b) => a.position - b.position);
}

/**
 * What a client needs to show a listing's photos. The URL (served by
 * photos.serve) is unguessable but not secret: whoever has it can open the
 * photo. So it only goes to signed-in users, never to the public page.
 */
export async function photoViews(ctx: QueryCtx, toolId: Id<'tools'>) {
  return (await photosOfTool(ctx, toolId)).map((photo) => ({
    _id: photo._id,
    ...photoView(photo),
  }));
}

/** Just the cover, for places that show the tool small (a loan's row). */
export async function coverView(ctx: QueryCtx, toolId: Id<'tools'>) {
  const [cover] = await photosOfTool(ctx, toolId);
  return cover ? photoView(cover) : null;
}

function photoView(photo: Doc<'toolPhotos'>) {
  return {
    url: `${env.CONVEX_SITE_URL}/photos/${photo.key}`,
    width: photo.width,
    height: photo.height,
  };
}

/**
 * Make `photoIds` the listing's photos, in that order. Each must be the
 * caller's own upload, either unsaved or already on this listing; an id from
 * someone else's upload or listing is refused exactly like a missing one, so
 * ids can't be probed. Photos the listing no longer uses are deleted.
 */
export async function setToolPhotos(
  ctx: MutationCtx,
  ownerId: Id<'users'>,
  toolId: Id<'tools'>,
  photoIds: Id<'toolPhotos'>[],
): Promise<void> {
  if (photoIds.length > LIMITS.maxPhotosPerTool) {
    throw appError(
      'VALIDATION',
      `A listing can have at most ${LIMITS.maxPhotosPerTool} photos.`,
    );
  }
  if (new Set(photoIds).size !== photoIds.length) {
    throw appError('VALIDATION', 'The same photo was added twice.');
  }
  const chosen: Doc<'toolPhotos'>[] = [];
  for (const photoId of photoIds) {
    const photo = await ctx.db.get('toolPhotos', photoId);
    if (
      !photo ||
      photo.ownerId !== ownerId ||
      (photo.toolId !== undefined && photo.toolId !== toolId)
    ) {
      throw appError(
        'NOT_FOUND',
        'A photo couldn’t be found. Remove it and add it again.',
      );
    }
    chosen.push(photo);
  }
  for (const photo of await photosOfTool(ctx, toolId)) {
    if (!photoIds.includes(photo._id)) await deletePhoto(ctx, photo);
  }
  await Promise.all(
    chosen.map((photo, position) =>
      ctx.db.patch('toolPhotos', photo._id, { toolId, position }),
    ),
  );
}

/** A listing that's gone takes its photos with it: file and row. */
export async function deleteToolPhotos(
  ctx: MutationCtx,
  toolId: Id<'tools'>,
): Promise<void> {
  for (const photo of await photosOfTool(ctx, toolId)) {
    await deletePhoto(ctx, photo);
  }
}

export async function deletePhoto(
  ctx: MutationCtx,
  photo: Doc<'toolPhotos'>,
): Promise<void> {
  await ctx.storage.delete(photo.storageId);
  await ctx.db.delete('toolPhotos', photo._id);
}
