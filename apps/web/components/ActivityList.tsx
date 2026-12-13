'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import type { Activity } from '@taskboard/ui';
import { useActivity } from '@/lib/queries';
import { Avatar, ErrorState, Skeleton } from './ui';
import s from './activity.module.scss';

const FIELD_LABEL: Record<string, string> = {
  title: 'tiêu đề',
  name: 'tên',
  description: 'mô tả',
  dueDate: 'hạn chót',
  priority: 'độ ưu tiên',
  background: 'màu nền',
  isArchived: 'trạng thái lưu trữ',
};

const str = (v: unknown, fallback: string) => (typeof v === 'string' && v ? v : fallback);
const quoted = (v: unknown, fallback = '') => (typeof v === 'string' && v ? `"${v}"` : fallback);
const fields = (v: unknown) => (Array.isArray(v) ? v.map((f) => FIELD_LABEL[String(f)] ?? String(f)).join(', ') : '') || 'thông tin';

/** `card` is the node naming the card; null when the list is already scoped to one card. */
function describe({ action, meta }: Activity, card: React.ReactNode): React.ReactNode {
  const inCard = card ? <> trong {card}</> : null;
  const target = card ?? 'thẻ này';
  const list = quoted(meta.name, 'một danh sách');
  switch (action) {
    case 'card.created':
      return <>đã tạo {target}{meta.listName ? ` trong danh sách ${quoted(meta.listName)}` : ''}</>;
    case 'card.moved':
      return <>đã chuyển {target}{meta.toListName ? ` từ ${quoted(meta.fromListName)} sang ${quoted(meta.toListName)}` : ' sang vị trí khác'}</>;
    case 'card.updated':
      return <>đã cập nhật {fields(meta.fields)} của {target}</>;
    case 'card.archived':
      return <>{meta.isArchived === false ? 'đã khôi phục' : 'đã lưu trữ'} {target}</>;
    case 'card.deleted':
      return <>đã xóa thẻ {quoted(meta.title)}</>;
    case 'card.member_added':
      return <>đã thêm {str(meta.fullName, 'một thành viên')} vào {target}</>;
    case 'card.member_removed':
      return <>đã gỡ {str(meta.fullName, 'một thành viên')} khỏi {target}</>;
    case 'comment.created':
      return <>đã bình luận{inCard}{meta.excerpt ? `: ${quoted(meta.excerpt)}` : ''}</>;
    case 'checklist_item.completed':
      return <>{meta.isCompleted === false ? 'đã bỏ đánh dấu' : 'đã hoàn thành'} {quoted(meta.content, 'một việc')}{inCard}</>;
    case 'attachment.added':
      return <>đã đính kèm {quoted(meta.fileName, 'một tệp')}{inCard}</>;
    case 'list.created':
      return <>đã tạo danh sách {list}</>;
    case 'list.renamed':
      return <>đã đổi tên danh sách thành {list}</>;
    case 'list.archived':
      return <>{meta.isArchived === false ? 'đã khôi phục' : 'đã lưu trữ'} danh sách {list}</>;
    case 'list.moved':
      return <>đã di chuyển danh sách {list}</>;
    case 'board.updated':
      return <>đã cập nhật {fields(meta.fields)} của bảng</>;
    default:
      return <>đã thực hiện một thay đổi</>;
  }
}

export function ActivityList({ scope, id, onNavigate }: { scope: 'board' | 'card'; id: string; onNavigate?: () => void }) {
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useActivity(scope, id);
  const items = data?.pages.flatMap((p) => p.items) ?? [];

  if (isLoading) return <Skeleton height={64} />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (items.length === 0) return <p className="muted">Chưa có hoạt động nào.</p>;

  const cardNode = (a: Activity) => {
    if (scope === 'card') return null;
    if (!a.card) return a.meta.title ? `thẻ ${quoted(a.meta.title)} (đã xóa)` : 'một thẻ đã xóa';
    return (
      <Link href={`/b/${a.boardId}?card=${a.card.id}`} onClick={onNavigate}>
        {a.card.title}
      </Link>
    );
  };

  return (
    <>
      <ul className={s.list}>
        {items.map((a) => (
          <li key={a.id} className={s.item}>
            <Avatar name={a.actor.fullName} url={a.actor.avatarUrl} />
            <div className={s.body}>
              <strong>{a.actor.fullName}</strong> {describe(a, cardNode(a))}
              <time className={s.time} dateTime={a.createdAt}>
                {format(new Date(a.createdAt), 'dd/MM/yyyy HH:mm')}
              </time>
            </div>
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <button type="button" className="btn btn-sm" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          {isFetchingNextPage ? 'Đang tải...' : 'Xem thêm'}
        </button>
      )}
    </>
  );
}
