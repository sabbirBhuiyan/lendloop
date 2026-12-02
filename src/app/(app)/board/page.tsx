import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SkeletonList } from '@/components/ui/primitives';
import { BoardView } from '@/features/board/board-view';

export const metadata: Metadata = { title: 'Board' };

export default function BoardPage() {
  return (
    <Suspense fallback={<SkeletonList />}>
      <BoardView />
    </Suspense>
  );
}
