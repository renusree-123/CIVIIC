import { z } from 'zod';
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES } from '../models/index.js';

export const ALLOWED_WORKFLOW_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
] as const;

export type WorkflowStatus = (typeof ALLOWED_WORKFLOW_STATUSES)[number];

const objectIdSchema = z
  .string({ error: 'ID is required' })
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const locationInputSchema = z.object({
  address: z
    .string({ error: 'Location address is required' })
    .trim()
    .min(3, 'Address must be at least 3 characters')
    .max(250, 'Address cannot exceed 250 characters'),
  ward: z
    .string()
    .trim()
    .max(100, 'Ward cannot exceed 100 characters')
    .optional(),
  latitude: z.coerce
    .number({ error: 'Latitude must be a valid number' })
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  longitude: z.coerce
    .number({ error: 'Longitude must be a valid number' })
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
});

/**
 * Normalizes multipart/form-data or JSON payloads so `location` can be passed
 * as an object, a JSON string, or flat `address`/`latitude`/`longitude` fields.
 */
function normalizeIssuePayload(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') {
    return raw;
  }

  const record = { ...(raw as Record<string, unknown>) };

  if (typeof record.location === 'string') {
    try {
      record.location = JSON.parse(record.location);
    } catch {
      // Leave as-is so Zod reports a clear validation error
    }
  } else if (
    record.location === undefined &&
    (record.address !== undefined ||
      record.latitude !== undefined ||
      record.longitude !== undefined)
  ) {
    record.location = {
      address: record.address,
      ward: record.ward,
      latitude: record.latitude,
      longitude: record.longitude,
    };
  }

  return record;
}

export const createIssueSchema = z.preprocess(
  normalizeIssuePayload,
  z.object({
    title: z
      .string({ error: 'Title is required' })
      .trim()
      .min(5, 'Title must be at least 5 characters')
      .max(160, 'Title cannot exceed 160 characters'),
    description: z
      .string({ error: 'Description is required' })
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(5000, 'Description cannot exceed 5000 characters'),
    category: z.enum(ISSUE_CATEGORIES, {
      error: 'Invalid issue category',
    }),
    priority: z
      .enum(ISSUE_PRIORITIES, {
        error: 'Invalid issue priority',
      })
      .default('medium'),
    location: locationInputSchema,
  }),
);

export const listIssuesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(ALLOWED_WORKFLOW_STATUSES).optional(),
  category: z.enum(ISSUE_CATEGORIES).optional(),
  priority: z.enum(ISSUE_PRIORITIES).optional(),
  departmentId: objectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  assignedToMe: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((value) =>
      value === undefined ? undefined : value === true || value === 'true',
    ),
});

export const assignIssueSchema = z.object({
  departmentId: objectIdSchema,
  assigneeId: objectIdSchema.optional().nullable(),
});

export const updateIssueStatusSchema = z.object({
  status: z.enum(ALLOWED_WORKFLOW_STATUSES, {
    error: 'Status must be open, in_progress, resolved, or closed',
  }),
});

export const createCommentSchema = z.object({
  content: z
    .string({ error: 'Comment content is required' })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment cannot exceed 2000 characters'),
});

export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;
export type AssignIssueInput = z.infer<typeof assignIssueSchema>;
export type UpdateIssueStatusInput = z.infer<typeof updateIssueStatusSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
