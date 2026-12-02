import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SkeletonRows } from '@/components/ui/primitives';
import { BoardView } from '@/features/board/board-view';

export const metadata: Metadata = { title: 'Board' };

export default function BoardPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <BoardView />
    </Suspense>
  );
}
