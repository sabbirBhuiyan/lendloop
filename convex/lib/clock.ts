/**
 * "Today" for loan rules, in the community's time zone.
 *
 * Queries must not read Date.now(): Convex re-runs a subscribed query only
 * when data it read changes, so a time-dependent answer ("is this loan
 * overdue?") would silently go stale, and time reads defeat the query
 * cache. Instead a cron stores the current calendar date in the `clock`
 * table; queries read that document, so every subscribed board re-renders
 * exactly once when the date rolls over.
 *
 * Mutations and actions run once (no subscription), so they use the real
 * clock via `computeToday()`.
 */
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { getConfig } from './config';
import { todayIn } from './dates';

export function computeToday(nowMs: number = Date.now()): string {
  return todayIn(getConfig().LENDLOOP_TIMEZONE, nowMs);
}

async function clockRow(ctx: QueryCtx | MutationCtx) {
  return await ctx.db
    .query('clock')
    .withIndex('by_key', (q) => q.eq('key', 'today'))
    .unique();
}

/**
 * Before the clock row exists nothing is time-dependent: the row is created
 * on every sign-in (`users.syncCurrent`), by the seed and by the cron, so it
 * always exists before the first tool or loan can. The epoch date keeps
 * every tool "available" in that window, without reading the time here.
 */
const CLOCK_NOT_STARTED = '1970-01-01';

export async function readToday(ctx: QueryCtx): Promise<string> {
  const row = await clockRow(ctx);
  return row?.date ?? CLOCK_NOT_STARTED;
}

/** Called by the cron. Writes only when the date actually changes. */
export async function advanceClock(ctx: MutationCtx): Promise<string> {
  const date = computeToday();
  const row = await clockRow(ctx);
  if (!row) await ctx.db.insert('clock', { key: 'today', date });
  else if (row.date !== date) await ctx.db.patch('clock', row._id, { date });
  return date;
}
