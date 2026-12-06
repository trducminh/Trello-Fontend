'use client';

import { StatsView } from '@/components/StatsView';

export default function BoardStatsPage({ params }: { params: { boardId: string } }) {
  return <StatsView kind="board" id={params.boardId} />;
}
