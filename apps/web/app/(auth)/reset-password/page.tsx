'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api, errorMessage, type MessageResponse } from '@taskboard/ui';
import { AuthSkeleton, Field, linksClass } from '../shared';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (password.length < 8) errs.password = 'Mật khẩu tối thiểu 8 ký tự';
    if (confirm !== password) errs.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFormError('');
    try {
      await api.post<MessageResponse>('/auth/reset-password', { token, newPassword: password }, { auth: false });
      setDone(true);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h1>Đặt lại mật khẩu</h1>
      {!token ? (
        <div className="alert alert-error" role="alert">
          Liên kết không hợp lệ hoặc thiếu mã xác thực.
        </div>
      ) : done ? (
        <>
          <div className="alert alert-success" role="status">
            Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.
          </div>
          <Link href="/login" className="btn btn-primary btn-block">
            Đăng nhập
          </Link>
        </>
      ) : (
        <>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          <Field id="password" label="Mật khẩu mới" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} autoFocus />
          <Field id="confirm" label="Nhập lại mật khẩu" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Đang lưu...' : 'Đặt lại mật khẩu'}
          </button>
        </>
      )}
      <div className={linksClass}>
        <Link href="/login">Quay lại đăng nhập</Link>
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <ResetForm />
    </Suspense>
  );
}
