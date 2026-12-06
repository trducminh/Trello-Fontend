'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, api, errorMessage, useAuth, type AuthResponse, type MessageResponse } from '@taskboard/ui';
import { AuthSkeleton, EMAIL_RE, Field, linksClass, useGuestOnly } from '../shared';

type Errors = Partial<Record<'fullName' | 'email' | 'password' | 'confirm', string>>;

function RegisterForm() {
  const isGuest = useGuestOnly();
  const router = useRouter();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isGuest) return <AuthSkeleton />;

  const update = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Errors = {};
    if (!form.fullName.trim()) errs.fullName = 'Vui lòng nhập họ tên';
    if (!EMAIL_RE.test(form.email)) errs.email = 'Email không hợp lệ';
    if (form.password.length < 8) errs.password = 'Mật khẩu tối thiểu 8 ký tự';
    if (form.confirm !== form.password) errs.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFormError('');
    const email = form.email.trim();
    try {
      await api.post<MessageResponse>('/auth/register', { fullName: form.fullName.trim(), email, password: form.password }, { auth: false });
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
      return;
    }
    // Register response is generic (anti-enumeration); try logging in to know the real state.
    try {
      const res = await api.post<AuthResponse>('/auth/login', { email, password: form.password }, { auth: false });
      useAuth.getState().setSession(res.accessToken, res.user);
      router.replace('/dashboard');
    } catch (err) {
      setDone(
        err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED'
          ? 'Đăng ký thành công. Vui lòng kiểm tra email để xác minh tài khoản.'
          : 'Yêu cầu đăng ký đã được ghi nhận. Vui lòng đăng nhập.',
      );
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div>
        <h1>Đăng ký</h1>
        <div className="alert alert-success" role="status">
          {done}
        </div>
        <Link href="/login" className="btn btn-primary btn-block">
          Đến trang đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h1>Tạo tài khoản</h1>
      {formError && (
        <div className="alert alert-error" role="alert">
          {formError}
        </div>
      )}
      <Field id="fullName" label="Họ tên" autoComplete="name" value={form.fullName} onChange={update('fullName')} error={errors.fullName} autoFocus />
      <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={update('email')} error={errors.email} />
      <Field id="password" label="Mật khẩu" type="password" autoComplete="new-password" value={form.password} onChange={update('password')} error={errors.password} />
      <Field id="confirm" label="Nhập lại mật khẩu" type="password" autoComplete="new-password" value={form.confirm} onChange={update('confirm')} error={errors.confirm} />
      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? 'Đang xử lý...' : 'Đăng ký'}
      </button>
      <div className={linksClass}>
        <span>
          Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
        </span>
      </div>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <RegisterForm />
    </Suspense>
  );
}
