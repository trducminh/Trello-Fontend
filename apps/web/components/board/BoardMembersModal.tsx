'use client';

import { useState } from 'react';
import { ROLE_LABEL, api, useAuth, type BoardDetail, type BoardMember } from '@taskboard/ui';
import { Avatar, Modal } from '../ui';
import s from './board.module.scss';

export function BoardMembersModal({
  board,
  run,
  onClose,
}: {
  board: BoardDetail;
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  onClose: () => void;
}) {
  const me = useAuth((st) => st.user);
  const [busy, setBusy] = useState(false);

  async function setRole(m: BoardMember, role: string) {
    setBusy(true);
    await run(() => api.put(`/boards/${board.id}/members/${m.userId}`, { role }));
    setBusy(false);
  }

  return (
    <Modal title="Thành viên bảng" onClose={onClose}>
      <p className="muted">
        Mọi thành viên của không gian làm việc đều vào được bảng này. Chủ sở hữu và quản trị không gian luôn là quản trị bảng.
      </p>
      <ul className={s.modalList}>
        {board.members.map((m) => (
          <li key={m.userId} className={s.modalRow}>
            <Avatar name={m.fullName} url={m.avatarUrl} />
            <div>
              <strong>
                {m.fullName}
                {m.userId === me?.id && ' (bạn)'}
              </strong>
              <div className="muted">{m.email}</div>
            </div>
            {board.myRole === 'ADMIN' && !m.roleLocked && m.userId !== me?.id ? (
              <select
                className={`select ${s.roleSelect}`}
                aria-label={`Vai trò của ${m.fullName}`}
                value={m.role}
                disabled={busy}
                onChange={(e) => setRole(m, e.target.value)}
              >
                <option value="ADMIN">{ROLE_LABEL.ADMIN}</option>
                <option value="MEMBER">{ROLE_LABEL.MEMBER}</option>
              </select>
            ) : (
              <span className="badge badge-info">{ROLE_LABEL[m.role]}</span>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
