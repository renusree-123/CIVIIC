import mongoose from 'mongoose';
import { Notification, User } from '../models/index.js';
import { buildComplaintEmailHtml } from '../utils/emailTemplates.js';
import {
  buildComplaintActionUrl,
  isEmailConfigured,
  sendEmail,
} from './emailService.js';
import { notificationStreamManager } from './notificationStreamManager.js';

export type NotificationType =
  | 'issue_created'
  | 'issue_assigned'
  | 'status_updated'
  | 'comment_added'
  | 'system';

interface NotificationEmailContext {
  issueTitle: string;
  details?: Array<{ label: string; value: string }>;
}

interface NotificationPayload {
  userId: string;
  type: NotificationType;
  subject: string;
  body: string;
  issueId?: string | null;
  eventKey?: string;
  sendEmail?: boolean;
  emailContext?: NotificationEmailContext;
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

async function dispatchNotificationEmails(
  items: NotificationPayload[],
): Promise<void> {
  if (items.length === 0 || !isEmailConfigured()) {
    return;
  }

  const userIds = Array.from(new Set(items.map((item) => item.userId)));
  const users = await User.find({
    _id: { $in: userIds },
    isActive: true,
  }).select('name email role');

  const userMap = new Map(
    users.map((u) => [
      String(u._id),
      { name: u.name, email: u.email, role: u.role },
    ]),
  );

  await Promise.all(
    items.map(async (item) => {
      if (!item.issueId || !item.emailContext) return;
      const recipient = userMap.get(item.userId);
      if (!recipient?.email) return;

      const actionUrl = buildComplaintActionUrl(recipient.role, item.issueId);
      const { html, text } = buildComplaintEmailHtml({
        recipientName: recipient.name,
        title: item.subject,
        description: item.body,
        issueId: item.issueId,
        issueTitle: item.emailContext.issueTitle,
        actionUrl,
        details: item.emailContext.details,
      });

      await sendEmail({
        to: recipient.email,
        subject: `[CIVIIC] ${item.subject}: ${item.emailContext.issueTitle}`,
        html,
        text,
      });
    }),
  );
}

/**
 * Inserts one or more notifications idempotently, ignoring duplicate eventKey errors,
 * and triggers non-blocking email delivery only for newly created notifications.
 */
export async function createNotificationsSafely(
  payloads: NotificationPayload[],
): Promise<void> {
  if (payloads.length === 0) return;

  const uniqueByUserAndKey = new Map<string, NotificationPayload>();
  for (const item of payloads) {
    if (!mongoose.isValidObjectId(item.userId)) continue;
    const dedupeKey = `${item.userId}:${item.eventKey ?? `${item.type}:${item.subject}`}`;
    if (!uniqueByUserAndKey.has(dedupeKey)) {
      uniqueByUserAndKey.set(dedupeKey, item);
    }
  }

  const newlyCreatedForEmail: NotificationPayload[] = [];
  const newlyCreatedDocs: Array<{
    id: string;
    userId: string;
    type: string;
    subject: string;
    body: string;
    issueId: string | null;
    isRead: boolean;
    readAt: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
  }> = [];

  await Promise.all(
    Array.from(uniqueByUserAndKey.values()).map(async (item) => {
      try {
        const created = await Notification.create({
          userId: new mongoose.Types.ObjectId(item.userId),
          type: item.type,
          subject: item.subject.slice(0, 200),
          body: item.body.slice(0, 2000),
          issueId:
            item.issueId && mongoose.isValidObjectId(item.issueId)
              ? new mongoose.Types.ObjectId(item.issueId)
              : null,
          ...(item.eventKey ? { eventKey: item.eventKey.slice(0, 160) } : {}),
        });
        newlyCreatedDocs.push({
          id: String(created._id),
          userId: String(created.userId),
          type: created.type,
          subject: created.subject,
          body: created.body,
          issueId: created.issueId ? String(created.issueId) : null,
          isRead: created.isRead,
          readAt: created.readAt ?? null,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        });
        if (item.sendEmail) {
          newlyCreatedForEmail.push(item);
        }
      } catch (err) {
        if (!isDuplicateKeyError(err)) {
          throw err;
        }
      }
    }),
  );

  if (newlyCreatedDocs.length > 0) {
    try {
      const affectedUserIds = Array.from(
        new Set(newlyCreatedDocs.map((doc) => doc.userId)),
      );
      const unreadCounts = new Map<string, number>();
      await Promise.all(
        affectedUserIds.map(async (userId) => {
          const count = await Notification.countDocuments({
            userId,
            isRead: false,
          });
          unreadCounts.set(userId, count);
        }),
      );

      for (const doc of newlyCreatedDocs) {
        notificationStreamManager.broadcastToUser(doc.userId, 'notification', {
          notification: doc,
          unreadCount: unreadCounts.get(doc.userId) ?? 1,
        });
      }
    } catch (err) {
      console.error(
        'SSE notification broadcast failed:',
        err instanceof Error ? err.message : 'Unknown error',
      );
    }
  }

  if (newlyCreatedForEmail.length > 0) {
    // Non-blocking background dispatch so API responses are never delayed by SMTP
    void dispatchNotificationEmails(newlyCreatedForEmail).catch((err) => {
      console.error(
        'Background email dispatch failed:',
        err instanceof Error ? err.message : 'Unknown error',
      );
    });
  }
}

/**
 * Notifies all active admins when a new civic complaint is submitted.
 */
export async function notifyIssueCreated(params: {
  issueId: string;
  title: string;
  creatorId: string;
}): Promise<void> {
  const admins = await User.find({ role: 'admin', isActive: true }).select(
    '_id',
  );

  const payloads: NotificationPayload[] = admins
    .filter((admin) => String(admin._id) !== params.creatorId)
    .map((admin) => ({
      userId: String(admin._id),
      type: 'issue_created',
      subject: 'New Complaint Submitted',
      body: `A new civic complaint "${params.title}" has been submitted.`,
      issueId: params.issueId,
      eventKey: `issue_created:${params.issueId}`,
      sendEmail: true,
      emailContext: {
        issueTitle: params.title,
        details: [{ label: 'Status', value: 'Open' }],
      },
    }));

  await createNotificationsSafely(payloads);
}

/**
 * Notifies relevant department staff, assigned staff, and the complaint creator on assignment.
 */
export async function notifyIssueAssigned(params: {
  issueId: string;
  title: string;
  version: number;
  creatorId: string;
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  assigneeId: string | null;
  previousDepartmentId: string | null;
  previousAssigneeId: string | null;
  actorId: string;
}): Promise<void> {
  const payloads: NotificationPayload[] = [];

  const deptChanged = params.previousDepartmentId !== params.departmentId;
  const assigneeChanged =
    params.assigneeId !== null &&
    params.previousAssigneeId !== params.assigneeId;

  if (assigneeChanged && params.assigneeId && params.assigneeId !== params.actorId) {
    payloads.push({
      userId: params.assigneeId,
      type: 'issue_assigned',
      subject: 'Complaint Assigned to You',
      body: `You have been assigned to "${params.title}" (${params.departmentName}).`,
      issueId: params.issueId,
      eventKey: `issue_assigned_staff:${params.issueId}:v${params.version}`,
      sendEmail: true,
      emailContext: {
        issueTitle: params.title,
        details: [
          {
            label: 'Department',
            value: `${params.departmentName} (${params.departmentCode})`,
          },
        ],
      },
    });
  }

  if (deptChanged) {
    const deptStaff = await User.find({
      role: 'department_staff',
      departmentId: params.departmentId,
      isActive: true,
    }).select('_id');

    for (const member of deptStaff) {
      const memberId = String(member._id);
      if (memberId === params.actorId || memberId === params.assigneeId) {
        continue;
      }
      payloads.push({
        userId: memberId,
        type: 'issue_assigned',
        subject: 'Department Assigned to Complaint',
        body: `"${params.title}" was assigned to ${params.departmentName} (${params.departmentCode}).`,
        issueId: params.issueId,
        eventKey: `issue_assigned_dept:${params.issueId}:v${params.version}`,
      });
    }
  }

  if (params.creatorId !== params.actorId) {
    payloads.push({
      userId: params.creatorId,
      type: 'issue_assigned',
      subject: 'Complaint Assigned',
      body: `Your complaint "${params.title}" was assigned to ${params.departmentName} (${params.departmentCode}).`,
      issueId: params.issueId,
      eventKey: `issue_assigned_citizen:${params.issueId}:v${params.version}`,
      sendEmail: true,
      emailContext: {
        issueTitle: params.title,
        details: [
          {
            label: 'Department',
            value: `${params.departmentName} (${params.departmentCode})`,
          },
        ],
      },
    });
  }

  await createNotificationsSafely(payloads);
}

/**
 * Notifies the complaint creator and assigned staff when an issue status changes.
 */
export async function notifyIssueStatusUpdated(params: {
  issueId: string;
  title: string;
  version: number;
  creatorId: string;
  assigneeId: string | null;
  previousStatus: string;
  nextStatus: string;
  actorId: string;
}): Promise<void> {
  const fromLabel = formatStatusLabel(params.previousStatus);
  const toLabel = formatStatusLabel(params.nextStatus);

  let subject = 'Complaint Status Updated';
  let body = `Status for "${params.title}" changed from ${fromLabel} to ${toLabel}.`;

  if (params.nextStatus === 'resolved') {
    subject = 'Complaint Resolved';
    body = `Complaint "${params.title}" has been marked as Resolved.`;
  } else if (
    params.previousStatus === 'resolved' &&
    (params.nextStatus === 'in_progress' || params.nextStatus === 'open')
  ) {
    subject = 'Complaint Reopened';
    body = `Complaint "${params.title}" was reopened (${fromLabel} → ${toLabel}).`;
  }

  const recipientIds = new Set<string>();
  if (params.creatorId !== params.actorId) {
    recipientIds.add(params.creatorId);
  }
  if (params.assigneeId && params.assigneeId !== params.actorId) {
    recipientIds.add(params.assigneeId);
  }

  const payloads: NotificationPayload[] = Array.from(recipientIds).map(
    (userId) => ({
      userId,
      type: 'status_updated',
      subject,
      body,
      issueId: params.issueId,
      eventKey: `status_updated:${params.issueId}:v${params.version}`,
      sendEmail: userId === params.creatorId,
      emailContext: {
        issueTitle: params.title,
        details: [
          { label: 'Previous Status', value: fromLabel },
          { label: 'Current Status', value: toLabel },
        ],
      },
    }),
  );

  await createNotificationsSafely(payloads);
}

/**
 * Notifies relevant stakeholders when a comment or staff progress update is posted.
 */
export async function notifyCommentAdded(params: {
  issueId: string;
  title: string;
  commentId: string;
  creatorId: string;
  assigneeId: string | null;
  departmentId: string | null;
  actorId: string;
  actorName: string;
  actorRole: string;
}): Promise<void> {
  const isStaffUpdate = params.actorRole === 'department_staff';
  const subject = isStaffUpdate
    ? 'Staff Progress Update'
    : 'New Comment on Complaint';
  const body = isStaffUpdate
    ? `${params.actorName} posted a progress update on "${params.title}".`
    : `${params.actorName} commented on "${params.title}".`;

  const recipientIds = new Set<string>();
  if (params.creatorId !== params.actorId) {
    recipientIds.add(params.creatorId);
  }
  if (params.assigneeId && params.assigneeId !== params.actorId) {
    recipientIds.add(params.assigneeId);
  }

  if (
    params.actorRole === 'citizen' &&
    !params.assigneeId &&
    params.departmentId
  ) {
    const deptStaff = await User.find({
      role: 'department_staff',
      departmentId: params.departmentId,
      isActive: true,
    }).select('_id');
    for (const member of deptStaff) {
      const memberId = String(member._id);
      if (memberId !== params.actorId) {
        recipientIds.add(memberId);
      }
    }
  }

  const payloads: NotificationPayload[] = Array.from(recipientIds).map(
    (userId) => ({
      userId,
      type: 'comment_added',
      subject,
      body,
      issueId: params.issueId,
      eventKey: `comment_added:${params.issueId}:${params.commentId}`,
      sendEmail: isStaffUpdate && userId === params.creatorId,
      emailContext: {
        issueTitle: params.title,
        details: [{ label: 'Updated By', value: params.actorName }],
      },
    }),
  );

  await createNotificationsSafely(payloads);
}
