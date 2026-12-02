import { clerkMiddleware } from '@clerk/nextjs/server';

/**
 * Next.js 16 `proxy` (formerly middleware). Runs Clerk's session handling
 * and sets the Content-Security-Policy. It deliberately does no path-based
 * auth: Clerk now recommends resource-based checks, and here the resources
 * live in Convex, where every function checks identity and role itself.
 * The signed-in layout also calls `auth.protect()` for a fast redirect.
 */
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? '';
const convexOrigins = convexUrl
  ? [convexUrl, convexUrl.replace(/^http/, 'ws')]
  : [];

export default clerkMiddleware({
  // Clerk merges its own required sources (Frontend API, img.clerk.com,
  // Cloudflare challenges...) with ours. Shipped as Report-Only and
  // promoted to enforcing after a staging soak: see README → Production.
  contentSecurityPolicy: {
    reportOnly: true,
    directives: {
      'connect-src': convexOrigins,
      'frame-ancestors': ["'none'"],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
    },
  },
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files unless found in search params.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
