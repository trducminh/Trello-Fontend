import { format } from 'date-fns';
import { TICKET_STATUS_LABEL, type Notification } from '@taskboard/ui';

export function notificationText(n: Notification): string {
  const actor = n.actor?.fullName ?? 'Ai đó';
  const card = n.card?.title ?? '';
  switch (n.type) {
    case 'CARD_ASSIGNED':
      return `${actor} đã giao cho bạn thẻ "${card}"`;
    case 'COMMENT_ADDED':
      return `${actor} đã bình luận trong thẻ "${card}"`;
    case 'DUE_SOON':
      return `Thẻ "${card}" sắp đến hạn${n.data.dueDate ? ` lúc ${format(new Date(n.data.dueDate), 'HH:mm dd/MM/yyyy')}` : ''}`;
    case 'SUPPORT_REPLY':
      return `Bộ phận hỗ trợ đã phản hồi yêu cầu #${n.ticket?.code}`;
    case 'SUPPORT_STATUS':
      return `Yêu cầu hỗ trợ #${n.ticket?.code} chuyển sang "${n.data.status ? TICKET_STATUS_LABEL[n.data.status] : ''}"`;
  }
}

export function notificationHref(n: Notification): string {
  if (n.ticket) return `/support/${n.ticket.id}`;
  return n.board && n.card ? `/b/${n.board.id}?card=${n.card.id}` : '/dashboard';
}
