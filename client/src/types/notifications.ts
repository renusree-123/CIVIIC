import type { PaginationMeta } from './issues';

export type NotificationType =
  | 'issue_created'
  | 'issue_assigned'
  | 'status_updated'
  | 'comment_added'
  | 'system';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  subject: string;
  body: string;
  issueId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationsListResponse {
  notifications: NotificationItem[];
  unreadCount: number;
  pagination: PaginationMeta;
}
