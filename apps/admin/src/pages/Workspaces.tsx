import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { api, errorMessage, type AdminWorkspace, type Paged } from '@taskboard/ui';
import { PAGE_SIZE, Pager, SearchBox, TableState, useDebounced } from './Paged';
import s from '../admin.module.scss';

export function WorkspacesPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const dq = useDebounced(q.trim());
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'workspaces', dq, page],
    queryFn: () => api.get<Paged<AdminWorkspace>>('/admin/workspaces', { q: dq, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  async function remove(w: AdminWorkspace) {
    if (!window.confirm(`Xóa vĩnh viễn workspace "${w.name}" cùng ${w.boardCount} bảng?`)) return;
    setMsg('');
    try {
      await api.del(`/admin/workspaces/${w.id}`);
      await qc.invalidateQueries({ queryKey: ['admin'] });
    } catch (err) {
      setMsg(errorMessage(err));
    }
  }

  return (
    <>
      <div className={s.header}>
        <h1>Workspaces</h1>
      </div>
      <SearchBox
        id="ws-search"
        label="Tìm theo tên workspace..."
        value={q}
        onChange={(v) => {
          setQ(v);
          setPage(1);
        }}
      />
      {msg && (
        <div className="alert alert-error" role="alert">
          {msg}
        </div>
      )}
      <div className={s.tableWrap}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Tên</th>
              <th scope="col">Chủ sở hữu</th>
              <th scope="col">Thành viên</th>
              <th scope="col">Bảng</th>
              <th scope="col">Ngày tạo</th>
              <th scope="col">
                <span className="visually-hidden">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <TableState cols={6} loading={isLoading} error={error} empty={!!data && data.items.length === 0} onRetry={() => refetch()} />
            {data?.items.map((w) => (
              <tr key={w.id}>
                <td>{w.name}</td>
                <td>
                  {w.owner.fullName}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {w.owner.email}
                  </div>
                </td>
                <td>{w.memberCount}</td>
                <td>{w.boardCount}</td>
                <td>{format(new Date(w.createdAt), 'dd/MM/yyyy')}</td>
                <td>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(w)}>
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </>
  );
}
