import { v } from 'convex/values';

import { internalMutation, mutation, query } from './_generated/server';
import { getViewer, requireIdentity } from './lib/auth';
import { advanceClock } from './lib/clock';
import { log } from './lib/log';
import { roleValidator } from './lib/validators';

const DISPLAY_NAME_MAX = 40;

function firstName(identity: {
  givenName?: string;
  name?: string;
  nickname?: string;
}): string {
  const candidate =
    identity.givenName?.trim() ||
    identity.name?.trim().split(/\s+/)[0] ||
    identity.nickname?.trim();
  // Never fall back to the email local part: it can be a full name or an id.
  return (candidate || 'Neighbour').slice(0, DISPLAY_NAME_MAX);
}

/**
 * Create or refresh the caller's user row from their verified Clerk token.
 * Called by the client right after sign-in. Never touches `role` or
 * `isTrustedLender`: identity claims cannot grant privileges.
 */
export const syncCurrent = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    // Guarantees the calendar row exists before this user can create data.
    await advanceClock(ctx);

    const email =
      identity.email && identity.emailVerified !== false
        ? identity.email.toLowerCase()
        : undefined;
    const displayName = firstName(identity);

    const existing = await ctx.db
      .query('users')
      .withIndex('by_token', (q) =>
        q.eq('tokenIdentifier', identity.tokenIdentifier),
      )
      .unique();

    if (existing) {
      if (existing.email !== email || existing.displayName !== displayName) {
        await ctx.db.patch('users', existing._id, { email, displayName });
      }
      return existing._id;
    }

    const userId = await ctx.db.insert('users', {
      tokenIdentifier: identity.tokenIdentifier,
      email,
      displayName,
      role: 'user',
      isTrustedLender: false,
    });
    log.info('user.provisioned', { userId });
    return userId;
  },
});

/** The caller's profile, or null while signed out / before first sync. */
// eslint-disable-next-line @convex-dev/require-access-control -- returns only the caller's own profile, or null when signed out
export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      displayName: v.string(),
      role: roleValidator,
      isTrustedLender: v.boolean(),
      hasVerifiedEmail: v.boolean(),
    }),
  ),
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    return {
      displayName: viewer.displayName,
      role: viewer.role,
      isTrustedLender: viewer.isTrustedLender,
      hasVerifiedEmail: viewer.email !== undefined,
    };
  },
});

/**
 * Grant or revoke a role. Internal: callable only from the Convex CLI or
 * dashboard by someone with deploy access, never from a browser.
 *
 *   npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
 */
export const setRole = internalMutation({
  args: { email: v.string(), role: roleValidator },
  handler: async (ctx, { email, role }) => {
    const user = await ctx.db
      .query('users')
      .withIndex('by_email', (q) => q.eq('email', email.toLowerCase()))
      .unique();
    if (!user) {
      throw new Error(
        'No user with that verified email. Sign in to the app once first.',
      );
    }
    if (user.role !== role) {
      await ctx.db.patch('users', user._id, { role });
      await ctx.db.insert('auditLog', {
        action: 'user.role_changed',
        targetId: user._id,
        reason: `role=${role}`,
      });
      log.info('user.role_changed', { userId: user._id, role });
    }
    return { userId: user._id, role };
  },
});
