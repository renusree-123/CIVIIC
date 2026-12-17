import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  AuditLog,
  Department,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  Issue,
  RefreshSession,
  User,
} from '../models/index.js';
import {
  type CreateDepartmentInput,
  createDepartmentSchema,
  type CreateStaffInput,
  createStaffSchema,
  type UpdateDepartmentInput,
  updateDepartmentSchema,
  type UpdateStaffInput,
  updateStaffSchema,
} from '../schemas/adminSchemas.js';
import { hashPassword } from '../utils/auth.js';

const activeOnlySchema = z
  .enum(['true', 'false'])
  .default('true')
  .transform((value) => value === 'true');

const listDepartmentsQuerySchema = z.object({
  activeOnly: activeOnlySchema,
});

const listStaffQuerySchema = z.object({
  departmentId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid departmentId')
    .optional(),
  activeOnly: activeOnlySchema,
});

const WORKFLOW_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;

interface GroupCountItem {
  _id: string | null;
  count: number;
}

interface DepartmentCountItem {
  departmentId: string | null;
  departmentName: string;
  departmentCode: string | null;
  count: number;
}

interface MonthlyTrendGroupItem {
  _id: { year: number; month: number };
  count: number;
  resolvedCount: number;
}

interface ResolutionMetricsItem {
  resolvedCount: number;
  avgResolutionHours: number | null;
}

interface IssueStatsFacetResult {
  total: { count: number }[];
  byStatus: GroupCountItem[];
  byPriority: GroupCountItem[];
  byCategory: GroupCountItem[];
  byDepartment: DepartmentCountItem[];
  monthlyTrends: MonthlyTrendGroupItem[];
  resolution: ResolutionMetricsItem[];
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function buildLast12MonthsTrends(
  now: Date,
  rows: MonthlyTrendGroupItem[],
): Array<{ month: string; label: string; count: number; resolvedCount: number }> {
  const rowMap = new Map<string, MonthlyTrendGroupItem>();
  for (const row of rows) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    rowMap.set(key, row);
  }

  const trends: Array<{
    month: string;
    label: string;
    count: number;
    resolvedCount: number;
  }> = [];

  for (let offset = 11; offset >= 0; offset -= 1) {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1),
    );
    const year = date.getUTCFullYear();
    const monthNum = date.getUTCMonth() + 1;
    const key = `${year}-${String(monthNum).padStart(2, '0')}`;
    const match = rowMap.get(key);

    trends.push({
      month: key,
      label: `${MONTH_SHORT_NAMES[monthNum - 1]} ${year}`,
      count: match?.count ?? 0,
      resolvedCount: match?.resolvedCount ?? 0,
    });
  }

  return trends;
}

