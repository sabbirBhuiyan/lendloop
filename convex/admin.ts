import { v } from 'convex/values';

import { internal } from './_generated/api';
import { adminMutation, adminQuery } from './lib/auth';
import { readToday } from './lib/clock';
import { LIMITS } from './lib/domain';
import { appError } from './lib/errors';
import { daysOverdue, loanPhase } from './lib/loanRules';
import {
  cleanText,
  declinePendingRequests,
  getActiveTool,
  publicPerson,
  recentActivity,
} from './lib/model';
import { eventIdFor } from './lib/outbox';
import { getConfig } from './lib/config';
import { log } from './lib/log';
import { deleteToolPhotos } from './lib/photos';

function isOutboundConfigured(): boolean {
  try {
    const config = getConfig();
    return Boolean(
      config.N8N_LOAN_EVENTS_WEBHOOK_URL && config.LENDLOOP_TO_N8N_SECRET,
    );
  } catch {
    return false;
  }
}

const LIST_LIMIT = 200;

export const listLoans = adminQuery({
  args: {},
  handler: async (ctx) => {
    const loans = await ctx.db.query('loans').order('desc').take(LIST_LIMIT);
    const date = await readToday(ctx);
    return await Promise.all(
      loans.map(async (loan) => {
        const tool = await ctx.db.get('tools', loan.toolId);
        const phase = loanPhase(loan, date);
        return {
          _id: loan._id,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          phase,
          daysOverdue:
            phase === 'overdue' ? daysOverdue(loan.endDate, date) : 0,
          toolName: tool?.name ?? 'Deleted tool',
          lender: await publicPerson(ctx, loan.ownerId),
          borrower: await publicPerson(ctx, loan.borrowerId),
          activity: await recentActivity(ctx, loan._id, 3),
        };
      }),
    );
  },
});

/** Admins see emails (moderation needs a contact); nobody else does. */
export const listUsers = adminQuery({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query('users').order('desc').take(LIST_LIMIT);
    return await Promise.all(
      users.map(async (user) => ({
        _id: user._id,
        displayName: user.displayName,
        email: user.email ?? null,
        role: user.role,
        isTrustedLender: user.isTrustedLender,
        activeListings: (
          await ctx.db
            .query('tools')
            .withIndex('by_owner_status', (q) =>
              q.eq('ownerId', user._id).eq('status', 'active'),
            )
            .take(LIMITS.maxActiveListingsPerUser)
        ).length,
        isSelf: user._id === ctx.viewer._id,
      })),
    );
  },
});

export const setTrustedLender = adminMutation({
  args: {
    userId: v.id('users'),
    isTrusted: v.boolean(),
    /** Optional, for the audit log: why the badge was given or taken. */
    reason: v.optional(v.string()),
  },
  handler: async (ctx, { userId, isTrusted, reason }) => {
    const cleanedReason =
      reason === undefined
        ? ''
        : cleanText(reason, 'Reason', { max: LIMITS.trustReasonMax });
    const user = await ctx.db.get('users', userId);
    if (!user) throw appError('NOT_FOUND', 'User not found.');
    if (user.isTrustedLender === isTrusted) return;
    await ctx.db.patch('users', userId, { isTrustedLender: isTrusted });
    const action = isTrusted
      ? 'user.trusted_lender_granted'
      : 'user.trusted_lender_revoked';
    await ctx.db.insert('auditLog', {
      actorId: ctx.viewer._id,
      action,
      targetId: userId,
      ...(cleanedReason ? { reason: cleanedReason } : {}),
    });
    // The reason stays in the audit table; logs get ids only.
    log.info(`admin.${action}`, { actorId: ctx.viewer._id, targetId: userId });
  },
});

/**
 * Moderation removal of any listing. Requires a reason (audited). Pending
 * requests are declined; an in-progress loan stays open so the borrower can
 * still return the tool and the lender can confirm it.
 */
export const removeTool = adminMutation({
  args: { toolId: v.id('tools'), reason: v.string() },
  handler: async (ctx, { toolId, reason }) => {
    const tool = await getActiveTool(ctx, toolId);
    const cleanedReason = cleanText(reason, 'Reason', {
      min: LIMITS.removalReasonMin,
      max: LIMITS.removalReasonMax,
    });
    await declinePendingRequests(ctx, toolId, 'listing_removed');
    await ctx.db.patch('tools', tool._id, {
      status: 'removed',
      updatedAt: Date.now(),
    });
    // A removed listing's photos may be the very reason it was removed.
    await deleteToolPhotos(ctx, tool._id);
    await ctx.db.insert('auditLog', {
      actorId: ctx.viewer._id,
      action: 'tool.removed_by_admin',
      targetId: toolId,
      reason: cleanedReason,
    });
    // The reason stays in the audit table; logs get ids only.
    log.info('admin.tool.removed_by_admin', {
      actorId: ctx.viewer._id,
      targetId: toolId,
    });
  },
});

