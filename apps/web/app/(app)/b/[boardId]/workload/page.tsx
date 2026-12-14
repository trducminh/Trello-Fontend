'use client';

import { WorkloadView } from '@/components/WorkloadView';

export default function BoardWorkloadPage({ params }: { params: { boardId: string } }) {
  return <WorkloadView scope="board" id={params.boardId} />;
}
