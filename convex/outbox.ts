import { v, type Infer } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import {
  internalAction,
  internalMutation,
  type MutationCtx,
} from './_generated/server';
import { getConfig } from './lib/config';
import type { LoanEventType } from './lib/domain';
import { errorFields, log } from './lib/log';
import { eventIdFor } from './lib/outbox';
import {
  EVENT_ID_HEADER,
  SIGNATURE_HEADER,
  signRequest,
} from './lib/signature';

/** Delay before attempt n+1, after attempt n failed (±20% jitter). */
export const RETRY_DELAYS_MS = [
  30_000,
  2 * 60_000,
  10 * 60_000,
  30 * 60_000,
  2 * 60 * 60_000,
] as const;
export const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1;
const LEASE_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ERROR_LENGTH = 200;

/**
 * Versioned contract sent to n8n. Deliberately minimal: the recipient's
 * first name and email, the other party's first name, the tool name, the
 * dates and one link into the app. No other emails, notes or descriptions.
 */
export type LoanEventPayload = {
  schemaVersion: 1;
  eventId: string;
  type: LoanEventType;
  occurredAt: string;
  loanId: string;
  recipient: { role: 'lender' | 'borrower'; email: string; firstName: string };
  tool: { name: string };
  /** The other party, by first name (members see it in the app anyway). */
  lender?: { firstName: string };
  borrower?: { firstName: string };
  period: { start: string; end: string };
  actionUrl: string;
};

const outcomeValidator = v.union(
  v.object({ kind: v.literal('delivered') }),
  v.object({ kind: v.literal('retryable'), error: v.string() }),
  v.object({ kind: v.literal('permanent'), error: v.string() }),
  v.object({ kind: v.literal('undeliverable'), error: v.string() }),
);
type DeliveryOutcome = Infer<typeof outcomeValidator>;

type Claim =
  | { status: 'skip' }
  | { status: 'retry'; error: string }
  | { status: 'undeliverable'; error: string }
  | { status: 'ready'; payload: LoanEventPayload };

async function buildPayload(
  ctx: MutationCtx,
  event: Doc<'outbox'>,
): Promise<Claim> {
  // Read config first: a throw here would roll back the claim, so the
  // attempt would never be counted and the sweep would retry it forever.
  let appUrl: string;
  try {
    appUrl = getConfig().APP_URL;
  } catch {
    return { status: 'retry', error: 'config_invalid' };
  }
  const loan = await ctx.db.get('loans', event.loanId);
  if (!loan) return { status: 'undeliverable', error: 'loan_missing' };
  const recipientId =
    event.recipient === 'lender' ? loan.ownerId : loan.borrowerId;
  const otherId = event.recipient === 'lender' ? loan.borrowerId : loan.ownerId;
  const [tool, recipient, other] = await Promise.all([
    ctx.db.get('tools', loan.toolId),
    ctx.db.get('users', recipientId),
    ctx.db.get('users', otherId),
  ]);
  if (!tool || !recipient || !other)
    return { status: 'undeliverable', error: 'record_missing' };
  if (!recipient.email) {
    return { status: 'undeliverable', error: 'recipient_email_missing' };
  }
  const path = event.recipient === 'lender' ? '/incoming' : '/requests';
  return {
    status: 'ready',
    payload: {
      schemaVersion: 1,
      eventId: eventIdFor(event._id),
      type: event.type,
      occurredAt: new Date(event._creationTime).toISOString(),
      loanId: loan._id,
      recipient: {
        role: event.recipient,
        email: recipient.email,
        firstName: recipient.displayName,
      },
      tool: { name: tool.name },
      ...(event.recipient === 'lender'
        ? { borrower: { firstName: other.displayName } }
        : { lender: { firstName: other.displayName } }),
      period: { start: loan.startDate, end: loan.endDate },
      actionUrl: new URL(path, appUrl).toString(),
    },
  };
}

/**
 * One transaction: take a lease on the event (so concurrent workers cannot
 * both send it) and snapshot the payload. Contact details are read here,
 * at send time, and never stored in the outbox.
 */
export const claimForDelivery = internalMutation({
  args: { outboxId: v.id('outbox') },
  handler: async (ctx, { outboxId }): Promise<Claim> => {
    const event = await ctx.db.get('outbox', outboxId);
    if (!event) return { status: 'skip' };
    const now = Date.now();
    const isLeaseExpired =
      event.status === 'delivering' && (event.leaseExpiresAt ?? 0) < now;
    const isClaimable = event.status === 'pending' || isLeaseExpired;
    if (!isClaimable) return { status: 'skip' };

    // A worker that claimed the event and died without reporting (crash,
    // timeout, deploy) leaves an expired lease. Each claim counts as an
    // attempt, so this cannot loop forever: past the limit it dead-letters.
    if (isLeaseExpired && event.attempts >= MAX_ATTEMPTS) {
      await deadLetter(ctx, event, 'worker_lost', false);
      log.error('outbox.dead_lettered', {
        outboxId,
        type: event.type,
        attempt: event.attempts,
        error: 'worker_lost',
      });
      return { status: 'skip' };
    }

    await ctx.db.patch('outbox', outboxId, {
      status: 'delivering',
      attempts: event.attempts + 1,
      leaseExpiresAt: now + LEASE_MS,
    });
    return await buildPayload(ctx, event);
  },
});

function classifyStatus(status: number): DeliveryOutcome {
  if (status >= 200 && status < 300) return { kind: 'delivered' };
  if (status === 408 || status === 429 || status >= 500) {
    return { kind: 'retryable', error: `http_${status}` };
  }
  // Other 4xx (bad signature, unknown webhook...) mean misconfiguration.
  // Retrying would not help; dead-letter so an admin sees it.
  return { kind: 'permanent', error: `http_${status}` };
}

