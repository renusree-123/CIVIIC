import { type NextFunction, type Request, type Response, Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { uploadIssueImages } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import {
  AuditLog,
  Comment,
  Department,
  Issue,
  User,
  Vote,
} from '../models/index.js';
import {
  type AssignIssueInput,
  assignIssueSchema,
  type CreateCommentInput,
  createCommentSchema,
  type CreateIssueInput,
  createIssueSchema,
  listIssuesQuerySchema,
  type UpdateIssueStatusInput,
  updateIssueStatusSchema,
} from '../schemas/issueSchemas.js';
import { storageProvider } from '../services/storage.js';
import {
  notifyCommentAdded,
  notifyIssueAssigned,
  notifyIssueCreated,
  notifyIssueStatusUpdated,
} from '../services/notificationService.js';
import { castUpvote, removeUpvote } from '../services/voteService.js';
import {
  type PublicUser,
  sanitizeUser,
  verifyAccessToken,
} from '../utils/auth.js';
import {
  formatAuditLogToActivityItems,
  formatCommentResponse,
  formatIssueResponse,
  getAllowedNextStatuses,
  isValidStatusTransition,
  PUBLIC_TIMELINE_ACTIONS,
} from '../utils/issues.js';

function assertValidObjectId(id: string, label = 'ID'): void {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildIssueFilter(query: {
  status?: string;
  category?: string;
  priority?: string;
  departmentId?: string;
  search?: string;
}): Record<string, unknown> {
  const filter: Record<string, unknown> = {};

  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.departmentId) filter.departmentId = query.departmentId;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { 'location.address': pattern },
    ];
  }

  return filter;
}

function extractRefId(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && '_id' in value) {
    return String((value as { _id: unknown })._id);
  }
  return String(value);
}

function canViewFullIssueDetails(
  issue: {
    creatorId: unknown;
    assigneeId?: unknown;
    departmentId?: unknown;
  },
  viewer?: PublicUser,
): boolean {
  if (!viewer) {
    return false;
  }

  if (viewer.role === 'admin') {
    return true;
  }

  const creatorId = extractRefId(issue.creatorId);
  if (creatorId === viewer.id) {
    return true;
  }

  if (viewer.role === 'department_staff') {
    const assigneeId = extractRefId(issue.assigneeId);
    const departmentId = extractRefId(issue.departmentId);
    if (assigneeId === viewer.id) {
      return true;
    }
    if (viewer.departmentId && departmentId === viewer.departmentId) {
      return true;
    }
  }

  return false;
}

async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);
    if (user && user.isActive) {
      req.user = sanitizeUser(user);
    }
  } catch {
    // Public endpoints treat invalid/expired optional tokens as anonymous viewers
  }

  next();
}

async function fetchPopulatedIssue(issueId: string) {
  return Issue.findById(issueId)
    .populate('creatorId', 'name role')
    .populate('assigneeId', 'name role')
    .populate('departmentId', 'name code');
}

/**
 * Creates the /api/v1/issues router.
 */
