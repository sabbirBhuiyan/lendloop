import { cronJobs } from 'convex/server';

import { internal } from './_generated/api';

const crons = cronJobs();

// Keeps the stored calendar date current so time-dependent queries
// (availability, overdue) refresh reactively at midnight. See lib/clock.ts.
crons.interval(
  'advance calendar date',
  { minutes: 5 },
  internal.clock.tick,
  {},
);

// Safety net for the outbox: re-schedules deliveries that were lost (e.g. a
// deploy mid-retry) and recovers expired leases. Normal delivery does not
// depend on this cron.
crons.interval(
  'sweep notification outbox',
  { minutes: 5 },
  internal.outbox.sweep,
  {},
);

export default crons;
