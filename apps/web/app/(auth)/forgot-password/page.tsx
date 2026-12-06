'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { api, errorMessage, type MessageResponse } from '@taskboard/ui';
import { AuthSkeleton, EMAIL_RE, Field, linksClass, useGuestOnly } from '../shared';

function ForgotForm() {
  const isGuest = useGuestOnly();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!isGuest) return <AuthSkeleton />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      setError('Email không hợp lệ');
      return;
    }
    setError('');
    setBusy(true);
    setFormError('');
    try {
      await api.post<MessageResponse>('/auth/forgot-password', { email: email.trim() }, { auth: false });
      setSent(true);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h1>Quên mật khẩu</h1>
      {sent ? (
        <div className="alert alert-success" role="status">
          Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi.
        </div>
      ) : (
        <>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          <p className="muted">Nhập email của bạn, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.</p>
          <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} autoFocus />
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Đang gửi...' : 'Gửi liên kết'}
          </button>
        </>
      )}
      <div className={linksClass}>
        <Link href="/login">Quay lại đăng nhập</Link>
      </div>
    </form>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <ForgotForm />
    </Suspense>
  );
}
