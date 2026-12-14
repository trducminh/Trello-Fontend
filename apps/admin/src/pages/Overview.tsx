import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { differenceInCalendarDays, format, subDays, subMonths } from 'date-fns';
import { api, errorMessage, type Analytics, type AnalyticsCounts, type AnalyticsSeriesKey } from '@taskboard/ui';
import { fromIso, toIso } from '../dates';
import { BarChart } from './BarChart';
import { DateFilter } from './Filters';
import s from '../admin.module.scss';

const TOTALS: { key: keyof Analytics['totals']; label: string }[] = [
  { key: 'users', label: 'Người dùng' },
  { key: 'workspaces', label: 'Không gian' },
  { key: 'boards', label: 'Bảng' },
  { key: 'cards', label: 'Thẻ' },
  { key: 'attachments', label: 'Tệp đính kèm' },
];

const PERIOD: { key: keyof AnalyticsCounts; label: string }[] = [
  { key: 'users', label: 'Người dùng mới' },
  { key: 'activeUsers', label: 'Người dùng hoạt động' },
  { key: 'workspaces', label: 'Không gian mới' },
  { key: 'boards', label: 'Bảng mới' },
  { key: 'cards', label: 'Thẻ mới' },
  { key: 'cardsCompleted', label: 'Thẻ hoàn thành' },
  { key: 'cardsUpdated', label: 'Thẻ được cập nhật' },
  { key: 'attachments', label: 'Tệp tải lên' },
];

const SERIES: { key: AnalyticsSeriesKey; label: string }[] = [
  { key: 'users', label: 'Người dùng mới' },
  { key: 'activeUsers', label: 'Người dùng hoạt động' },
  { key: 'workspaces', label: 'Không gian mới' },
  { key: 'boards', label: 'Bảng mới' },
  { key: 'cards', label: 'Thẻ mới' },
];

const PRESETS = { today: 'Hôm nay', '7d': '7 ngày', '30d': '30 ngày', '3m': '3 tháng', custom: 'Tùy chọn' } as const;
type Preset = keyof typeof PRESETS;
type Bucket = 'day' | 'week' | 'month';

const MAX_DAYS = 1095;
const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const presetStart = (p: Preset, now: Date) => iso(p === 'today' ? now : p === '7d' ? subDays(now, 6) : p === '3m' ? subMonths(now, 3) : subDays(now, 29));

function bucketLabel(date: string, bucket: Bucket) {
  const d = new Date(`${date}T00:00`);
  return bucket === 'month' ? format(d, 'MM/yyyy') : `${bucket === 'week' ? 'Tuần từ ' : ''}${format(d, 'dd/MM/yyyy')}`;
}

export function OverviewPage() {
  const [preset, setPreset] = useState<Preset>('30d');
  const [custom, setCustom] = useState(() => ({ from: presetStart('30d', new Date()), to: iso(new Date()) }));
  const range = preset === 'custom' ? custom : { from: presetStart(preset, new Date()), to: iso(new Date()) };
  const days = range.from && range.to ? differenceInCalendarDays(new Date(range.to), new Date(range.from)) + 1 : 0;
  const valid = days >= 1 && days <= MAX_DAYS;
  const bucket: Bucket = days <= 31 ? 'day' : days <= 186 ? 'week' : 'month';
  const { data, isLoading, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'analytics', range.from, range.to],
    queryFn: async () => ({
      bucket,
      ...(await api.get<Analytics>('/admin/analytics', {
        from: fromIso(range.from),
        to: toIso(range.to),
        bucket,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })),
    }),
    enabled: valid,
    placeholderData: keepPreviousData,
  });
  const peak = data?.series.reduce((best, r) => (r.users > best.users ? r : best), data.series[0]);

  return (
    <>
      <div className={s.header}>
        <h1>Tổng quan</h1>
      </div>
      <div className={s.filters} role="group" aria-label="Khoảng thời gian">
        {(Object.keys(PRESETS) as Preset[]).map((p) => (
          <button key={p} type="button" className={`btn btn-sm ${p === preset ? 'btn-primary' : ''}`} aria-pressed={p === preset} onClick={() => setPreset(p)}>
            {PRESETS[p]}
          </button>
        ))}
        {preset === 'custom' && (
          <>
            <DateFilter label="Từ" value={custom.from} max={custom.to} onChange={(from) => setCustom({ ...custom, from })} />
            <DateFilter label="đến" value={custom.to} min={custom.from} onChange={(to) => setCustom({ ...custom, to })} />
          </>
        )}
      </div>
      {!valid ? (
        <div className="alert alert-error" role="alert">
          Chọn ngày bắt đầu trước ngày kết thúc, tối đa 3 năm.
        </div>
      ) : error ? (
        <div className="alert alert-error" role="alert">
          {errorMessage(error)}{' '}
          <button type="button" className="btn btn-sm" onClick={() => refetch()}>
            Thử lại
          </button>
        </div>
      ) : isLoading || !data ? (
        <span className="skeleton" style={{ height: 400 }} />
      ) : (
        <div aria-busy={isPlaceholderData}>
          <h2>Toàn hệ thống</h2>
          <div className={s.kpis}>
            {TOTALS.map((t) => (
              <div key={t.key} className={s.kpi}>
                <span>{t.label}</span>
                <strong>{data.totals[t.key]}</strong>
              </div>
            ))}
          </div>
          <h2>Trong kỳ</h2>
          <div className={s.kpis}>
            {PERIOD.map((t) => (
              <div key={t.key} className={s.kpi}>
                <span>{t.label}</span>
                <strong>{data.current[t.key]}</strong>
                <span>Kỳ trước: {data.previous[t.key]}</span>
              </div>
            ))}
          </div>
          <h2>Xu hướng</h2>
          <p className="muted">
            {peak && peak.users > 0
              ? `Đăng ký nhiều nhất: ${bucketLabel(peak.date, data.bucket)} (${peak.users} người).`
              : 'Không có người dùng mới trong kỳ.'}{' '}
            Người dùng hoạt động là người có ít nhất một thao tác được ghi nhận.
          </p>
          <div className={s.charts}>
            {SERIES.map((c) => (
              <BarChart key={c.key} title={c.label} bars={data.series.map((r) => ({ label: bucketLabel(r.date, data.bucket), value: r[c.key] }))} />
            ))}
          </div>
          <details className={s.details}>
            <summary>Xem dạng bảng</summary>
            <div className={s.tableWrap}>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Thời gian</th>
                    {SERIES.map((c) => (
                      <th key={c.key} scope="col">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.series.map((r) => (
                    <tr key={r.date}>
                      <td>{bucketLabel(r.date, data.bucket)}</td>
                      {SERIES.map((c) => (
                        <td key={c.key}>{r[c.key]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </>
  );
}
