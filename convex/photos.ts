import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import {
  env,
  httpAction,
  internalMutation,
  internalQuery,
  type ActionCtx,
  type MutationCtx,
} from './_generated/server';
import type { Id } from './_generated/dataModel';
import { requireViewer, userMutation } from './lib/auth';
import { LIMITS } from './lib/domain';
import { appError, isAppErrorData, type AppErrorCode } from './lib/errors';
import { cleanImage, sniffImageType, type ImageType } from './lib/imageFile';
import { errorFields, log, type LogFields } from './lib/log';
import { deletePhoto } from './lib/photos';
import { enforceRateLimit } from './lib/rateLimits';

/**
 * Photo uploads. The browser shrinks and re-encodes each photo, then posts
 * it here with the user's Convex token. Nothing is stored until it has
 * passed every check: signed in, under the rate limit and the pending cap,
 * small enough, really a JPEG or WebP (by its bytes, not its label), a sane
 * size in pixels, and stripped of metadata (lib/imageFile.ts). Only the
 * cleaned copy is stored. The upload becomes part of a listing when the
 * listing is saved (tools.create / tools.update).
 *
 * This is an HTTP action rather than Convex's upload URL, which stores
 * whatever is sent before any code can look at it.
 *
 * Photos are served the same way (GET /photos/<key>) rather than from
 * Convex's file URLs, which tell caches to keep a file for 30 days. Here a
 * photo is served only while it's on a listing, and caches may keep it for
 * an hour: a deleted photo stops showing everywhere within the hour.
 */

const ACCEPTED_TYPES: readonly ImageType[] = ['image/jpeg', 'image/webp'];
const PENDING_TTL_MS = 60 * 60 * 1000;
/** How long anything may cache a photo: the longest a deleted one lingers. */
const SERVE_MAX_AGE_S = 60 * 60;
const PHOTO_KEY =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const STATUS: Record<AppErrorCode, number> = {
  UNAUTHENTICATED: 401,
  USER_NOT_PROVISIONED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  LIMIT_REACHED: 409,
  RATE_LIMITED: 429,
};

/** Expected refusals carry an app error code; INTERNAL is anything else. */
type UploadError = { code: AppErrorCode | 'INTERNAL'; message: string };

type Outcome =
  | { status: 201; photoId: Id<'toolPhotos'>; fields: LogFields }
  | { status: number; error: UploadError; fields?: LogFields };

const refuse = (
  status: number,
  code: UploadError['code'],
  message: string,
  fields?: LogFields,
): Outcome => ({ status, error: { code, message }, fields });

/** The app's own origin: the only page allowed to call this from a browser. */
function appOrigin(): string | null {
  try {
    return new URL(env.APP_URL ?? 'http://localhost:3000').origin;
  } catch {
    return null;
  }
}

function corsHeaders(origin: string | null): Record<string, string> {
  return origin
    ? {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '600',
        vary: 'origin',
      }
    : { vary: 'origin' };
}

/** CORS preflight: answered for the app's origin only. */
export const preflight = httpAction(async (_ctx, request) => {
  const allowed = appOrigin();
  const isAllowed =
    allowed !== null && request.headers.get('origin') === allowed;
  return new Response(null, {
    status: isAllowed ? 204 : 403,
    headers: corsHeaders(isAllowed ? allowed : null),
  });
});

export const upload = httpAction(async (ctx, request) => {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();
  const allowed = appOrigin();
  const origin = request.headers.get('origin');

  // A browser on another site is refused outright. (The token already
  // stops forged requests; this keeps other pages from even trying.)
  const outcome: Outcome =
    origin !== null && origin !== allowed
      ? refuse(403, 'FORBIDDEN', 'Uploads are only accepted from LendLoop.')
      : await receive(ctx, request);

  const isRefusal = 'error' in outcome;
  const response = new Response(
    JSON.stringify(
      isRefusal ? { error: outcome.error } : { photoId: outcome.photoId },
    ),
    {
      status: outcome.status,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        'x-request-id': requestId,
        ...corsHeaders(origin === allowed ? allowed : null),
      },
    },
  );

  const fields: LogFields = {
    endpoint: 'photos.upload',
    requestId,
    status: outcome.status,
    durationMs: Date.now() - startedAt,
    ...outcome.fields,
  };
  if (isRefusal) {
    log[outcome.status >= 500 ? 'error' : 'warn']('http.request_rejected', {
      ...fields,
      code: outcome.error.code,
    });
  } else {
    log.info('photo.uploaded', fields);
  }
  return response;
});

