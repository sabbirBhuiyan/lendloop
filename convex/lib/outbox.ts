import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { LoanEventType } from './domain';
import { log } from './log';
import type { Party } from './validators';

/** Who needs to hear about each event. */
const RECIPIENT: Record<LoanEventType, Party> = {
  'loan.requested': 'lender',
  'loan.cancelled': 'lender',
  'loan.approved': 'borrower',
  'loan.declined': 'borrower',
  'loan.returned': 'borrower',
};

/**
 * Record a loan event in the outbox and schedule its delivery.
 *
 * Runs inside the caller's mutation: if the state change rolls back, so does
 * the event, and if it commits the event is guaranteed to exist. Convex
 * mutations cannot call the network, so delivery happens in a scheduled
 * action (`outbox.deliver`) that is also only scheduled on commit.
 */
export async function enqueueLoanEvent(
  ctx: MutationCtx,
  type: LoanEventType,
  loanId: Id<'loans'>,
): Promise<Id<'outbox'>> {
  const now = Date.now();
  const outboxId = await ctx.db.insert('outbox', {
    type,
    loanId,
    recipient: RECIPIENT[type],
    status: 'pending',
    attempts: 0,
    nextAttemptAt: now,
  });
  await ctx.scheduler.runAfter(0, internal.outbox.deliver, { outboxId });
  // Every loan transition passes through here: one line per state change.
  log.info('loan.event_queued', { type, loanId, outboxId });
  return outboxId;
}

/** Outbound event id. Stable across retries so n8n can de-duplicate. */
export const eventIdFor = (outboxId: Id<'outbox'>): string => `evt_${outboxId}`;
