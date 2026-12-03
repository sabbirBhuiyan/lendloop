import { v } from 'convex/values';

import { internalMutation, query } from './_generated/server';
import { advanceClock, readToday } from './lib/clock';

/** Cron target: keeps the `clock` document on today's date. */
export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    await advanceClock(ctx);
  },
});

/**
 * The community's "today" (LENDLOOP_TIMEZONE), so the date picker agrees
 * with the server about which days are past. A browser in another time
 * zone can be a day ahead or behind.
 */
// eslint-disable-next-line @convex-dev/require-access-control -- public by design: a calendar date, nothing private
export const today = query({
  args: {},
  returns: v.string(),
  handler: async (ctx) => await readToday(ctx),
});
