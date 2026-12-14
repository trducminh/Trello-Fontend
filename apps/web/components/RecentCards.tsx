'use client';

import Link from 'next/link';
import { dueStatus } from '@taskboard/ui';
import { useRecentCards } from '@/lib/queries';
import { ErrorState } from './ui';
import s from '@/app/(app)/pages.module.scss';

export function RecentCards() {
  const { data, error, refetch } = useRecentCards();
  if (!data?.length && !error) return null;

  return (
    <section className={s.section} aria-labelledby="recent-cards">
      <div className={s.sectionHeader}>
        <h2 id="recent-cards">Công việc gần đây</h2>
      </div>
      {!data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <div className={s.grid}>
          {data.map((c) => (
            <Link key={c.id} href={`/b/${c.board.id}?card=${c.id}`} className={s.recentCard}>
              <strong>{c.title}</strong>
              <span>
                {c.board.name} · {c.list.name}
              </span>
              {c.dueDate && (
                <span className={dueStatus(c.dueDate, c.list.isDone) === 'overdue' ? s.recentOverdue : undefined}>
                  Hạn: {new Date(c.dueDate).toLocaleDateString('vi-VN')}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
