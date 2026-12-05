import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { userMutation, userQuery, type Viewer } from './lib/auth';
import { readToday } from './lib/clock';
import { LIMITS, TOOL_CATEGORIES, type ToolCategory } from './lib/domain';
import { appError } from './lib/errors';
import { occupiedPeriod, toolAvailability } from './lib/loanRules';
import { log } from './lib/log';
import {
  approvedLoansForTool,
  cleanMultiline,
  cleanText,
  declinePendingRequests,
  getActiveTool,
  pendingLoansForTool,
  publicPerson,
} from './lib/model';
import { deleteToolPhotos, photoViews, setToolPhotos } from './lib/photos';
import { canManageTool } from './lib/policy';
import { enforceRateLimit } from './lib/rateLimits';
import { categoryValidator, conditionValidator } from './lib/validators';
import { boardToolView, myToolView } from './lib/views';

const PUBLIC_LIST_LIMIT = 60;
const BOARD_LIMIT = 200;
const SEARCH_LIMIT = 50;
const SEARCH_MAX_LENGTH = 100;

/**
 * Anonymous landing-page list: name and category of tools available today.
 * Intentionally public (no access check). The `returns` validator is the
 * data-minimisation guarantee: Convex rejects the response if any other
 * field (owner, description, ids...) is ever added to the projection.
 */
// eslint-disable-next-line @convex-dev/require-access-control -- public by design: the landing page's anonymous list
export const listPublic = query({
  args: {},
  returns: v.array(v.object({ name: v.string(), category: categoryValidator })),
  handler: async (ctx) => {
    const tools = await ctx.db
      .query('tools')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .order('desc')
      .take(PUBLIC_LIST_LIMIT);
    const today = await readToday(ctx);
    const available = [];
    for (const tool of tools) {
      const loans = await approvedLoansForTool(ctx, tool._id);
      if (toolAvailability(loans, today).state === 'available') {
        available.push({ name: tool.name, category: tool.category });
      }
    }
    return available;
  },
});

/** Searches the name and description indexes; name matches rank first. */
async function searchTools(
  ctx: QueryCtx,
  search: string,
  category: ToolCategory | undefined,
) {
  const inField = (index: 'search_name' | 'search_description') =>
    ctx.db
      .query('tools')
      .withSearchIndex(index, (q) => {
        const active = q
          .search(index === 'search_name' ? 'name' : 'description', search)
          .eq('status', 'active');
        return category ? active.eq('category', category) : active;
      })
      .take(SEARCH_LIMIT);
  const [byName, byDescription] = await Promise.all([
    inField('search_name'),
    inField('search_description'),
  ]);
  const seen = new Set(byName.map((tool) => tool._id));
  return [
    ...byName,
    ...byDescription.filter((tool) => !seen.has(tool._id)),
  ].slice(0, SEARCH_LIMIT);
}

/** Board rows for the viewer: availability, booked dates, their request. */
async function toBoardTools(
  ctx: QueryCtx & { viewer: Viewer },
  tools: Doc<'tools'>[],
) {
  // One indexed read for the viewer's open requests (capped per user)
  // instead of a filtered query per tool.
  const myOpenRequests = await ctx.db
    .query('loans')
    .withIndex('by_borrower_status', (q) =>
      q.eq('borrowerId', ctx.viewer._id).eq('status', 'requested'),
    )
    .take(LIMITS.maxOpenRequestsPerUser);
  const myOpenByTool = new Map(
    myOpenRequests.map((loan) => [loan.toolId, loan]),
  );

  const today = await readToday(ctx);
  return await Promise.all(
    tools.map(async (tool) => {
      const approved = await approvedLoansForTool(ctx, tool._id);
      const myOpen = myOpenByTool.get(tool._id);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        owner: await publicPerson(ctx, tool.ownerId),
        isMine: tool.ownerId === ctx.viewer._id,
        // Other neighbours get no photo ids: nothing to act on.
        photos: (await photoViews(ctx, tool._id)).map(
          ({ url, width, height }) => ({ url, width, height }),
        ),
        availability: toolAvailability(approved, today),
        // Dates only: who borrowed it is none of the viewer's business.
        // A loan that hasn't come back holds the tool through today.
        bookedPeriods: approved
          .map((loan) => {
            const held = occupiedPeriod(loan, today);
            return {
              start: held.startDate,
              end: held.endDate,
              isLate: loan.endDate < today,
            };
          })
          .sort((a, b) => a.start.localeCompare(b.start)),
        myPendingRequest: myOpen
          ? { startDate: myOpen.startDate, endDate: myOpen.endDate }
          : null,
      };
    }),
  );
}

/** Signed-in board: active listings with availability, or the search hits. */
export const listBoard = userQuery({
  args: {
    category: v.optional(categoryValidator),
    search: v.optional(v.string()),
  },
  returns: v.array(boardToolView),
  handler: async (ctx, { category, search }) => {
    const words = search?.trim().slice(0, SEARCH_MAX_LENGTH) ?? '';
    const tools = words
      ? await searchTools(ctx, words, category)
      : await (
          category
            ? ctx.db
                .query('tools')
                .withIndex('by_status_category', (q) =>
                  q.eq('status', 'active').eq('category', category),
                )
            : ctx.db
                .query('tools')
                .withIndex('by_status', (q) => q.eq('status', 'active'))
        )
          .order('desc')
          .take(BOARD_LIMIT);

    return await toBoardTools(ctx, tools);
  },
});

