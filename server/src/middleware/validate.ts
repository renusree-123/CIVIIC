import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from './errorHandler.js';

/**
 * Validates `req.body` against a Zod schema and replaces `req.body`
 * with the parsed, sanitized output.
 */
export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      const details = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
        .join('; ');
      next(new AppError(`Validation error: ${details}`, 400));
      return;
    }

    req.body = parsed.data;
    next();
  };
}
