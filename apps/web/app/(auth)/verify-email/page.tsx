'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api, errorMessage, type MessageResponse } from '@taskboard/ui';
import { AuthSkeleton } from '../shared';

function Verify() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<{ status: 'loading' | 'ok' | 'error'; message?: string }>({ status: 'loading' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setState({ status: 'error', message: 'Liên kết xác minh không hợp lệ.' });
      return;
    }
    api
      .request<MessageResponse>('/auth/verify', { query: { token }, auth: false })
      .then(() => setState({ status: 'ok' }))
      .catch((err) => setState({ status: 'error', message: errorMessage(err) }));
  }, [token]);

  if (state.status === 'loading') return <AuthSkeleton />;
  return (
    <div>
      <h1>Xác minh email</h1>
      {state.status === 'ok' ? (
        <div className="alert alert-success" role="status">
          Email đã được xác minh. Bạn có thể đăng nhập.
        </div>
      ) : (
        <div className="alert alert-error" role="alert">
          {state.message}
        </div>
      )}
      <Link href="/login" className="btn btn-primary btn-block">
        Đến trang đăng nhập
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <Verify />
    </Suspense>
  );
}
