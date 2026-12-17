import { z } from 'zod';

const clientEnvSchema = z.object({
  VITE_APP_NAME: z.string().min(1).default('CIVIIC'),
  VITE_API_BASE_URL: z.string().min(1).default('/api/v1'),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

/**
 * Validates Vite client environment variables.
 */
export function validateClientEnv(rawEnv: Record<string, unknown>): ClientEnv {
  const parsed = clientEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid client environment configuration: ${details}`);
  }

  return parsed.data;
}

export const clientEnv = validateClientEnv(import.meta.env);
