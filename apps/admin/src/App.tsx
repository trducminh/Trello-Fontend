import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { api, errorMessage, logout, setAuthFailHandler, useAuth, type AuthResponse } from '@taskboard/ui';
import { useSession } from './session';
import { OverviewPage } from './pages/Overview';
import { UsersPage } from './pages/Users';
import { UserDetailPage } from './pages/UserDetail';
import { AuditLogsPage } from './pages/AuditLogs';
import { SupportPage, useTicketStats } from './pages/Support';
import { TicketDetailPage } from './pages/TicketDetail';
import { WorkspacesPage } from './pages/Workspaces';
import s from './admin.module.scss';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DENIED = 'Không có quyền truy cập trang quản trị.';

function Logo() {
  return (
    <span className={s.brand}>
      <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#0065FF" />
        <rect x="7" y="7" width="7" height="16" rx="1.5" fill="#fff" />
        <rect x="18" y="7" width="7" height="10" rx="1.5" fill="#fff" />
      </svg>
      TaskBoard Admin
    </span>
  );
}

function Spinner() {
  return (
    <div className={s.center} role="status">
      <span className="skeleton" style={{ width: 200, height: 16 }} />
      <span className="visually-hidden">Đang tải...</span>
    </div>
  );
}

function LoginPage() {
  const status = useSession();
  const user = useAuth((st) => st.user);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState(() => sessionStorage.getItem('tb-admin-denied') ?? '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    sessionStorage.removeItem('tb-admin-denied');
  }, []);

  useEffect(() => {
    if (status !== 'authed' || !user) return;
    if (user.systemRole === 'SUPER_ADMIN') {
      navigate('/', { replace: true });
    } else {
      setFormError(DENIED);
      logout();
    }
  }, [status, user, navigate]);

  if (status === 'checking') return <Spinner />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!EMAIL_RE.test(email)) errs.email = 'Email không hợp lệ';
    if (!password) errs.password = 'Vui lòng nhập mật khẩu';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFormError('');
    try {
      const res = await api.post<AuthResponse>('/auth/login', { email: email.trim(), password }, { auth: false });
      useAuth.getState().setSession(res.accessToken, res.user);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={s.loginPage}>
      <form className={s.loginCard} onSubmit={onSubmit} noValidate>
        <h1>
          <Logo />
        </h1>
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            className="input"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? 'email-err' : undefined}
            autoFocus
          />
          {errors.email && (
            <span id="email-err" className="field-error">
              {errors.email}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="password">Mật khẩu</label>
          <input
            id="password"
            type="password"
            className="input"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? 'password-err' : undefined}
          />
          {errors.password && (
            <span id="password-err" className="field-error">
              {errors.password}
            </span>
          )}
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
    </main>
  );
}

function SupportLink({ className }: { className: (p: { isActive: boolean }) => string }) {
  const pending = useTicketStats().data?.counts.PENDING ?? 0;
  return (
    <NavLink to="/support" className={className}>
      Hỗ trợ
      {pending > 0 && (
        <span className={s.navBadge}>
          {pending}
          <span className="visually-hidden"> yêu cầu chờ xử lý</span>
        </span>
      )}
    </NavLink>
  );
}

function AdminLayout() {
  const status = useSession();
  const user = useAuth((st) => st.user);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setAuthFailHandler(() => {
      qc.clear();
      navigate('/login', { replace: true });
    });
    return () => setAuthFailHandler(null);
  }, [qc, navigate]);

  useEffect(() => {
    if (status === 'authed' && user && user.systemRole !== 'SUPER_ADMIN') {
      sessionStorage.setItem('tb-admin-denied', DENIED);
      logout().then(() => navigate('/login', { replace: true }));
    }
  }, [status, user, navigate]);

  if (status === 'checking') return <Spinner />;
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user?.systemRole !== 'SUPER_ADMIN') return <Spinner />;

  const link = ({ isActive }: { isActive: boolean }) => clsx(s.navLink, isActive && s.active);
  return (
    <div className={s.shell}>
      <nav className={s.sidebar} aria-label="Điều hướng quản trị">
        <Logo />
        <NavLink to="/" end className={link}>
          Tổng quan
        </NavLink>
        <NavLink to="/users" className={link}>
          Người dùng
        </NavLink>
        <NavLink to="/workspaces" className={link}>
          Workspaces
        </NavLink>
        <SupportLink className={link} />
        <NavLink to="/audit-logs" className={link}>
          Nhật ký hệ thống
        </NavLink>
        <div className={s.spacer} />
        <div className={s.userBox}>{user.email}</div>
        <button
          type="button"
          className={s.logout}
          onClick={async () => {
            await logout();
            qc.clear();
            navigate('/login', { replace: true });
          }}
        >
          Đăng xuất
        </button>
      </nav>
      <main className={s.main}>
        <Outlet />
      </main>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AdminLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="users/:id" element={<UserDetailPage />} />
        <Route path="workspaces" element={<WorkspacesPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/:id" element={<TicketDetailPage />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
