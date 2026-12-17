import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

export const INSECURE_DEV_JWT_SECRETS = new Set([
  'dev-only-jwt-secret-change-in-production-32chars',
  'replace-with-a-secure-random-string-at-least-32-chars',
  'local-dev-only-jwt-secret-not-for-production-use',
]);

function isInsecureProductionSecret(secret: string): boolean {
  if (INSECURE_DEV_JWT_SECRETS.has(secret)) {
    return true;
  }

  const normalized = secret.toLowerCase();
  return (
    normalized.includes('dev-only') ||
    normalized.includes('not-for-production') ||
    normalized.includes('replace-with') ||
    normalized.includes('changeme')
  );
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production'], {
      error:
        'NODE_ENV must be explicitly set (development, test, or production)',
    }),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    MONGODB_URI: z
      .string()
      .min(1)
      .refine(
        (val) =>
          val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
        {
          message:
            'Must be a valid MongoDB URI starting with mongodb:// or mongodb+srv://',
        },
      )
      .default('mongodb://127.0.0.1:27017/civiic'),
    JWT_SECRET: z
      .string({ error: 'JWT_SECRET is required' })
      .min(32, 'JWT_SECRET must be at least 32 characters'),
    SMTP_HOST: z.string().trim().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    SMTP_SECURE: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((val) =>
        val === undefined ? undefined : val === true || val === 'true',
      ),
    SMTP_USER: z.string().trim().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    SMTP_FROM: z.string().trim().min(1).optional(),
    GEOCODING_BASE_URL: z.string().url().optional(),
    GEOCODING_USER_AGENT: z.string().trim().min(1).optional(),
    UPLOADS_DIR: z.string().trim().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === 'production' &&
      isInsecureProductionSecret(data.JWT_SECRET)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message:
          'Known development or placeholder JWT_SECRET cannot be used in production',
      });
    }

    if ((data.SMTP_USER && !data.SMTP_PASS) || (!data.SMTP_USER && data.SMTP_PASS)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_USER'],
        message:
          'Both SMTP_USER and SMTP_PASS must be provided when configuring SMTP authentication',
      });
    }

    if (!data.SMTP_HOST && (data.SMTP_USER || data.SMTP_PASS)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_HOST'],
        message: 'SMTP_HOST is required when SMTP credentials are configured',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Validates raw environment variables against the server schema.
 * Throws a descriptive error without exposing secret values.
 */
export function validateEnv(rawEnv: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const formattedErrors = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formattedErrors}`);
  }

  return parsed.data;
}

export const env = validateEnv(process.env);