/** Category badges stop here and read "99+". */
const COUNT_CAP = 99;

/**
 * Listed tools per category, for the board's filter badges. One bounded
 * index read per category; at real scale this would be a stored counter.
 */
export const categoryCounts = userQuery({
  args: {},
  returns: v.object({
    counts: v.array(
      v.object({ category: categoryValidator, count: v.number() }),
    ),
    cap: v.number(),
  }),
  handler: async (ctx) => {
    const counts = await Promise.all(
      TOOL_CATEGORIES.map(async (category) => ({
        category,
        count: (
          await ctx.db
            .query('tools')
            .withIndex('by_status_category', (q) =>
              q.eq('status', 'active').eq('category', category),
            )
            .take(COUNT_CAP + 1)
        ).length,
      })),
    );
    return { counts, cap: COUNT_CAP };
  },
});

/** One board row, for a shared link to a tool the board didn't load. */
export const getBoardTool = userQuery({
  // A string, not v.id: a mangled link gets null, not an error.
  args: { toolId: v.string() },
  returns: v.union(boardToolView, v.null()),
  handler: async (ctx, { toolId }) => {
    const id = ctx.db.normalizeId('tools', toolId);
    const tool = id ? await ctx.db.get('tools', id) : null;
    if (!tool || tool.status !== 'active') return null;
    const [row] = await toBoardTools(ctx, [tool]);
    return row ?? null;
  },
});

export const listMine = userQuery({
  args: {},
  returns: v.array(myToolView),
  handler: async (ctx) => {
    const tools = await ctx.db
      .query('tools')
      .withIndex('by_owner_status', (q) =>
        q.eq('ownerId', ctx.viewer._id).eq('status', 'active'),
      )
      .order('desc')
      .take(LIMITS.maxActiveListingsPerUser);
    const today = await readToday(ctx);
    return await Promise.all(
      tools.map(async (tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        photos: await photoViews(ctx, tool._id),
        availability: toolAvailability(
          await approvedLoansForTool(ctx, tool._id),
          today,
        ),
        pendingRequestCount: (await pendingLoansForTool(ctx, tool._id)).length,
      })),
    );
  },
});

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
  /**
   * The listing's photos in order, cover first: the caller's own uploads
   * (photos.upload). On update, leaving it out keeps the photos as they are.
   */
  photoIds: v.optional(v.array(v.id('toolPhotos'))),
};

function cleanToolInput(input: { name: string; description: string }) {
  return {
    name: cleanText(input.name, 'Name', {
      min: LIMITS.toolNameMin,
      max: LIMITS.toolNameMax,
    }),
    description: cleanMultiline(
      input.description,
      'Description',
      LIMITS.descriptionMax,
    ),
  };
}

export const create = userMutation({
  args: toolFields,
  returns: v.id('tools'),
  handler: async (ctx, { photoIds, ...args }) => {
    const cleaned = cleanToolInput(args);
    const active = await ctx.db
      .query('tools')
      .withIndex('by_owner_status', (q) =>
        q.eq('ownerId', ctx.viewer._id).eq('status', 'active'),
      )
      .take(LIMITS.maxActiveListingsPerUser);
    if (active.length >= LIMITS.maxActiveListingsPerUser) {
      throw appError(
        'LIMIT_REACHED',
        `You can have at most ${LIMITS.maxActiveListingsPerUser} active listings.`,
      );
    }
    await enforceRateLimit(ctx, 'listingWrite', ctx.viewer._id);
    const toolId = await ctx.db.insert('tools', {
      ...args,
      ...cleaned,
      ownerId: ctx.viewer._id,
      status: 'active',
      updatedAt: Date.now(),
    });
    if (photoIds) await setToolPhotos(ctx, ctx.viewer._id, toolId, photoIds);
    return toolId;
  },
});

export const update = userMutation({
  args: { toolId: v.id('tools'), ...toolFields },
  returns: v.null(),
  handler: async (ctx, { toolId, photoIds, ...fields }) => {
    const tool = await getActiveTool(ctx, toolId);
    if (!canManageTool(ctx.viewer, tool)) {
      throw appError('FORBIDDEN', 'You can only edit your own listings.');
    }
    const cleaned = cleanToolInput(fields);
    await enforceRateLimit(ctx, 'listingWrite', ctx.viewer._id);
    await ctx.db.patch('tools', toolId, {
      ...fields,
      ...cleaned,
      updatedAt: Date.now(),
    });
    if (photoIds) await setToolPhotos(ctx, ctx.viewer._id, toolId, photoIds);
    return null;
  },
});

/** Owner deletes their listing. Pending requests are declined and notified. */
export const remove = userMutation({
  args: { toolId: v.id('tools') },
  returns: v.null(),
  handler: async (ctx, { toolId }) => {
    const tool = await getActiveTool(ctx, toolId);
    if (!canManageTool(ctx.viewer, tool)) {
      throw appError('FORBIDDEN', 'You can only delete your own listings.');
    }
    const outstanding = await approvedLoansForTool(ctx, toolId);
    if (outstanding.length > 0) {
      throw appError(
        'CONFLICT',
        'This tool has an active or upcoming loan. Mark it returned first.',
      );
    }
    await declinePendingRequests(ctx, toolId, 'listing_removed');
    await ctx.db.patch('tools', toolId, {
      status: 'deleted',
      updatedAt: Date.now(),
    });
    await deleteToolPhotos(ctx, toolId);
    log.info('tool.deleted', { toolId, ownerId: ctx.viewer._id });
    return null;
  },
});
