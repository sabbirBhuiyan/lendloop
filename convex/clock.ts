import { internalMutation } from './_generated/server';
import { advanceClock } from './lib/clock';

/** Cron target: keeps the `clock` document on today's date. */
export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    await advanceClock(ctx);
  },
});
