import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/lib/site';

/** Only the public page: everything else is behind sign-in. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: new URL('/', SITE_URL).toString(),
      changeFrequency: 'daily',
      priority: 1,
    },
  ];
}
