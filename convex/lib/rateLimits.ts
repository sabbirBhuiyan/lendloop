import { HOUR, RateLimiter } from '@convex-dev/rate-limiter';

import { components } from '../_generated/api';
import type { MutationCtx } from '../_generated/server';
import { appError } from './errors';
import { log } from './log';

/**
 * Per-user limits on actions that make n8n email someone, or that fill
 * storage. Without them a user could request/cancel in a loop and flood a
 * neighbour's inbox through our own notification pipeline, or upload
 * without end. Token buckets allow normal bursts.
 * Transactional: if the mutation fails, the consumed token is rolled back.
 */
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  borrowRequest: { kind: 'token bucket', rate: 10, period: HOUR, capacity: 5 },
  loanUpdate: { kind: 'token bucket', rate: 60, period: HOUR, capacity: 20 },
  listingWrite: { kind: 'token bucket', rate: 30, period: HOUR, capacity: 10 },
  // Storage costs money: a few listings' worth of photos at once, then slow.
  photoUpload: { kind: 'token bucket', rate: 40, period: HOUR, capacity: 12 },
});

export type RateLimitName =
  'borrowRequest' | 'loanUpdate' | 'listingWrite' | 'photoUpload';

export async function enforceRateLimit(
  ctx: MutationCtx,
  name: RateLimitName,
  key: string,
): Promise<void> {
  const { ok, retryAfter } = await rateLimiter.limit(ctx, name, { key });
  if (!ok) {
    // Repeated hits from one key are the signal for abuse dashboards.
    log.warn('rate_limit.hit', { limit: name, userId: key, retryAfter });
    const minutes = Math.max(1, Math.ceil(retryAfter / 60_000));
    throw appError(
      'RATE_LIMITED',
      `You're doing that too often. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    );
  }
}
