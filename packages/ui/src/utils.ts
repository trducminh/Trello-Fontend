import type { Priority, TicketStatus, TicketType } from './types';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const PRIORITY_LABEL: Record<Priority, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
};

export const ROLE_LABEL: Record<string, string> = {
  OWNER: 'Chủ sở hữu',
  ADMIN: 'Quản trị',
  MEMBER: 'Thành viên',
};

export const TICKET_TYPE_LABEL: Record<TicketType, string> = {
  TECHNICAL: 'Lỗi kỹ thuật',
  ACCOUNT: 'Tài khoản',
  FEATURE: 'Chức năng',
  OTHER: 'Khác',
};

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  PENDING: 'Chờ xử lý',
  IN_PROGRESS: 'Đang xử lý',
  WAITING: 'Chờ phản hồi',
  RESOLVED: 'Đã giải quyết',
};

export const TICKET_STATUS_BADGE: Record<TicketStatus, string> = {
  PENDING: 'badge-warning',
  IN_PROGRESS: 'badge-info',
  WAITING: 'badge-info',
  RESOLVED: 'badge-success',
};

export const BOARD_COLORS = ['#0065FF', '#172B4D', '#1F845A', '#C9372C', '#B38600', '#6E5DC6', '#227D9B', '#505F79'];

export const LABEL_COLORS = ['#1F845A', '#B38600', '#C25100', '#C9372C', '#6E5DC6', '#0065FF', '#227D9B', '#505F79'];

export type DueStatus = 'done' | 'overdue' | 'soon' | 'normal';

export function dueStatus(dueDate: string | null, isDone: boolean, now: Date = new Date()): DueStatus | null {
  if (!dueDate) return null;
  if (isDone) return 'done';
  const diff = new Date(dueDate).getTime() - now.getTime();
  if (diff < 0) return 'overdue';
  if (diff <= 24 * 60 * 60 * 1000) return 'soon';
  return 'normal';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
