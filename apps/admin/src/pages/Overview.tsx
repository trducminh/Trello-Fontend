import { useQuery } from '@tanstack/react-query';
import { api, errorMessage, type AdminStats } from '@taskboard/ui';
import s from '../admin.module.scss';

const TILES: { key: keyof AdminStats; label: string }[] = [
  { key: 'users', label: 'Người dùng' },
  { key: 'workspaces', label: 'Workspaces' },
  { key: 'boards', label: 'Bảng' },
  { key: 'cards', label: 'Thẻ' },
];

export function OverviewPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api.get<AdminStats>('/admin/stats') });

  return (
    <>
      <div className={s.header}>
        <h1>Tổng quan</h1>
      </div>
      {error ? (
        <div className="alert alert-error" role="alert">
          {errorMessage(error)}{' '}
          <button type="button" className="btn btn-sm" onClick={() => refetch()}>
            Thử lại
          </button>
        </div>
      ) : (
        <div className={s.kpis} aria-busy={isLoading}>
          {TILES.map((t) => (
            <div key={t.key} className={s.kpi}>
              <span>{t.label}</span>
              {isLoading || !data ? <span className="skeleton" style={{ height: 36, width: 80, marginTop: 8 }} /> : <strong>{data[t.key]}</strong>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
