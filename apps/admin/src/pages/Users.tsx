import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { api, type AdminUser, type Paged } from '@taskboard/ui';
import { ACCOUNT_STATUS, SYSTEM_ROLE_LABEL } from '../audit';
import { fmtTime, fromIso, toIso } from '../dates';
import { DateFilter, SelectFilter, useFilters } from './Filters';
import { PAGE_SIZE, Pager, SearchBox, TableState, useDebounced } from './Paged';
import s from '../admin.module.scss';

const STATUS_OPTIONS = Object.fromEntries(Object.entries(ACCOUNT_STATUS).map(([k, v]) => [k, v.label]));

export function UsersPage() {
  const { values, page, set, setPage } = useFilters({ q: '', status: '', role: '', from: '', to: '' });
  const q = useDebounced(values.q.trim());
  const query = { q, status: values.status, role: values.role, from: fromIso(values.from), to: toIso(values.to), page, pageSize: PAGE_SIZE };
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'users', query],
    queryFn: () => api.get<Paged<AdminUser>>('/admin/users', query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <div className={s.header}>
        <h1>Người dùng</h1>
      </div>
      <SearchBox id="user-search" label="Tìm theo tên hoặc email..." value={values.q} onChange={(v) => set({ q: v })} />
      <div className={s.filters}>
        <SelectFilter label="Trạng thái" value={values.status} options={STATUS_OPTIONS} onChange={(status) => set({ status })} />
        <SelectFilter label="Vai trò" value={values.role} options={SYSTEM_ROLE_LABEL} onChange={(role) => set({ role })} />
        <DateFilter label="Đăng ký từ" value={values.from} max={values.to} onChange={(from) => set({ from })} />
        <DateFilter label="đến" value={values.to} min={values.from} onChange={(to) => set({ to })} />
      </div>
      <div className={s.tableWrap}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Họ tên</th>
              <th scope="col">Email</th>
              <th scope="col">Vai trò</th>
              <th scope="col">Ngày tạo</th>
              <th scope="col">Đăng nhập gần nhất</th>
              <th scope="col">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            <TableState cols={6} loading={isLoading} error={error} empty={!!data && data.items.length === 0} onRetry={() => refetch()} />
            {data?.items.map((u) => (
              <tr key={u.id}>
                <td>
                  <Link to={`/users/${u.id}`}>{u.fullName}</Link>
                </td>
                <td>{u.email}</td>
                <td>{SYSTEM_ROLE_LABEL[u.systemRole ?? 'USER']}</td>
                <td>{format(new Date(u.createdAt), 'dd/MM/yyyy')}</td>
                <td>{u.lastLoginAt ? fmtTime(u.lastLoginAt) : 'Chưa có'}</td>
                <td>
                  <span className={`badge ${ACCOUNT_STATUS[u.status].badge}`}>{ACCOUNT_STATUS[u.status].label}</span>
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
