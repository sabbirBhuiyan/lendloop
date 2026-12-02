import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SkeletonRows } from '@/components/ui/primitives';
import { MyListingsView } from '@/features/tools/my-listings-view';

export const metadata: Metadata = { title: 'My listings' };

export default function ListingsPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <MyListingsView />
    </Suspense>
  );
}
