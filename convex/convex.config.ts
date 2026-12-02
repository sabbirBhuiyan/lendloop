import rateLimiter from '@convex-dev/rate-limiter/convex.config.js';
import { defineApp } from 'convex/server';
import { v } from 'convex/values';

/**
 * Declared environment variables give functions a typed `env` object and
 * make `npx convex deploy` fail early when a required value is missing.
 * Values are set per deployment with `npx convex env set` and never
 * committed. Semantic checks (URL shape, secret length, time zone) live in
 * convex/lib/config.ts.
 */
const app = defineApp({
  env: {
    // Required: Convex verifies Clerk JWTs against this issuer.
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    // Public URL of the Next.js app, used for links in notifications.
    APP_URL: v.optional(v.string()),
    // IANA zone defining "today" for due dates and reminders. Default UTC.
    LENDLOOP_TIMEZONE: v.optional(v.string()),
    // Convex -> n8n request notifications. Unset = events wait in the outbox.
    N8N_LOAN_EVENTS_WEBHOOK_URL: v.optional(v.string()),
    LENDLOOP_TO_N8N_SECRET: v.optional(v.string()),
    // n8n -> Convex calls to /n8n/*. Unset = endpoints answer 503.
    N8N_TO_LENDLOOP_SECRET: v.optional(v.string()),
    // Still accepted during a secret rotation; remove once n8n is updated.
    N8N_TO_LENDLOOP_SECRET_PREVIOUS: v.optional(v.string()),
  },
});

app.use(rateLimiter);

export default app;
