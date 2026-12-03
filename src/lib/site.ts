/**
 * What the site says about itself to search engines and link previews.
 * The public origin comes from NEXT_PUBLIC_SITE_URL, then Vercel's production
 * domain, so absolute URLs (og:image, canonical, sitemap) are never localhost
 * in a deployed build.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000');

export const SITE_NAME = 'LendLoop';

export const SITE_TITLE =
  'LendLoop: borrow and lend tools with your neighbours';

export const SITE_DESCRIPTION =
  'A neighbourhood tool library. Borrow a drill, ladder or tent for the days you need it, lend what you don’t use, and let LendLoop handle the reminders.';

/** Signed-in areas: kept out of search results and the crawl. */
export const PRIVATE_PATHS = [
  '/board',
  '/listings',
  '/requests',
  '/incoming',
  '/admin',
] as const;

/** Who made it: credited in the footer, the page metadata and the JSON-LD. */
export const AUTHOR = {
  name: 'Sabbir Rahman Bhuiyan',
  url: 'https://sabbirbhuiyan.com',
  email: 'sabbir0806@gmail.com',
} as const;