export function createIssuesRouter(): Router {
  const router = Router();

  /**
   * POST /api/v1/issues
   * Creates a new civic issue with optional uploaded images (max 5).
   */
  router.post(
    '/',
    authenticate,
    authorize('citizen', 'department_staff', 'admin'),
    uploadIssueImages,
    validateBody(createIssueSchema),
    async (req, res, next) => {
      const savedKeys: string[] = [];

      try {
        const input = req.body as CreateIssueInput;
        const files = (req.files as Express.Multer.File[] | undefined) ?? [];

        const storedFiles = await Promise.all(
          files.map(async (file) => {
            const stored = await storageProvider.saveFile(file);
            savedKeys.push(stored.key);
            return stored;
          }),
        );

        const issue = await Issue.create({
          title: input.title,
          description: input.description,
          category: input.category,
          priority: input.priority,
          location: input.location,
          images: storedFiles.map((file) => file.url),
          creatorId: req.user!.id,
          status: 'open',
        });

        await AuditLog.create({
          action: 'issue.created',
          targetType: 'Issue',
          targetId: issue._id,
          actorId: req.user!.id,
          changes: {
            status: 'open',
            category: input.category,
            priority: input.priority,
          },
        });

        await notifyIssueCreated({
          issueId: String(issue._id),
          title: issue.title,
          creatorId: req.user!.id,
        });

        const populated = await fetchPopulatedIssue(String(issue._id));

        res.status(201).json({
          status: 'ok',
          data: {
            issue: formatIssueResponse(populated ?? issue),
          },
        });
      } catch (err) {
        await Promise.all(
          savedKeys.map((key) => storageProvider.deleteFile(key)),
        );
        next(err);
      }
    },
  );

  /**
   * GET /api/v1/issues
   * Public paginated listing of civic issues with filtering.
   */
  router.get('/', optionalAuthenticate, async (req, res, next) => {
    try {
      const parsed = listIssuesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      const { page, limit, ...filters } = parsed.data;
      const mongoFilter = buildIssueFilter(filters);
      const skip = (page - 1) * limit;

      const [issues, total] = await Promise.all([
        Issue.find(mongoFilter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('creatorId', 'name role')
          .populate('assigneeId', 'name role')
          .populate('departmentId', 'name code'),
        Issue.countDocuments(mongoFilter),
      ]);

      res.status(200).json({
        status: 'ok',
        data: {
          issues: issues.map((issue) =>
            formatIssueResponse(issue, {
              includeSensitiveDetails: canViewFullIssueDetails(issue, req.user),
            }),
          ),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/issues/my
   * Lists issues reported by the authenticated user.
   */
  router.get('/my', authenticate, async (req, res, next) => {
    try {
      const parsed = listIssuesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      const { page, limit, ...filters } = parsed.data;
      const mongoFilter = {
        ...buildIssueFilter(filters),
        creatorId: req.user!.id,
      };
      const skip = (page - 1) * limit;

      const [issues, total] = await Promise.all([
        Issue.find(mongoFilter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('creatorId', 'name role')
          .populate('assigneeId', 'name role')
          .populate('departmentId', 'name code'),
        Issue.countDocuments(mongoFilter),
      ]);

      res.status(200).json({
        status: 'ok',
        data: {
          issues: issues.map((issue) => formatIssueResponse(issue)),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/issues/my/stats
   * Returns MongoDB-aggregated status counts for the authenticated citizen's reported issues.
   */
  router.get('/my/stats', authenticate, async (req, res, next) => {
    try {
      const statusRows = await Issue.aggregate<{ _id: string; count: number }>([
        {
          $match: {
            creatorId: new mongoose.Types.ObjectId(req.user!.id),
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]);

      const issuesByStatus = {
        open: 0,
        in_progress: 0,
        resolved: 0,
        closed: 0,
      };
      for (const row of statusRows) {
        if (row._id in issuesByStatus) {
          issuesByStatus[row._id as keyof typeof issuesByStatus] = row.count;
        }
      }

      const totalIssues =
        issuesByStatus.open +
        issuesByStatus.in_progress +
        issuesByStatus.resolved +
        issuesByStatus.closed;

      res.status(200).json({
        status: 'ok',
        data: {
          totalIssues,
          pendingIssues: issuesByStatus.open,
          inProgressIssues: issuesByStatus.in_progress,
          resolvedIssues: issuesByStatus.resolved,
          issuesByStatus,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/issues/department
   * Lists issues assigned to the department staff member's department (or directly to them).
   */
  router.get(
    '/department',
    authenticate,
    authorize('department_staff', 'admin'),
    async (req, res, next) => {
      try {
        const parsed = listIssuesQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          const details = parsed.error.issues
            .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
            .join('; ');
          next(new AppError(`Validation error: ${details}`, 400));
          return;
        }

        const { page, limit, assignedToMe, ...filters } = parsed.data;
        const baseFilter = buildIssueFilter(filters);

        const conditions: Record<string, unknown>[] = [];
        if (Object.keys(baseFilter).length > 0) {
          conditions.push(baseFilter);
        }

        if (req.user!.role === 'department_staff') {
          const accessScope: Record<string, unknown> = req.user!.departmentId
            ? {
                $or: [
                  { departmentId: req.user!.departmentId },
                  { assigneeId: req.user!.id },
                ],
              }
            : { assigneeId: req.user!.id };

          conditions.push(accessScope);
        }

        if (assignedToMe) {
          conditions.push({ assigneeId: req.user!.id });
        }

        const finalFilter: Record<string, unknown> =
          conditions.length === 0
            ? {}
            : conditions.length === 1
              ? conditions[0]
              : { $and: conditions };

        const skip = (page - 1) * limit;
        const [issues, total] = await Promise.all([
          Issue.find(finalFilter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('creatorId', 'name role')
            .populate('assigneeId', 'name role')
            .populate('departmentId', 'name code'),
          Issue.countDocuments(finalFilter),
        ]);

        res.status(200).json({
          status: 'ok',
          data: {
            issues: issues.map((issue) => formatIssueResponse(issue)),
            pagination: {
              page,
              limit,
              total,
              totalPages: Math.ceil(total / limit),
            },
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * GET /api/v1/issues/department/stats
   * Returns MongoDB-aggregated department queue and assigned-to-me statistics.
   */
  router.get(
    '/department/stats',
    authenticate,
    authorize('department_staff', 'admin'),
    async (req, res, next) => {
      try {
        const userObjectId = new mongoose.Types.ObjectId(req.user!.id);
        let matchFilter: Record<string, unknown> = {};

        if (req.user!.role === 'department_staff') {
          matchFilter = req.user!.departmentId
            ? {
                $or: [
                  {
                    departmentId: new mongoose.Types.ObjectId(
                      req.user!.departmentId,
                    ),
                  },
                  { assigneeId: userObjectId },
                ],
              }
            : { assigneeId: userObjectId };
        }

        const facetResult = await Issue.aggregate<{
          byStatus: Array<{ _id: string; count: number }>;
          assignedToMe: Array<{ count: number }>;
        }>([
          ...(Object.keys(matchFilter).length > 0
            ? [{ $match: matchFilter }]
            : []),
          {
            $facet: {
              byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
              assignedToMe: [
                { $match: { assigneeId: userObjectId } },
                { $count: 'count' },
              ],
            },
          },
        ]);

        const aggregated = facetResult[0] ?? {
          byStatus: [],
          assignedToMe: [],
        };

        const issuesByStatus = {
          open: 0,
          in_progress: 0,
          resolved: 0,
          closed: 0,
        };
        for (const row of aggregated.byStatus) {
          if (row._id in issuesByStatus) {
            issuesByStatus[row._id as keyof typeof issuesByStatus] = row.count;
          }
        }

        const totalIssues =
          issuesByStatus.open +
          issuesByStatus.in_progress +
          issuesByStatus.resolved +
          issuesByStatus.closed;
        const assignedToMeCount = aggregated.assignedToMe[0]?.count ?? 0;

        res.status(200).json({
          status: 'ok',
          data: {
            totalIssues,
            assignedToMeCount,
            pendingIssues: issuesByStatus.open,
            inProgressIssues: issuesByStatus.in_progress,
            resolvedIssues: issuesByStatus.resolved,
            issuesByStatus,
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * GET /api/v1/issues/:id/activity
   * Returns the chronological activity timeline for an issue from AuditLog.
   */
  router.get('/:id/activity', authenticate, async (req, res, next) => {
    try {
      assertValidObjectId(req.params.id, 'issue ID');

      const issue = await Issue.findById(req.params.id).select(
        'creatorId departmentId assigneeId',
      );
      if (!issue) {
        next(new AppError('Issue not found', 404));
        return;
      }

      if (req.user!.role === 'department_staff') {
        const isAssignedToUser =
          issue.assigneeId && String(issue.assigneeId) === req.user!.id;
        const isInStaffDepartment =
          req.user!.departmentId &&
          issue.departmentId &&
          String(issue.departmentId) === req.user!.departmentId;

        if (!isAssignedToUser && !isInStaffDepartment) {
          next(
            new AppError(
              'Forbidden: you can only view activity for issues in your department',
              403,
            ),
          );
          return;
        }
      }

      const logs = await AuditLog.find({
        targetType: 'Issue',
        targetId: issue._id,
        action: { $in: PUBLIC_TIMELINE_ACTIONS },
      })
        .sort({ createdAt: 1 })
        .populate('actorId', 'name role');

      const deptIds = new Set<string>();
      const assigneeIds = new Set<string>();
      for (const log of logs) {
        if (log.action !== 'issue.assigned' || !log.changes) continue;
        const changes = log.changes as Record<string, unknown>;
        const deptChange = changes.departmentId as
          | { to?: unknown }
          | undefined;
        const assigneeChange = changes.assigneeId as
          | { to?: unknown }
          | undefined;
        if (deptChange?.to && mongoose.isValidObjectId(String(deptChange.to))) {
          deptIds.add(String(deptChange.to));
        }
        if (
          assigneeChange?.to &&
          mongoose.isValidObjectId(String(assigneeChange.to))
        ) {
          assigneeIds.add(String(assigneeChange.to));
        }
      }

      const [deptDocs, userDocs] = await Promise.all([
        deptIds.size > 0
          ? Department.find({ _id: { $in: Array.from(deptIds) } }).select(
              'name code',
            )
          : Promise.resolve([]),
        assigneeIds.size > 0
          ? User.find({ _id: { $in: Array.from(assigneeIds) } }).select('name')
          : Promise.resolve([]),
      ]);

      const departmentMap = new Map(
        deptDocs.map((d) => [String(d._id), { name: d.name, code: d.code }]),
      );
      const userMap = new Map(
        userDocs.map((u) => [String(u._id), { name: u.name }]),
      );

      const activities = logs.flatMap((log) =>
        formatAuditLogToActivityItems(log, { departmentMap, userMap }),
      );

      res.status(200).json({
        status: 'ok',
        data: {
          activities,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/issues/:id
   * Public detail endpoint for a single civic issue.
   */
  router.get('/:id', optionalAuthenticate, async (req, res, next) => {
    try {
      assertValidObjectId(req.params.id, 'issue ID');

      const issue = await fetchPopulatedIssue(req.params.id);
      if (!issue) {
        next(new AppError('Issue not found', 404));
        return;
      }

      const hasUpvoted =
        req.user?.role === 'citizen'
          ? Boolean(
              await Vote.exists({
                issueId: issue._id,
                voterId: req.user.id,
              }),
            )
          : undefined;

      res.status(200).json({
        status: 'ok',
        data: {
          issue: formatIssueResponse(issue, {
            includeSensitiveDetails: canViewFullIssueDetails(issue, req.user),
            ...(hasUpvoted !== undefined ? { hasUpvoted } : {}),
          }),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * PATCH /api/v1/issues/:id/assign
   * Admin-only endpoint to assign or reassign an issue to a department and staff member.
   */
  router.patch(
    '/:id/assign',
    authenticate,
    authorize('admin'),
    validateBody(assignIssueSchema),
    async (req, res, next) => {
      try {
        assertValidObjectId(req.params.id, 'issue ID');
        const { departmentId, assigneeId } = req.body as AssignIssueInput;

        const issue = await Issue.findById(req.params.id);
        if (!issue) {
          next(new AppError('Issue not found', 404));
          return;
        }

        const department = await Department.findById(departmentId);
        if (!department || !department.isActive) {
          next(new AppError('Target department not found or inactive', 404));
          return;
        }

        if (assigneeId) {
          const staff = await User.findById(assigneeId);
          if (!staff || !staff.isActive) {
            next(new AppError('Assignee user not found or inactive', 404));
            return;
          }
          if (staff.role !== 'department_staff') {
            next(
              new AppError(
                'Assignee must have the department_staff role',
                400,
              ),
            );
            return;
          }
          if (
            staff.departmentId &&
            String(staff.departmentId) !== departmentId
          ) {
            next(
              new AppError(
                'Assignee does not belong to the selected department',
                400,
              ),
            );
            return;
          }
        }

        const previousDepartmentId = issue.departmentId
          ? String(issue.departmentId)
          : null;
        const previousAssigneeId = issue.assigneeId
          ? String(issue.assigneeId)
          : null;

        const updatedIssue = await Issue.findOneAndUpdate(
          {
            _id: issue._id,
            __v: issue.__v,
            departmentId: issue.departmentId ?? null,
            assigneeId: issue.assigneeId ?? null,
          },
          {
            $set: {
              departmentId: new mongoose.Types.ObjectId(departmentId),
              assigneeId: assigneeId
                ? new mongoose.Types.ObjectId(assigneeId)
                : null,
            },
            $inc: { __v: 1 },
          },
          { new: true },
        );

        if (!updatedIssue) {
          next(
            new AppError(
              'Conflict: issue was modified concurrently. Please refresh and retry',
              409,
            ),
          );
          return;
        }

        await AuditLog.create({
          action: 'issue.assigned',
          targetType: 'Issue',
          targetId: updatedIssue._id,
          actorId: req.user!.id,
          changes: {
            departmentId: { from: previousDepartmentId, to: departmentId },
            assigneeId: { from: previousAssigneeId, to: assigneeId ?? null },
          },
        });

        await notifyIssueAssigned({
          issueId: String(updatedIssue._id),
          title: updatedIssue.title,
          version: updatedIssue.__v,
          creatorId: String(updatedIssue.creatorId),
          departmentId,
          departmentName: department.name,
          departmentCode: department.code,
          assigneeId: assigneeId ?? null,
          previousDepartmentId,
          previousAssigneeId,
          actorId: req.user!.id,
        });

        const populated = await fetchPopulatedIssue(String(updatedIssue._id));

        res.status(200).json({
          status: 'ok',
          data: {
            issue: formatIssueResponse(populated ?? updatedIssue),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * PATCH /api/v1/issues/:id/status
   * Updates issue status. Admins can update any issue; Department Staff can update
   * issues assigned to them or their department. Validates status transitions.
   */
  router.patch(
    '/:id/status',
    authenticate,
    authorize('department_staff', 'admin'),
    validateBody(updateIssueStatusSchema),
    async (req, res, next) => {
      try {
        assertValidObjectId(req.params.id, 'issue ID');
        const { status: nextStatus } = req.body as UpdateIssueStatusInput;

        const issue = await Issue.findById(req.params.id);
        if (!issue) {
          next(new AppError('Issue not found', 404));
          return;
        }

        if (req.user!.role === 'department_staff') {
          const isAssignedToUser =
            issue.assigneeId && String(issue.assigneeId) === req.user!.id;
          const isAssignedToDept =
            req.user!.departmentId &&
            issue.departmentId &&
            String(issue.departmentId) === req.user!.departmentId;

          if (!isAssignedToUser && !isAssignedToDept) {
            next(
              new AppError(
                'Forbidden: issue is not assigned to you or your department',
                403,
              ),
            );
            return;
          }
        }

        if (!isValidStatusTransition(issue.status, nextStatus)) {
          const allowed = getAllowedNextStatuses(issue.status);
          next(
            new AppError(
              `Invalid status transition from '${issue.status}' to '${nextStatus}'. Allowed: ${allowed.length ? allowed.join(', ') : 'none'}`,
              400,
            ),
          );
          return;
        }

        const previousStatus = issue.status;
        const updatedIssue = await Issue.findOneAndUpdate(
          {
            _id: issue._id,
            status: previousStatus,
            __v: issue.__v,
          },
          {
            $set: { status: nextStatus },
            $inc: { __v: 1 },
          },
          { new: true },
        );

        if (!updatedIssue) {
          next(
            new AppError(
              'Conflict: issue was modified concurrently. Please refresh and retry',
              409,
            ),
          );
          return;
        }

        await AuditLog.create({
          action: 'issue.status_updated',
          targetType: 'Issue',
          targetId: updatedIssue._id,
          actorId: req.user!.id,
          changes: {
            status: { from: previousStatus, to: nextStatus },
          },
        });

        await notifyIssueStatusUpdated({
          issueId: String(updatedIssue._id),
          title: updatedIssue.title,
          version: updatedIssue.__v,
          creatorId: String(updatedIssue.creatorId),
          assigneeId: updatedIssue.assigneeId
            ? String(updatedIssue.assigneeId)
            : null,
          previousStatus,
          nextStatus,
          actorId: req.user!.id,
        });

        const populated = await fetchPopulatedIssue(String(updatedIssue._id));

        res.status(200).json({
          status: 'ok',
          data: {
            issue: formatIssueResponse(populated ?? updatedIssue),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * POST /api/v1/issues/:id/upvote
   * Upvotes an issue atomically (one vote per citizen per issue).
   */
  router.post(
    '/:id/upvote',
    authenticate,
    authorize('citizen'),
    async (req, res, next) => {
      try {
        assertValidObjectId(req.params.id, 'issue ID');

        const result = await castUpvote(req.params.id, req.user!.id);

        res.status(201).json({
          status: 'ok',
          data: result,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * DELETE /api/v1/issues/:id/upvote
   * Atomically removes the authenticated citizen's upvote from an issue.
   */
  router.delete(
    '/:id/upvote',
    authenticate,
    authorize('citizen'),
    async (req, res, next) => {
      try {
        assertValidObjectId(req.params.id, 'issue ID');

        const result = await removeUpvote(req.params.id, req.user!.id);

        res.status(200).json({
          status: 'ok',
          data: result,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * POST /api/v1/issues/:id/comments
   * Adds a comment to an issue (authenticated citizens, department staff, and admins).
   */
  router.post(
    '/:id/comments',
    authenticate,
    authorize('citizen', 'department_staff', 'admin'),
    validateBody(createCommentSchema),
    async (req, res, next) => {
      try {
        assertValidObjectId(req.params.id, 'issue ID');
        const { content } = req.body as CreateCommentInput;

        const issue = await Issue.findById(req.params.id).select(
          'title creatorId status departmentId assigneeId',
        );
        if (!issue) {
          next(new AppError('Issue not found', 404));
          return;
        }

        if (req.user!.role === 'department_staff') {
          const isAssignedToUser =
            issue.assigneeId && String(issue.assigneeId) === req.user!.id;
          const isInStaffDepartment =
            req.user!.departmentId &&
            issue.departmentId &&
            String(issue.departmentId) === req.user!.departmentId;

          if (!isAssignedToUser && !isInStaffDepartment) {
            next(
              new AppError(
                'Forbidden: you can only comment on issues assigned to you or your department',
                403,
              ),
            );
            return;
          }
        }

        if (issue.status === 'closed' && req.user!.role !== 'admin') {
          next(new AppError('Cannot comment on a closed issue', 409));
          return;
        }

        const comment = await Comment.create({
          issueId: req.params.id,
          authorId: req.user!.id,
          content,
        });

        if (req.user!.role === 'department_staff') {
          await AuditLog.create({
            action: 'issue.staff_progress_update',
            targetType: 'Issue',
            targetId: issue._id,
            actorId: req.user!.id,
            changes: {
              commentId: String(comment._id),
            },
          });
        }

        await notifyCommentAdded({
          issueId: String(issue._id),
          title: issue.title,
          commentId: String(comment._id),
          creatorId: String(issue.creatorId),
          assigneeId: issue.assigneeId ? String(issue.assigneeId) : null,
          departmentId: issue.departmentId ? String(issue.departmentId) : null,
          actorId: req.user!.id,
          actorName: req.user!.name,
          actorRole: req.user!.role,
        });

        const populated = await Comment.findById(comment._id).populate(
          'authorId',
          'name role',
        );

        const includeAuthorId =
          req.user!.role === 'admin' || req.user!.role === 'department_staff';

        res.status(201).json({
          status: 'ok',
          data: {
            comment: formatCommentResponse(populated ?? comment, {
              includeAuthorId,
            }),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * GET /api/v1/issues/:id/comments
   * Lists comments on an issue in chronological order.
   */
  router.get('/:id/comments', optionalAuthenticate, async (req, res, next) => {
    try {
      assertValidObjectId(req.params.id, 'issue ID');

      const issueExists = await Issue.exists({ _id: req.params.id });
      if (!issueExists) {
        next(new AppError('Issue not found', 404));
        return;
      }

      const comments = await Comment.find({ issueId: req.params.id })
        .sort({ createdAt: 1 })
        .populate('authorId', 'name role');

      const includeAuthorId =
        req.user?.role === 'admin' || req.user?.role === 'department_staff';

      res.status(200).json({
        status: 'ok',
        data: {
          comments: comments.map((comment) =>
            formatCommentResponse(comment, { includeAuthorId }),
          ),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * DELETE /api/v1/issues/:id/comments/:commentId
   * Admin-only comment moderation endpoint.
   */
  router.delete(
    '/:id/comments/:commentId',
    authenticate,
    authorize('admin'),
    async (req, res, next) => {
      try {
        assertValidObjectId(req.params.id, 'issue ID');
        assertValidObjectId(req.params.commentId, 'comment ID');

        const deleted = await Comment.findOneAndDelete({
          _id: req.params.commentId,
          issueId: req.params.id,
        });

        if (!deleted) {
          next(new AppError('Comment not found', 404));
          return;
        }

        await AuditLog.create({
          action: 'comment.moderated_delete',
          targetType: 'Comment',
          targetId: deleted._id,
          actorId: req.user!.id,
          changes: { issueId: req.params.id },
        });

        res.status(200).json({
          status: 'ok',
          message: 'Comment removed',
        });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
