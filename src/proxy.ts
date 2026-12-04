import { clerkMiddleware } from '@clerk/nextjs/server';

import { convexSiteUrl } from './lib/convex-site-url';

/**
 * Next.js 16 `proxy` (formerly middleware). Runs Clerk's session handling
 * and sets the Content-Security-Policy. It deliberately does no path-based
 * auth: Clerk now recommends resource-based checks, and here the resources
 * live in Convex, where every function checks identity and role itself.
 * Signed out, the app shell shows a sign-in card instead of the page.
 */
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? '';
// Queries over the websocket; photo uploads to the HTTP actions (.site).
const siteUrl = convexSiteUrl(
  process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
  convexUrl,
);
const convexOrigins = [
  ...(convexUrl ? [convexUrl, convexUrl.replace(/^http/, 'ws')] : []),
  ...(siteUrl ? [siteUrl] : []),
];

export default clerkMiddleware({
  signInUrl: '/sign-in',
  signUpUrl: '/sign-up',
  // Clerk merges its own required sources (Frontend API, img.clerk.com,
  // Cloudflare challenges...) with ours. Shipped as Report-Only and
  // promoted to enforcing after a staging soak: see README → Production.
  contentSecurityPolicy: {
    reportOnly: true,
    directives: {
      'connect-src': convexOrigins,
      // Photos are served by Next's image optimiser ('self'); blob: is the
      // preview of a photo while it uploads.
      'img-src': ['blob:'],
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
