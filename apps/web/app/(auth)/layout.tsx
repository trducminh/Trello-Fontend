import { Logo } from '@/components/ui';
import s from './auth.module.scss';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={s.page}>
      <div className={s.brand}>
        <Logo href="/login" />
      </div>
      <div className={s.card}>{children}</div>
    </main>
  );
}
