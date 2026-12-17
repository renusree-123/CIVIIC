import type { WorkflowStatus } from '../schemas/issueSchemas.js';

const STATUS_TRANSITIONS: Record<WorkflowStatus, readonly WorkflowStatus[]> = {
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['resolved', 'closed'],
  resolved: ['closed', 'in_progress'],
  closed: [],
};

/**
 * Checks whether transitioning an issue from `currentStatus` to `nextStatus` is valid.
 */
export function isValidStatusTransition(
  currentStatus: string,
  nextStatus: WorkflowStatus,
): boolean {
  if (!(currentStatus in STATUS_TRANSITIONS)) {
    return false;
  }
  const allowed = STATUS_TRANSITIONS[currentStatus as WorkflowStatus];
  return allowed.includes(nextStatus);
}

export function getAllowedNextStatuses(
  currentStatus: string,
): readonly WorkflowStatus[] {
  if (!(currentStatus in STATUS_TRANSITIONS)) {
    return [];
  }
  return STATUS_TRANSITIONS[currentStatus as WorkflowStatus];
}

interface PopulatedUserLike {
  _id: unknown;
  name: string;
  role: string;
}

interface PopulatedDepartmentLike {
  _id: unknown;
  name: string;
  code: string;
}

function roundApproximateCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatAuthorizedUserRef(value: unknown) {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'name' in value) {
    const user = value as PopulatedUserLike;
    return {
      id: String(user._id),
      name: user.name,
      role: user.role,
    };
  }
  return { id: String(value) };
}

function formatPublicUserRef(value: unknown, includeRole = false) {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'name' in value) {
    const user = value as PopulatedUserLike;
    return includeRole
      ? { name: user.name, role: user.role }
      : { name: user.name };
  }
  return null;
}

function formatAuthorizedDepartmentRef(value: unknown) {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'name' in value) {
    const dept = value as PopulatedDepartmentLike;
    return {
      id: String(dept._id),
      name: dept.name,
      code: dept.code,
    };
  }
  return { id: String(value) };
}

function formatPublicDepartmentRef(value: unknown) {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'name' in value) {
    const dept = value as PopulatedDepartmentLike;
    return {
      name: dept.name,
      code: dept.code,
    };
  }
  return null;
}

export interface IssueFormatOptions {
  includeSensitiveDetails?: boolean;
  hasUpvoted?: boolean;
}

/**
 * Formats an Issue document for API responses.
 * Public responses omit exact coordinates, street-level addresses, and internal user/department IDs.
 * Authorized responses (creator, relevant department staff, admin) include full operational details.
 */
export function formatIssueResponse(
  issue: {
    _id: unknown;
    title: string;
    description: string;
    category: string;
    images?: string[];
    location: {
      address: string;
      ward?: string | null;
      latitude?: number | null;
      longitude?: number | null;
    };
    status: string;
    priority: string;
    creatorId: unknown;
    assigneeId?: unknown;
    departmentId?: unknown;
    voteCount?: number;
    createdAt?: Date;
    updatedAt?: Date;
  },
  options: IssueFormatOptions = {},
) {
  const { includeSensitiveDetails = true, hasUpvoted } = options;
  const lat = issue.location.latitude ?? null;
  const lng = issue.location.longitude ?? null;
  const hasCoordinates = typeof lat === 'number' && typeof lng === 'number';

  if (!includeSensitiveDetails) {
    const approxLat = hasCoordinates ? roundApproximateCoordinate(lat) : null;
    const approxLng = hasCoordinates ? roundApproximateCoordinate(lng) : null;

    return {
      id: String(issue._id),
      title: issue.title,
      description: issue.description,
      category: issue.category,
      images: issue.images ?? [],
      location: {
        ward: issue.location.ward ?? null,
        approximateLocation: issue.location.ward ?? 'Approximate Area',
        approximateCoordinates:
          approxLat !== null && approxLng !== null
            ? { lat: approxLat, lng: approxLng }
            : null,
        googleMapsUrl:
          approxLat !== null && approxLng !== null
            ? `https://www.google.com/maps?q=${approxLat},${approxLng}`
            : null,
      },
      status: issue.status,
      priority: issue.priority,
      creator: formatPublicUserRef(issue.creatorId, false),
      department: formatPublicDepartmentRef(issue.departmentId),
      voteCount: issue.voteCount ?? 0,
      ...(hasUpvoted !== undefined ? { hasUpvoted } : {}),
      createdAt: issue.createdAt,
      updatedAt: issue.updatedAt,
    };
  }

  return {
    id: String(issue._id),
    title: issue.title,
    description: issue.description,
    category: issue.category,
    images: issue.images ?? [],
    location: {
      address: issue.location.address,
      ward: issue.location.ward ?? null,
      latitude: lat,
      longitude: lng,
      coordinates: hasCoordinates ? { lat, lng } : null,
      googleMapsUrl: hasCoordinates
        ? `https://www.google.com/maps?q=${lat},${lng}`
        : null,
    },
    status: issue.status,
    priority: issue.priority,
    creator: formatAuthorizedUserRef(issue.creatorId),
    assignee: formatAuthorizedUserRef(issue.assigneeId),
    department: formatAuthorizedDepartmentRef(issue.departmentId),
    voteCount: issue.voteCount ?? 0,
    ...(hasUpvoted !== undefined ? { hasUpvoted } : {}),
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
  };
}

