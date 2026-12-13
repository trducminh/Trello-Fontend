'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { TopNav } from '@/components/TopNav';
import { Toaster } from '@/components/Toaster';
import { Spinner } from '@/components/ui';
import { useRealtimeConnection } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import s from '@/components/shell.module.scss';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const status = useSession();
  const router = useRouter();
  const pathname = usePathname();
  useRealtimeConnection();

  useEffect(() => {
    if (status === 'guest') router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, pathname, router]);

  if (status !== 'authed') return <Spinner label="Đang kiểm tra phiên đăng nhập..." />;
  return (
    <div className={s.shell}>
      <TopNav />
      <main className={s.main}>{children}</main>
      <Toaster />
    </div>
  );
}
