import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type AuditLog, type Paged } from '@taskboard/ui';
import { ACTION_LABEL, AuditMeta, AuditResultBadge, ENTITY_LABEL } from '../audit';
import { fmtTime, fromIso, toIso } from '../dates';
import { DateFilter, SelectFilter, useFilters } from './Filters';
import { PAGE_SIZE, Pager, SearchBox, TableState, useDebounced } from './Paged';
import s from '../admin.module.scss';

export function AuditLogsPage() {
  const { values, page, set, setPage } = useFilters({ q: '', action: '', entityType: '', result: '', from: '', to: '' });
  const q = useDebounced(values.q.trim());
  const query = { ...values, q, from: fromIso(values.from), to: toIso(values.to), page, pageSize: PAGE_SIZE };
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'audit', query],
    queryFn: () => api.get<Paged<AuditLog>>('/admin/audit-logs', query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <div className={s.header}>
        <h1>Nhật ký hệ thống</h1>
        <button type="button" className="btn" onClick={() => refetch()}>
          Tải lại
        </button>
      </div>
      <SearchBox id="audit-search" label="Tìm theo người thực hiện hoặc đối tượng..." value={values.q} onChange={(v) => set({ q: v })} />
      <div className={s.filters}>
        <SelectFilter label="Thao tác" value={values.action} options={ACTION_LABEL} onChange={(action) => set({ action })} />
        <SelectFilter label="Đối tượng" value={values.entityType} options={ENTITY_LABEL} onChange={(entityType) => set({ entityType })} />
        <SelectFilter label="Kết quả" value={values.result} options={{ SUCCESS: 'Thành công', FAILURE: 'Thất bại' }} onChange={(result) => set({ result })} />
        <DateFilter label="Từ" value={values.from} max={values.to} onChange={(from) => set({ from })} />
        <DateFilter label="đến" value={values.to} min={values.from} onChange={(to) => set({ to })} />
      </div>
      <div className={s.tableWrap}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Thời gian</th>
              <th scope="col">Người thực hiện</th>
              <th scope="col">Thao tác</th>
              <th scope="col">Đối tượng</th>
              <th scope="col">Chi tiết</th>
              <th scope="col">IP</th>
              <th scope="col">Kết quả</th>
            </tr>
          </thead>
          <tbody>
            <TableState cols={7} loading={isLoading} error={error} empty={!!data && data.items.length === 0} onRetry={() => refetch()} />
            {data?.items.map((l) => (
              <tr key={l.id}>
                <td>{fmtTime(l.createdAt)}</td>
                <td>
                  {l.actorName ?? 'Không rõ'}
                  {l.actorEmail && <div className="muted">{l.actorEmail}</div>}
                </td>
                <td>{ACTION_LABEL[l.action] ?? l.action}</td>
                <td>
                  {ENTITY_LABEL[l.entityType]}
                  {l.entityName && <div className="muted">{l.entityName}</div>}
                </td>
                <td>
                  <AuditMeta meta={l.meta} />
                </td>
                <td>{l.ip ?? '-'}</td>
                <td>
                  <AuditResultBadge result={l.result} />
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
