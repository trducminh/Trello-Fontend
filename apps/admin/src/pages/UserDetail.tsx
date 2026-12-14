import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ROLE_LABEL, api, errorMessage, useAuth, type AccountStatus, type AdminUserDetail } from '@taskboard/ui';
import { ACCOUNT_STATUS, ACTION_LABEL, AuditMeta, SYSTEM_ROLE_LABEL } from '../audit';
import { fmtTime } from '../dates';
import s from '../admin.module.scss';

const ERRORS = {
  CONFLICT: 'Không thực hiện được: trạng thái vừa thay đổi, tài khoản đang bị hạn chế, hoặc đây là Super admin cuối cùng. Tải lại trang để xem trạng thái mới nhất.',
  FORBIDDEN: 'Bạn không thể tự thay đổi trạng thái hoặc vai trò của chính mình.',
};

export function UserDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const me = useAuth((st) => st.user);
  const { data: u, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => api.get<AdminUserDetail>(`/admin/users/${id}`) });
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (isLoading) return <span className="skeleton" style={{ height: 320 }} />;
  if (error || !u) {
    return (
      <div className="alert alert-error" role="alert">
        {errorMessage(error)}{' '}
        <button type="button" className="btn btn-sm" onClick={() => refetch()}>
          Thử lại
        </button>
      </div>
    );
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      await action();
      setReason('');
      setMsg({ type: 'success', text: done });
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err, ERRORS) });
    } finally {
      await qc.invalidateQueries({ queryKey: ['admin'] });
      setBusy(false);
    }
  }

  function setStatus(status: AccountStatus) {
    const label = { ACTIVE: 'Mở lại', LOCKED: 'Khóa', DISABLED: 'Vô hiệu hóa' }[status];
    if (status !== 'ACTIVE' && !reason.trim()) return setMsg({ type: 'error', text: 'Vui lòng nhập lý do.' });
    if (!window.confirm(`${label} tài khoản ${u!.email}?`)) return;
    run(() => api.patch(`/admin/users/${id}/status`, status === 'ACTIVE' ? { status } : { status, reason: reason.trim() }), `Đã ${label.toLowerCase()} tài khoản.`);
  }

  function toggleRole() {
    const systemRole = u!.systemRole === 'SUPER_ADMIN' ? 'USER' : 'SUPER_ADMIN';
    if (!window.confirm(`Đổi vai trò của ${u!.email} thành ${SYSTEM_ROLE_LABEL[systemRole]}?`)) return;
    run(() => api.patch(`/admin/users/${id}/role`, { systemRole }), 'Đã đổi vai trò.');
  }

  function resetPassword() {
    if (!window.confirm(`Gửi email đặt lại mật khẩu tới ${u!.email}?`)) return;
    run(() => api.post(`/admin/users/${id}/reset-password`), 'Đã gửi email đặt lại mật khẩu.');
  }

  const isSelf = u.id === me?.id;
  const status = ACCOUNT_STATUS[u.status];
  const info: [string, React.ReactNode][] = [
    ['Email', `${u.email} (${u.emailVerified ? 'đã xác minh' : 'chưa xác minh'})`],
    ['Vai trò hệ thống', SYSTEM_ROLE_LABEL[u.systemRole ?? 'USER']],
    ['Trạng thái', <span className={`badge ${status.badge}`}>{status.label}</span>],
    ['Ngày tạo', fmtTime(u.createdAt)],
    ['Đăng nhập gần nhất', u.lastLoginAt ? fmtTime(u.lastLoginAt) : 'Chưa có'],
    ['Bảng đã tạo', u.counts.boardsCreated],
    ['Thẻ đã tạo', u.counts.cardsCreated],
    ['Thẻ được giao', u.counts.cardsAssigned],
  ];
  if (u.lockedUntil) info.push(['Tạm khóa do sai mật khẩu đến', fmtTime(u.lockedUntil)]);
  if (u.restriction) {
    info.push(['Lý do hạn chế', u.restriction.reason ?? 'Không ghi nhận']);
    info.push(['Hạn chế bởi', `${u.restriction.by?.fullName ?? 'Không rõ'}${u.restriction.at ? `, ${fmtTime(u.restriction.at)}` : ''}`]);
  }
  if (u.unrestrictedAt) info.push(['Mở lại lần cuối', fmtTime(u.unrestrictedAt)]);

  return (
    <>
      <div className={s.header}>
        <h1>{u.fullName}</h1>
        <Link to="/users" className="btn">
          Quay lại
        </Link>
      </div>
      {msg && (
        <div className={`alert alert-${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'}>
          {msg.text}
        </div>
      )}
      <section className={s.panel} aria-labelledby="u-info">
        <h2 id="u-info">Thông tin</h2>
        <dl className={s.info}>
          {info.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={s.panel} aria-labelledby="u-actions">
        <h2 id="u-actions">Quản lý tài khoản</h2>
        {isSelf && <p className="muted">Bạn không thể tự khóa hoặc đổi vai trò của chính mình.</p>}
        {!isSelf && u.status !== 'DISABLED' && (
          <div className="field">
            <label htmlFor="u-reason">Lý do khóa hoặc vô hiệu hóa</label>
            <textarea id="u-reason" className="textarea" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        )}
        <div className={s.filters}>
          {!isSelf && u.status !== 'ACTIVE' && (
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setStatus('ACTIVE')}>
              Mở lại tài khoản
            </button>
          )}
          {!isSelf && u.status === 'ACTIVE' && (
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setStatus('LOCKED')}>
              Khóa
            </button>
          )}
          {!isSelf && u.status !== 'DISABLED' && (
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setStatus('DISABLED')}>
              Vô hiệu hóa
            </button>
          )}
          {!isSelf && (
            <button type="button" className="btn" disabled={busy || (u.status !== 'ACTIVE' && u.systemRole !== 'SUPER_ADMIN')} onClick={toggleRole}>
              {u.systemRole === 'SUPER_ADMIN' ? 'Gỡ quyền Super admin' : 'Cấp quyền Super admin'}
            </button>
          )}
          <button type="button" className="btn" disabled={busy || u.status !== 'ACTIVE'} onClick={resetPassword}>
            Gửi email đặt lại mật khẩu
          </button>
        </div>
      </section>

      <section className={s.panel} aria-labelledby="u-ws">
        <h2 id="u-ws">Không gian tham gia ({u.workspaces.length})</h2>
        {u.workspaces.length === 0 ? (
          <p className="muted">Chưa tham gia không gian nào.</p>
        ) : (
          <ul>
            {u.workspaces.map((w) => (
              <li key={w.id}>
                {w.name} - {ROLE_LABEL[w.role] ?? w.role}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={s.panel} aria-labelledby="u-history">
        <h2 id="u-history">Lịch sử quản trị</h2>
        {u.history.length === 0 ? (
          <p className="muted">Chưa có thao tác nào.</p>
        ) : (
          <div className={s.scroll}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Thời gian</th>
                  <th scope="col">Thao tác</th>
                  <th scope="col">Người thực hiện</th>
                  <th scope="col">Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {u.history.map((h) => (
                  <tr key={h.id}>
                    <td>{fmtTime(h.createdAt)}</td>
                    <td>{ACTION_LABEL[h.action] ?? h.action}</td>
                    <td>{h.actorName ?? h.actorEmail ?? 'Không rõ'}</td>
                    <td>
                      <AuditMeta meta={h.meta} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