function buildZeroFilledCounts<const T extends readonly string[]>(
  keys: T,
  rows: GroupCountItem[],
): Record<T[number], number> {
  const counts = Object.fromEntries(keys.map((key) => [key, 0])) as Record<
    T[number],
    number
  >;

  for (const row of rows) {
    if (row._id && row._id in counts) {
      counts[row._id as T[number]] = row.count;
    }
  }

  return counts;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

function formatDepartment(dept: {
  _id: unknown;
  name: string;
  code: string;
  description: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  slaHours?: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    id: String(dept._id),
    name: dept.name,
    code: dept.code,
    description: dept.description,
    contactEmail: dept.contactEmail ?? null,
    contactPhone: dept.contactPhone ?? null,
    slaHours: dept.slaHours ?? 72,
    isActive: dept.isActive,
    createdAt: dept.createdAt,
    updatedAt: dept.updatedAt,
  };
}

function formatStaffMember(member: {
  _id: unknown;
  name: string;
  email: string;
  role?: string;
  departmentId?: unknown;
  phone?: string | null;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    id: String(member._id),
    name: member.name,
    email: member.email,
    role: member.role ?? 'department_staff',
    departmentId: member.departmentId ? String(member.departmentId) : null,
    phone: member.phone ?? null,
    isActive: member.isActive,
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
}

/**
 * Creates the /api/v1/admin router.
 * All routes require an authenticated admin user.
 */
export function createAdminRouter(): Router {
  const router = Router();

  router.use(authenticate, authorize('admin'));

  /**
   * GET /api/v1/admin/stats
   * Returns platform-wide issue, department, and user statistics from MongoDB.
   */
  router.get('/stats', async (_req, res, next) => {
    try {
      const now = new Date();
      const twelveMonthsAgo = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
      );

      const [
        facetResults,
        totalCitizens,
        totalDepartmentStaff,
        totalActiveDepartments,
      ] = await Promise.all([
        Issue.aggregate<IssueStatsFacetResult>([
          {
            $facet: {
              total: [{ $count: 'count' }],
              byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
              byPriority: [
                { $group: { _id: '$priority', count: { $sum: 1 } } },
              ],
              byCategory: [
                { $group: { _id: '$category', count: { $sum: 1 } } },
              ],
              byDepartment: [
                { $group: { _id: '$departmentId', count: { $sum: 1 } } },
                {
                  $lookup: {
                    from: 'departments',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'department',
                  },
                },
                {
                  $unwind: {
                    path: '$department',
                    preserveNullAndEmptyArrays: true,
                  },
                },
                {
                  $project: {
                    _id: 0,
                    departmentId: {
                      $cond: [
                        { $ifNull: ['$_id', false] },
                        { $toString: '$_id' },
                        null,
                      ],
                    },
                    departmentName: {
                      $ifNull: ['$department.name', 'Unassigned'],
                    },
                    departmentCode: {
                      $ifNull: ['$department.code', null],
                    },
                    count: 1,
                  },
                },
                { $sort: { count: -1, departmentName: 1 } },
              ],
              monthlyTrends: [
                { $match: { createdAt: { $gte: twelveMonthsAgo } } },
                {
                  $group: {
                    _id: {
                      year: { $year: '$createdAt' },
                      month: { $month: '$createdAt' },
                    },
                    count: { $sum: 1 },
                    resolvedCount: {
                      $sum: {
                        $cond: [
                          { $in: ['$status', ['resolved', 'closed']] },
                          1,
                          0,
                        ],
                      },
                    },
                  },
                },
              ],
              resolution: [
                { $match: { status: { $in: ['resolved', 'closed'] } } },
                {
                  $project: {
                    resolutionHours: {
                      $max: [
                        0,
                        {
                          $divide: [
                            { $subtract: ['$updatedAt', '$createdAt'] },
                            1000 * 60 * 60,
                          ],
                        },
                      ],
                    },
                  },
                },
                {
                  $group: {
                    _id: null,
                    resolvedCount: { $sum: 1 },
                    avgResolutionHours: { $avg: '$resolutionHours' },
                  },
                },
              ],
            },
          },
        ]),
        User.countDocuments({ role: 'citizen' }),
        User.countDocuments({ role: 'department_staff' }),
        Department.countDocuments({ isActive: true }),
      ]);

      const aggregated = facetResults[0] ?? {
        total: [],
        byStatus: [],
        byPriority: [],
        byCategory: [],
        byDepartment: [],
        monthlyTrends: [],
        resolution: [],
      };

      const totalIssues = aggregated.total[0]?.count ?? 0;
      const issuesByStatus = buildZeroFilledCounts(
        WORKFLOW_STATUSES,
        aggregated.byStatus,
      );
      const resolutionRow = aggregated.resolution[0];
      const totalResolved =
        resolutionRow?.resolvedCount ??
        issuesByStatus.resolved + issuesByStatus.closed;
      const resolutionRate =
        totalIssues > 0
          ? Math.round((totalResolved / totalIssues) * 1000) / 10
          : 0;
      const averageResolutionHours =
        resolutionRow?.avgResolutionHours !== null &&
        resolutionRow?.avgResolutionHours !== undefined
          ? Math.round(resolutionRow.avgResolutionHours * 10) / 10
          : 0;

      res.status(200).json({
        status: 'ok',
        data: {
          totalIssues,
          issuesByStatus,
          issuesByPriority: buildZeroFilledCounts(
            ISSUE_PRIORITIES,
            aggregated.byPriority,
          ),
          issuesByCategory: buildZeroFilledCounts(
            ISSUE_CATEGORIES,
            aggregated.byCategory,
          ),
          issuesByDepartment: aggregated.byDepartment,
          monthlyTrends: buildLast12MonthsTrends(now, aggregated.monthlyTrends),
          totalResolved,
          resolutionRate,
          averageResolutionHours,
          totalCitizens,
          totalDepartmentStaff,
          totalActiveDepartments,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/admin/departments
   * Lists municipal departments sorted by name (defaults to activeOnly=true).
   */
  router.get('/departments', async (req, res, next) => {
    try {
      const parsed = listDepartmentsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      const filter = parsed.data.activeOnly ? { isActive: true } : {};
      const departments = await Department.find(filter)
        .sort({ name: 1 })
        .select(
          'name code description contactEmail contactPhone slaHours isActive',
        )
        .lean();

      res.status(200).json({
        status: 'ok',
        data: {
          departments: departments.map((dept) => ({
            id: String(dept._id),
            name: dept.name,
            code: dept.code,
            description: dept.description,
            contactEmail: dept.contactEmail ?? null,
            contactPhone: dept.contactPhone ?? null,
            slaHours: dept.slaHours,
            isActive: dept.isActive,
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/v1/admin/departments
   * Creates a new municipal department with duplicate name/code checks and AuditLog.
   */
  router.post(
    '/departments',
    validateBody(createDepartmentSchema),
    async (req, res, next) => {
      try {
        const input = req.body as CreateDepartmentInput;

        const existingConflict = await Department.findOne({
          $or: [
            { code: input.code },
            { name: new RegExp(`^${escapeRegex(input.name)}$`, 'i') },
          ],
        }).select('name code');

        if (existingConflict) {
          const isCodeConflict = existingConflict.code === input.code;
          next(
            new AppError(
              isCodeConflict
                ? 'Department code already exists'
                : 'Department name already exists',
              409,
            ),
          );
          return;
        }

        let created;
        try {
          created = await Department.create(input);
        } catch (err) {
          if (isDuplicateKeyError(err)) {
            next(
              new AppError(
                'Department with this name or code already exists',
                409,
              ),
            );
            return;
          }
          throw err;
        }

        await AuditLog.create({
          action: 'department.created',
          targetType: 'Department',
          targetId: created._id,
          actorId: req.user!.id,
          changes: {
            name: created.name,
            code: created.code,
            slaHours: created.slaHours,
            isActive: created.isActive,
          },
        });

        res.status(201).json({
          status: 'ok',
          data: {
            department: formatDepartment(created),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * PATCH /api/v1/admin/departments/:id
   * Updates department details or active status. Blocks deactivation if active staff are assigned.
   */
  router.patch(
    '/departments/:id',
    validateBody(updateDepartmentSchema),
    async (req, res, next) => {
      try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
          next(new AppError('Invalid department ID', 400));
          return;
        }

        const input = req.body as UpdateDepartmentInput;
        const existing = await Department.findById(id);
        if (!existing) {
          next(new AppError('Department not found', 404));
          return;
        }

        if (input.name !== undefined || input.code !== undefined) {
          const conflictOr: Record<string, unknown>[] = [];
          if (input.code !== undefined) {
            conflictOr.push({ code: input.code });
          }
          if (input.name !== undefined) {
            conflictOr.push({
              name: new RegExp(`^${escapeRegex(input.name)}$`, 'i'),
            });
          }

          const duplicate = await Department.findOne({
            _id: { $ne: existing._id },
            $or: conflictOr,
          }).select('name code');

          if (duplicate) {
            const isCodeConflict =
              input.code !== undefined && duplicate.code === input.code;
            next(
              new AppError(
                isCodeConflict
                  ? 'Department code already exists'
                  : 'Department name already exists',
                409,
              ),
            );
            return;
          }
        }

        if (input.isActive === false) {
          const activeStaffCount = await User.countDocuments({
            role: 'department_staff',
            departmentId: existing._id,
            isActive: true,
          });

          if (activeStaffCount > 0) {
            next(
              new AppError(
                'Cannot deactivate department while active staff members are assigned',
                409,
              ),
            );
            return;
          }
        }

        const setFields: Record<string, unknown> = {};
        const unsetFields: Record<string, 1> = {};
        const changes: Record<string, { from: unknown; to: unknown }> = {};

        for (const [key, value] of Object.entries(input)) {
          if (value === undefined) continue;
          const previousValue = existing.get(key) ?? null;
          if (value === null) {
            unsetFields[key] = 1;
          } else {
            setFields[key] = value;
          }
          changes[key] = { from: previousValue, to: value };
        }

        const updateQuery: Record<string, unknown> = {};
        if (Object.keys(setFields).length > 0) {
          updateQuery.$set = setFields;
        }
        if (Object.keys(unsetFields).length > 0) {
          updateQuery.$unset = unsetFields;
        }

        let updated;
        try {
          updated = await Department.findByIdAndUpdate(
            existing._id,
            updateQuery,
            { new: true, runValidators: true },
          );
        } catch (err) {
          if (isDuplicateKeyError(err)) {
            next(
              new AppError(
                'Department with this name or code already exists',
                409,
              ),
            );
            return;
          }
          throw err;
        }

        if (!updated) {
          next(new AppError('Department not found', 404));
          return;
        }

        await AuditLog.create({
          action: 'department.updated',
          targetType: 'Department',
          targetId: updated._id,
          actorId: req.user!.id,
          changes,
        });

        res.status(200).json({
          status: 'ok',
          data: {
            department: formatDepartment(updated),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * GET /api/v1/admin/staff
   * Lists department_staff users sorted by name (defaults to activeOnly=true).
   */
  router.get('/staff', async (req, res, next) => {
    try {
      const parsed = listStaffQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      const filter: Record<string, unknown> = { role: 'department_staff' };
      if (parsed.data.activeOnly) {
        filter.isActive = true;
      }
      if (parsed.data.departmentId) {
        filter.departmentId = parsed.data.departmentId;
      }

      const staff = await User.find(filter)
        .sort({ name: 1 })
        .select('name email role departmentId phone isActive createdAt updatedAt')
        .lean();

      res.status(200).json({
        status: 'ok',
        data: {
          staff: staff.map(formatStaffMember),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/v1/admin/staff
   * Creates a new department_staff account assigned to an active department.
   */
  router.post(
    '/staff',
    validateBody(createStaffSchema),
    async (req, res, next) => {
      try {
        const input = req.body as CreateStaffInput;

        const department = await Department.findById(input.departmentId);
        if (!department) {
          next(new AppError('Target department not found', 404));
          return;
        }
        if (!department.isActive) {
          next(
            new AppError(
              'Cannot assign staff to an inactive department',
              400,
            ),
          );
          return;
        }

        const existingUser = await User.exists({ email: input.email });
        if (existingUser) {
          next(new AppError('Email is already registered', 409));
          return;
        }

        const passwordHash = await hashPassword(input.password);

        let created;
        try {
          created = await User.create({
            name: input.name,
            email: input.email,
            passwordHash,
            role: 'department_staff',
            departmentId: department._id,
            isActive: true,
            ...(input.phone !== undefined && { phone: input.phone }),
          });
        } catch (err) {
          if (isDuplicateKeyError(err)) {
            next(new AppError('Email is already registered', 409));
            return;
          }
          throw err;
        }

        await AuditLog.create({
          action: 'staff.created',
          targetType: 'User',
          targetId: created._id,
          actorId: req.user!.id,
          changes: {
            name: created.name,
            email: created.email,
            role: created.role,
            departmentId: String(department._id),
            isActive: created.isActive,
          },
        });

        res.status(201).json({
          status: 'ok',
          data: {
            staff: formatStaffMember(created),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * PATCH /api/v1/admin/staff/:id
   * Updates a department_staff member's details, department, or active status.
   * Revokes active RefreshSessions when deactivating.
   */
  router.patch(
    '/staff/:id',
    validateBody(updateStaffSchema),
    async (req, res, next) => {
      try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
          next(new AppError('Invalid staff ID', 400));
          return;
        }

        if (id === req.user!.id) {
          next(
            new AppError(
              'Forbidden: cannot modify your own account via staff management',
              403,
            ),
          );
          return;
        }

        const input = req.body as UpdateStaffInput;
        const existing = await User.findById(id);

        if (!existing || existing.role !== 'department_staff') {
          next(new AppError('Department staff member not found', 404));
          return;
        }

        if (input.email !== undefined) {
          const emailTaken = await User.exists({
            _id: { $ne: existing._id },
            email: input.email,
          });
          if (emailTaken) {
            next(new AppError('Email is already registered', 409));
            return;
          }
        }

        if (input.departmentId !== undefined) {
          const department = await Department.findById(input.departmentId);
          if (!department) {
            next(new AppError('Target department not found', 404));
            return;
          }
          if (!department.isActive) {
            next(
              new AppError(
                'Cannot assign staff to an inactive department',
                400,
              ),
            );
            return;
          }
        }

        const setFields: Record<string, unknown> = {};
        const unsetFields: Record<string, 1> = {};
        const changes: Record<string, { from: unknown; to: unknown }> = {};

        for (const [key, value] of Object.entries(input)) {
          if (value === undefined) continue;
          const rawPrev = existing.get(key);
          const previousValue =
            key === 'departmentId' && rawPrev
              ? String(rawPrev)
              : (rawPrev ?? null);

          if (value === null) {
            unsetFields[key] = 1;
          } else {
            setFields[key] = value;
          }
          changes[key] = { from: previousValue, to: value };
        }

        const updateQuery: Record<string, unknown> = {};
        if (Object.keys(setFields).length > 0) {
          updateQuery.$set = setFields;
        }
        if (Object.keys(unsetFields).length > 0) {
          updateQuery.$unset = unsetFields;
        }

        let updated;
        try {
          updated = await User.findByIdAndUpdate(existing._id, updateQuery, {
            new: true,
            runValidators: true,
          });
        } catch (err) {
          if (isDuplicateKeyError(err)) {
            next(new AppError('Email is already registered', 409));
            return;
          }
          throw err;
        }

        if (!updated) {
          next(new AppError('Department staff member not found', 404));
          return;
        }

        if (existing.isActive && input.isActive === false) {
          await RefreshSession.updateMany(
            { userId: updated._id, revokedAt: null },
            { $set: { revokedAt: new Date() } },
          );
        }

        await AuditLog.create({
          action: 'staff.updated',
          targetType: 'User',
          targetId: updated._id,
          actorId: req.user!.id,
          changes,
        });

        res.status(200).json({
          status: 'ok',
          data: {
            staff: formatStaffMember(updated),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
