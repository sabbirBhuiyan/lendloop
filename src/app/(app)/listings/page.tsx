import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SkeletonRows } from '@/components/ui/primitives';
import { MyListingsView } from '@/features/tools/my-listings-view';

export const metadata: Metadata = { title: 'My listings' };

// Rendered only once Convex confirms the session in the browser (AppShell),
// so dev-time instant-navigation validation cannot reach this segment.
export const instant = false;

export default function ListingsPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <MyListingsView />
    </Suspense>
  );
}
