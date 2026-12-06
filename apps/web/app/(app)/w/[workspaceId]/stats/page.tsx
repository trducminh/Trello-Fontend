'use client';

import { StatsView } from '@/components/StatsView';

export default function WorkspaceStatsPage({ params }: { params: { workspaceId: string } }) {
  return <StatsView kind="workspace" id={params.workspaceId} />;
}
