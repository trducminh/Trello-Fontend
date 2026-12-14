import type { AccountStatus, AuditEntity, AuditLog } from '@taskboard/ui';
import { PRIORITY_LABEL, ROLE_LABEL, TICKET_STATUS_LABEL } from '@taskboard/ui';
import s from './admin.module.scss';

export const ACCOUNT_STATUS: Record<AccountStatus, { label: string; badge: string }> = {
  ACTIVE: { label: 'Hoạt động', badge: 'badge-success' },
  LOCKED: { label: 'Đã khóa', badge: 'badge-danger' },
  DISABLED: { label: 'Vô hiệu hóa', badge: 'badge-warning' },
};

export const SYSTEM_ROLE_LABEL: Record<string, string> = { USER: 'Người dùng', SUPER_ADMIN: 'Super admin' };

export const ACTION_LABEL: Record<string, string> = {
  'auth.login': 'Đăng nhập',
  'auth.logout': 'Đăng xuất',
  'auth.password_changed': 'Đổi mật khẩu',
  'auth.password_reset': 'Đặt lại mật khẩu',
  'user.registered': 'Đăng ký tài khoản',
  'user.updated': 'Cập nhật hồ sơ',
  'user.locked': 'Khóa tài khoản',
  'user.disabled': 'Vô hiệu hóa tài khoản',
  'user.activated': 'Mở lại tài khoản',
  'user.role_changed': 'Đổi vai trò hệ thống',
  'user.reset_sent': 'Gửi email đặt lại mật khẩu',
  'workspace.created': 'Tạo không gian',
  'workspace.updated': 'Cập nhật không gian',
  'workspace.deleted': 'Xóa không gian',
  'workspace.member_added': 'Thêm thành viên không gian',
  'workspace.member_role_changed': 'Đổi vai trò trong không gian',
  'workspace.member_removed': 'Xóa thành viên không gian',
  'board.created': 'Tạo bảng',
  'board.updated': 'Cập nhật bảng',
  'board.archived': 'Lưu trữ bảng',
  'board.deleted': 'Xóa bảng',
  'board.member_role_changed': 'Đổi vai trò trong bảng',
  'card.created': 'Tạo thẻ',
  'card.updated': 'Cập nhật thẻ',
  'card.archived': 'Lưu trữ thẻ',
  'card.deleted': 'Xóa thẻ',
  'card.member_added': 'Giao thẻ',
  'card.member_removed': 'Bỏ giao thẻ',
  'support.created': 'Gửi yêu cầu hỗ trợ',
  'support.updated': 'Xử lý yêu cầu hỗ trợ',
};

export const ENTITY_LABEL: Record<AuditEntity, string> = {
  USER: 'Người dùng',
  WORKSPACE: 'Không gian',
  BOARD: 'Bảng',
  CARD: 'Thẻ',
  SUPPORT: 'Hỗ trợ',
};

const FIELD_LABEL: Record<string, string> = {
  fullName: 'Họ tên',
  avatar: 'Ảnh đại diện',
  email: 'Email',
  systemRole: 'Vai trò hệ thống',
  restriction: 'Hạn chế',
  restrictionReason: 'Lý do hạn chế',
  name: 'Tên',
  title: 'Tiêu đề',
  description: 'Mô tả',
  background: 'Màu nền',
  isArchived: 'Lưu trữ',
  dueDate: 'Hạn',
  priority: 'Ưu tiên',
  status: 'Trạng thái',
  assigneeId: 'Người xử lý',
  role: 'Vai trò',
  reason: 'Lý do',
  member: 'Thành viên',
  userId: 'Mã thành viên',
  fields: 'Trường đã sửa',
  code: 'Lỗi',
};

const ERROR_LABEL: Record<string, string> = {
  INVALID_CREDENTIALS: 'Sai email hoặc mật khẩu',
  LOCKED_OUT: 'Tạm khóa do đăng nhập sai nhiều lần',
  EMAIL_NOT_VERIFIED: 'Email chưa xác minh',
  ACCOUNT_DISABLED: 'Tài khoản bị khóa hoặc vô hiệu hóa',
  FORBIDDEN: 'Không có quyền',
  CONFLICT: 'Xung đột với trạng thái hiện tại',
  INTERNAL: 'Lỗi máy chủ',
};

function text(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'trống';
  if (typeof value === 'boolean') return value ? 'có' : 'không';
  if (Array.isArray(value)) return value.map((v) => FIELD_LABEL[String(v)] ?? String(v)).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  const v = String(value);
  switch (field) {
    case 'systemRole':
      return SYSTEM_ROLE_LABEL[v] ?? v;
    case 'role':
      return ROLE_LABEL[v] ?? v;
    case 'restriction':
      return ACCOUNT_STATUS[v as AccountStatus]?.label ?? v;
    case 'priority':
      return PRIORITY_LABEL[v as keyof typeof PRIORITY_LABEL] ?? v;
    case 'status':
      return TICKET_STATUS_LABEL[v as keyof typeof TICKET_STATUS_LABEL] ?? v;
    case 'code':
      return ERROR_LABEL[v] ?? v;
    case 'dueDate':
      return new Date(v).toLocaleString('vi-VN');
    default:
      return v;
  }
}

export function AuditResultBadge({ result }: { result: AuditLog['result'] }) {
  return <span className={`badge ${result === 'SUCCESS' ? 'badge-success' : 'badge-danger'}`}>{result === 'SUCCESS' ? 'Thành công' : 'Thất bại'}</span>;
}

export function AuditMeta({ meta }: { meta: AuditLog['meta'] }) {
  const { changes, ...rest } = meta;
  const rows = [
    ...Object.entries((changes ?? {}) as Record<string, { from: unknown; to: unknown }>).map(
      ([k, c]) => [k, `${text(k, c.from)} -> ${text(k, c.to)}`] as const,
    ),
    ...Object.entries(rest).map(([k, v]) => [k, text(k, v)] as const),
  ];
  if (rows.length === 0) return <span className="muted">-</span>;
  return (
    <ul className={s.metaList}>
      {rows.map(([k, v]) => (
        <li key={k}>
          <strong>{FIELD_LABEL[k] ?? k}:</strong> {v}
        </li>
      ))}
    </ul>
  );
}
