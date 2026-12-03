import type { MetadataRoute } from 'next';

import { SITE_DESCRIPTION } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LendLoop',
    short_name: 'LendLoop',
    description: SITE_DESCRIPTION,
    id: '/',
    start_url: '/board',
    scope: '/',
    lang: 'en-GB',
    categories: ['lifestyle', 'utilities'],
    display: 'standalone',
    background_color: '#f5f1ea',
    theme_color: '#f5f1ea',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