async function receive(ctx: ActionCtx, request: Request): Promise<Outcome> {
  if (!(await ctx.auth.getUserIdentity())) {
    return refuse(401, 'UNAUTHENTICATED', 'Please sign in.');
  }

  const declaredType = request.headers
    .get('content-type')
    ?.split(';')[0]
    ?.trim()
    .toLowerCase();
  const type = ACCEPTED_TYPES.find((accepted) => accepted === declaredType);
  if (!type) {
    return refuse(415, 'VALIDATION', 'Photos must be JPEG or WebP.');
  }
  const tooLarge = refuse(
    413,
    'VALIDATION',
    'That photo is too large. Try a smaller one.',
  );
  if (
    Number(request.headers.get('content-length') ?? 0) > LIMITS.photoMaxBytes
  ) {
    return tooLarge;
  }

  // Count the attempt before reading the body: a refused file still costs
  // the sender a token.
  try {
    await ctx.runMutation(internal.photos.reserve, {});
  } catch (error: unknown) {
    return fromAppError(error);
  }

  const bytes = await readLimited(request, LIMITS.photoMaxBytes);
  if (!bytes) return tooLarge;

  const result = cleanImage(bytes);
  if (!result.ok) {
    return result.reason === 'animated'
      ? refuse(
          422,
          'VALIDATION',
          'Animated images can’t be used. Pick a still photo.',
        )
      : refuse(
          415,
          'VALIDATION',
          'That file isn’t a photo we can use. Try a JPEG or WebP.',
          { cause: result.reason },
        );
  }
  const image = result.image;
  // The label must match the bytes: a mismatch is a hand-made request.
  if (image.type !== type) {
    return refuse(415, 'VALIDATION', 'Photos must be JPEG or WebP.', {
      cause: 'type_mismatch',
    });
  }
  if (Math.min(image.width, image.height) < LIMITS.photoMinSide) {
    return refuse(
      422,
      'VALIDATION',
      `Use a photo at least ${LIMITS.photoMinSide} pixels on each side.`,
    );
  }
  if (Math.max(image.width, image.height) > LIMITS.photoMaxSide) {
    return refuse(
      422,
      'VALIDATION',
      'That photo is too large. Try a smaller one.',
    );
  }

  const storageId = await ctx.storage.store(
    new Blob([image.bytes], { type: image.type }),
  );
  try {
    const photoId = await ctx.runMutation(internal.photos.record, {
      storageId,
      // Minted here, where randomness is real: the photo's address.
      key: crypto.randomUUID(),
      width: image.width,
      height: image.height,
    });
    return {
      status: 201,
      photoId,
      fields: {
        photoId,
        bytesIn: bytes.byteLength,
        bytesStored: image.bytes.byteLength,
        width: image.width,
        height: image.height,
      },
    };
  } catch (error: unknown) {
    await ctx.storage.delete(storageId);
    return fromAppError(error);
  }
}

/** An expected refusal from a mutation becomes a response; anything else is a 500. */
function fromAppError(error: unknown): Outcome {
  if (error instanceof ConvexError && isAppErrorData(error.data)) {
    const { code, message } = error.data;
    return refuse(STATUS[code], code, message);
  }
  return refuse(
    500,
    'INTERNAL',
    'The photo couldn’t be saved. Please try again.',
    errorFields(error),
  );
}

/** Read the body, giving up as soon as it passes `limit` bytes. */
async function readLimited(
  request: Request,
  limit: number,
): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

