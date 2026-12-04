import { v } from 'convex/values';

import { userQuery } from './lib/auth';
import { readToday } from './lib/clock';
import { toolAvailability } from './lib/loanRules';
import { approvedLoansForTool, trackLoans } from './lib/model';
import { coverView } from './lib/photos';
import { lendingRecord } from './lib/track';
import { lenderProfileView } from './lib/views';

/** More than anyone lends at once; keeps the read bounded. */
const PROFILE_LISTING_LIMIT = 50;

/**
 * A listing's lender: first name, badge, totals and current listings. Found
 * by tool, so no user id is ever sent. Null once the listing is gone.
 */
export const lenderProfile = userQuery({
  args: { toolId: v.id('tools') },
  returns: v.union(lenderProfileView, v.null()),
  handler: async (ctx, { toolId }) => {
    const tool = await ctx.db.get('tools', toolId);
    if (!tool || tool.status !== 'active') return null;
    const lender = await ctx.db.get('users', tool.ownerId);
    if (!lender) return null;

    const today = await readToday(ctx);
    const record = lendingRecord(
      await trackLoans(ctx, 'owner', lender._id),
      today,
    );
    const tools = await ctx.db
      .query('tools')
      .withIndex('by_owner_status', (q) =>
        q.eq('ownerId', lender._id).eq('status', 'active'),
      )
      .order('desc')
      .take(PROFILE_LISTING_LIMIT);
    const listings = await Promise.all(
      tools.map(async (listing) => ({
        _id: listing._id,
        name: listing.name,
        category: listing.category,
        cover: await coverView(ctx, listing._id),
        isAvailable:
          toolAvailability(await approvedLoansForTool(ctx, listing._id), today)
            .state === 'available',
      })),
    );

    return {
      displayName: lender.displayName,
      isTrustedLender: lender.isTrustedLender,
      isYou: lender._id === ctx.viewer._id,
      memberSince: lender._creationTime,
      lent: record.lent,
      answers: record.answers,
      listings,
    };
  },
});
