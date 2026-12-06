import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { api, errorMessage, useAuth, type AdminUser, type Paged } from '@taskboard/ui';
import { PAGE_SIZE, Pager, SearchBox, TableState, useDebounced } from './Paged';
import s from '../admin.module.scss';

export function UsersPage() {
  const qc = useQueryClient();
  const me = useAuth((st) => st.user);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const dq = useDebounced(q.trim());
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'users', dq, page],
    queryFn: () => api.get<Paged<AdminUser>>('/admin/users', { q: dq, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  async function toggle(u: AdminUser) {
    const verb = u.isActive ? 'Vô hiệu hóa' : 'Kích hoạt';
    if (!window.confirm(`${verb} tài khoản ${u.email}?`)) return;
    setMsg('');
    try {
      await api.patch(`/admin/users/${u.id}`, { isActive: !u.isActive });
      await qc.invalidateQueries({ queryKey: ['admin'] });
    } catch (err) {
      setMsg(errorMessage(err));
    }
  }

  return (
    <>
      <div className={s.header}>
        <h1>Người dùng</h1>
      </div>
      <SearchBox
        id="user-search"
        label="Tìm theo tên hoặc email..."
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
              <th scope="col">Họ tên</th>
              <th scope="col">Email</th>
              <th scope="col">Vai trò</th>
              <th scope="col">Ngày tạo</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">
                <span className="visually-hidden">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <TableState cols={6} loading={isLoading} error={error} empty={!!data && data.items.length === 0} onRetry={() => refetch()} />
            {data?.items.map((u) => (
              <tr key={u.id}>
                <td>{u.fullName}</td>
                <td>{u.email}</td>
                <td>{u.systemRole === 'SUPER_ADMIN' ? 'Super admin' : 'Người dùng'}</td>
                <td>{format(new Date(u.createdAt), 'dd/MM/yyyy')}</td>
                <td>
                  <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>{u.isActive ? 'Hoạt động' : 'Đã khóa'}</span>
                </td>
                <td>
                  {u.id !== me?.id && (
                    <button type="button" className={`btn btn-sm ${u.isActive ? 'btn-danger' : ''}`} onClick={() => toggle(u)}>
                      {u.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}
                    </button>
                  )}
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
