import { z } from 'zod';

/**
 * Browser-safe configuration. Only NEXT_PUBLIC_* values belong here; they
 * are inlined into the client bundle at build time. Server secrets
 * (CLERK_SECRET_KEY) are read by Clerk's own server code, never here.
 */
const schema = z.object({
  convexUrl: z.url({
    message: 'NEXT_PUBLIC_CONVEX_URL must be set (see README)',
  }),
});

export const publicEnv = schema.parse({
  // Must be referenced literally for Next.js to inline it.
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL,
});
