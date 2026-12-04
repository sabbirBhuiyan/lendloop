import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { userMutation, userQuery, type Viewer } from './lib/auth';
import { computeToday, readToday } from './lib/clock';
import { LIMITS, type LoanStatus } from './lib/domain';
import { appError } from './lib/errors';
import {
  canTransition,
  clashingLoan,
  loanPhase,
  validateRequestedPeriod,
} from './lib/loanRules';
import {
  approvedLoansForTool,
  cleanMultiline,
  declinePendingRequests,
  getActiveTool,
  publicPerson,
  recentActivity,
  trackLoans,
} from './lib/model';
import { enqueueLoanEvent } from './lib/outbox';
import { coverView } from './lib/photos';
import {
  canCancelLoan,
  canDecideLoan,
  canMarkReturned,
  canRequestTool,
  canViewLoan,
} from './lib/policy';
import { borrowingRecord } from './lib/track';
import { enforceRateLimit } from './lib/rateLimits';
import {
  incomingRequestView,
  loanNoticesView,
  myRequestView,
} from './lib/views';

const LIST_LIMIT = 100;
/** Enough for a loan's whole story: a handful of emails and reminders. */
const ACTIVITY_LIMIT = 20;
/** Loans per side watched for live pop-ups; status changes land on recent ones. */
const NOTICE_LIMIT = 30;

function loanTimes(loan: Doc<'loans'>) {
  return {
    requestedAt: loan._creationTime,
    ...(loan.decidedAt !== undefined ? { decidedAt: loan.decidedAt } : {}),
    ...(loan.returnedAt !== undefined ? { returnedAt: loan.returnedAt } : {}),
  };
}

/**
 * Load a loan the viewer may see. Loans are private, so a loan that exists
 * but involves someone else reports NOT_FOUND: ids cannot be probed.
 */
async function getVisibleLoan(
  ctx: MutationCtx,
  viewer: Viewer,
  loanId: Id<'loans'>,
): Promise<Doc<'loans'>> {
  const loan = await ctx.db.get('loans', loanId);
  if (!loan || !canViewLoan(viewer, loan)) {
    throw appError('NOT_FOUND', 'Request not found.');
  }
  return loan;
}

function assertTransition(loan: Doc<'loans'>, to: LoanStatus): void {
  if (!canTransition(loan.status, to)) {
    throw appError(
      'CONFLICT',
      `This request is already ${loan.status} and can't be ${to}.`,
    );
  }
}

