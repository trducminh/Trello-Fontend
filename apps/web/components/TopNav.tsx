'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { logout, useAuth } from '@taskboard/ui';
import { useBoardFilter } from '@/lib/boardFilter';
import { useWorkspaces } from '@/lib/queries';
import { NotificationBell } from './NotificationBell';
import { Avatar, Dropdown, Logo, menuStyles } from './ui';
import s from './shell.module.scss';

export function TopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const user = useAuth((st) => st.user);
  const { data: workspaces } = useWorkspaces();
  const onBoard = /^\/b\/[^/]+$/.test(pathname);
  const boardQ = useBoardFilter((st) => st.filter.q);
  const setFilter = useBoardFilter((st) => st.set);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (onBoard) setQ(boardQ);
  }, [onBoard, boardQ]);

  async function onLogout() {
    await logout();
    qc.clear();
    router.replace('/login');
  }

  return (
    <header className={s.nav}>
      <div className={s.navLeft}>
        <Logo />
        <Dropdown
          label="Chọn không gian làm việc"
          align="left"
          trigger={
            <>
              <span className={s.switcherLabel}>Không gian làm việc</span>
              <span aria-hidden="true">▾</span>
            </>
          }
          header={<div className={menuStyles.menuLabel}>Không gian làm việc</div>}
          items={[
            ...(workspaces ?? []).map((w) => ({ label: w.name, href: `/w/${w.id}` })),
            { label: 'Tất cả bảng', href: '/dashboard' },
          ]}
        />
      </div>
      <form
        className={s.search}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (!onBoard) router.push(`/dashboard?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <label htmlFor="nav-search" className="visually-hidden">
          {onBoard ? 'Tìm thẻ trong bảng' : 'Tìm bảng'}
        </label>
        <input
          id="nav-search"
          type="search"
          className="input"
          placeholder={onBoard ? 'Tìm thẻ trong bảng này...' : 'Tìm bảng...'}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (onBoard) setFilter({ q: e.target.value });
          }}
        />
      </form>
      {user && <NotificationBell />}
      {user && (
        <Dropdown
          label="Menu tài khoản"
          triggerClassName={s.avatarBtn}
          trigger={<Avatar name={user.fullName} url={user.avatarUrl} />}
          header={
            <div className={s.userInfo}>
              <strong>{user.fullName}</strong>
              <span className="muted">{user.email}</span>
            </div>
          }
          items={[
            { label: 'Hồ sơ', href: '/profile' },
            { label: 'Đổi mật khẩu', href: '/profile#password' },
            { label: 'Hỗ trợ', href: '/support' },
            { label: 'Đăng xuất', onSelect: onLogout },
          ]}
        />
      )}
    </header>
  );
}
