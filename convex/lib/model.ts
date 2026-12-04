/**
 * Shared read/write helpers ("model" layer). Public functions stay thin and
 * call into these. Each read returns the narrowest shape callers need so
 * documents are never sent to clients wholesale.
 */
import type { Infer } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { getConfig } from './config';
import { todayIn } from './dates';
import { appError } from './errors';
import { periodsOverlap, type Period } from './loanRules';
import { enqueueLoanEvent } from './outbox';
import type { activityView, personView } from './views';

type ReadCtx = QueryCtx | MutationCtx;

/**
 * Upper bounds for per-tool loan reads. Unreturned approved loans per tool
 * are naturally few (they cannot overlap and span at most 90 days ahead);
 * pending requests are capped per borrower. The bound keeps a pathological
 * tool from turning a board read into a table scan.
 */
const PER_TOOL_LOAN_LIMIT = 100;

export async function publicPerson(
  ctx: ReadCtx,
  userId: Id<'users'>,
): Promise<Infer<typeof personView>> {
  const user = await ctx.db.get('users', userId);
  return user
    ? { displayName: user.displayName, isTrustedLender: user.isTrustedLender }
    : { displayName: 'Former neighbour', isTrustedLender: false };
}

export async function approvedLoansForTool(
  ctx: ReadCtx,
  toolId: Id<'tools'>,
): Promise<Doc<'loans'>[]> {
  return await ctx.db
    .query('loans')
    .withIndex('by_tool_status', (q) =>
      q.eq('toolId', toolId).eq('status', 'approved'),
    )
    .take(PER_TOOL_LOAN_LIMIT);
}

export async function pendingLoansForTool(
  ctx: ReadCtx,
  toolId: Id<'tools'>,
): Promise<Doc<'loans'>[]> {
  return await ctx.db
    .query('loans')
    .withIndex('by_tool_status', (q) =>
      q.eq('toolId', toolId).eq('status', 'requested'),
    )
    .take(PER_TOOL_LOAN_LIMIT);
}

export async function recentActivity(
  ctx: ReadCtx,
  loanId: Id<'loans'>,
  limit = 5,
): Promise<Infer<typeof activityView>[]> {
  const rows = await ctx.db
    .query('activity')
    .withIndex('by_loan', (q) => q.eq('loanId', loanId))
    .order('desc')
    .take(limit);
  return rows.map((row) => ({
    kind: row.kind,
    occurredAt: row.occurredAt,
    ...(row.recipient ? { recipient: row.recipient } : {}),
    ...(row.channel ? { channel: row.channel } : {}),
  }));
}

export async function getActiveTool(
  ctx: ReadCtx,
  toolId: Id<'tools'>,
): Promise<Doc<'tools'>> {
  const tool = await ctx.db.get('tools', toolId);
  if (!tool || tool.status !== 'active') {
    throw appError('NOT_FOUND', 'That listing is no longer available.');
  }
  return tool;
}

/** Decline pending requests on a tool and notify each borrower. */
export async function declinePendingRequests(
  ctx: MutationCtx,
  toolId: Id<'tools'>,
  reason: NonNullable<Doc<'loans'>['declineReason']>,
  onlyOverlapping?: Period,
): Promise<number> {
  const now = Date.now();
  let declined = 0;
  for (const loan of await pendingLoansForTool(ctx, toolId)) {
    if (onlyOverlapping && !periodsOverlap(loan, onlyOverlapping)) continue;
    await ctx.db.patch('loans', loan._id, {
      status: 'declined',
      declineReason: reason,
      decidedAt: now,
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, 'loan.declined', loan._id);
    declined++;
  }
  return declined;
}

/** Trim, collapse whitespace and length-check single-line text. */
export function cleanText(
  value: string,
  field: string,
  { min = 0, max }: { min?: number; max: number },
): string {
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (cleaned.length < min) {
    throw appError(
      'VALIDATION',
      `${field} must be at least ${min} characters.`,
    );
  }
  if (cleaned.length > max) {
    throw appError('VALIDATION', `${field} must be at most ${max} characters.`);
  }
  return cleaned;
}

/** Multi-line variant: keeps line breaks, collapses runs of blank lines. */
export function cleanMultiline(
  value: string,
  field: string,
  max: number,
): string {
  const cleaned = value.trim().replace(/\n{3,}/g, '\n\n');
  if (cleaned.length > max) {
    throw appError('VALIDATION', `${field} must be at most ${max} characters.`);
  }
  return cleaned;
}

/** A track record reads only someone's most recent loans. */
const TRACK_LOAN_LIMIT = 200;

/** A person's recent loans on one side, shaped for lib/track.ts. */
export async function trackLoans(
  ctx: ReadCtx,
  side: 'borrower' | 'owner',
  userId: Id<'users'>,
) {
  const loans = await (
    side === 'borrower'
      ? ctx.db
          .query('loans')
          .withIndex('by_borrower', (q) => q.eq('borrowerId', userId))
      : ctx.db
          .query('loans')
          .withIndex('by_owner', (q) => q.eq('ownerId', userId))
  )
    .order('desc')
    .take(TRACK_LOAN_LIMIT);
  const { LENDLOOP_TIMEZONE } = getConfig();
  return loans.map((loan) => ({
    _id: loan._id as string,
    _creationTime: loan._creationTime,
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    ...(loan.returnedAt !== undefined
      ? { returnedOn: todayIn(LENDLOOP_TIMEZONE, loan.returnedAt) }
      : {}),
    ...(loan.decidedAt !== undefined ? { decidedAt: loan.decidedAt } : {}),
    ...(loan.declineReason ? { declineReason: loan.declineReason } : {}),
  }));
}