export const automationHealth = adminQuery({
  args: {},
  handler: async (ctx) => {
    const [pending, delivering, dead] = await Promise.all(
      (['pending', 'delivering', 'dead'] as const).map((status) =>
        ctx.db
          .query('outbox')
          .withIndex('by_status_next', (q) => q.eq('status', status))
          .order('desc')
          .take(50),
      ),
    );
    const failures = await ctx.db
      .query('workflowFailures')
      .order('desc')
      .take(20);
    const delivered = await ctx.db
      .query('outbox')
      .withIndex('by_status_next', (q) => q.eq('status', 'delivered'))
      .order('desc')
      .take(1);

    return {
      counts: {
        pending: pending.length,
        delivering: delivering.length,
        dead: dead.length,
      },
      // A timestamp, not an age: queries must not read the clock.
      oldestPendingSince:
        pending.length > 0
          ? Math.min(...pending.map((event) => event._creationTime))
          : null,
      isWebhookConfigured: isOutboundConfigured(),
      lastDeliveredAt: delivered[0]?.deliveredAt ?? null,
      deadLetters: dead.slice(0, 20).map((event) => ({
        _id: event._id,
        eventId: eventIdFor(event._id),
        type: event.type,
        attempts: event.attempts,
        lastError: event.lastError ?? null,
        createdAt: event._creationTime,
      })),
      workflowFailures: failures.map((failure) => ({
        _id: failure._id,
        workflowName: failure.workflowName,
        failedNode: failure.failedNode ?? null,
        message: failure.message,
        occurredAt: failure.occurredAt,
      })),
    };
  },
});

/** Counts stop here; the strip shows "100+". */
const ATTENTION_CAP = 100;
/** n8n prunes failed runs after 7 days; the strip looks back as far. */
const RECENT_FAILURE_DAYS = 7;

/**
 * What needs an admin now, as counts for the strip at the top of Admin.
 * Each read is bounded and uses an index; nothing personal is returned.
 */
export const attention = adminQuery({
  args: {},
  returns: v.object({
    failedDeliveries: v.number(),
    recentFailedRuns: v.number(),
    overdueLoans: v.number(),
    isWebhookConfigured: v.boolean(),
    oldestQueuedSince: v.union(v.number(), v.null()),
    cap: v.number(),
  }),
  handler: async (ctx) => {
    const today = await readToday(ctx);
    const since =
      Date.parse(`${today}T00:00:00Z`) - RECENT_FAILURE_DAYS * 86_400_000;
    const [dead, failures, overdue, queued] = await Promise.all([
      ctx.db
        .query('outbox')
        .withIndex('by_status_next', (q) => q.eq('status', 'dead'))
        .take(ATTENTION_CAP + 1),
      ctx.db
        .query('workflowFailures')
        .order('desc')
        .take(ATTENTION_CAP + 1),
      ctx.db
        .query('loans')
        .withIndex('by_status_endDate', (q) =>
          q.eq('status', 'approved').lt('endDate', today),
        )
        .take(ATTENTION_CAP + 1),
      ctx.db
        .query('outbox')
        .withIndex('by_status_next', (q) => q.eq('status', 'pending'))
        .take(50),
    ]);
    return {
      failedDeliveries: dead.length,
      recentFailedRuns: failures.filter((run) => run.occurredAt >= since)
        .length,
      overdueLoans: overdue.length,
      isWebhookConfigured: isOutboundConfigured(),
      // A timestamp, not an age: queries must not read the clock.
      oldestQueuedSince:
        queued.length > 0
          ? Math.min(...queued.map((event) => event._creationTime))
          : null,
      cap: ATTENTION_CAP,
    };
  },
});

/** Re-queue a dead-lettered event (e.g. after fixing n8n configuration). */
export const retryDelivery = adminMutation({
  args: { outboxId: v.id('outbox') },
  handler: async (ctx, { outboxId }) => {
    const event = await ctx.db.get('outbox', outboxId);
    if (!event) throw appError('NOT_FOUND', 'Event not found.');
    if (event.status !== 'dead') {
      throw appError('CONFLICT', 'Only failed deliveries can be retried.');
    }
    await ctx.db.patch('outbox', outboxId, {
      status: 'pending',
      attempts: 0,
      nextAttemptAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.outbox.deliver, { outboxId });
    await ctx.db.insert('auditLog', {
      actorId: ctx.viewer._id,
      action: 'outbox.retried',
      targetId: outboxId,
    });
    log.info('admin.outbox.retried', {
      actorId: ctx.viewer._id,
      targetId: outboxId,
    });
  },
});

export const auditLog = adminQuery({
  args: {},
  handler: async (ctx) => {
    const entries = await ctx.db.query('auditLog').order('desc').take(50);
    return await Promise.all(
      entries.map(async (entry) => ({
        _id: entry._id,
        at: entry._creationTime,
        action: entry.action,
        reason: entry.reason ?? null,
        actor: entry.actorId
          ? (await publicPerson(ctx, entry.actorId)).displayName
          : 'System (CLI)',
      })),
    );
  },
});
