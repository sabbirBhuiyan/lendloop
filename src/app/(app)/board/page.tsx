import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SkeletonRows } from '@/components/ui/primitives';
import { BoardView } from '@/features/board/board-view';

export const metadata: Metadata = { title: 'Board' };

// Rendered only once Convex confirms the session in the browser (AppShell),
// so dev-time instant-navigation validation cannot reach this segment.
export const instant = false;

export default function BoardPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <BoardView />
    </Suspense>
  );
}
