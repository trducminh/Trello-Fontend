import { format } from 'date-fns';
import type { Notification } from '@taskboard/ui';

export function notificationText(n: Notification): string {
  const actor = n.actor?.fullName ?? 'Ai đó';
  switch (n.type) {
    case 'CARD_ASSIGNED':
      return `${actor} đã giao cho bạn thẻ "${n.card.title}"`;
    case 'COMMENT_ADDED':
      return `${actor} đã bình luận trong thẻ "${n.card.title}"`;
    case 'DUE_SOON':
      return `Thẻ "${n.card.title}" sắp đến hạn${n.data.dueDate ? ` lúc ${format(new Date(n.data.dueDate), 'HH:mm dd/MM/yyyy')}` : ''}`;
  }
}
