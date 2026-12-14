export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type BoardRole = 'ADMIN' | 'MEMBER';
export type SystemRole = 'USER' | 'SUPER_ADMIN';
export type DueFilter = 'overdue' | 'today' | 'week' | 'none';

export const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  systemRole: SystemRole;
}

export interface MemberUser {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: WorkspaceRole | BoardRole;
}

export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string;
}

export interface CardSummary {
  id: string;
  listId: string;
  title: string;
  position: string;
  dueDate: string | null;
  priority: Priority;
  labelIds: string[];
  memberIds: string[];
  checklist: { done: number; total: number };
  commentCount: number;
  attachmentCount: number;
  hasDescription: boolean;
}

export interface ListDto {
  id: string;
  boardId: string;
  name: string;
  position: string;
  isDone: boolean;
  cards: CardSummary[];
}

export type ListInfo = Omit<ListDto, 'cards'>;

export interface ChecklistItem {
  id: string;
  content: string;
  isCompleted: boolean;
  position: string;
}

export interface Checklist {
  id: string;
  title: string;
  position: string;
  items: ChecklistItem[];
}

export interface Comment {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  user: User;
}

export interface Attachment {
  id: string;
  fileName: string;
  size: number;
  mimeType: string;
  createdAt: string;
  uploadedBy: User;
}