async function send(
  outboxId: Id<'outbox'>,
  payload: LoanEventPayload,
): Promise<DeliveryOutcome> {
  let config;
  try {
    config = getConfig();
  } catch {
    return { kind: 'retryable', error: 'config_invalid' };
  }
  const url = config.N8N_LOAN_EVENTS_WEBHOOK_URL;
  const secret = config.LENDLOOP_TO_N8N_SECRET;
  if (!url || !secret)
    return { kind: 'retryable', error: 'webhook_not_configured' };

  const body = JSON.stringify(payload);
  const signature = await signRequest({
    secret,
    method: 'POST',
    path: new URL(url).pathname,
    body,
    timestamp: Math.floor(Date.now() / 1000),
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [SIGNATURE_HEADER]: signature,
        [EVENT_ID_HEADER]: payload.eventId,
      },
      body,
      signal: controller.signal,
      redirect: 'error',
    });
    await response.body?.cancel();
    return classifyStatus(response.status);
  } catch (error: unknown) {
    const isTimeout = error instanceof Error && error.name === 'AbortError';
    log.warn('outbox.network_error', { outboxId, isTimeout });
    return {
      kind: 'retryable',
      error: isTimeout ? 'timeout' : 'network_error',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Scheduled by `enqueueLoanEvent`; the only place that calls the network. */
export const deliver = internalAction({
  args: { outboxId: v.id('outbox') },
  handler: async (ctx, { outboxId }) => {
    const claim = await ctx.runMutation(internal.outbox.claimForDelivery, {
      outboxId,
    });
    if (claim.status === 'skip') return;
    let outcome: DeliveryOutcome;
    if (claim.status === 'retry') {
      outcome = { kind: 'retryable', error: claim.error };
    } else if (claim.status === 'undeliverable') {
      outcome = { kind: 'undeliverable', error: claim.error };
    } else {
      try {
        outcome = await send(outboxId, claim.payload);
      } catch (error: unknown) {
        // Anything send() did not anticipate still ends in a recorded,
        // counted attempt rather than an action that dies mid-lease.
        log.error('outbox.send_failed', { outboxId, ...errorFields(error) });
        outcome = { kind: 'retryable', error: 'unexpected_error' };
      }
    }
    await ctx.runMutation(internal.outbox.complete, { outboxId, outcome });
  },
});

export const complete = internalMutation({
  args: { outboxId: v.id('outbox'), outcome: outcomeValidator },
  handler: async (ctx, { outboxId, outcome }) => {
    const event = await ctx.db.get('outbox', outboxId);
    if (!event || event.status !== 'delivering') return;
    const fields = { outboxId, type: event.type, attempt: event.attempts };

    if (outcome.kind === 'delivered') {
      await ctx.db.patch('outbox', outboxId, {
        status: 'delivered',
        deliveredAt: Date.now(),
        leaseExpiresAt: undefined,
        lastError: undefined,
      });
      log.info('outbox.delivered', fields);
      return;
    }

    const error = outcome.error.slice(0, MAX_ERROR_LENGTH);
    if (outcome.kind === 'retryable' && event.attempts < MAX_ATTEMPTS) {
      const base =
        RETRY_DELAYS_MS[
          Math.min(event.attempts - 1, RETRY_DELAYS_MS.length - 1)
        ];
      const delay = Math.round(base * (0.8 + Math.random() * 0.4));
      await ctx.db.patch('outbox', outboxId, {
        status: 'pending',
        nextAttemptAt: Date.now() + delay,
        leaseExpiresAt: undefined,
        lastError: error,
      });
      await ctx.scheduler.runAfter(delay, internal.outbox.deliver, {
        outboxId,
      });
      log.warn('outbox.retry_scheduled', { ...fields, error, delayMs: delay });
      return;
    }

    await deadLetter(ctx, event, error, outcome.kind === 'undeliverable');
    log.error('outbox.dead_lettered', { ...fields, error });
  },
});

async function deadLetter(
  ctx: MutationCtx,
  event: Doc<'outbox'>,
  error: string,
  isUndeliverable: boolean,
): Promise<void> {
  await ctx.db.patch('outbox', event._id, {
    status: 'dead',
    leaseExpiresAt: undefined,
    lastError: error,
  });
  const idempotencyKey = `outbox:${event._id}:dead:${event.attempts}`;
  const existing = await ctx.db
    .query('activity')
    .withIndex('by_key', (q) => q.eq('idempotencyKey', idempotencyKey))
    .unique();
  if (!existing) {
    await ctx.db.insert('activity', {
      loanId: event.loanId,
      kind: isUndeliverable
        ? 'notification_undeliverable'
        : 'notification_failed',
      idempotencyKey,
      recipient: event.recipient,
      occurredAt: Date.now(),
    });
  }
}

/**
 * Safety net (cron): re-schedule events whose scheduled delivery never ran
 * (e.g. a deploy during a retry) and recover expired leases.
 */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const stalePending = await ctx.db
      .query('outbox')
      .withIndex('by_status_next', (q) =>
        q.eq('status', 'pending').lte('nextAttemptAt', now - LEASE_MS),
      )
      .take(50);
    const stuck = (
      await ctx.db
        .query('outbox')
        .withIndex('by_status_next', (q) => q.eq('status', 'delivering'))
        .take(50)
    ).filter((event) => (event.leaseExpiresAt ?? 0) < now);

    for (const event of [...stalePending, ...stuck]) {
      await ctx.scheduler.runAfter(0, internal.outbox.deliver, {
        outboxId: event._id,
      });
    }
    if (stalePending.length + stuck.length > 0) {
      log.warn('outbox.sweep_rescheduled', {
        pending: stalePending.length,
        stuck: stuck.length,
      });
    }
  },
});
