'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ROLE_LABEL, api, errorMessage, useAuth, type MemberUser, type WorkspaceRole } from '@taskboard/ui';
import { CreateBoardModal } from '@/components/CreateModals';
import { Avatar, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { qk, useInvalidate, useWorkspace, useWorkspaceBoards } from '@/lib/queries';
import s from '../../pages.module.scss';

export default function WorkspacePage({ params }: { params: { workspaceId: string } }) {
  const id = params.workspaceId;
  const router = useRouter();
  const me = useAuth((st) => st.user);
  const invalidate = useInvalidate();
  const { data: ws, isLoading, error, refetch } = useWorkspace(id);
  const archived = useWorkspaceBoards(id, true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'ADMIN' | 'MEMBER'>('MEMBER');
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [newBoard, setNewBoard] = useState(false);

  useEffect(() => {
    if (ws) {
      setName(ws.name);
      setDescription(ws.description ?? '');
    }
  }, [ws]);

  if (isLoading) {
    return (
      <div className={s.container} aria-busy="true">
        <Skeleton width={240} height={28} style={{ marginBottom: 24 }} />
        <Skeleton height={160} style={{ marginBottom: 24 }} />
        <Skeleton height={240} />
      </div>
    );
  }
  if (error || !ws) return <ErrorState error={error} onRetry={() => refetch()} />;

  const canManage = ws.role === 'OWNER' || ws.role === 'ADMIN';
  const isOwner = ws.role === 'OWNER';

  async function run(fn: () => Promise<unknown>, success?: string) {
    setMsg(null);
    try {
      await fn();
      // Member removal also drops board/card memberships server-side.
      await invalidate(qk.workspace(id), qk.workspaces, ['board'], ['card']);
      if (success) setMsg({ type: 'success', text: success });
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err, { NOT_FOUND: 'Không tìm thấy tài khoản với email này.', CONFLICT: 'Người này đã là thành viên.' }) });
    }
  }

  async function onDelete() {
    if (!window.confirm(`Xóa vĩnh viễn không gian "${ws!.name}" và toàn bộ bảng bên trong?`)) return;
    try {
      await api.del(`/workspaces/${id}`);
      await invalidate(qk.workspaces);
      router.replace('/dashboard');
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) });
    }
  }

  async function onLeave() {
    if (!window.confirm('Rời khỏi không gian làm việc này?')) return;
    try {
      await api.del(`/workspaces/${id}/members/me`);
      await invalidate(qk.workspaces);
      router.replace('/dashboard');
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) });
    }
  }

  const memberRow = (m: MemberUser) => {
    const editable = canManage && m.role !== 'OWNER' && m.userId !== me?.id;
    return (
      <li key={m.userId} className={s.memberRow}>
        <Avatar name={m.fullName} url={m.avatarUrl} />
        <div className={s.memberInfo}>
          <strong>
            {m.fullName}
            {m.userId === me?.id && ' (bạn)'}
          </strong>
          <span className="muted">{m.email}</span>
        </div>
        {editable ? (
          <>
            <label className="visually-hidden" htmlFor={`role-${m.userId}`}>
              Vai trò của {m.fullName}
            </label>
            <select
              id={`role-${m.userId}`}
              className={`select ${s.roleSelect}`}
              value={m.role}
              onChange={(e) => run(() => api.patch(`/workspaces/${id}/members/${m.userId}`, { role: e.target.value }), 'Đã cập nhật vai trò.')}
            >
              <option value="ADMIN">{ROLE_LABEL.ADMIN}</option>
              <option value="MEMBER">{ROLE_LABEL.MEMBER}</option>
            </select>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => window.confirm(`Xóa ${m.fullName} khỏi không gian?`) && run(() => api.del(`/workspaces/${id}/members/${m.userId}`), 'Đã xóa thành viên.')}
            >
              Xóa
            </button>
          </>
        ) : (
          <span className="badge badge-info">{ROLE_LABEL[m.role as WorkspaceRole]}</span>
        )}
      </li>
    );
  };

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>{ws.name}</h1>
        <div className={s.actions}>
          <Link href={`/w/${id}/stats`} className="btn">
            Thống kê
          </Link>
          <Link href={`/w/${id}/workload`} className="btn">
            Khối lượng công việc
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => setNewBoard(true)}>
            + Tạo bảng
          </button>
          {!isOwner && (
            <button type="button" className="btn" onClick={onLeave}>
              Rời không gian
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className={`alert alert-${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'}>
          {msg.text}
        </div>
      )}

      <section className={s.panel} aria-labelledby="ws-settings">
        <h2 id="ws-settings">Thông tin</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return setMsg({ type: 'error', text: 'Tên không được để trống.' });
            run(() => api.patch(`/workspaces/${id}`, { name: name.trim(), description: description.trim() }), 'Đã lưu thay đổi.');
          }}
        >
          <div className="field">
            <label htmlFor="ws-name">Tên</label>
            <input id="ws-name" className="input" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} />
          </div>
          <div className="field">
            <label htmlFor="ws-desc">Mô tả</label>
            <textarea id="ws-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canManage} />
          </div>
          <div className={s.actions}>
            {canManage && (
              <button type="submit" className="btn btn-primary">
                Lưu
              </button>
            )}
            {isOwner && (
              <button type="button" className="btn btn-danger" onClick={onDelete}>
                Xóa không gian
              </button>
            )}
          </div>
        </form>
      </section>

      <section className={s.panel} aria-labelledby="ws-members">
        <h2 id="ws-members">Thành viên ({ws.members.length})</h2>
        {canManage && (
          <form
            className={s.inline}
            onSubmit={(e) => {
              e.preventDefault();
              if (!inviteEmail.trim()) return;
              run(async () => {
                await api.post(`/workspaces/${id}/members`, { email: inviteEmail.trim(), role: inviteRole });
                setInviteEmail('');
              }, 'Đã thêm thành viên.');
            }}
          >
            <div className="field">
              <label htmlFor="invite-email">Mời qua email</label>
              <input id="invite-email" type="email" className="input" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="email@congty.vn" />
            </div>
            <div className="field">
              <label htmlFor="invite-role">Vai trò</label>
              <select id="invite-role" className={`select ${s.roleSelect}`} value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'ADMIN' | 'MEMBER')}>
                <option value="MEMBER">{ROLE_LABEL.MEMBER}</option>
                <option value="ADMIN">{ROLE_LABEL.ADMIN}</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginBottom: 12 }}>
              Mời
            </button>
          </form>
        )}
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{ws.members.map(memberRow)}</ul>
      </section>

      <section className={s.panel} aria-labelledby="ws-archived">
        <h2 id="ws-archived">Bảng đã lưu trữ</h2>
        {archived.isLoading ? (
          <Skeleton height={40} />
        ) : archived.error ? (
          <ErrorState error={archived.error} onRetry={() => archived.refetch()} />
        ) : !archived.data?.length ? (
          <EmptyState title="Không có bảng nào được lưu trữ" />
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {archived.data.map((b) => (
              <li key={b.id} className={s.memberRow}>
                <span className="avatar" style={{ background: b.background || '#0065FF', borderRadius: 4 }} aria-hidden="true" />
                <div className={s.memberInfo}>
                  <strong>{b.name}</strong>
                </div>
                {canManage && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      run(async () => {
                        await api.patch(`/boards/${b.id}/archive`, { isArchived: false });
                        await invalidate(['workspace', id, 'boards']);
                      }, 'Đã khôi phục bảng.')
                    }
                  >
                    Khôi phục
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {newBoard && <CreateBoardModal workspaceId={id} onClose={() => setNewBoard(false)} />}
    </div>
  );
}
