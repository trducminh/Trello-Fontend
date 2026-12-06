'use client';

import { Suspense } from 'react';
import { BoardSkeleton, BoardView } from '@/components/board/BoardView';

export default function BoardPage({ params }: { params: { boardId: string } }) {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <BoardView boardId={params.boardId} />
    </Suspense>
  );
}
