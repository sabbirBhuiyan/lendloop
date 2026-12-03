import {
  customCtx,
  customMutation,
  customQuery,
} from 'convex-helpers/server/customFunctions';

import type { UserIdentity } from 'convex/server';

import type { Doc } from '../_generated/dataModel';
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from '../_generated/server';
import { appError } from './errors';
import { log } from './log';
import { isAdmin } from './policy';

export type Viewer = Doc<'users'>;

/** The caller's verified identity (Clerk JWT), or an UNAUTHENTICATED error. */
export async function requireIdentity(
  ctx: QueryCtx | MutationCtx,
): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw appError('UNAUTHENTICATED', 'Please sign in.');
  return identity;
}

/** The signed-in user's row, or null if signed out / not yet provisioned. */
export async function getViewer(
  ctx: QueryCtx | MutationCtx,
): Promise<Viewer | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query('users')
    .withIndex('by_token', (q) =>
      q.eq('tokenIdentifier', identity.tokenIdentifier),
    )
    .unique();
}

export async function requireViewer(
  ctx: QueryCtx | MutationCtx,
): Promise<Viewer> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw appError('UNAUTHENTICATED', 'Please sign in.');
  const viewer = await ctx.db
    .query('users')
    .withIndex('by_token', (q) =>
      q.eq('tokenIdentifier', identity.tokenIdentifier),
    )
    .unique();
  if (!viewer) {
    throw appError(
      'USER_NOT_PROVISIONED',
      'Your account is still being set up. Please retry.',
    );
  }
  return viewer;
}

async function requireAdmin(ctx: QueryCtx | MutationCtx): Promise<Viewer> {
  const viewer = await requireViewer(ctx);
  if (!isAdmin(viewer)) {
    // A signed-in user reaching an admin function is worth seeing: the UI
    // never offers one, so it is a stale tab or someone probing.
    log.warn('authz.denied', { userId: viewer._id, required: 'admin' });
    throw appError('FORBIDDEN', 'This action requires an administrator.');
  }
  return viewer;
}

/*
 * Every public, non-anonymous function is built from one of these. The role
 * check runs inside the Convex function on every call, so the UI hiding a
 * button is never the only line of defence.
 */
export const userQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ viewer: await requireViewer(ctx) })),
);
export const userMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ viewer: await requireViewer(ctx) })),
);
export const adminQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ viewer: await requireAdmin(ctx) })),
);
export const adminMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ viewer: await requireAdmin(ctx) })),
);