/**
 * Formats a Comment document.
 * Public responses omit internal author IDs and private account details.
 */
export function formatCommentResponse(
  comment: {
    _id: unknown;
    issueId: unknown;
    authorId: unknown;
    content: string;
    createdAt?: Date;
    updatedAt?: Date;
  },
  options: { includeAuthorId?: boolean } = {},
) {
  const { includeAuthorId = false } = options;

  return {
    id: String(comment._id),
    issueId: String(comment.issueId),
    author: includeAuthorId
      ? formatAuthorizedUserRef(comment.authorId)
      : formatPublicUserRef(comment.authorId, true),
    content: comment.content,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

export const PUBLIC_TIMELINE_ACTIONS = [
  'issue.created',
  'issue.assigned',
  'issue.status_updated',
  'issue.staff_progress_update',
] as const;

export type ComplaintActivityType =
  | 'complaint_created'
  | 'department_assigned'
  | 'staff_assigned'
  | 'status_changed'
  | 'staff_progress_update'
  | 'complaint_resolved'
  | 'complaint_reopened';

export interface ComplaintActivityItem {
  id: string;
  issueId: string;
  actionType: ComplaintActivityType;
  description: string;
  performedBy: { name: string; role?: string } | null;
  timestamp: string;
  metadata: Record<string, string | null>;
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

function formatStatusLabel(status: unknown): string {
  if (typeof status !== 'string') return 'Unknown';
  return STATUS_LABELS[status] ?? status;
}

/**
 * Converts an Issue AuditLog entry into one or more safe, user-facing timeline activities.
 * Never exposes internal security audit fields, emails, or internal IDs.
 */
export function formatAuditLogToActivityItems(
  log: {
    _id: unknown;
    action: string;
    targetId: unknown;
    actorId: unknown;
    changes?: unknown;
    createdAt?: Date | string;
  },
  lookup?: {
    departmentMap?: Map<string, { name: string; code: string }>;
    userMap?: Map<string, { name: string }>;
  },
): ComplaintActivityItem[] {
  const baseId = String(log._id);
  const issueId = String(log.targetId);
  const performedBy = formatPublicUserRef(log.actorId, true);
  const timestamp =
    log.createdAt instanceof Date
      ? log.createdAt.toISOString()
      : typeof log.createdAt === 'string'
        ? log.createdAt
        : new Date().toISOString();

  const changes =
    log.changes && typeof log.changes === 'object'
      ? (log.changes as Record<string, unknown>)
      : {};

  if (log.action === 'issue.created') {
    const category =
      typeof changes.category === 'string' ? changes.category : null;
    const priority =
      typeof changes.priority === 'string' ? changes.priority : null;
    return [
      {
        id: baseId,
        issueId,
        actionType: 'complaint_created',
        description: 'Complaint submitted',
        performedBy,
        timestamp,
        metadata: {
          status: 'open',
          ...(category ? { category } : {}),
          ...(priority ? { priority } : {}),
        },
      },
    ];
  }

  if (log.action === 'issue.assigned') {
    const items: ComplaintActivityItem[] = [];
    const deptChange =
      changes.departmentId && typeof changes.departmentId === 'object'
        ? (changes.departmentId as { from?: unknown; to?: unknown })
        : null;
    const assigneeChange =
      changes.assigneeId && typeof changes.assigneeId === 'object'
        ? (changes.assigneeId as { from?: unknown; to?: unknown })
        : null;

    const targetDeptId =
      deptChange?.to !== null && deptChange?.to !== undefined
        ? String(deptChange.to)
        : null;
    const targetAssigneeId =
      assigneeChange?.to !== null && assigneeChange?.to !== undefined
        ? String(assigneeChange.to)
        : null;

    const lookedUpDept = targetDeptId
      ? lookup?.departmentMap?.get(targetDeptId)
      : undefined;
    const lookedUpUser = targetAssigneeId
      ? lookup?.userMap?.get(targetAssigneeId)
      : undefined;

    const departmentName =
      lookedUpDept?.name ??
      (typeof changes.departmentName === 'string'
        ? changes.departmentName
        : null);
    const departmentCode =
      lookedUpDept?.code ??
      (typeof changes.departmentCode === 'string'
        ? changes.departmentCode
        : null);
    const assigneeName =
      lookedUpUser?.name ??
      (typeof changes.assigneeName === 'string' ? changes.assigneeName : null);

    const deptChanged =
      deptChange &&
      deptChange.to !== null &&
      deptChange.to !== undefined &&
      String(deptChange.from ?? '') !== String(deptChange.to);

    const staffAssigned =
      assigneeChange &&
      assigneeChange.to !== null &&
      assigneeChange.to !== undefined &&
      String(assigneeChange.from ?? '') !== String(assigneeChange.to);

    if (deptChanged || (!staffAssigned && deptChange?.to)) {
      const deptLabel = departmentName
        ? departmentCode
          ? `${departmentName} (${departmentCode})`
          : departmentName
        : 'a municipal department';
      items.push({
        id: `${baseId}-dept`,
        issueId,
        actionType: 'department_assigned',
        description: `Assigned to ${deptLabel}`,
        performedBy,
        timestamp,
        metadata: {
          ...(departmentName ? { departmentName } : {}),
          ...(departmentCode ? { departmentCode } : {}),
        },
      });
    }

    if (staffAssigned) {
      items.push({
        id: `${baseId}-staff`,
        issueId,
        actionType: 'staff_assigned',
        description: assigneeName
          ? `Assigned to staff member ${assigneeName}`
          : 'Assigned to department staff member',
        performedBy,
        timestamp,
        metadata: {
          ...(assigneeName ? { assigneeName } : {}),
        },
      });
    }

    return items;
  }

  if (log.action === 'issue.status_updated') {
    const statusChange =
      changes.status && typeof changes.status === 'object'
        ? (changes.status as { from?: unknown; to?: unknown })
        : {};
    const fromStatus =
      typeof statusChange.from === 'string' ? statusChange.from : null;
    const toStatus =
      typeof statusChange.to === 'string' ? statusChange.to : null;

    let actionType: ComplaintActivityType = 'status_changed';
    let description = `Status changed from ${formatStatusLabel(fromStatus)} to ${formatStatusLabel(toStatus)}`;

    if (toStatus === 'resolved') {
      actionType = 'complaint_resolved';
      description = 'Complaint marked as Resolved';
    } else if (
      fromStatus === 'resolved' &&
      (toStatus === 'in_progress' || toStatus === 'open')
    ) {
      actionType = 'complaint_reopened';
      description = `Complaint reopened (${formatStatusLabel(fromStatus)} → ${formatStatusLabel(toStatus)})`;
    }

    return [
      {
        id: baseId,
        issueId,
        actionType,
        description,
        performedBy,
        timestamp,
        metadata: {
          fromStatus,
          toStatus,
        },
      },
    ];
  }

  if (log.action === 'issue.staff_progress_update') {
    return [
      {
        id: baseId,
        issueId,
        actionType: 'staff_progress_update',
        description: 'Department staff posted a progress update',
        performedBy,
        timestamp,
        metadata: {},
      },
    ];
  }

  return [];
}
