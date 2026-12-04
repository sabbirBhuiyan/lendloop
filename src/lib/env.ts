import { z } from 'zod';

import { convexSiteUrl } from './convex-site-url';

// Zod compiles validators with new Function() when it can, and finds out by
// trying. The CSP (src/proxy.ts) forbids eval, so each page load would log
// a blocked attempt; validating a handful of values doesn't need the speed.
z.config({ jitless: true });

/**
 * Browser-safe configuration. Only NEXT_PUBLIC_* values belong here; they
 * are inlined into the client bundle at build time. Server secrets
 * (CLERK_SECRET_KEY) are read by Clerk's own server code, never here.
 */
const schema = z.object({
  convexUrl: z.url({
    message: 'NEXT_PUBLIC_CONVEX_URL must be set (see README)',
  }),
  convexSiteUrl: z.url({
    message: 'NEXT_PUBLIC_CONVEX_SITE_URL must be set (see README)',
  }),
});

export const publicEnv = schema.parse({
  // Must be referenced literally for Next.js to inline it.
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL,
  convexSiteUrl: convexSiteUrl(
    process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
    process.env.NEXT_PUBLIC_CONVEX_URL,
  ),
});