export const request = userMutation({
  args: {
    toolId: v.id('tools'),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  returns: v.id('loans'),
  handler: async (ctx, { toolId, startDate, endDate, note }) => {
    const tool = await getActiveTool(ctx, toolId);
    if (!canRequestTool(ctx.viewer, tool)) {
      throw appError('FORBIDDEN', "You can't borrow your own tool.");
    }

    const period = { startDate, endDate };
    const today = computeToday();
    const validity = validateRequestedPeriod(period, today);
    if (!validity.ok) throw appError('VALIDATION', validity.message);

    const clash = clashingLoan(
      await approvedLoansForTool(ctx, toolId),
      period,
      today,
    );
    if (clash) {
      throw appError(
        'CONFLICT',
        clash.endDate < today
          ? 'It hasn’t come back from its last loan yet. Choose dates from tomorrow onwards.'
          : 'The tool is already booked for some of those dates.',
      );
    }

    const myOpen = await ctx.db
      .query('loans')
      .withIndex('by_borrower_status', (q) =>
        q.eq('borrowerId', ctx.viewer._id).eq('status', 'requested'),
      )
      .take(LIMITS.maxOpenRequestsPerUser + 1);
    if (myOpen.some((loan) => loan.toolId === toolId)) {
      throw appError(
        'CONFLICT',
        'You already have a pending request for this tool.',
      );
    }
    if (myOpen.length >= LIMITS.maxOpenRequestsPerUser) {
      throw appError(
        'LIMIT_REACHED',
        `You can have at most ${LIMITS.maxOpenRequestsPerUser} pending requests.`,
      );
    }

    const cleanedNote = note
      ? cleanMultiline(note, 'Note', LIMITS.requestNoteMax)
      : '';
    // Last check before writing: a rejected request does not spend a token.
    await enforceRateLimit(ctx, 'borrowRequest', ctx.viewer._id);

    const loanId = await ctx.db.insert('loans', {
      toolId,
      ownerId: tool.ownerId,
      borrowerId: ctx.viewer._id,
      startDate,
      endDate,
      ...(cleanedNote ? { note: cleanedNote } : {}),
      status: 'requested',
      updatedAt: Date.now(),
    });
    await enqueueLoanEvent(ctx, 'loan.requested', loanId);
    return loanId;
  },
});

export const cancel = userMutation({
  args: { loanId: v.id('loans') },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getVisibleLoan(ctx, ctx.viewer, loanId);
    if (!canCancelLoan(ctx.viewer, loan)) {
      throw appError('FORBIDDEN', 'Only the borrower can withdraw a request.');
    }
    assertTransition(loan, 'cancelled');
    await enforceRateLimit(ctx, 'loanUpdate', ctx.viewer._id);
    const now = Date.now();
    await ctx.db.patch('loans', loanId, {
      status: 'cancelled',
      decidedAt: now,
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, 'loan.cancelled', loanId);
    return null;
  },
});

export const approve = userMutation({
  args: { loanId: v.id('loans') },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getVisibleLoan(ctx, ctx.viewer, loanId);
    if (!canDecideLoan(ctx.viewer, loan)) {
      throw appError('FORBIDDEN', 'Only the owner can approve this request.');
    }
    assertTransition(loan, 'approved');
    await getActiveTool(ctx, loan.toolId);
    const today = computeToday();
    if (loan.endDate < today) {
      throw appError(
        'CONFLICT',
        'These dates have already passed. Decline the request instead.',
      );
    }

    // Convex mutations are serializable transactions: this check and the
    // write below cannot interleave with a concurrent approval.
    const clash = clashingLoan(
      await approvedLoansForTool(ctx, loan.toolId),
      loan,
      today,
    );
    if (clash) {
      throw appError(
        'CONFLICT',
        clash.endDate < today
          ? 'It hasn’t come back from its last loan yet. Mark that loan returned first.'
          : 'You already approved another loan for overlapping dates.',
      );
    }

    await enforceRateLimit(ctx, 'loanUpdate', ctx.viewer._id);
    const now = Date.now();
    await ctx.db.patch('loans', loanId, {
      status: 'approved',
      decidedAt: now,
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, 'loan.approved', loanId);
    // Competing requests for the same dates can no longer be honoured.
    await declinePendingRequests(ctx, loan.toolId, 'conflict', loan);
    return null;
  },
});

export const decline = userMutation({
  args: { loanId: v.id('loans') },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getVisibleLoan(ctx, ctx.viewer, loanId);
    if (!canDecideLoan(ctx.viewer, loan)) {
      throw appError('FORBIDDEN', 'Only the owner can decline this request.');
    }
    assertTransition(loan, 'declined');
    await enforceRateLimit(ctx, 'loanUpdate', ctx.viewer._id);
    const now = Date.now();
    await ctx.db.patch('loans', loanId, {
      status: 'declined',
      declineReason: 'owner_declined',
      decidedAt: now,
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, 'loan.declined', loanId);
    return null;
  },
});

export const markReturned = userMutation({
  args: { loanId: v.id('loans') },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getVisibleLoan(ctx, ctx.viewer, loanId);
    if (!canMarkReturned(ctx.viewer, loan)) {
      throw appError(
        'FORBIDDEN',
        'Only the owner can confirm the tool came back.',
      );
    }
    assertTransition(loan, 'returned');
    await enforceRateLimit(ctx, 'loanUpdate', ctx.viewer._id);
    const now = Date.now();
    await ctx.db.patch('loans', loanId, {
      status: 'returned',
      returnedAt: now,
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, 'loan.returned', loanId);
    return null;
  },
});

async function toolSummary(ctx: QueryCtx, toolId: Id<'tools'>) {
  const tool = await ctx.db.get('tools', toolId);
  return tool
    ? {
        name: tool.name,
        category: tool.category,
        isListed: tool.status === 'active',
        cover: await coverView(ctx, toolId),
      }
    : null;
}

/** Requests I made, newest first. */
export const listMine = userQuery({
  args: {},
  returns: v.array(myRequestView),
  handler: async (ctx) => {
    const loans = await ctx.db
      .query('loans')
      .withIndex('by_borrower', (q) => q.eq('borrowerId', ctx.viewer._id))
      .order('desc')
      .take(LIST_LIMIT);
    const today = await readToday(ctx);
    return await Promise.all(
      loans.map(async (loan) => ({
        _id: loan._id,
        startDate: loan.startDate,
        endDate: loan.endDate,
        status: loan.status,
        phase: loanPhase(loan, today),
        ...(loan.declineReason ? { declineReason: loan.declineReason } : {}),
        toolId: loan.toolId,
        tool: await toolSummary(ctx, loan.toolId),
        lender: await publicPerson(ctx, loan.ownerId),
        ...loanTimes(loan),
        activity: await recentActivity(ctx, loan._id, ACTIVITY_LIMIT),
      })),
    );
  },
});

/** Requests on my tools, newest first. */
export const listIncoming = userQuery({
  args: {},
  returns: v.array(incomingRequestView),
  handler: async (ctx) => {
    const loans = await ctx.db
      .query('loans')
      .withIndex('by_owner', (q) => q.eq('ownerId', ctx.viewer._id))
      .order('desc')
      .take(LIST_LIMIT);
    const today = await readToday(ctx);
    return await Promise.all(
      loans.map(async (loan) => ({
        _id: loan._id,
        startDate: loan.startDate,
        endDate: loan.endDate,
        status: loan.status,
        phase: loanPhase(loan, today),
        ...(loan.note ? { note: loan.note } : {}),
        toolId: loan.toolId,
        tool: await toolSummary(ctx, loan.toolId),
        borrower: await publicPerson(ctx, loan.borrowerId),
        ...loanTimes(loan),
        activity: await recentActivity(ctx, loan._id, ACTIVITY_LIMIT),
        // Only while there's a decision; this query is lender-only.
        ...(loan.status === 'requested'
          ? {
              borrowerRecord: borrowingRecord(
                await trackLoans(ctx, 'borrower', loan.borrowerId),
                today,
                loan._id,
              ),
            }
          : {}),
      })),
    );
  },
});

/**
 * Both sides' newest loans, reduced to status, tool and the other party's
 * first name. Small on purpose: every signed-in page subscribes to it.
 */
export const notices = userQuery({
  args: {},
  returns: loanNoticesView,
  handler: async (ctx) => {
    const [mine, incoming] = await Promise.all([
      ctx.db
        .query('loans')
        .withIndex('by_borrower', (q) => q.eq('borrowerId', ctx.viewer._id))
        .order('desc')
        .take(NOTICE_LIMIT),
      ctx.db
        .query('loans')
        .withIndex('by_owner', (q) => q.eq('ownerId', ctx.viewer._id))
        .order('desc')
        .take(NOTICE_LIMIT),
    ]);
    const toNotice = async (loan: Doc<'loans'>, otherId: Id<'users'>) => ({
      _id: loan._id,
      status: loan.status,
      toolName: (await ctx.db.get('tools', loan.toolId))?.name ?? 'a tool',
      otherName: (await publicPerson(ctx, otherId)).displayName,
    });
    return {
      mine: await Promise.all(mine.map((loan) => toNotice(loan, loan.ownerId))),
      incoming: await Promise.all(
        incoming.map((loan) => toNotice(loan, loan.borrowerId)),
      ),
    };
  },
});