export interface CardDetail {
  id: string;
  listId: string;
  boardId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: Priority;
  position: string;
  isArchived?: boolean;
  createdBy: User;
  members: User[];
  labels: Label[];
  checklists: Checklist[];
  comments: Comment[];
  attachments: Attachment[];
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface MessageResponse {
  message: string;
}

export interface BoardRef {
  id: string;
  name: string;
  background: string | null;
  isArchived: boolean;
}

export interface Board extends BoardRef {
  description: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  role: WorkspaceRole;
  boards: BoardRef[];
}

export interface WorkspaceDetail {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  role: WorkspaceRole;
  members: MemberUser[];
}

export interface BoardMember extends MemberUser {
  /** Workspace owners and admins are always board admins. */
  roleLocked: boolean;
}

export interface RecentCard {
  id: string;
  title: string;
  dueDate: string | null;
  list: { name: string; isDone: boolean };
  board: { id: string; name: string; background: string | null };
}

export interface BoardDetail extends Board {
  workspaceId: string;
  myRole: BoardRole;
  members: BoardMember[];
  labels: Label[];
  lists: ListDto[];
}

export interface ArchivedItems {
  lists: { id: string; name: string; cardCount: number }[];
  cards: { id: string; title: string; list: { id: string; name: string; isArchived: boolean } }[];
}

export interface CardSearchQuery {
  q?: string;
  memberId?: string;
  labelId?: string;
  listId?: string;
  priority?: Priority;
  due?: DueFilter;
}

export interface Stats {
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
  byList: { listId: string; name: string; count: number }[];
  byPriority: Record<Priority, number>;
}

export type ActivityAction =
  | 'card.created'
  | 'card.moved'
  | 'card.updated'
  | 'card.archived'
  | 'card.deleted'
  | 'card.member_added'
  | 'card.member_removed'
  | 'comment.created'
  | 'checklist_item.completed'
  | 'attachment.added'
  | 'list.created'
  | 'list.renamed'
  | 'list.archived'
  | 'list.moved'
  | 'board.updated';

export interface Activity {
  id: string;
  action: ActivityAction;
  createdAt: string;
  actor: User;
  boardId: string;
  card: { id: string; title: string } | null;
  meta: Record<string, unknown>;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export type NotificationType = 'CARD_ASSIGNED' | 'COMMENT_ADDED' | 'DUE_SOON' | 'SUPPORT_REPLY' | 'SUPPORT_STATUS';

export interface Notification {
  id: string;
  type: NotificationType;
  createdAt: string;
  readAt: string | null;
  actor: User | null;
  /** Card notifications have board and card; support notifications have ticket. */
  board: { id: string; name: string } | null;
  card: { id: string; title: string } | null;
  ticket: { id: string; code: number; title: string } | null;
  data: { excerpt?: string; dueDate?: string; status?: TicketStatus };
}

export interface BoardChangedEvent {
  boardId: string;
  entity: 'board' | 'list' | 'card' | 'label' | 'member' | 'comment' | 'checklist' | 'attachment';
  action: 'created' | 'updated' | 'moved' | 'deleted' | 'archived';
  entityId: string;
  cardId?: string;
  actorId: string;
}

export interface BoardDeletedEvent {
  boardId: string;
  actorId: string;
}

export type WorkloadLevel = 'NONE' | 'LOW' | 'NORMAL' | 'HIGH';

export interface WorkloadMember {
  user: User;
  /** total = done + inProgress + overdue */
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
  byPriority: Record<Priority, number>;
  level: WorkloadLevel;
}

export interface Workload {
  thresholds: { low: number; high: number };
  summary: { assigned: number; unassigned: number; members: number; overloaded: number };
  members: WorkloadMember[];
}

export interface WorkloadCard {
  id: string;
  title: string;
  dueDate: string | null;
  priority: Priority;
  list: { name: string; isDone: boolean };
  board: { id: string; name: string };
  memberIds: string[];
}

export type TicketType = 'TECHNICAL' | 'ACCOUNT' | 'FEATURE' | 'OTHER';
export type TicketStatus = 'PENDING' | 'IN_PROGRESS' | 'WAITING' | 'RESOLVED';

export interface Ticket {
  id: string;
  code: number;
  title: string;
  type: TicketType;
  priority: Priority;
  status: TicketStatus;
  createdAt: string;
  resolvedAt: string | null;
  user: User;
  assignee: User | null;
  needsReply: boolean;
}

export interface TicketAttachment {
  id: string;
  messageId: string | null;
  fileName: string;
  size: number;
  mimeType: string;
}

export interface TicketDetail extends Ticket {
  description: string;
  attachments: TicketAttachment[];
  messages: { id: string; content: string; isStaff: boolean; createdAt: string; author: User; attachments: TicketAttachment[] }[];
}

export interface TicketStats {
  counts: Record<TicketStatus, number>;
  avgResolutionSeconds: number | null;
}

export interface AnalyticsCounts {
  users: number;
  activeUsers: number;
  workspaces: number;
  boards: number;
  cards: number;
  cardsCompleted: number;
  cardsUpdated: number;
  attachments: number;
}

export type AnalyticsSeriesKey = 'users' | 'activeUsers' | 'workspaces' | 'boards' | 'cards';

export interface Analytics {
  totals: Record<'users' | 'workspaces' | 'boards' | 'cards' | 'attachments', number>;
  current: AnalyticsCounts;
  previous: AnalyticsCounts;
  /** date = first day of the bucket, YYYY-MM-DD in the requested time zone */
  series: ({ date: string } & Record<AnalyticsSeriesKey, number>)[];
}

export type AuditEntity = 'USER' | 'WORKSPACE' | 'BOARD' | 'CARD' | 'SUPPORT';

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entityType: AuditEntity;
  entityId: string | null;
  entityName: string | null;
  result: 'SUCCESS' | 'FAILURE';
  ip: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'DISABLED';

export interface AdminUser extends User {
  status: AccountStatus;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUserDetail extends AdminUser {
  emailVerified: boolean;
  lockedUntil: string | null;
  restriction: { reason: string | null; at: string | null; by: User | null } | null;
  unrestrictedAt: string | null;
  workspaces: { id: string; name: string; role: WorkspaceRole }[];
  counts: { boardsCreated: number; cardsCreated: number; cardsAssigned: number };
  history: AuditLog[];
}

export interface AdminWorkspace {
  id: string;
  name: string;
  owner: User;
  memberCount: number;
  boardCount: number;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
}
