'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { PRIORITIES, PRIORITY_LABEL } from '@taskboard/ui';
import { useStats } from '@/lib/queries';
import { EmptyState, ErrorState, Skeleton } from './ui';
import s from '@/app/(app)/pages.module.scss';

function BarChart({ title, rows, color }: { title: string; rows: { key: string; label: string; value: number }[]; color: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const headingId = `chart-${title.replace(/\s+/g, '-')}`;
  return (
    <section className={s.panel} aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      {rows.length === 0 ? (
        <EmptyState title="Chưa có dữ liệu" />
      ) : (
        <ul className={s.bars}>
          {rows.map((r) => (
            <li key={r.key} className={s.barRow}>
              <span className={s.barLabel} title={r.label}>
                {r.label}
              </span>
              <span className={s.barTrack}>
                <svg role="img" aria-label={`${r.label}: ${r.value} thẻ`} viewBox="0 0 100 20" preserveAspectRatio="none">
                  <rect x="0" y="0" height="20" width={(r.value / max) * 100} fill={color} />
                </svg>
              </span>
              <span className={s.barValue}>{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StatsView({ kind, id }: { kind: 'board' | 'workspace'; id: string }) {
  const { data, isLoading, error, refetch } = useStats(kind, id);
  const back = kind === 'board' ? `/b/${id}` : `/w/${id}`;

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>Thống kê {kind === 'board' ? 'bảng' : 'không gian làm việc'}</h1>
        <Link href={back} className="btn">
          Quay lại
        </Link>
      </div>
      {isLoading ? (
        <div aria-busy="true">
          <div className={s.kpis}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={96} />
            ))}
          </div>
          <Skeleton height={240} />
        </div>
      ) : error || !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <div className={s.kpis}>
            <div className={s.kpi}>
              <span>Tổng</span>
              <strong>{data.total}</strong>
            </div>
            <div className={clsx(s.kpi, s.kpiSuccess)}>
              <span>Hoàn thành</span>
              <strong>{data.done}</strong>
            </div>
            <div className={s.kpi}>
              <span>Đang làm</span>
              <strong>{data.inProgress}</strong>
            </div>
            <div className={clsx(s.kpi, s.kpiDanger)}>
              <span>Quá hạn</span>
              <strong>{data.overdue}</strong>
            </div>
          </div>
          <div className={s.charts}>
            <BarChart title="Theo danh sách" color="#0065FF" rows={data.byList.map((l) => ({ key: l.listId, label: l.name, value: l.count }))} />
            <BarChart
              title="Theo độ ưu tiên"
              color="#172B4D"
              rows={PRIORITIES.map((p) => ({ key: p, label: PRIORITY_LABEL[p], value: data.byPriority[p] ?? 0 }))}
            />
          </div>
        </>
      )}
    </div>
  );
}
