import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PRIORITY_LABEL, TICKET_STATUS_BADGE, TICKET_STATUS_LABEL, TICKET_TYPE_LABEL, api, type Paged, type Ticket, type TicketStats, type TicketStatus } from '@taskboard/ui';
import { fmtTime } from '../dates';
import { SelectFilter, useFilters } from './Filters';
import { PAGE_SIZE, Pager, SearchBox, TableState, useDebounced } from './Paged';
import s from '../admin.module.scss';

const REFRESH_MS = 60_000;

export const useTicketStats = () =>
  useQuery({ queryKey: ['admin', 'support', 'stats'], queryFn: () => api.get<TicketStats>('/admin/support/stats'), refetchInterval: REFRESH_MS });

function duration(seconds: number | null) {
  if (seconds === null) return 'Chưa có';
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} phút`;
  if (seconds < 172_800) return `${Math.round(seconds / 3600)} giờ`;
  return `${Math.round(seconds / 86_400)} ngày`;
}

export function SupportPage() {
  const stats = useTicketStats().data;
  const { values, page, set, setPage } = useFilters({ q: '', status: '', priority: '', type: '' });
  const q = useDebounced(values.q.trim());
  const query = { ...values, q, page, pageSize: PAGE_SIZE };
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'support', 'list', query],
    queryFn: () => api.get<Paged<Ticket>>('/admin/support/tickets', query),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  return (
    <>
      <div className={s.header}>
        <h1>Hỗ trợ</h1>
      </div>
      <div className={s.kpis}>
        {(Object.keys(TICKET_STATUS_LABEL) as TicketStatus[]).map((st) => (
          <div key={st} className={s.kpi}>
            <span>{TICKET_STATUS_LABEL[st]}</span>
            <strong>{stats ? stats.counts[st] : '-'}</strong>
          </div>
        ))}
        <div className={s.kpi}>
          <span>Thời gian xử lý trung bình</span>
          <strong>{stats ? duration(stats.avgResolutionSeconds) : '-'}</strong>
        </div>
      </div>
      <SearchBox id="ticket-search" label="Tìm theo mã, tiêu đề, người gửi..." value={values.q} onChange={(v) => set({ q: v })} />
      <div className={s.filters}>
        <SelectFilter label="Trạng thái" value={values.status} options={TICKET_STATUS_LABEL} onChange={(status) => set({ status })} />
        <SelectFilter label="Ưu tiên" value={values.priority} options={PRIORITY_LABEL} onChange={(priority) => set({ priority })} />
        <SelectFilter label="Loại" value={values.type} options={TICKET_TYPE_LABEL} onChange={(type) => set({ type })} />
      </div>
      <div className={s.tableWrap}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Mã</th>
              <th scope="col">Tiêu đề</th>
              <th scope="col">Người gửi</th>
              <th scope="col">Loại</th>
              <th scope="col">Ưu tiên</th>
              <th scope="col">Ngày gửi</th>
              <th scope="col">Người xử lý</th>
              <th scope="col">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            <TableState cols={8} loading={isLoading} error={error} empty={!!data && data.items.length === 0} onRetry={() => refetch()} />
            {data?.items.map((t) => (
              <tr key={t.id}>
                <td>#{t.code}</td>
                <td>
                  <Link to={`/support/${t.id}`}>{t.title}</Link>
                  {t.needsReply && <span className={`badge badge-danger ${s.gapLeft}`}>Cần trả lời</span>}
                </td>
                <td>
                  {t.user.fullName}
                  <div className="muted">{t.user.email}</div>
                </td>
                <td>{TICKET_TYPE_LABEL[t.type]}</td>
                <td>{PRIORITY_LABEL[t.priority]}</td>
                <td>{fmtTime(t.createdAt)}</td>
                <td>{t.assignee?.fullName ?? '-'}</td>
                <td>
                  <span className={`badge ${TICKET_STATUS_BADGE[t.status]}`}>{TICKET_STATUS_LABEL[t.status]}</span>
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