async function assertRoomForUpload(
  ctx: MutationCtx,
  ownerId: Id<'users'>,
): Promise<void> {
  const pending = await ctx.db
    .query('toolPhotos')
    .withIndex('by_owner_tool', (q) =>
      q.eq('ownerId', ownerId).eq('toolId', undefined),
    )
    .take(LIMITS.maxPendingPhotos);
  if (pending.length >= LIMITS.maxPendingPhotos) {
    throw appError(
      'LIMIT_REACHED',
      'Save or remove the photos you’ve added before adding more.',
    );
  }
}

/** Before the body is read: who, how many waiting, and the rate limit. */
export const reserve = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    await assertRoomForUpload(ctx, viewer._id);
    await enforceRateLimit(ctx, 'photoUpload', viewer._id);
    return null;
  },
});

/** After the cleaned file is stored: an unsaved upload, owned by the caller. */
export const record = internalMutation({
  args: {
    storageId: v.id('_storage'),
    key: v.string(),
    width: v.number(),
    height: v.number(),
  },
  returns: v.id('toolPhotos'),
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    // Checked again: two uploads in parallel can both pass `reserve`.
    await assertRoomForUpload(ctx, viewer._id);
    return await ctx.db.insert('toolPhotos', {
      ...args,
      ownerId: viewer._id,
      position: 0,
    });
  },
});

const notFound = () =>
  new Response('Not found', {
    status: 404,
    headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
  });

/**
 * GET /photos/<key>: a photo, while it's on a listing. Fetched by the app's
 * image optimiser, which resizes it; browsers on other sites may not embed
 * it. An unsaved upload, a removed photo and an unknown key all look alike.
 */
export const serve = httpAction(async (ctx, request) => {
  const key = new URL(request.url).pathname.slice('/photos/'.length);
  if (!PHOTO_KEY.test(key)) return notFound();
  const storageId = await ctx.runQuery(internal.photos.servable, { key });
  const file = storageId ? await ctx.storage.get(storageId) : null;
  if (!file) return notFound();
  // Only cleaned JPEG and WebP are ever stored; the bytes say which.
  const type = sniffImageType(
    new Uint8Array(await file.slice(0, 12).arrayBuffer()),
  );
  if (!type) return notFound();
  return new Response(file, {
    headers: {
      'content-type': type,
      'cache-control': `public, max-age=${SERVE_MAX_AGE_S}`,
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
});

export const servable = internalQuery({
  args: { key: v.string() },
  returns: v.union(v.id('_storage'), v.null()),
  handler: async (ctx, { key }) => {
    const photo = await ctx.db
      .query('toolPhotos')
      .withIndex('by_key', (q) => q.eq('key', key))
      .first();
    // Unsaved uploads aren't anyone's to see yet, the uploader included:
    // the form previews them from the device.
    return photo?.toolId ? photo.storageId : null;
  },
});

/**
 * Throw away an unsaved upload (removed from the form, or the form closed).
 * Anything else, including someone else's photo or one already on a
 * listing, is quietly left alone: the answer says nothing about what exists.
 */
export const discard = userMutation({
  args: { photoId: v.id('toolPhotos') },
  returns: v.null(),
  handler: async (ctx, { photoId }) => {
    const photo = await ctx.db.get('toolPhotos', photoId);
    if (
      photo &&
      photo.ownerId === ctx.viewer._id &&
      photo.toolId === undefined
    ) {
      await deletePhoto(ctx, photo);
    }
    return null;
  },
});

/** Cron: uploads never saved to a listing (a closed tab) go after an hour. */
export const sweepPending = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const stale = await ctx.db
      .query('toolPhotos')
      .withIndex('by_tool', (q) =>
        q
          .eq('toolId', undefined)
          .lt('_creationTime', Date.now() - PENDING_TTL_MS),
      )
      .take(100);
    for (const photo of stale) await deletePhoto(ctx, photo);
    if (stale.length > 0)
      log.info('photo.pending_swept', { count: stale.length });
    return null;
  },
});
