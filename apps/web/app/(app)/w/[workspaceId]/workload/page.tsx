'use client';

import { WorkloadView } from '@/components/WorkloadView';

export default function WorkspaceWorkloadPage({ params }: { params: { workspaceId: string } }) {
  return <WorkloadView scope="workspace" id={params.workspaceId} />;
}
