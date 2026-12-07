import type { NextConfig } from 'next';

import { convexSiteUrl } from './src/lib/convex-site-url';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  // Ignored by browsers over plain HTTP (local dev); effective once on HTTPS.
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

/**
 * Listing photos are served by a Convex HTTP action (GET /photos/<key>).
 * The image optimiser may fetch from that one origin and path only, with no
 * query strings and no redirects, so it can't be pointed at anything else.
 */
const siteUrl = convexSiteUrl(
  process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
  process.env.NEXT_PUBLIC_CONVEX_URL,
);
const photoOrigin = siteUrl ? new URL(siteUrl) : null;
// The local Convex backend is on 127.0.0.1, which Next refuses to fetch by
// default; allowed only when Convex itself is local.
const isLocalConvex =
  photoOrigin !== null &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(photoOrigin.hostname);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  agentRules: false,
  images: {
    remotePatterns: photoOrigin
      ? [
          {
            protocol: photoOrigin.protocol === 'https:' ? 'https' : 'http',
            hostname: photoOrigin.hostname,
            port: photoOrigin.port,
            pathname: '/photos/**',
            search: '',
          },
        ]
      : [],
    // 75 for thumbnails, 85 for photos shown large (and full screen).
    qualities: [75, 85],
    // Exact fits for the small photos at 1x, 2x and 3x: the 48 px cover
    // thumbnail and the 88 px strip. Large photos use the device sizes.
    imageSizes: [48, 88, 96, 144, 176, 264],
    maximumRedirects: 0,
    // Resized copies are kept for the longer of this and the photo's own
    // max-age (also an hour). There's no purge, so this is how long a
    // deleted photo can linger.
    minimumCacheTTL: 3600,
    dangerouslyAllowLocalIP: isLocalConvex,
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Email images load each time a message is opened; they rarely change.
      {
        source: '/email/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
