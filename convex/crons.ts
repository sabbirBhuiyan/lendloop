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

// Photos uploaded but never saved to a listing (a closed tab) are deleted
// after an hour; see photos.ts.
crons.interval(
  'sweep unsaved photos',
  { minutes: 30 },
  internal.photos.sweepPending,
  {},
);

export default crons;
