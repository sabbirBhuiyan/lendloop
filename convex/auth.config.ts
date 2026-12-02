import type { AuthConfig } from 'convex/server';

import { env } from './_generated/server';

/**
 * Convex verifies Clerk-issued JWTs (signature, issuer, audience "convex",
 * expiry) before any function sees `ctx.auth`. CLERK_JWT_ISSUER_DOMAIN is
 * declared as required in convex.config.ts, so a deploy without it fails.
 */
export default {
  providers: [
    {
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: 'convex',
    },
  ],
} satisfies AuthConfig;
