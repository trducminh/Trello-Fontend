'use client';

import { useEffect, useState } from 'react';
import { MAX_UPLOAD_BYTES, api, errorMessage, useAuth, type AuthResponse, type User } from '@taskboard/ui';
import { Avatar } from '@/components/ui';
import s from '../pages.module.scss';

type Msg = { type: 'error' | 'success'; text: string } | null;

function Alert({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <div className={`alert alert-${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'}>
      {msg.text}
    </div>
  );
}

export default function ProfilePage() {
  const user = useAuth((st) => st.user)!;
  const [fullName, setFullName] = useState(user.fullName);
  const [profileMsg, setProfileMsg] = useState<Msg>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [avatarMsg, setAvatarMsg] = useState<Msg>(null);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState<Partial<Record<'current' | 'next' | 'confirm', string>>>({});
  const [pwMsg, setPwMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return setProfileMsg({ type: 'error', text: 'Họ tên không được để trống.' });
    setBusy('profile');
    try {
      const u = await api.patch<User>('/users/me', { fullName: fullName.trim() });
      useAuth.getState().setUser(u);
      setProfileMsg({ type: 'success', text: 'Đã lưu hồ sơ.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  function pickFile(f: File | undefined) {
    setAvatarMsg(null);
    if (!f) return;
    if (!f.type.startsWith('image/')) return setAvatarMsg({ type: 'error', text: 'Vui lòng chọn tệp ảnh.' });
    if (f.size > MAX_UPLOAD_BYTES) return setAvatarMsg({ type: 'error', text: 'Ảnh vượt quá 10 MB.' });
    setFile(f);
  }

  async function uploadAvatar() {
    if (!file) return;
    setBusy('avatar');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const u = await api.post<User>('/users/me/avatar', fd);
      useAuth.getState().setUser(u);
      setFile(null);
      setPreview(null);
      setAvatarMsg({ type: 'success', text: 'Đã cập nhật ảnh đại diện.' });
    } catch (err) {
      setAvatarMsg({ type: 'error', text: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof pwErrors = {};
    if (!pw.current) errs.current = 'Vui lòng nhập mật khẩu hiện tại';
    if (pw.next.length < 8) errs.next = 'Mật khẩu mới tối thiểu 8 ký tự';
    if (pw.confirm !== pw.next) errs.confirm = 'Mật khẩu nhập lại không khớp';
    setPwErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy('pw');
    setPwMsg(null);
    try {
      const res = await api.post<AuthResponse>('/auth/change-password', { currentPassword: pw.current, newPassword: pw.next });
      useAuth.getState().setSession(res.accessToken, res.user);
      setPw({ current: '', next: '', confirm: '' });
      setPwMsg({ type: 'success', text: 'Đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị đăng xuất.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: errorMessage(err, { INVALID_CREDENTIALS: 'Mật khẩu hiện tại không đúng.' }) });
    } finally {
      setBusy(null);
    }
  }

  const pwField = (k: keyof typeof pw, label: string, autoComplete: string) => (
    <div className="field">
      <label htmlFor={`pw-${k}`}>{label}</label>
      <input
        id={`pw-${k}`}
        type="password"
        className="input"
        autoComplete={autoComplete}
        value={pw[k]}
        onChange={(e) => setPw({ ...pw, [k]: e.target.value })}
        aria-invalid={pwErrors[k] ? true : undefined}
        aria-describedby={pwErrors[k] ? `pw-${k}-err` : undefined}
      />
      {pwErrors[k] && (
        <span id={`pw-${k}-err`} className="field-error">
          {pwErrors[k]}
        </span>
      )}
    </div>
  );

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>Hồ sơ</h1>
      </div>
      <div className={s.profileGrid}>
        <section className={s.panel} aria-labelledby="p-avatar">
          <h2 id="p-avatar">Ảnh đại diện</h2>
          <Alert msg={avatarMsg} />
          <div className={s.avatarRow}>
            <Avatar name={user.fullName} url={preview ?? user.avatarUrl} size="lg" />
            <div>
              <label htmlFor="avatar-file" className="btn">
                Chọn ảnh
              </label>
              <input id="avatar-file" type="file" accept="image/*" className="visually-hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
              <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                PNG, JPG, tối đa 10 MB
              </p>
            </div>
          </div>
          {file && (
            <div className={s.actions}>
              <button type="button" className="btn btn-primary" onClick={uploadAvatar} disabled={busy === 'avatar'}>
                {busy === 'avatar' ? 'Đang tải lên...' : 'Lưu ảnh'}
              </button>
              <button type="button" className="btn" onClick={() => { setFile(null); setPreview(null); }}>
                Hủy
              </button>
            </div>
          )}
        </section>

        <section className={s.panel} aria-labelledby="p-info">
          <h2 id="p-info">Thông tin cá nhân</h2>
          <Alert msg={profileMsg} />
          <form onSubmit={saveProfile} noValidate>
            <div className="field">
              <label htmlFor="p-name">Họ tên</label>
              <input id="p-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="p-email">Email</label>
              <input id="p-email" className="input" value={user.email} disabled />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy === 'profile'}>
              Lưu
            </button>
          </form>
        </section>

        <section className={s.panel} id="password" aria-labelledby="p-pw">
          <h2 id="p-pw">Đổi mật khẩu</h2>
          <Alert msg={pwMsg} />
          <form onSubmit={changePassword} noValidate>
            {pwField('current', 'Mật khẩu hiện tại', 'current-password')}
            {pwField('next', 'Mật khẩu mới', 'new-password')}
            {pwField('confirm', 'Nhập lại mật khẩu mới', 'new-password')}
            <button type="submit" className="btn btn-primary" disabled={busy === 'pw'}>
              {busy === 'pw' ? 'Đang lưu...' : 'Đổi mật khẩu'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
