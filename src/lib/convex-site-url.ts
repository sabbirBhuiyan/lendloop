/**
 * Where the Convex deployment serves HTTP actions (photo uploads). `convex
 * dev` writes NEXT_PUBLIC_CONVEX_SITE_URL; on a host that only has the
 * client URL, a cloud deployment's `.convex.cloud` has a `.convex.site` twin.
 */
export function convexSiteUrl(
  siteUrl: string | undefined,
  clientUrl: string | undefined,
): string | undefined {
  if (siteUrl) return siteUrl;
  if (!clientUrl) return undefined;
  try {
    const url = new URL(clientUrl);
    if (!url.hostname.endsWith('.convex.cloud')) return undefined;
    url.hostname = url.hostname.replace(/\.convex\.cloud$/, '.convex.site');
    return url.origin;
  } catch {
    return undefined;
  }
}
