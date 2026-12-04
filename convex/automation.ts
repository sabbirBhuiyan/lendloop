/**
 * Internal functions behind the signed /n8n/* HTTP endpoints. Not callable
 * from browsers. Every write-back is idempotent: n8n retries (node retries,
 * re-runs, manual replays) can deliver the same report many times.
 */
import { v } from 'convex/values';

import { internalMutation, internalQuery } from './_generated/server';
import { getConfig } from './lib/config';
import { isIsoDate } from './lib/dates';
import { daysOverdue, reminderKeyFor } from './lib/loanRules';
import { log } from './lib/log';

const OVERDUE_BATCH_LIMIT = 200;
const MESSAGE_MAX = 500;

export type OverdueLoan = {
  loanId: string;
  reminderKey: string;
  dueDate: string;
  daysOverdue: number;
  tool: { name: string };
  borrower: { email: string; firstName: string };
  lender: { firstName: string };
  actionUrl: string;
};

/**
 * Overdue loans that still need today's reminder. Loans already reminded
 * successfully today are excluded, so a re-run of the daily workflow does
 * not email anyone twice. Failed reminders are included again (retry).
 */
export const overdueLoans = internalQuery({
  args: { date: v.string() },
  handler: async (ctx, { date }) => {
    const loans = await ctx.db
      .query('loans')
      .withIndex('by_status_endDate', (q) =>
        q.eq('status', 'approved').lt('endDate', date),
      )
      .take(OVERDUE_BATCH_LIMIT);

    const actionUrl = new URL('/requests', getConfig().APP_URL).toString();
    const due: OverdueLoan[] = [];
    let skippedNoEmail = 0;
    for (const loan of loans) {
      const reminderKey = reminderKeyFor(loan._id, date);
      const existing = await ctx.db
        .query('reminders')
        .withIndex('by_key', (q) => q.eq('reminderKey', reminderKey))
        .unique();
      if (existing?.status === 'sent') continue;

      const [borrower, lender, tool] = await Promise.all([
        ctx.db.get('users', loan.borrowerId),
        ctx.db.get('users', loan.ownerId),
        ctx.db.get('tools', loan.toolId),
      ]);
      if (!borrower?.email) {
        skippedNoEmail++;
        continue;
      }
      due.push({
        loanId: loan._id,
        reminderKey,
        dueDate: loan.endDate,
        daysOverdue: daysOverdue(loan.endDate, date),
        tool: { name: tool?.name ?? 'a borrowed tool' },
        borrower: { email: borrower.email, firstName: borrower.displayName },
        lender: { firstName: lender?.displayName ?? 'the owner' },
        actionUrl,
      });
    }
    return {
      loans: due,
      skippedNoEmail,
      hasMore: loans.length === OVERDUE_BATCH_LIMIT,
    };
  },
});

type WriteResult = 'created' | 'updated' | 'duplicate' | 'not_found';

export const recordReminder = internalMutation({
  args: {
    reminderKey: v.string(),
    status: v.union(v.literal('sent'), v.literal('failed')),
    channel: v.string(),
  },
  handler: async (
    ctx,
    { reminderKey, status, channel },
  ): Promise<WriteResult> => {
    const [rawLoanId, date] = reminderKey.split(':');
    const loanId = rawLoanId ? ctx.db.normalizeId('loans', rawLoanId) : null;
    if (!loanId || !date || !isIsoDate(date)) return 'not_found';
    const loan = await ctx.db.get('loans', loanId);
    if (!loan) return 'not_found';

    const now = Date.now();
    const existing = await ctx.db
      .query('reminders')
      .withIndex('by_key', (q) => q.eq('reminderKey', reminderKey))
      .unique();

    let result: WriteResult;
    if (!existing) {
      await ctx.db.insert('reminders', {
        loanId,
        reminderKey,
        status,
        channel,
        reportCount: 1,
        updatedAt: now,
      });
      result = 'created';
    } else if (existing.status === 'sent') {
      // A sent reminder is final; a late "failed" report must not regress it.
      await ctx.db.patch('reminders', existing._id, {
        reportCount: existing.reportCount + 1,
      });
      return 'duplicate';
    } else {
      await ctx.db.patch('reminders', existing._id, {
        status,
        channel,
        reportCount: existing.reportCount + 1,
        updatedAt: now,
      });
      result = status === existing.status ? 'duplicate' : 'updated';
    }

    const idempotencyKey = `reminder:${reminderKey}:${status}`;
    const activity = await ctx.db
      .query('activity')
      .withIndex('by_key', (q) => q.eq('idempotencyKey', idempotencyKey))
      .unique();
    if (!activity) {
      await ctx.db.insert('activity', {
        loanId,
        kind: status === 'sent' ? 'reminder_sent' : 'reminder_failed',
        idempotencyKey,
        recipient: 'borrower',
        channel,
        occurredAt: now,
      });
    }
    log.info('automation.reminder_recorded', { loanId, status, result });
    return result;
  },
});

export const recordNotification = internalMutation({
  args: {
    eventId: v.string(),
    status: v.union(v.literal('sent'), v.literal('failed')),
    channel: v.string(),
  },
  handler: async (ctx, { eventId, status, channel }): Promise<WriteResult> => {
    const outboxId = eventId.startsWith('evt_')
      ? ctx.db.normalizeId('outbox', eventId.slice(4))
      : null;
    const event = outboxId ? await ctx.db.get('outbox', outboxId) : null;
    if (!event) return 'not_found';

    const idempotencyKey = `notification:${eventId}:${status}`;
    const existing = await ctx.db
      .query('activity')
      .withIndex('by_key', (q) => q.eq('idempotencyKey', idempotencyKey))
      .unique();
    if (existing) return 'duplicate';

    await ctx.db.insert('activity', {
      loanId: event.loanId,
      kind: status === 'sent' ? 'notification_sent' : 'notification_failed',
      idempotencyKey,
      recipient: event.recipient,
      channel,
      occurredAt: Date.now(),
    });
    return 'created';
  },
});

export const recordWorkflowFailure = internalMutation({
  args: {
    executionId: v.string(),
    workflowName: v.string(),
    failedNode: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args): Promise<WriteResult> => {
    const existing = await ctx.db
      .query('workflowFailures')
      .withIndex('by_execution', (q) => q.eq('executionId', args.executionId))
      .unique();
    if (existing) return 'duplicate';
    await ctx.db.insert('workflowFailures', {
      ...args,
      message: args.message.slice(0, MESSAGE_MAX),
      occurredAt: Date.now(),
    });
    log.error('automation.workflow_failed', {
      executionId: args.executionId,
      workflowName: args.workflowName,
      failedNode: args.failedNode,
    });
    return 'created';
  },
});
