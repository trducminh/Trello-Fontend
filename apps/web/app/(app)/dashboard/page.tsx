'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CreateBoardModal, CreateWorkspaceModal } from '@/components/CreateModals';
import { RecentCards } from '@/components/RecentCards';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useWorkspaces } from '@/lib/queries';
import s from '../pages.module.scss';

function DashboardSkeleton() {
  return (
    <div aria-busy="true">
      {[0, 1].map((i) => (
        <div key={i} className={s.section}>
          <Skeleton width={200} height={24} style={{ marginBottom: 12 }} />
          <div className={s.grid}>
            {[0, 1, 2, 3].map((j) => (
              <Skeleton key={j} height={96} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Dashboard() {
  const q = (useSearchParams().get('q') ?? '').trim().toLowerCase();
  const { data, isLoading, error, refetch } = useWorkspaces();
  const [newWorkspace, setNewWorkspace] = useState(false);
  const [boardFor, setBoardFor] = useState<string | null>(null);

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>{q ? `Kết quả tìm "${q}"` : 'Bảng của bạn'}</h1>
        <div className={s.actions}>
          {q && (
            <Link href="/dashboard" className="btn">
              Xóa tìm kiếm
            </Link>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setNewWorkspace(true)}>
            + Tạo không gian làm việc
          </button>
        </div>
      </div>

      {!q && <RecentCards />}

      {isLoading ? (
        <DashboardSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !data?.length ? (
        <EmptyState title="Bạn chưa có không gian làm việc nào">
          <button type="button" className="btn btn-primary" onClick={() => setNewWorkspace(true)}>
            Tạo không gian làm việc đầu tiên
          </button>
        </EmptyState>
      ) : (
        data.map((ws) => {
          const boards = ws.boards.filter((b) => !b.isArchived && (!q || b.name.toLowerCase().includes(q)));
          if (q && boards.length === 0) return null;
          return (
            <section key={ws.id} className={s.section} aria-labelledby={`ws-${ws.id}`}>
              <div className={s.sectionHeader}>
                <h2 id={`ws-${ws.id}`}>{ws.name}</h2>
                <Link href={`/w/${ws.id}`} className="btn btn-sm">
                  Cài đặt &amp; thành viên
                </Link>
                <Link href={`/w/${ws.id}/stats`} className="btn btn-sm">
                  Thống kê
                </Link>
              </div>
              <div className={s.grid}>
                {boards.map((b) => (
                  <Link key={b.id} href={`/b/${b.id}`} className={s.tile} style={{ background: b.background || '#0065FF' }}>
                    {b.name}
                  </Link>
                ))}
                {!q && (
                  <button type="button" className={s.tileNew} onClick={() => setBoardFor(ws.id)}>
                    + Tạo bảng mới
                  </button>
                )}
              </div>
            </section>
          );
        })
      )}

      {newWorkspace && <CreateWorkspaceModal onClose={() => setNewWorkspace(false)} />}
      {boardFor && <CreateBoardModal workspaceId={boardFor} onClose={() => setBoardFor(null)} />}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className={s.container}><DashboardSkeleton /></div>}>
      <Dashboard />
    </Suspense>
  );
}
