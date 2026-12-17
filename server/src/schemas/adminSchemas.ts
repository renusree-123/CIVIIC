import { z } from 'zod';

export const createDepartmentSchema = z.object({
  name: z
    .string({ error: 'Department name is required' })
    .trim()
    .min(2, 'Department name must be at least 2 characters')
    .max(100, 'Department name cannot exceed 100 characters'),
  code: z
    .string({ error: 'Department code is required' })
    .trim()
    .min(1, 'Department code is required')
    .max(20, 'Department code cannot exceed 20 characters')
    .transform((value) => value.toUpperCase()),
  description: z
    .string({ error: 'Department description is required' })
    .trim()
    .min(1, 'Department description is required')
    .max(500, 'Department description cannot exceed 500 characters'),
  contactEmail: z
    .string()
    .trim()
    .email('Please provide a valid contact email')
    .transform((value) => value.toLowerCase())
    .optional(),
  contactPhone: z
    .string()
    .trim()
    .max(20, 'Contact phone cannot exceed 20 characters')
    .optional(),
  slaHours: z.coerce
    .number({ error: 'SLA hours must be a valid number' })
    .int('SLA hours must be a whole number')
    .min(1, 'SLA hours must be at least 1')
    .optional(),
});

export const updateDepartmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Department name must be at least 2 characters')
      .max(100, 'Department name cannot exceed 100 characters')
      .optional(),
    code: z
      .string()
      .trim()
      .min(1, 'Department code cannot exceed 20 characters')
      .max(20, 'Department code cannot exceed 20 characters')
      .transform((value) => value.toUpperCase())
      .optional(),
    description: z
      .string()
      .trim()
      .min(1, 'Department description cannot be empty')
      .max(500, 'Department description cannot exceed 500 characters')
      .optional(),
    contactEmail: z
      .string()
      .trim()
      .email('Please provide a valid contact email')
      .transform((value) => value.toLowerCase())
      .nullable()
      .optional(),
    contactPhone: z
      .string()
      .trim()
      .max(20, 'Contact phone cannot exceed 20 characters')
      .nullable()
      .optional(),
    slaHours: z.coerce
      .number({ error: 'SLA hours must be a valid number' })
      .int('SLA hours must be a whole number')
      .min(1, 'SLA hours must be at least 1')
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;

const objectIdSchema = z
  .string({ error: 'Department ID is required' })
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const createStaffSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .transform((value) => value.toLowerCase()),
  password: z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  departmentId: objectIdSchema,
  phone: z
    .string()
    .trim()
    .max(20, 'Phone number cannot exceed 20 characters')
    .optional(),
})
  .strict();

export const updateStaffSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name cannot exceed 100 characters')
      .optional(),
    email: z
      .string()
      .trim()
      .email('Please provide a valid email address')
      .transform((value) => value.toLowerCase())
      .optional(),
    departmentId: objectIdSchema.optional(),
    phone: z
      .string()
      .trim()
      .max(20, 'Phone number cannot exceed 20 characters')
      .nullable()
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
