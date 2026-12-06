import { useEffect, useState } from 'react';
import { errorMessage } from '@taskboard/ui';
import s from '../admin.module.scss';

export const PAGE_SIZE = 20;

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function SearchBox({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className={s.toolbar} role="search">
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <input id={id} type="search" className="input" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <nav className={s.pager} aria-label="Phân trang">
      <span>
        Trang {page}/{pages} - {total} mục
      </span>
      <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Trước
      </button>
      <button type="button" className="btn btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Sau
      </button>
    </nav>
  );
}

export function TableState({ cols, loading, error, empty, onRetry }: { cols: number; loading: boolean; error: unknown; empty: boolean; onRetry: () => void }) {
  if (loading) {
    return (
      <>
        {[0, 1, 2, 3, 4].map((i) => (
          <tr key={i}>
            <td colSpan={cols}>
              <span className="skeleton" style={{ height: 16 }} />
            </td>
          </tr>
        ))}
      </>
    );
  }
  if (error) {
    return (
      <tr>
        <td colSpan={cols} role="alert">
          {errorMessage(error)}{' '}
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            Thử lại
          </button>
        </td>
      </tr>
    );
  }
  if (empty) {
    return (
      <tr>
        <td colSpan={cols} className="muted">
          Không có dữ liệu.
        </td>
      </tr>
    );
  }
  return null;
}
